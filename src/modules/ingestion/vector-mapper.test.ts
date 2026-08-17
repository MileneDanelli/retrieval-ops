import assert from "node:assert/strict";
import test from "node:test";

import { mapChunksToVectorPoints } from "./vector-mapper";

const chunks = [
  { content: "First", index: 0 },
  { content: "Second", index: 1, metadata: { page: 2 } },
];
const embeddings = [
  [0.1, 0.2],
  [0.3, 0.4],
];

test("maps chunks to vectors with the required payload", () => {
  const points = mapChunksToVectorPoints(
    "5ec81f28-8438-4bbb-9549-52a39cdd51b2",
    chunks,
    embeddings,
  );

  assert.deepEqual(points[1]?.payload, {
    documentId: "5ec81f28-8438-4bbb-9549-52a39cdd51b2",
    chunkIndex: 1,
    content: "Second",
    page: 2,
  });
  assert.deepEqual(points[1]?.vector, [0.3, 0.4]);
});

test("produces stable IDs when the same document is reindexed", () => {
  const first = mapChunksToVectorPoints("document-id", chunks, embeddings);
  const second = mapChunksToVectorPoints("document-id", chunks, embeddings);

  assert.deepEqual(
    first.map((point) => point.id),
    second.map((point) => point.id),
  );
  assert.notEqual(first[0]?.id, first[1]?.id);
});

test("rejects mismatched chunks and embeddings", () => {
  assert.throws(
    () => mapChunksToVectorPoints("document-id", chunks, [[0.1, 0.2]]),
    /Cannot map/,
  );
});
