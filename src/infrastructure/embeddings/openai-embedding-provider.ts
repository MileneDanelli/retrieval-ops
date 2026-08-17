import OpenAI from "openai";

import type { EmbeddingProvider } from "@/modules/embeddings";

export type OpenAIEmbeddingProviderOptions = {
  apiKey: string;
  model: string;
  dimensions: number;
  batchSize: number;
};

export class OpenAIEmbeddingProvider implements EmbeddingProvider {
  private readonly client: OpenAI;

  constructor(private readonly options: OpenAIEmbeddingProviderOptions) {
    this.client = new OpenAI({ apiKey: options.apiKey });
  }

  async embed(text: string): Promise<number[]> {
    const [embedding] = await this.embedMany([text]);

    if (!embedding) {
      throw new Error("OpenAI returned no embedding");
    }

    return embedding;
  }

  async embedMany(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) {
      return [];
    }

    const embeddings: number[][] = [];

    for (let start = 0; start < texts.length; start += this.options.batchSize) {
      const response = await this.client.embeddings.create({
        model: this.options.model,
        dimensions: this.options.dimensions,
        input: texts.slice(start, start + this.options.batchSize),
        encoding_format: "float",
      });

      embeddings.push(
        ...response.data
          .toSorted((left, right) => left.index - right.index)
          .map((item) => item.embedding),
      );
    }

    return embeddings;
  }

  getDimensions(): number {
    return this.options.dimensions;
  }

  getModel(): string {
    return this.options.model;
  }
}
