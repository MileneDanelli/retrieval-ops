import { OpenRouterEmbeddingProvider } from "@/infrastructure/embeddings";
import { QdrantVectorStore } from "@/infrastructure/vector-store";
import { EmbeddingsService } from "@/modules/embeddings";
import { getEmbeddingConfig } from "@/shared/config/embeddings";
import { getQdrantConfig } from "@/shared/config/qdrant";
import { getRetrievalTopK } from "@/shared/config/retrieval";

import { RetrievalService } from "./retrieval.service";

const embeddings = new EmbeddingsService(
  new OpenRouterEmbeddingProvider(getEmbeddingConfig()),
);
const vectorStore = new QdrantVectorStore(getQdrantConfig());

export const retrievalService = new RetrievalService(
  embeddings,
  vectorStore,
  getRetrievalTopK(),
);
