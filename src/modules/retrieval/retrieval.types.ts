export type RetrievalResult = {
  id: string;
  score: number;
  documentId: string;
  chunkIndex: number;
  content: string;
  page?: number;
};
