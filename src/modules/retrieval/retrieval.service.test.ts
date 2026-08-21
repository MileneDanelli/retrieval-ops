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
import {
  RerankingService,
  type Reranker,
  type RerankInput,
} from "@/modules/reranking";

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

const loggedErrors: unknown[][] = [];
const silentLogger = {
  info() {},
  error(...arguments_: unknown[]) {
    loggedErrors.push(arguments_);
  },
};

class FakeReranker implements Reranker {
  constructor(
    private readonly order: number[] = [],
    private readonly failure?: Error,
  ) {}

  async rerank(input: RerankInput) {
    if (this.failure) throw this.failure;
    return this.order.slice(0, input.topK).map((originalIndex, rank) => ({
      documentId: input.documents[originalIndex]!.id,
      originalIndex,
      score: 0.9 - rank * 0.1,
    }));
  }

  getModel() {
    return "test-reranker";
  }
}

function createService(
  vectorStore = new FakeVectorStore(),
  provider = new FakeEmbeddingProvider(),
  defaultTopK = 10,
  options: ConstructorParameters<typeof RetrievalService>[4] = {},
) {
  return {
    service: new RetrievalService(
      new EmbeddingsService(provider),
      vectorStore,
      defaultTopK,
      silentLogger,
      options,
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
  assert.equal(results[0]?.vectorScore, 0.84);
  assert.equal(results[0]?.rerankerScore, undefined);
});

test("reports vector mode when reranking is disabled", async () => {
  const { service } = createService();

  const execution = await service.searchWithMetadata({ query: "question" });

  assert.equal(execution.metadata.mode, "vector");
  assert.equal(execution.metadata.rerankingEnabled, false);
});

test("reranks a larger candidate set while preserving both scores", async () => {
  const candidates = [
    { id: "first", score: 0.8, documentId: "doc", chunkIndex: 1, content: "first" },
    { id: "second", score: 0.7, documentId: "doc", chunkIndex: 2, content: "second" },
    { id: "third", score: 0.6, documentId: "doc", chunkIndex: 3, content: "third" },
  ];
  const vectorStore = new FakeVectorStore(candidates);
  const { service } = createService(vectorStore, undefined, 2, {
    rerankingEnabled: true,
    candidateK: 3,
    rerankingService: new RerankingService(new FakeReranker([2, 0, 1])),
  });

  const results = await service.search({ query: "question" });

  assert.equal(vectorStore.searchInput?.limit, 3);
  assert.deepEqual(results.map(({ id }) => id), ["third", "first"]);
  assert.equal(results[0]?.score, 0.6);
  assert.equal(results[0]?.vectorScore, 0.6);
  assert.equal(results[0]?.rerankerScore, 0.9);
});

test("reports reranked mode when reranking succeeds", async () => {
  const candidates = [
    {
      id: "first",
      score: 0.8,
      documentId: "doc",
      chunkIndex: 1,
      content: "first",
    },
  ];
  const { service } = createService(
    new FakeVectorStore(candidates),
    undefined,
    1,
    {
      rerankingEnabled: true,
      candidateK: 1,
      rerankingService: new RerankingService(new FakeReranker([0])),
    },
  );

  const execution = await service.searchWithMetadata({ query: "question" });

  assert.equal(execution.metadata.mode, "reranked");
  assert.equal(execution.metadata.rerankingEnabled, true);
});

test("falls back to vector ordering and logs reranker failures", async () => {
  loggedErrors.length = 0;
  const failure = new Error("Reranker unavailable");
  const candidates = [
    { id: "first", score: 0.8, documentId: "doc", chunkIndex: 1, content: "first" },
    { id: "second", score: 0.7, documentId: "doc", chunkIndex: 2, content: "second" },
  ];
  const { service } = createService(new FakeVectorStore(candidates), undefined, 1, {
    rerankingEnabled: true,
    candidateK: 2,
    rerankingService: new RerankingService(
      new FakeReranker([], failure),
    ),
  });

  const results = await service.search({ query: "question" });

  assert.deepEqual(results.map(({ id }) => id), ["first"]);
  assert.equal(results[0]?.rerankerScore, undefined);
  assert.equal(loggedErrors.length, 1);
});

test("reports vector_fallback mode when reranking fails", async () => {
  const candidates = [
    {
      id: "first",
      score: 0.8,
      documentId: "doc",
      chunkIndex: 1,
      content: "first",
    },
  ];
  const { service } = createService(
    new FakeVectorStore(candidates),
    undefined,
    1,
    {
      rerankingEnabled: true,
      candidateK: 1,
      rerankingService: new RerankingService(
        new FakeReranker([], new Error("unavailable")),
      ),
    },
  );

  const execution = await service.searchWithMetadata({ query: "question" });

  assert.equal(execution.metadata.mode, "vector_fallback");
  assert.equal(execution.metadata.rerankingEnabled, true);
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
