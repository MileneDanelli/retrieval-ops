import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { RetrievalResult } from "../../src/modules/retrieval";

import type { RetrievalEvaluationCase } from "./dataset";
import {
  calculateEvaluationMetrics,
  discountedCumulativeGain,
  hitAtK,
  idealDiscountedCumulativeGain,
  meanReciprocalRank,
  normalizedDiscountedCumulativeGain,
  percentile,
  relevanceForChunk,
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

const gradedCase: RetrievalEvaluationCase = {
  id: "graded",
  query: "graded query",
  expectedDocumentId: "doc-1",
  relevantChunks: [
    { chunkIndex: 1, relevance: 3 },
    { chunkIndex: 2, relevance: 2 },
    { chunkIndex: 3, relevance: 1 },
  ],
  category: "direct",
};

describe("graded relevance metrics", () => {
  it("looks up graded relevance and treats relevance above zero as binary relevant", () => {
    const relevant = retrievalResult("doc-1", 2);
    assert.equal(relevanceForChunk(gradedCase, relevant), 2);
    assert.equal(relevanceForChunk(gradedCase, retrievalResult("doc-1", 9)), 0);
    assert.equal(hitAtK(caseResult(gradedCase, [relevant]), 1), 1);
    assert.equal(reciprocalRank(caseResult(gradedCase, [relevant])), 1);
  });

  it("calculates DCG and ideal DCG with exponential gains", () => {
    const expected = 7 + 3 / Math.log2(3) + 1 / Math.log2(4);
    assert.ok(Math.abs(discountedCumulativeGain([3, 2, 1], 3) - expected) < 1e-12);
    assert.ok(Math.abs(idealDiscountedCumulativeGain(gradedCase, 3) - expected) < 1e-12);
  });

  it("gives a perfect ordering nDCG@3 and nDCG@5 of one", () => {
    const result = caseResult(gradedCase, [
      retrievalResult("doc-1", 1),
      retrievalResult("doc-1", 2),
      retrievalResult("doc-1", 3),
    ]);
    assert.equal(normalizedDiscountedCumulativeGain(result, 3), 1);
    assert.equal(normalizedDiscountedCumulativeGain(result, 5), 1);
  });

  it("scores reversed relevance below one", () => {
    const result = caseResult(gradedCase, [
      retrievalResult("doc-1", 3),
      retrievalResult("doc-1", 2),
      retrievalResult("doc-1", 1),
    ]);
    assert.ok((normalizedDiscountedCumulativeGain(result, 3) ?? 1) < 1);
  });

  it("scores missing judged chunks as zero", () => {
    const result = caseResult(gradedCase, [retrievalResult("doc-1", 9)]);
    assert.equal(normalizedDiscountedCumulativeGain(result, 5), 0);
  });

  it("returns null when there are no chunk-level relevance judgments", () => {
    const documentOnly: RetrievalEvaluationCase = {
      id: "document-only",
      query: "query",
      expectedDocumentId: "doc-1",
      category: "ambiguous",
    };
    assert.equal(
      normalizedDiscountedCumulativeGain(
        caseResult(documentOnly, [retrievalResult("doc-1", 1)]),
        5,
      ),
      null,
    );
  });

  it("treats equal relevance orderings equally", () => {
    const equalCase: RetrievalEvaluationCase = {
      ...gradedCase,
      relevantChunks: [
        { chunkIndex: 1, relevance: 2 },
        { chunkIndex: 2, relevance: 2 },
      ],
    };
    const result = caseResult(equalCase, [
      retrievalResult("doc-1", 2),
      retrievalResult("doc-1", 1),
    ]);
    assert.equal(normalizedDiscountedCumulativeGain(result, 3), 1);
  });
});
