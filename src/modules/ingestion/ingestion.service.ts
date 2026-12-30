import type { FileStorage } from "@/infrastructure/storage";
import type { VectorStore } from "@/infrastructure/vector-store";
import type { EmbeddingsService } from "@/modules/embeddings";

import type { TextChunker } from "./chunking";
import type { TextExtractorRegistry } from "./extractors";
import { describeFailure, type IngestionStage } from "./failure";
import { normalizeText } from "./text-normalizer";
import { mapChunksToVectorPoints } from "./vector-mapper";

type IngestionDocument = {
  id: string;
  mimeType: string;
  storageKey: string;
};

export type IngestionMetrics = {
  documentId: string;
  mimeType: string;
  extractedCharacterCount: number;
  chunkCount: number;
  averageChunkSize: number;
  embeddingModel: string;
  embeddingDimensions: number;
  collection: string;
  deletedExistingPoints: number;
  indexingDurationMs: number;
  totalIngestionDurationMs: number;
};

export interface IngestionDocumentService {
  getDocumentById(id: string): Promise<IngestionDocument>;
  markDocumentProcessing(id: string): Promise<unknown>;
  markDocumentIndexed(id: string): Promise<unknown>;
  markDocumentFailed(id: string, reason: string): Promise<unknown>;
}

export class DocumentIngestionService {
  constructor(
    private readonly documents: IngestionDocumentService,
    private readonly storage: FileStorage,
    private readonly extractors: TextExtractorRegistry,
    private readonly chunker: TextChunker,
    private readonly embeddings: EmbeddingsService,
    private readonly vectorStore: VectorStore,
  ) {}

  async ingest(documentId: string, finalAttempt = true): Promise<IngestionMetrics> {
    let stage: IngestionStage = "metadata";
    const ingestionStartedAt = performance.now();

    try {
      const document = await this.documents.getDocumentById(documentId);
      await this.documents.markDocumentProcessing(documentId);

      stage = "storage";
      const file = await this.storage.read(document.storageKey);
      stage = "extraction";
      const extractor = this.extractors.get(document.mimeType);
      const extractedText = await extractor.extract(file);
      const normalizedText = normalizeText(extractedText);

      if (!normalizedText) {
        throw new Error("The document contains no extractable text");
      }

      stage = "chunking";
      const chunks = this.chunker.chunk(normalizedText);

      if (chunks.length === 0) {
        throw new Error("The document produced no text chunks");
      }

      stage = "embeddings";
      const vectors = await this.embeddings.embedMany(
        chunks.map((chunk) => chunk.content),
      );
      const dimensions = this.embeddings.getDimensions();
      const points = mapChunksToVectorPoints(document.id, chunks, vectors);
      const indexingStartedAt = performance.now();

      stage = "indexing";
      await this.vectorStore.ensureCollection(dimensions);
      const indexResult = await this.vectorStore.replaceDocumentPoints(
        document.id,
        points,
      );

      const indexingDurationMs = Math.round(
        performance.now() - indexingStartedAt,
      );

      stage = "metadata";
      await this.documents.markDocumentIndexed(documentId);

      const metrics: IngestionMetrics = {
        documentId: document.id,
        mimeType: document.mimeType,
        extractedCharacterCount: normalizedText.length,
        chunkCount: chunks.length,
        averageChunkSize: Math.round(
          chunks.reduce((total, chunk) => total + chunk.content.length, 0) /
            chunks.length,
        ),
        embeddingModel: this.embeddings.getModel(),
        embeddingDimensions: dimensions,
        collection: indexResult.collection,
        deletedExistingPoints: indexResult.deletedExistingPoints,
        indexingDurationMs,
        totalIngestionDurationMs: Math.round(
          performance.now() - ingestionStartedAt,
        ),
      };

      return metrics;
    } catch (error) {
      // A retry is still processing. Only publish a terminal failure once retries end.
      if (!finalAttempt) throw error;
      try {
        await this.documents.markDocumentFailed(documentId, describeFailure(stage, error));
      } catch (statusError) {
        console.error(
          `Could not mark document ${documentId} as failed`,
          statusError,
        );
      }

      throw error;
    }
  }
}
