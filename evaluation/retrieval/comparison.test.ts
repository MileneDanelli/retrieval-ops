import assert from "node:assert/strict";
import test from "node:test";

import { compareEvaluationResults } from "./comparison";
import type { RetrievalEvaluationCase } from "./dataset";
import type { EvaluationCaseResult } from "./metrics";

const evaluationCase: RetrievalEvaluationCase = {
  id: "case-1",
  query: "question",
  expectedDocumentId: "document",
  expectedChunkIndexes: [2],
  category: "direct",
};

function result(chunkIndex: number): EvaluationCaseResult {
  return {
    evaluationCase,
    latencyMs: 10,
    results: [
      {
        id: `point-${chunkIndex}`,
        documentId: "document",
        chunkIndex,
        content: "content",
        score: 0.5,
        vectorScore: 0.5,
      },
    ],
  };
}

test("compares metrics for the same labeled cases", () => {
  const comparison = compareEvaluationResults([result(1)], [result(2)]);

  assert.equal(comparison.vector.hitAt1, 0);
  assert.equal(comparison.reranked.hitAt1, 1);
  assert.ok(
    (comparison.reranked.ndcgAt3 ?? 0) >
      (comparison.vector.ndcgAt3 ?? 0),
  );
});

test("rejects comparisons using different datasets", () => {
  const changed = result(2);
  changed.evaluationCase = { ...evaluationCase, id: "different" };

  assert.throws(
    () => compareEvaluationResults([result(1)], [changed]),
    /same ordered dataset/,
  );
});
