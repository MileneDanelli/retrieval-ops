import type { EmbeddingProvider } from "./embedding-provider";

export class EmbeddingsService {
  constructor(private readonly provider: EmbeddingProvider) {}

  async embed(text: string): Promise<number[]> {
    const [embedding] = await this.embedMany([text]);

    if (!embedding) {
      throw new Error("The embedding provider returned no embedding");
    }

    return embedding;
  }

  async embedMany(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) {
      return [];
    }

    const embeddings = await this.provider.embedMany(texts);

    if (embeddings.length !== texts.length) {
      throw new Error(
        `Embedding count mismatch: expected ${texts.length}, received ${embeddings.length}`,
      );
    }

    const dimensions = this.getDimensions();

    embeddings.forEach((embedding, index) => {
      if (embedding.length !== dimensions) {
        throw new Error(
          `Embedding dimension mismatch at index ${index}: expected ${dimensions}, received ${embedding.length}`,
        );
      }
    });

    return embeddings;
  }

  getDimensions(): number {
    return this.provider.getDimensions();
  }

  getModel(): string {
    return this.provider.getModel();
  }
}
