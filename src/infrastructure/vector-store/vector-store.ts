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

export interface VectorStore {
  ensureCollection(dimensions: number): Promise<void>;
  replaceDocumentPoints(
    documentId: string,
    points: VectorPoint[],
  ): Promise<void>;
}
