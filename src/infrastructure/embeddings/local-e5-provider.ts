import { resolve } from "node:path";
import type { EmbeddingProvider } from "@/modules/embeddings";
import { LOCAL_E5_MODEL } from "@/shared/config/embeddings";

async function loadExtractor() {
  const { pipeline } = await import("@huggingface/transformers");
  return pipeline("feature-extraction", LOCAL_E5_MODEL, {
    dtype: "q8",
    device: "cpu",
    cache_dir: resolve(process.cwd(), ".cache/embeddings"),
    session_options: { intraOpNumThreads: 2, enableCpuMemArena: false },
  });
}

// Share model loading across requests, but allow another attempt after a failed download.
const shared = globalThis as typeof globalThis & {
  retrievalOpsE5?: ReturnType<typeof loadExtractor>;
};

export class LocalE5Provider implements EmbeddingProvider {
  constructor(private readonly batchSize: number) {}

  async embed(text: string) {
    const [query] = await this.encode([text], "query");
    return query;
  }

  embedMany(texts: string[]) {
    return this.encode(texts, "passage");
  }

  private async encode(texts: string[], role: "query" | "passage"): Promise<number[][]> {
    if (!texts.length) return [];
    shared.retrievalOpsE5 ??= loadExtractor().catch((error) => {
      shared.retrievalOpsE5 = undefined;
      throw new Error("Local E5 model could not load", { cause: error });
    });
    const run = await shared.retrievalOpsE5;
    const vectors: number[][] = [];
    // Bound the CPU memory cost even when reusing an API-sized batch setting.
    const size = Math.min(this.batchSize, 8);
    for (let i = 0; i < texts.length; i += size) {
      const inputs = texts.slice(i, i + size).map(text => role + ": " + text);
      const output = await run(inputs, { pooling: "mean", normalize: true });
      vectors.push(...output.tolist());
    }
    return vectors;
  }

  getDimensions() { return 384; }
  getModel() { return LOCAL_E5_MODEL; }
}
