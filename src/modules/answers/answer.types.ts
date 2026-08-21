export type AnswerSource = {
  citationIndex: number;
  documentId: string;
  chunkIndex: number;
  page?: number;
  excerpt: string;
};

export type AnswerResult = {
  answer: string;
  sources: AnswerSource[];
  retrieval: {
    resultCount: number;
    rerankingEnabled: boolean;
    mode: RetrievalMode;
  };
};
import type { RetrievalMode } from "@/modules/retrieval";
