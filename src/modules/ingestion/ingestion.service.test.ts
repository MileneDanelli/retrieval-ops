import assert from "node:assert/strict";
import test from "node:test";

import type { FileStorage } from "@/infrastructure/storage";
import type {
  VectorPoint,
  VectorStore,
} from "@/infrastructure/vector-store";
import {
  EmbeddingsService,
  type EmbeddingProvider,
} from "@/modules/embeddings";

import { RecursiveTextChunker } from "./chunking";
import {
  PlainTextExtractor,
  TextExtractorRegistry,
  UnsupportedDocumentMimeTypeError,
} from "./extractors";
import {
  DocumentIngestionService,
  type IngestionDocumentService,
} from "./ingestion.service";

class MemoryStorage implements FileStorage {
  constructor(private readonly content: Uint8Array) {}

  async store() {
    return { storageKey: "documents/test.txt" };
  }

  async read() {
    return this.content;
  }

  async remove() {}
}

class MemoryDocuments implements IngestionDocumentService {
  readonly statuses: string[] = [];

  constructor(private readonly mimeType: string) {}

  async getDocumentById(id: string) {
    return {
      id,
      mimeType: this.mimeType,
      storageKey: "documents/test.txt",
    };
  }

  async markDocumentProcessing() {
    this.statuses.push("PROCESSING");
  }

  async markDocumentIndexed() {
    this.statuses.push("INDEXED");
  }

  async markDocumentFailed() {
    this.statuses.push("FAILED");
  }
}

class FakeEmbeddingProvider implements EmbeddingProvider {
  async embed() {
    return [1, 0, 0];
  }

  async embedMany(texts: string[]) {
    return texts.map(() => [1, 0, 0]);
  }

  getDimensions() {
    return 3;
  }

  getModel() {
    return "test-model";
  }
}

class MemoryVectorStore implements VectorStore {
  points: VectorPoint[] = [];

  constructor(private readonly failure?: Error) {}

  async ensureCollection(dimensions: number) {
    assert.equal(dimensions, 3);
  }

  async replaceDocumentPoints(
    documentId: string,
    points: VectorPoint[],
  ) {
    assert.ok(documentId);

    if (this.failure) {
      throw this.failure;
    }

    this.points = points;

    return {
      collection: "test_collection",
      deletedExistingPoints: 0,
    };
  }

  async search() {
    return [];
  }
}

function createService(
  content: string,
  mimeType: string,
  vectorStore = new MemoryVectorStore(),
) {
  const documents = new MemoryDocuments(mimeType);
  const service = new DocumentIngestionService(
    documents,
    new MemoryStorage(new TextEncoder().encode(content)),
    new TextExtractorRegistry([new PlainTextExtractor()]),
    new RecursiveTextChunker({ chunkSize: 20, chunkOverlap: 5 }),
    new EmbeddingsService(new FakeEmbeddingProvider()),
    vectorStore,
  );

  return { documents, service, vectorStore };
}

test("rejects empty extracted text and marks the document failed", async () => {
  const { documents, service } = createService(" \n\n ", "text/plain");

  await assert.rejects(() => service.ingest("document-id"), /no extractable/);
  assert.deepEqual(documents.statuses, ["PROCESSING", "FAILED"]);
});

test("rejects unsupported MIME types and marks the document failed", async () => {
  const { documents, service } = createService("content", "image/png");

  await assert.rejects(
    () => service.ingest("document-id"),
    UnsupportedDocumentMimeTypeError,
  );
  assert.deepEqual(documents.statuses, ["PROCESSING", "FAILED"]);
});

test("returns ingestion metrics and marks valid text indexed", async () => {
  const { documents, service, vectorStore } = createService(
    "First paragraph.\n\nSecond paragraph.",
    "text/markdown",
  );

  const metrics = await service.ingest("document-id");

  assert.equal(metrics.documentId, "document-id");
  assert.equal(metrics.mimeType, "text/markdown");
  assert.ok(metrics.chunkCount > 0);
  assert.equal(metrics.embeddingModel, "test-model");
  assert.equal(metrics.embeddingDimensions, 3);
  assert.equal(metrics.collection, "test_collection");
  assert.equal(metrics.deletedExistingPoints, 0);
  assert.equal(vectorStore.points.length, metrics.chunkCount);
  assert.deepEqual(documents.statuses, ["PROCESSING", "INDEXED"]);
});

test("propagates vector indexing failure and marks the document failed", async () => {
  const failure = new Error("Qdrant unavailable");
  const { documents, service } = createService(
    "Valid document content.",
    "text/plain",
    new MemoryVectorStore(failure),
  );

  await assert.rejects(() => service.ingest("document-id"), failure);
  assert.deepEqual(documents.statuses, ["PROCESSING", "FAILED"]);
});

test("does not publish FAILED while the queue will retry ingestion", async () => {
  const { documents, service } = createService(" ", "text/plain");
  await assert.rejects(service.ingest("doc", false), /no extractable/);
  assert.deepEqual(documents.statuses, ["PROCESSING"]);
  await assert.rejects(service.ingest("doc", true), /no extractable/);
  assert.deepEqual(documents.statuses, ["PROCESSING", "PROCESSING", "FAILED"]);
});
