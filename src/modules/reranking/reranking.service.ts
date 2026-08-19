import type { Reranker } from "./reranker";
import type { RerankInput, RerankResult } from "./reranking.types";

export class RerankingService {
  constructor(private readonly provider: Reranker) {}

  async rerank(input: RerankInput): Promise<RerankResult[]> {
    if (!input.query.trim()) throw new Error("Rerank query must not be empty");
    if (!Number.isInteger(input.topK) || input.topK <= 0) {
      throw new Error("Rerank topK must be a positive integer");
    }
    if (input.documents.length === 0) return [];

    const results = await this.provider.rerank({
      ...input,
      topK: Math.min(input.topK, input.documents.length),
    });
    const seen = new Set<number>();

    for (const result of results) {
      const document = input.documents[result.originalIndex];
      if (!document || document.id !== result.documentId) {
        throw new Error("Reranker returned an invalid document mapping");
      }
      if (seen.has(result.originalIndex)) {
        throw new Error("Reranker returned a duplicate document mapping");
      }
      if (!Number.isFinite(result.score)) {
        throw new Error("Reranker returned an invalid score");
      }
      seen.add(result.originalIndex);
    }

    return results.slice(0, input.topK);
  }

  getModel(): string {
    return this.provider.getModel();
  }
}
