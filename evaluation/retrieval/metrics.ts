import type { RetrievalResult } from "../../src/modules/retrieval";

import type {
  EvaluationCategory,
  RetrievalEvaluationCase,
} from "./dataset";

export interface EvaluationCaseResult {
  evaluationCase: RetrievalEvaluationCase;
  results: RetrievalResult[];
  latencyMs: number;
}

export interface CategoryMetrics {
  cases: number;
  relevantCases: number;
  hitAt1: number | null;
  hitAt3: number | null;
  hitAt5: number | null;
  mrr: number | null;
  averageTop1Score: number;
}

export interface EvaluationMetrics {
  cases: number;
  relevantCases: number;
  hitAt1: number;
  hitAt3: number;
  hitAt5: number;
  mrr: number;
  relevantTop1AverageScore: number;
  irrelevantTop1AverageScore: number;
  relevantTop1AverageRerankerScore: number | null;
  irrelevantTop1AverageRerankerScore: number | null;
  meanLatencyMs: number;
  p95LatencyMs: number;
  categories: Record<EvaluationCategory, CategoryMetrics>;
}

export function isRelevantCase(
  evaluationCase: RetrievalEvaluationCase,
): boolean {
  return Boolean(
    evaluationCase.expectedDocumentId ||
      evaluationCase.expectedChunkIndexes?.length,
  );
}

export function isExpectedMatch(
  evaluationCase: RetrievalEvaluationCase,
  result: RetrievalResult,
): boolean {
  if (!isRelevantCase(evaluationCase)) {
    return false;
  }

  if (
    evaluationCase.expectedDocumentId &&
    result.documentId !== evaluationCase.expectedDocumentId
  ) {
    return false;
  }

  const expectedChunks = evaluationCase.expectedChunkIndexes;
  return !expectedChunks?.length || expectedChunks.includes(result.chunkIndex);
}

export function reciprocalRank(result: EvaluationCaseResult): number {
  const rank = result.results.findIndex((candidate) =>
    isExpectedMatch(result.evaluationCase, candidate),
  );
  return rank === -1 ? 0 : 1 / (rank + 1);
}

export function hitAtK(result: EvaluationCaseResult, k: number): number {
  if (!Number.isInteger(k) || k <= 0) {
    throw new Error("k must be a positive integer");
  }

  return result.results
    .slice(0, k)
    .some((candidate) => isExpectedMatch(result.evaluationCase, candidate))
    ? 1
    : 0;
}

export function meanReciprocalRank(results: EvaluationCaseResult[]): number {
  const relevant = results.filter(({ evaluationCase }) =>
    isRelevantCase(evaluationCase),
  );
  return average(relevant.map(reciprocalRank));
}

export function percentile(values: number[], percentileValue: number): number {
  if (values.length === 0) return 0;
  if (percentileValue < 0 || percentileValue > 1) {
    throw new Error("percentile must be between 0 and 1");
  }

  const sorted = [...values].sort((left, right) => left - right);
  const index = Math.max(0, Math.ceil(percentileValue * sorted.length) - 1);
  return sorted[index];
}

function average(values: number[]): number {
  return values.length === 0
    ? 0
    : values.reduce((sum, value) => sum + value, 0) / values.length;
}

function top1Score(result: EvaluationCaseResult): number {
  return result.results[0]?.score ?? 0;
}

function averageRerankerScore(
  results: EvaluationCaseResult[],
): number | null {
  const scores = results.flatMap(({ results: matches }) => {
    const score = matches[0]?.rerankerScore;
    return score === undefined ? [] : [score];
  });
  return scores.length ? average(scores) : null;
}

function summarizeCategory(
  results: EvaluationCaseResult[],
): CategoryMetrics {
  const relevant = results.filter(({ evaluationCase }) =>
    isRelevantCase(evaluationCase),
  );

  return {
    cases: results.length,
    relevantCases: relevant.length,
    hitAt1: relevant.length ? average(relevant.map((item) => hitAtK(item, 1))) : null,
    hitAt3: relevant.length ? average(relevant.map((item) => hitAtK(item, 3))) : null,
    hitAt5: relevant.length ? average(relevant.map((item) => hitAtK(item, 5))) : null,
    mrr: relevant.length ? meanReciprocalRank(relevant) : null,
    averageTop1Score: average(results.map(top1Score)),
  };
}

export function calculateEvaluationMetrics(
  results: EvaluationCaseResult[],
): EvaluationMetrics {
  const relevant = results.filter(({ evaluationCase }) =>
    isRelevantCase(evaluationCase),
  );
  const irrelevant = results.filter(
    ({ evaluationCase }) => !isRelevantCase(evaluationCase),
  );
  const categories: EvaluationCategory[] = [
    "direct",
    "paraphrase",
    "multilingual",
    "irrelevant",
    "ambiguous",
  ];

  return {
    cases: results.length,
    relevantCases: relevant.length,
    hitAt1: average(relevant.map((item) => hitAtK(item, 1))),
    hitAt3: average(relevant.map((item) => hitAtK(item, 3))),
    hitAt5: average(relevant.map((item) => hitAtK(item, 5))),
    mrr: meanReciprocalRank(results),
    relevantTop1AverageScore: average(relevant.map(top1Score)),
    irrelevantTop1AverageScore: average(irrelevant.map(top1Score)),
    relevantTop1AverageRerankerScore: averageRerankerScore(relevant),
    irrelevantTop1AverageRerankerScore: averageRerankerScore(irrelevant),
    meanLatencyMs: average(results.map(({ latencyMs }) => latencyMs)),
    p95LatencyMs: percentile(
      results.map(({ latencyMs }) => latencyMs),
      0.95,
    ),
    categories: Object.fromEntries(
      categories.map((category) => [
        category,
        summarizeCategory(
          results.filter(
            ({ evaluationCase }) => evaluationCase.category === category,
          ),
        ),
      ]),
    ) as Record<EvaluationCategory, CategoryMetrics>,
  };
}
