import type { RetrievalResult } from "../../src/modules/retrieval";

import type { EvaluationCategory } from "./dataset";
import { isExpectedMatch, isRelevantCase, type EvaluationCaseResult } from "./metrics";

export type RankChange = "improved" | "unchanged" | "worsened";

export type ErrorAnalysisCase = {
  queryId: string;
  category: EvaluationCategory;
  expectedChunkIndexes: number[];
  vectorFirstRelevantRank: number | null;
  rerankedFirstRelevantRank: number | null;
  change: RankChange;
  vectorHitAt1Lost: boolean;
  vectorHitAt1Recovered: boolean;
  vectorTop5: RetrievalResult[];
  rerankedTop5: RetrievalResult[];
};

export type ErrorAnalysis = {
  cases: ErrorAnalysisCase[];
  summary: {
    improved: number;
    unchanged: number;
    worsened: number;
    vectorHitAt1Lost: number;
    vectorHitAt1Recovered: number;
  };
};

export function firstRelevantRank(result: EvaluationCaseResult): number | null {
  const index = result.results.findIndex((candidate) =>
    isExpectedMatch(result.evaluationCase, candidate),
  );
  return index === -1 ? null : index + 1;
}

function classifyRankChange(
  vectorRank: number | null,
  rerankedRank: number | null,
): RankChange {
  if (vectorRank === rerankedRank) return "unchanged";
  if (rerankedRank === null) return "worsened";
  if (vectorRank === null) return "improved";
  return rerankedRank < vectorRank ? "improved" : "worsened";
}

export function analyzeRankingErrors(
  vectorResults: EvaluationCaseResult[],
  rerankedResults: EvaluationCaseResult[],
): ErrorAnalysis {
  const rerankedById = new Map(
    rerankedResults.map((result) => [result.evaluationCase.id, result]),
  );
  const cases: ErrorAnalysisCase[] = [];

  for (const vectorResult of vectorResults) {
    if (!isRelevantCase(vectorResult.evaluationCase)) continue;
    const rerankedResult = rerankedById.get(vectorResult.evaluationCase.id);
    if (!rerankedResult) {
      throw new Error(
        `Missing reranked evaluation case: ${vectorResult.evaluationCase.id}`,
      );
    }

    const vectorRank = firstRelevantRank(vectorResult);
    const rerankedRank = firstRelevantRank(rerankedResult);
    const change = classifyRankChange(vectorRank, rerankedRank);
    cases.push({
      queryId: vectorResult.evaluationCase.id,
      category: vectorResult.evaluationCase.category,
      expectedChunkIndexes:
        vectorResult.evaluationCase.expectedChunkIndexes ?? [],
      vectorFirstRelevantRank: vectorRank,
      rerankedFirstRelevantRank: rerankedRank,
      change,
      vectorHitAt1Lost: vectorRank === 1 && rerankedRank !== 1,
      vectorHitAt1Recovered: vectorRank !== 1 && rerankedRank === 1,
      vectorTop5: vectorResult.results.slice(0, 5),
      rerankedTop5: rerankedResult.results.slice(0, 5),
    });
  }

  return {
    cases,
    summary: {
      improved: cases.filter(({ change }) => change === "improved").length,
      unchanged: cases.filter(({ change }) => change === "unchanged").length,
      worsened: cases.filter(({ change }) => change === "worsened").length,
      vectorHitAt1Lost: cases.filter(({ vectorHitAt1Lost }) => vectorHitAt1Lost)
        .length,
      vectorHitAt1Recovered: cases.filter(
        ({ vectorHitAt1Recovered }) => vectorHitAt1Recovered,
      ).length,
    },
  };
}
