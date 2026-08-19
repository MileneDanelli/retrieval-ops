import {
  calculateEvaluationMetrics,
  type EvaluationCaseResult,
  type EvaluationMetrics,
} from "./metrics";

export type EvaluationComparison = {
  vector: EvaluationMetrics;
  reranked: EvaluationMetrics;
};

export function compareEvaluationResults(
  vectorResults: EvaluationCaseResult[],
  rerankedResults: EvaluationCaseResult[],
): EvaluationComparison {
  const vectorIds = vectorResults.map(({ evaluationCase }) => evaluationCase.id);
  const rerankedIds = rerankedResults.map(
    ({ evaluationCase }) => evaluationCase.id,
  );
  if (
    vectorIds.length !== rerankedIds.length ||
    vectorIds.some((id, index) => id !== rerankedIds[index])
  ) {
    throw new Error(
      "Vector and reranked evaluations must use the same ordered dataset",
    );
  }

  return {
    vector: calculateEvaluationMetrics(vectorResults),
    reranked: calculateEvaluationMetrics(rerankedResults),
  };
}
