export type DocumentStatus =
  | "PENDING"
  | "PROCESSING"
  | "INDEXED"
  | "FAILED";

export type DocumentRecord = {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  storageKey: string;
  status: DocumentStatus;
  failureReason?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type RetrievalMode = "vector" | "reranked" | "vector_fallback";

export type AnswerSource = {
  citationIndex: number;
  documentId: string;
  chunkIndex: number;
  page?: number;
  excerpt: string;
};

export type RetrievalMetadata = {
  resultCount: number;
  rerankingEnabled: boolean;
  mode: RetrievalMode;
};

export type AnswerResponse = {
  answer: string;
  sources: AnswerSource[];
  retrieval: RetrievalMetadata;
};
