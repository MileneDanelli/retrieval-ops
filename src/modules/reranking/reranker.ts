import type { RerankInput, RerankResult } from "./reranking.types";

export interface Reranker {
  rerank(input: RerankInput): Promise<RerankResult[]>;
  getModel(): string;
}
