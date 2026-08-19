import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { RetrievalResult } from "../../src/modules/retrieval";

import type { RetrievalEvaluationCase } from "./dataset";
import {
  calculateEvaluationMetrics,
  hitAtK,
  meanReciprocalRank,
  percentile,
  reciprocalRank,
  type EvaluationCaseResult,
} from "./metrics";

const relevantCase: RetrievalEvaluationCase = {
  id: "relevant",
  query: "query",
  expectedDocumentId: "doc-1",
  expectedChunkIndexes: [7, 9],
  category: "direct",
};

function retrievalResult(
  documentId: string,
  chunkIndex: number,
  score = 0.5,
): RetrievalResult {
  return { id: `${documentId}-${chunkIndex}`, documentId, chunkIndex, score, vectorScore: score, content: "content" };
}

function caseResult(
  evaluationCase: RetrievalEvaluationCase,
  results: RetrievalResult[],
  latencyMs = 10,
): EvaluationCaseResult {
  return { evaluationCase, results, latencyMs };
}

describe("retrieval evaluation metrics", () => {
  it("calculates Hit@K from the first K results", () => {
    const result = caseResult(relevantCase, [
      retrievalResult("doc-2", 1),
      retrievalResult("doc-1", 7),
    ]);

    assert.equal(hitAtK(result, 1), 0);
    assert.equal(hitAtK(result, 3), 1);
  });

  it("calculates reciprocal rank and MRR using the first expected chunk", () => {
    const rankTwo = caseResult(relevantCase, [
      retrievalResult("doc-1", 2),
      retrievalResult("doc-1", 9),
    ]);
    const rankOne = caseResult(relevantCase, [retrievalResult("doc-1", 7)]);

    assert.equal(reciprocalRank(rankTwo), 0.5);
    assert.equal(meanReciprocalRank([rankTwo, rankOne]), 0.75);
  });

  it("uses nearest-rank latency percentiles", () => {
    assert.equal(percentile([40, 10, 20, 30, 50], 0.95), 50);
    assert.equal(percentile([], 0.95), 0);
  });

  it("excludes cases with no expected result from relevance metrics", () => {
    const irrelevantCase: RetrievalEvaluationCase = {
      id: "irrelevant",
      query: "unrelated",
      category: "irrelevant",
    };
    const metrics = calculateEvaluationMetrics([
      caseResult(relevantCase, [retrievalResult("doc-1", 7, 0.8)]),
      caseResult(irrelevantCase, [retrievalResult("doc-2", 1, 0.1)]),
    ]);

    assert.equal(metrics.relevantCases, 1);
    assert.equal(metrics.hitAt1, 1);
    assert.equal(metrics.mrr, 1);
    assert.equal(metrics.relevantTop1AverageScore, 0.8);
    assert.equal(metrics.irrelevantTop1AverageScore, 0.1);
    assert.equal(metrics.relevantTop1AverageRerankerScore, null);
    assert.equal(metrics.categories.irrelevant.mrr, null);
  });
});
