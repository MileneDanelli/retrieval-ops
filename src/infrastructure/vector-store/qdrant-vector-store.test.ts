import assert from "node:assert/strict";
import test from "node:test";
import type { QdrantClient } from "@qdrant/js-client-rest";

import { QdrantVectorStore } from "./qdrant-vector-store";
import type { VectorPoint } from "./vector-store";

type Client = ConstructorParameters<typeof QdrantVectorStore>[1];

const options = {
  url: "http://qdrant.test:6333",
  collectionName: "document_chunks",
};

const points: VectorPoint[] = [
  {
    id: "ca73e101-d983-8f0a-8a35-5270ea1ac80b",
    vector: [0.1, 0.2, 0.3],
    payload: {
      documentId: "document-id",
      chunkIndex: 0,
      content: "Chunk content",
    },
  },
];

function collectionInfo(size: number) {
  return {
    config: { params: { vectors: { size, distance: "Cosine" } } },
  } as Awaited<ReturnType<QdrantClient["getCollection"]>>;
}

test("creates a missing cosine collection with discovered dimensions", async () => {
  const calls: Array<{ collection: string; vectors: unknown }> = [];
  const client = {
    collectionExists: async () => ({ exists: false }),
    createCollection: async (collection: string, config: { vectors: unknown }) => {
      calls.push({ collection, vectors: config.vectors });
      return true;
    },
    getCollection: async () => collectionInfo(2048),
  } as unknown as Client;
  const store = new QdrantVectorStore(options, client);

  await store.ensureCollection(2048);

  assert.deepEqual(calls, [
    {
      collection: "document_chunks",
      vectors: { size: 2048, distance: "Cosine" },
    },
  ]);
});

test("rejects an existing collection with incompatible dimensions", async () => {
  let created = false;
  const client = {
    collectionExists: async () => ({ exists: true }),
    createCollection: async () => {
      created = true;
      return true;
    },
    getCollection: async () => collectionInfo(1536),
  } as unknown as Client;
  const store = new QdrantVectorStore(options, client);

  await assert.rejects(
    () => store.ensureCollection(2048),
    /dimension mismatch: expected 2048/,
  );
  assert.equal(created, false);
});

test("reindexing counts and deletes old points before one batch upsert", async () => {
  const operations: string[] = [];
  const client = {
    count: async () => {
      operations.push("count");
      return { count: 4 };
    },
    delete: async () => {
      operations.push("delete");
      return { operation_id: 1, status: "completed" };
    },
    upsert: async (
      _collection: string,
      input: { points: VectorPoint[] },
    ) => {
      operations.push(`upsert:${input.points.length}`);
      return { operation_id: 2, status: "completed" };
    },
  } as unknown as Client;
  const store = new QdrantVectorStore(options, client);

  const first = await store.replaceDocumentPoints("document-id", points);
  const second = await store.replaceDocumentPoints("document-id", points);

  assert.deepEqual(operations, [
    "count",
    "delete",
    "upsert:1",
    "count",
    "delete",
    "upsert:1",
  ]);
  assert.deepEqual(first, {
    collection: "document_chunks",
    deletedExistingPoints: 4,
  });
  assert.deepEqual(second, first);
});

test("propagates Qdrant upsert failures", async () => {
  const failure = new Error("Qdrant unavailable");
  const client = {
    count: async () => ({ count: 0 }),
    delete: async () => ({ operation_id: 1, status: "completed" }),
    upsert: async () => {
      throw failure;
    },
  } as unknown as Client;
  const store = new QdrantVectorStore(options, client);

  await assert.rejects(
    () => store.replaceDocumentPoints("document-id", points),
    failure,
  );
});

test("maps search scores and payload without returning vectors", async () => {
  let searchInput: unknown;
  const client = {
    getCollection: async () => collectionInfo(3),
    search: async (_collection: string, input: unknown) => {
      searchInput = input;

      return [
        {
          id: "ca73e101-d983-8f0a-8a35-5270ea1ac80b",
          version: 1,
          score: 0.87,
          payload: {
            documentId: "5ec81f28-8438-4bbb-9549-52a39cdd51b2",
            chunkIndex: 4,
            content: "Node.js experience",
            page: 2,
          },
        },
      ];
    },
  } as unknown as Client;
  const store = new QdrantVectorStore(options, client);

  const results = await store.search({
    vector: [1, 0, 0],
    limit: 5,
    documentId: "5ec81f28-8438-4bbb-9549-52a39cdd51b2",
  });

  assert.deepEqual(results, [
    {
      id: "ca73e101-d983-8f0a-8a35-5270ea1ac80b",
      score: 0.87,
      documentId: "5ec81f28-8438-4bbb-9549-52a39cdd51b2",
      chunkIndex: 4,
      content: "Node.js experience",
      page: 2,
    },
  ]);
  assert.deepEqual(searchInput, {
    vector: [1, 0, 0],
    limit: 5,
    with_payload: true,
    with_vector: false,
    filter: {
      must: [
        {
          key: "documentId",
          match: {
            value: "5ec81f28-8438-4bbb-9549-52a39cdd51b2",
          },
        },
      ],
    },
  });
});

test("returns an empty result set without a document filter", async () => {
  let searchInput: Record<string, unknown> | undefined;
  const client = {
    getCollection: async () => collectionInfo(3),
    search: async (_collection: string, input: Record<string, unknown>) => {
      searchInput = input;
      return [];
    },
  } as unknown as Client;
  const store = new QdrantVectorStore(options, client);

  assert.deepEqual(
    await store.search({ vector: [1, 0, 0], limit: 10 }),
    [],
  );
  assert.equal(searchInput?.filter, undefined);
});

test("propagates Qdrant search failures", async () => {
  const failure = new Error("Qdrant search unavailable");
  const client = {
    getCollection: async () => collectionInfo(3),
    search: async () => {
      throw failure;
    },
  } as unknown as Client;
  const store = new QdrantVectorStore(options, client);

  await assert.rejects(
    () => store.search({ vector: [1, 0, 0], limit: 5 }),
    failure,
  );
});
