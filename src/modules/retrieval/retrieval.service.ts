import type { VectorStore } from "@/infrastructure/vector-store";
import type { EmbeddingsService } from "@/modules/embeddings";
import type { RerankingService } from "@/modules/reranking";
import { writeStructuredLog } from "@/shared/utils";

import {
  retrievalSearchInputSchema,
  type RetrievalSearchInput,
} from "./retrieval.dto";
import type {
  RetrievalExecution,
  RetrievalMode,
  RetrievalResult,
} from "./retrieval.types";

export type RetrievalLogger = Pick<Console, "info" | "error">;

export type RetrievalServiceOptions = {
  rerankingEnabled?: boolean;
  candidateK?: number;
  rerankingService?: RerankingService;
};

export class RetrievalService {
  constructor(
    private readonly embeddings: EmbeddingsService,
    private readonly vectorStore: VectorStore,
    private readonly defaultTopK: number,
    private readonly logger: RetrievalLogger = console,
    private readonly options: RetrievalServiceOptions = {},
  ) {
    if (!Number.isInteger(defaultTopK) || defaultTopK <= 0) {
      throw new Error("defaultTopK must be a positive integer");
    }
    if (
      options.candidateK !== undefined &&
      (!Number.isInteger(options.candidateK) || options.candidateK <= 0)
    ) {
      throw new Error("candidateK must be a positive integer");
    }
    if (options.rerankingEnabled && !options.rerankingService) {
      throw new Error("rerankingService is required when reranking is enabled");
    }
  }

  async search(input: RetrievalSearchInput): Promise<RetrievalResult[]> {
    return (await this.searchWithMetadata(input)).results;
  }

  async searchWithMetadata(
    input: RetrievalSearchInput,
  ): Promise<RetrievalExecution> {
    const validated = retrievalSearchInputSchema.parse(input);
    const query = validated.query.trim();
    const topK = validated.topK ?? this.defaultTopK;
    const rerankingEnabled = this.options.rerankingEnabled ?? false;
    const candidateK = rerankingEnabled
      ? Math.max(this.options.candidateK ?? topK, topK)
      : topK;
    const totalStartedAt = performance.now();
    const embeddingStartedAt = performance.now();
    const vector = await this.embeddings.embed(query);
    const embeddingDurationMs = Math.round(
      performance.now() - embeddingStartedAt,
    );
    const dimensions = this.embeddings.getDimensions();

    if (vector.length !== dimensions) {
      throw new Error(
        `Query embedding dimension mismatch: expected ${dimensions}, received ${vector.length}`,
      );
    }

    const searchStartedAt = performance.now();
    const vectorResults = await this.vectorStore.search({
      vector,
      limit: candidateK,
      ...(validated.documentId
        ? { documentId: validated.documentId }
        : {}),
    });
    const searchDurationMs = Math.round(
      performance.now() - searchStartedAt,
    );
    let rerankingDurationMs = 0;
    let results: RetrievalResult[];
    let mode: RetrievalMode = "vector";

    if (rerankingEnabled && vectorResults.length > 0) {
      const rerankingStartedAt = performance.now();
      try {
        const reranked = await this.options.rerankingService!.rerank({
          query,
          documents: vectorResults.map(({ id, content }) => ({ id, content })),
          topK,
        });
        results = reranked.map(({ originalIndex, score: rerankerScore }) => {
          const candidate = vectorResults[originalIndex]!;
          return {
            ...candidate,
            vectorScore: candidate.score,
            rerankerScore,
          };
        });
        mode = "reranked";
      } catch {
        writeStructuredLog(this.logger, "error", {
          event: "retrieval.reranking_failed",
          candidateCount: vectorResults.length,
          topK,
          fallbackMode: "vector_fallback",
        });
        results = vectorResults.slice(0, topK).map((candidate) => ({
          ...candidate,
          vectorScore: candidate.score,
        }));
        mode = "vector_fallback";
      } finally {
        rerankingDurationMs = Math.round(
          performance.now() - rerankingStartedAt,
        );
      }
    } else {
      results = vectorResults.slice(0, topK).map((candidate) => ({
        ...candidate,
        vectorScore: candidate.score,
      }));
    }

    writeStructuredLog(this.logger, "info", {
      event: "retrieval.completed",
      queryLength: query.length,
      topK,
      documentFilter: validated.documentId ?? null,
      candidateCount: vectorResults.length,
      rerankedCount: results.filter(
        ({ rerankerScore }) => rerankerScore !== undefined,
      ).length,
      rerankingEnabled,
      retrievalMode: mode,
      rerankingDurationMs,
      resultCount: results.length,
      embeddingDurationMs,
      searchDurationMs,
      totalRetrievalDurationMs: Math.round(
        performance.now() - totalStartedAt,
      ),
    });

    return {
      results,
      metadata: { mode, rerankingEnabled },
    };
  }
}
