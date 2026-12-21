import type { EmbeddingProvider } from "@/modules/embeddings";

type Fetch = typeof fetch;

type OpenRouterEmbeddingItem = {
  embedding?: unknown;
  index?: unknown;
};

type OpenRouterEmbeddingResponse = {
  data?: OpenRouterEmbeddingItem[];
};

export type OpenRouterEmbeddingProviderOptions = {
  apiKey: string;
  baseUrl: string;
  model: string;
  batchSize: number;
  fetch?: Fetch;
};

export class OpenRouterEmbeddingProvider implements EmbeddingProvider {
  private readonly fetch: Fetch;
  private dimensions?: number;

  constructor(private readonly options: OpenRouterEmbeddingProviderOptions) {
    this.fetch = options.fetch ?? globalThis.fetch;
  }

  async embed(text: string): Promise<number[]> {
    const [embedding] = await this.embedMany([text]);

    if (!embedding) {
      throw new Error("OpenRouter returned no embedding");
    }

    return embedding;
  }

  async embedMany(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) {
      return [];
    }

    const embeddings: number[][] = [];

    for (let start = 0; start < texts.length; start += this.options.batchSize) {
      const inputs = texts.slice(start, start + this.options.batchSize);
      const response = await this.fetch(
        `${this.options.baseUrl.replace(/\/$/, "")}/embeddings`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${this.options.apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: this.options.model,
            input: inputs,
          }),
          signal: AbortSignal.timeout(30_000),
        },
      );

      if (!response.ok) {
        throw new Error(
          `OpenRouter embeddings request failed (${response.status})`,
        );
      }

      const body = (await response.json()) as OpenRouterEmbeddingResponse;

      if (!Array.isArray(body.data)) {
        throw new Error("OpenRouter returned an invalid embeddings response");
      }

      if (body.data.length !== inputs.length) {
        throw new Error("OpenRouter returned an incomplete embedding batch");
      }

      const batch = new Array<number[]>(inputs.length);
      for (const [position, item] of body.data.entries()) {
        const index = item.index === undefined ? position : item.index;
        if (
          typeof index !== "number" || !Number.isInteger(index) ||
          index < 0 || index >= inputs.length || batch[index] !== undefined
        ) {
          throw new Error("OpenRouter returned an invalid embedding index");
        }
        batch[index] = this.validateEmbedding(item.embedding);
      }

      embeddings.push(...batch);
    }

    return embeddings;
  }

  getDimensions(): number {
    if (this.dimensions === undefined) {
      throw new Error(
        "Embedding dimensions are unavailable before the first embedding response",
      );
    }

    return this.dimensions;
  }

  getModel(): string {
    return this.options.model;
  }

  private validateEmbedding(value: unknown): number[] {
    if (
      !Array.isArray(value) ||
      value.length === 0 ||
      !value.every((entry) => typeof entry === "number" && Number.isFinite(entry))
    ) {
      throw new Error("OpenRouter returned an invalid embedding vector");
    }

    if (this.dimensions === undefined) {
      this.dimensions = value.length;
    } else if (value.length !== this.dimensions) {
      throw new Error(
        `OpenRouter embedding dimension mismatch: expected ${this.dimensions}, received ${value.length}`,
      );
    }

    return value;
  }
}
