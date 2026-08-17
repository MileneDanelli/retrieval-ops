import { QdrantClient } from "@qdrant/js-client-rest";

import type { VectorPoint, VectorStore } from "./vector-store";

export type QdrantVectorStoreOptions = {
  url: string;
  apiKey?: string;
  collectionName: string;
};

export class QdrantVectorStore implements VectorStore {
  private readonly client: QdrantClient;
  private ensuredDimensions?: number;

  constructor(private readonly options: QdrantVectorStoreOptions) {
    this.client = new QdrantClient({
      url: options.url,
      apiKey: options.apiKey,
    });
  }

  async ensureCollection(dimensions: number): Promise<void> {
    if (this.ensuredDimensions === dimensions) {
      return;
    }

    const { exists } = await this.client.collectionExists(
      this.options.collectionName,
    );

    if (!exists) {
      await this.client.createCollection(this.options.collectionName, {
        vectors: {
          size: dimensions,
          distance: "Cosine",
        },
      });
    }

    const collection = await this.client.getCollection(
      this.options.collectionName,
    );
    const vectors = collection.config.params.vectors;

    if (!vectors || !("size" in vectors) || vectors.size !== dimensions) {
      throw new Error(
        `Qdrant collection dimension mismatch: expected ${dimensions}`,
      );
    }

    this.ensuredDimensions = dimensions;
  }

  async replaceDocumentPoints(
    documentId: string,
    points: VectorPoint[],
  ): Promise<void> {
    await this.client.delete(this.options.collectionName, {
      wait: true,
      filter: {
        must: [
          {
            key: "documentId",
            match: { value: documentId },
          },
        ],
      },
    });

    if (points.length === 0) {
      return;
    }

    await this.client.upsert(this.options.collectionName, {
      wait: true,
      points,
    });
  }
}
