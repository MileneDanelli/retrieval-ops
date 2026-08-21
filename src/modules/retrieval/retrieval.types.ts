export type RetrievalResult = {
  id: string;
  /** @deprecated Use vectorScore. Retained for API compatibility. */
  score: number;
  vectorScore: number;
  rerankerScore?: number;
  documentId: string;
  chunkIndex: number;
  content: string;
  page?: number;
};

export type RetrievalMode = "vector" | "reranked" | "vector_fallback";

export type RetrievalExecution = {
  results: RetrievalResult[];
  metadata: {
    mode: RetrievalMode;
    rerankingEnabled: boolean;
  };
};
