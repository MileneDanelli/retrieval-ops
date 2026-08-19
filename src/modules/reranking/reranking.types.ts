export type RerankDocument = {
  id: string;
  content: string;
};

export type RerankInput = {
  query: string;
  documents: RerankDocument[];
  topK: number;
};

export type RerankResult = {
  documentId: string;
  originalIndex: number;
  score: number;
};
