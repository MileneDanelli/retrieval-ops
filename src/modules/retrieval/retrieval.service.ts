import type { VectorStore } from "@/infrastructure/vector-store";
import type { EmbeddingsService } from "@/modules/embeddings";

import {
  retrievalSearchInputSchema,
  type RetrievalSearchInput,
} from "./retrieval.dto";
import type { RetrievalResult } from "./retrieval.types";

export type RetrievalLogger = Pick<Console, "info">;

export class RetrievalService {
  constructor(
    private readonly embeddings: EmbeddingsService,
    private readonly vectorStore: VectorStore,
    private readonly defaultTopK: number,
    private readonly logger: RetrievalLogger = console,
  ) {
    if (!Number.isInteger(defaultTopK) || defaultTopK <= 0) {
      throw new Error("defaultTopK must be a positive integer");
    }
  }

  async search(input: RetrievalSearchInput): Promise<RetrievalResult[]> {
    const validated = retrievalSearchInputSchema.parse(input);
    const query = validated.query.trim();
    const topK = validated.topK ?? this.defaultTopK;
    const totalStartedAt = performance.now();
    const embeddingStartedAt = performance.now();
    const vector = await this.embeddings.embed(query);
    const embeddingDurationMs = Math.round(
      performance.now() - embeddingStartedAt,
    );
    const dimensions = this.embeddings.getDimensions();

    if (vector.length !== dimensions) {
      throw new Error(
        `Query embedding dimension mismatch: expected ${dimensions}, received ${vector.length}`,
      );
    }

    const searchStartedAt = performance.now();
    const results = await this.vectorStore.search({
      vector,
      limit: topK,
      ...(validated.documentId
        ? { documentId: validated.documentId }
        : {}),
    });
    const searchDurationMs = Math.round(
      performance.now() - searchStartedAt,
    );

    this.logger.info("Semantic retrieval completed", {
      queryLength: query.length,
      topK,
      documentFilter: validated.documentId ?? null,
      resultCount: results.length,
      embeddingDurationMs,
      searchDurationMs,
      totalDurationMs: Math.round(performance.now() - totalStartedAt),
    });

    return results;
  }
}
