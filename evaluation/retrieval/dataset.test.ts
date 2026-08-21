import assert from "node:assert/strict";
import test from "node:test";

import { createRetrievalEvaluationDataset } from "./dataset";

test("optionally includes the Atlas semantic-scaling regression case", () => {
  const atlasDocumentId = "11111111-1111-4111-8111-111111111111";
  const dataset = createRetrievalEvaluationDataset({
    documentId: "22222222-2222-4222-8222-222222222222",
    atlasDocumentId,
  });
  const scaling = dataset.find(
    ({ id }) => id === "atlas-semantic-scaling",
  );

  assert.equal(scaling?.expectedDocumentId, atlasDocumentId);
  assert.deepEqual(scaling?.relevantChunks, [
    { chunkIndex: 18, relevance: 3 },
    { chunkIndex: 17, relevance: 1 },
  ]);
});
