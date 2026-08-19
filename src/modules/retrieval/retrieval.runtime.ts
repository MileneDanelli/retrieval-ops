import { OpenRouterEmbeddingProvider } from "@/infrastructure/embeddings";
import { OpenRouterReranker } from "@/infrastructure/reranking";
import { QdrantVectorStore } from "@/infrastructure/vector-store";
import { EmbeddingsService } from "@/modules/embeddings";
import { RerankingService } from "@/modules/reranking";
import { getEmbeddingConfig } from "@/shared/config/embeddings";
import { getQdrantConfig } from "@/shared/config/qdrant";
import { getRetrievalTopK } from "@/shared/config/retrieval";
import { getRerankingConfig } from "@/shared/config/reranking";

import { RetrievalService } from "./retrieval.service";

import type { RetrievalLogger } from "./retrieval.service";

export function createRetrievalService(
  logger: RetrievalLogger = console,
  options: { rerankingEnabled?: boolean } = {},
): RetrievalService {
  const embeddings = new EmbeddingsService(
    new OpenRouterEmbeddingProvider(getEmbeddingConfig()),
  );
  const vectorStore = new QdrantVectorStore(getQdrantConfig());
  const reranking = getRerankingConfig(options.rerankingEnabled);
  const rerankingService = reranking.enabled
    ? new RerankingService(
        new OpenRouterReranker({
          apiKey: reranking.apiKey,
          baseUrl: reranking.baseUrl,
          model: reranking.model,
        }),
      )
    : undefined;

  return new RetrievalService(
    embeddings,
    vectorStore,
    reranking.enabled ? reranking.topK : getRetrievalTopK(),
    logger,
    {
      rerankingEnabled: reranking.enabled,
      candidateK: reranking.candidateK,
      ...(rerankingService ? { rerankingService } : {}),
    },
  );
}

export const retrievalService = createRetrievalService();
