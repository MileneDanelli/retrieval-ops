import { QdrantClient } from "@qdrant/js-client-rest";

import type {
  VectorIndexResult,
  VectorPoint,
  VectorSearchInput,
  VectorSearchResult,
  VectorStore,
} from "./vector-store";

type QdrantClientContract = Pick<
  QdrantClient,
  | "collectionExists"
  | "count"
  | "createCollection"
  | "delete"
  | "getCollection"
  | "search"
  | "upsert"
>;

export type QdrantVectorStoreOptions = {
  url: string;
  apiKey?: string;
  collectionName: string;
};

export class QdrantVectorStore implements VectorStore {
  private readonly client: QdrantClientContract;
  private ensuredDimensions?: number;

  constructor(
    private readonly options: QdrantVectorStoreOptions,
    client?: QdrantClientContract,
  ) {
    this.client =
      client ??
      new QdrantClient({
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

  async removeDocumentPoints(documentId: string): Promise<void> {
    const { exists } = await this.client.collectionExists(this.options.collectionName);
    if (!exists) return;
    await this.client.delete(this.options.collectionName, {
      wait: true,
      filter: { must: [{ key: "documentId", match: { value: documentId } }] },
    });
  }

  async replaceDocumentPoints(
    documentId: string,
    points: VectorPoint[],
  ): Promise<VectorIndexResult> {
    const filter = {
      must: [
        {
          key: "documentId",
          match: { value: documentId },
        },
      ],
    };
    const { count: deletedExistingPoints } = await this.client.count(
      this.options.collectionName,
      { exact: true, filter },
    );

    await this.client.delete(this.options.collectionName, {
      wait: true,
      filter,
    });

    if (points.length > 0) {
      await this.client.upsert(this.options.collectionName, {
        wait: true,
        points,
      });
    }

    return {
      collection: this.options.collectionName,
      deletedExistingPoints,
    };
  }

  async search(input: VectorSearchInput): Promise<VectorSearchResult[]> {
    if (
      input.vector.length === 0 ||
      !input.vector.every((value) => Number.isFinite(value))
    ) {
      throw new Error("Search vector must contain finite numeric values");
    }

    if (!Number.isInteger(input.limit) || input.limit <= 0) {
      throw new Error("Search limit must be a positive integer");
    }

    await this.validateCollectionDimensions(input.vector.length);

    const results = await this.client.search(this.options.collectionName, {
      vector: input.vector,
      limit: input.limit,
      with_payload: true,
      with_vector: false,
      ...(input.documentId
        ? {
            filter: {
              must: [
                {
                  key: "documentId",
                  match: { value: input.documentId },
                },
              ],
            },
          }
        : {}),
    });

    return results.map((result) => {
      const payload = result.payload;

      if (
        !payload ||
        typeof payload.documentId !== "string" ||
        !Number.isInteger(payload.chunkIndex) ||
        typeof payload.content !== "string" ||
        (payload.page !== undefined && !Number.isInteger(payload.page))
      ) {
        throw new Error(`Invalid Qdrant payload for point ${result.id}`);
      }

      return {
        id: String(result.id),
        score: result.score,
        documentId: payload.documentId,
        chunkIndex: payload.chunkIndex as number,
        content: payload.content,
        ...(payload.page === undefined ? {} : { page: payload.page as number }),
      };
    });
  }

  private async validateCollectionDimensions(
    dimensions: number,
  ): Promise<void> {
    const collection = await this.client.getCollection(
      this.options.collectionName,
    );
    const vectors = collection.config.params.vectors;

    if (!vectors || !("size" in vectors) || vectors.size !== dimensions) {
      throw new Error(
        `Qdrant collection dimension mismatch: expected ${dimensions}`,
      );
    }
  }
}
