export type VectorPointPayload = {
  documentId: string;
  chunkIndex: number;
  content: string;
  page?: number;
};

export type VectorPoint = {
  id: string;
  vector: number[];
  payload: VectorPointPayload;
};

export type VectorIndexResult = {
  collection: string;
  deletedExistingPoints: number;
};

export type VectorSearchInput = {
  vector: number[];
  limit: number;
  documentId?: string;
};

export type VectorSearchResult = {
  id: string;
  score: number;
  documentId: string;
  chunkIndex: number;
  content: string;
  page?: number;
};

export interface VectorStore {
  ensureCollection(dimensions: number): Promise<void>;
  replaceDocumentPoints(
    documentId: string,
    points: VectorPoint[],
  ): Promise<VectorIndexResult>;
  search(input: VectorSearchInput): Promise<VectorSearchResult[]>;
}
