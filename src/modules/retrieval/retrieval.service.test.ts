import assert from "node:assert/strict";
import test from "node:test";

import type {
  VectorIndexResult,
  VectorSearchInput,
  VectorSearchResult,
  VectorStore,
} from "@/infrastructure/vector-store";
import {
  EmbeddingsService,
  type EmbeddingProvider,
} from "@/modules/embeddings";

import { RetrievalService } from "./retrieval.service";

class FakeEmbeddingProvider implements EmbeddingProvider {
  constructor(private readonly failure?: Error) {}

  async embed() {
    if (this.failure) {
      throw this.failure;
    }

    return [1, 0, 0];
  }

  async embedMany(texts: string[]) {
    if (this.failure) {
      throw this.failure;
    }

    return texts.map(() => [1, 0, 0]);
  }

  getDimensions() {
    return 3;
  }

  getModel() {
    return "test-model";
  }
}

class FakeVectorStore implements VectorStore {
  searchInput?: VectorSearchInput;

  constructor(
    private readonly results: VectorSearchResult[] = [],
    private readonly failure?: Error,
  ) {}

  async ensureCollection() {}

  async replaceDocumentPoints(): Promise<VectorIndexResult> {
    return { collection: "test", deletedExistingPoints: 0 };
  }

  async search(input: VectorSearchInput) {
    this.searchInput = input;

    if (this.failure) {
      throw this.failure;
    }

    return this.results;
  }
}

const silentLogger = { info() {} };

function createService(
  vectorStore = new FakeVectorStore(),
  provider = new FakeEmbeddingProvider(),
  defaultTopK = 10,
) {
  return {
    service: new RetrievalService(
      new EmbeddingsService(provider),
      vectorStore,
      defaultTopK,
      silentLogger,
    ),
    vectorStore,
  };
}

test("rejects invalid queries and topK values", async () => {
  const { service } = createService();

  await assert.rejects(
    () => service.search({ query: "" }),
    /Too small/,
  );
  await assert.rejects(
    () => service.search({ query: "valid", topK: 0 }),
    /Too small/,
  );
});

test("uses the configured topK and allows a request override", async () => {
  const first = createService();
  await first.service.search({ query: "Node.js experience" });
  assert.equal(first.vectorStore.searchInput?.limit, 10);

  const second = createService();
  await second.service.search({ query: "Node.js experience", topK: 3 });
  assert.equal(second.vectorStore.searchInput?.limit, 3);
});

test("passes documentId filters and preserves scores", async () => {
  const result: VectorSearchResult = {
    id: "point-id",
    score: 0.84,
    documentId: "5ec81f28-8438-4bbb-9549-52a39cdd51b2",
    chunkIndex: 4,
    content: "Node.js experience",
  };
  const { service, vectorStore } = createService(
    new FakeVectorStore([result]),
  );

  const results = await service.search({
    query: "Node.js experience",
    documentId: "5ec81f28-8438-4bbb-9549-52a39cdd51b2",
  });

  assert.equal(vectorStore.searchInput?.documentId, result.documentId);
  assert.equal(results[0]?.score, 0.84);
});

test("returns an empty result set", async () => {
  const { service } = createService();

  assert.deepEqual(await service.search({ query: "Nothing relevant" }), []);
});

test("propagates embedding provider failures without searching", async () => {
  const failure = new Error("Embedding provider unavailable");
  const vectorStore = new FakeVectorStore();
  const { service } = createService(
    vectorStore,
    new FakeEmbeddingProvider(failure),
  );

  await assert.rejects(() => service.search({ query: "Question" }), failure);
  assert.equal(vectorStore.searchInput, undefined);
});

test("propagates vector-store failures", async () => {
  const failure = new Error("Qdrant unavailable");
  const { service } = createService(
    new FakeVectorStore([], failure),
  );

  await assert.rejects(() => service.search({ query: "Question" }), failure);
});
