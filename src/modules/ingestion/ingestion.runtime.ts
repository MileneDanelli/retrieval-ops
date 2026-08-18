import { OpenRouterEmbeddingProvider } from "@/infrastructure/embeddings";
import { localFileStorage } from "@/infrastructure/storage";
import { QdrantVectorStore } from "@/infrastructure/vector-store";
import { documentsService } from "@/modules/documents/documents.service";
import { EmbeddingsService } from "@/modules/embeddings";
import { chunkOverlap, chunkSize } from "@/shared/config";
import { getEmbeddingConfig } from "@/shared/config/embeddings";
import { getQdrantConfig } from "@/shared/config/qdrant";

import { RecursiveTextChunker } from "./chunking";
import { textExtractorRegistry } from "./extractors";
import { DocumentIngestionService } from "./ingestion.service";

const embeddingConfig = getEmbeddingConfig();
const embeddingsService = new EmbeddingsService(
  new OpenRouterEmbeddingProvider(embeddingConfig),
);
const vectorStore = new QdrantVectorStore(getQdrantConfig());

export const documentIngestionService = new DocumentIngestionService(
  documentsService,
  localFileStorage,
  textExtractorRegistry,
  new RecursiveTextChunker({ chunkSize, chunkOverlap }),
  embeddingsService,
  vectorStore,
);
