import type { EmbeddingProvider } from "./embedding-provider";

export class EmbeddingsService {
  constructor(private readonly provider: EmbeddingProvider) {}

  async embed(text: string): Promise<number[]> {
    const embedding = await this.provider.embed(text);

    if (!embedding) {
      throw new Error("The embedding provider returned no embedding");
    }

    this.validate([embedding], 1);
    return embedding;
  }

  async embedMany(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) {
      return [];
    }

    const embeddings = await this.provider.embedMany(texts);

    this.validate(embeddings, texts.length);
    return embeddings;
  }

  private validate(embeddings: number[][], expected: number) {
    if (embeddings.length !== expected) {
      throw new Error(
        `Embedding count mismatch: expected ${expected}, received ${embeddings.length}`,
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
  }

  getDimensions(): number {
    return this.provider.getDimensions();
  }

  getModel(): string {
    return this.provider.getModel();
  }
}
