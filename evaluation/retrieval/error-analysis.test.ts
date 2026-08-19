import assert from "node:assert/strict";
import test from "node:test";

import type { RetrievalEvaluationCase } from "./dataset";
import { analyzeRankingErrors, firstRelevantRank } from "./error-analysis";
import type { EvaluationCaseResult } from "./metrics";

function caseResult(
  id: string,
  chunkIndexes: number[],
  expectedChunkIndex = 2,
): EvaluationCaseResult {
  const evaluationCase: RetrievalEvaluationCase = {
    id,
    query: "query",
    expectedDocumentId: "document",
    expectedChunkIndexes: [expectedChunkIndex],
    category: "direct",
  };
  return {
    evaluationCase,
    latencyMs: 1,
    results: chunkIndexes.map((chunkIndex) => ({
      id: `${id}-${chunkIndex}`,
      documentId: "document",
      chunkIndex,
      content: "content",
      score: 0.5,
      vectorScore: 0.5,
    })),
  };
}

test("calculates one-based first relevant rank", () => {
  assert.equal(firstRelevantRank(caseResult("found", [1, 2])), 2);
  assert.equal(firstRelevantRank(caseResult("missing", [1, 3])), null);
});

test("summarizes improvements, regressions, and Hit@1 changes", () => {
  const vector = [
    caseResult("improved", [1, 2]),
    caseResult("worsened", [2, 1]),
    caseResult("unchanged", [1, 2]),
    caseResult("recovered", [1, 2]),
  ];
  const reranked = [
    caseResult("improved", [2, 1]),
    caseResult("worsened", [1, 2]),
    caseResult("unchanged", [1, 2]),
    caseResult("recovered", [2, 1]),
  ];

  const analysis = analyzeRankingErrors(vector, reranked);

  assert.deepEqual(analysis.summary, {
    improved: 2,
    unchanged: 1,
    worsened: 1,
    vectorHitAt1Lost: 1,
    vectorHitAt1Recovered: 2,
  });
  assert.equal(analysis.cases[0]?.vectorFirstRelevantRank, 2);
  assert.equal(analysis.cases[0]?.rerankedFirstRelevantRank, 1);
  assert.equal(analysis.cases[0]?.category, "direct");
});
