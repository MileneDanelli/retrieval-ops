import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import { createRetrievalService } from "../../src/modules/retrieval";

import { compareEvaluationResults } from "./comparison";
import { parseEvaluationConfig } from "./config";
import {
  createRetrievalEvaluationDataset,
  type EvaluationCategory,
} from "./dataset";
import { analyzeRankingErrors, type ErrorAnalysisCase } from "./error-analysis";
import {
  calculateEvaluationMetrics,
  isExpectedMatch,
  isRelevantCase,
  relevanceForChunk,
  type EvaluationCaseResult,
} from "./metrics";

function percentage(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

function decimal(value: number): string {
  return value.toFixed(3);
}

function categoryLine(
  category: EvaluationCategory,
  metrics: ReturnType<typeof calculateEvaluationMetrics>["categories"][EvaluationCategory],
): string {
  const relevance = metrics.relevantCases
    ? `Hit@1 ${percentage(metrics.hitAt1 ?? 0)}, MRR ${decimal(metrics.mrr ?? 0)}, nDCG@3 ${metrics.ndcgAt3 === null ? "n/a" : decimal(metrics.ndcgAt3)}, nDCG@5 ${metrics.ndcgAt5 === null ? "n/a" : decimal(metrics.ndcgAt5)}`
    : `top-1 avg ${decimal(metrics.averageTop1Score)}`;
  return `${category.padEnd(12)} ${metrics.cases} cases, ${relevance}`;
}

async function writeMachineReadableResults(
  topK: number,
  vectorResults: EvaluationCaseResult[],
  rerankedResults: EvaluationCaseResult[],
): Promise<string> {
  const outputDirectory = path.resolve("evaluation/results");
  const outputPath = path.join(outputDirectory, "retrieval.json");
  await mkdir(outputDirectory, { recursive: true });
  await writeFile(
    outputPath,
    `${JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        topK,
        comparison: compareEvaluationResults(vectorResults, rerankedResults),
        vectorCases: serializeCaseResults(vectorResults),
        rerankedCases: serializeCaseResults(rerankedResults),
      },
      null,
      2,
    )}\n`,
    "utf8",
  );
  return outputPath;
}

function serializeCaseResults(caseResults: EvaluationCaseResult[]) {
  return caseResults.map(({ evaluationCase, results, latencyMs }) => ({
          ...evaluationCase,
          latencyMs,
          firstRelevantRank:
            results.findIndex((result) =>
              isExpectedMatch(evaluationCase, result),
            ) + 1 || null,
          topResultScore: results[0]?.score ?? null,
          topKScores: results.map(({ score }) => score),
          results: results.map(
            ({ id, score, vectorScore, rerankerScore, documentId, chunkIndex, page }, index) => ({
              rank: index + 1,
              id,
              score,
              vectorScore,
              ...(rerankerScore === undefined ? {} : { rerankerScore }),
              documentId,
              chunkIndex,
              ...(page === undefined ? {} : { page }),
            }),
          ),
        }));
}

function comparisonRow(
  label: string,
  vector: string,
  reranked: string,
): string {
  return `${label.padEnd(24)}${vector.padStart(12)}${reranked.padStart(14)}`;
}

function preview(content: string): string {
  const normalized = content.replace(/\s+/g, " ").trim();
  return normalized.length <= 200
    ? normalized
    : `${normalized.slice(0, 197)}...`;
}

function printErrorCase(
  item: ErrorAnalysisCase,
  includeContentPreviews: boolean,
): void {
  console.log(`\nCase: ${item.queryId}`);
  console.log(`Category: ${item.category}`);
  console.log(`Classification: ${item.change.toUpperCase()}`);
  console.log(`Expected chunks: [${item.expectedChunkIndexes.join(", ")}]`);
  console.log(
    `\nVector first relevant rank: ${item.vectorFirstRelevantRank ?? "not found"}`,
  );
  console.log(
    `Reranked first relevant rank: ${item.rerankedFirstRelevantRank ?? "not found"}`,
  );
  console.log(
    `nDCG@5: vector=${item.vectorNdcgAt5 === null ? "n/a" : decimal(item.vectorNdcgAt5)} reranked=${item.rerankedNdcgAt5 === null ? "n/a" : decimal(item.rerankedNdcgAt5)}`,
  );
  if (item.vectorHitAt1Lost) console.log("VECTOR_HIT1_LOST");
  if (item.vectorHitAt1Recovered) console.log("VECTOR_HIT1_RECOVERED");
  console.log("Vector top 5:");
  for (const [index, result] of item.vectorTop5.entries()) {
    console.log(
      `#${index + 1} chunk ${result.chunkIndex} relevance=${relevanceForChunkFromAnalysis(item, result)} vectorScore=${decimal(result.vectorScore)}`,
    );
    if (includeContentPreviews) console.log(`   "${preview(result.content)}"`);
  }
  console.log("\nReranked top 5:");
  for (const [index, result] of item.rerankedTop5.entries()) {
    console.log(
      `#${index + 1} chunk ${result.chunkIndex} relevance=${relevanceForChunkFromAnalysis(item, result)} vectorScore=${decimal(result.vectorScore)} rerankerScore=${result.rerankerScore === undefined ? "n/a" : decimal(result.rerankerScore)}`,
    );
    if (includeContentPreviews) console.log(`   "${preview(result.content)}"`);
  }
}

function relevanceForChunkFromAnalysis(
  item: ErrorAnalysisCase,
  result: { chunkIndex: number },
): number {
  return item.relevanceJudgments.find(
    ({ chunkIndex }) => chunkIndex === result.chunkIndex,
  )?.relevance ?? 0;
}

function printReviewMode(
  vectorResults: EvaluationCaseResult[],
  rerankedResults: EvaluationCaseResult[],
): void {
  const rerankedById = new Map(
    rerankedResults.map((result) => [result.evaluationCase.id, result]),
  );
  console.log("\nGround-truth Review\n");
  for (const vector of vectorResults.filter(({ evaluationCase }) =>
    isRelevantCase(evaluationCase),
  )) {
    const reranked = rerankedById.get(vector.evaluationCase.id);
    if (!reranked) continue;
    const candidates = new Map(
      [...vector.results, ...reranked.results].map((result) => [
        result.chunkIndex,
        result,
      ]),
    );
    console.log(`Case: ${vector.evaluationCase.id}`);
    console.log(`Query: ${vector.evaluationCase.query}`);
    console.log("Candidate chunks:");
    for (const result of [...candidates.values()].toSorted(
      (left, right) => left.chunkIndex - right.chunkIndex,
    )) {
      const vectorIndex = vector.results.findIndex(
        ({ chunkIndex }) => chunkIndex === result.chunkIndex,
      );
      const rerankedIndex = reranked.results.findIndex(
        ({ chunkIndex }) => chunkIndex === result.chunkIndex,
      );
      console.log(
        `chunkIndex=${result.chunkIndex} relevance=${relevanceForChunk(vector.evaluationCase, result)} vectorRank=${vectorIndex < 0 ? "not found" : vectorIndex + 1} rerankedRank=${rerankedIndex < 0 ? "not found" : rerankedIndex + 1}`,
      );
      console.log(`  "${preview(result.content)}"`);
    }
    console.log("");
  }
}

async function evaluate(
  service: ReturnType<typeof createRetrievalService>,
  dataset: ReturnType<typeof createRetrievalEvaluationDataset>,
  topK: number,
): Promise<EvaluationCaseResult[]> {
  const caseResults: EvaluationCaseResult[] = [];
  for (const evaluationCase of dataset) {
    const startedAt = performance.now();
    const results = await service.search({ query: evaluationCase.query, topK });
    caseResults.push({
      evaluationCase,
      results,
      latencyMs: performance.now() - startedAt,
    });
  }
  return caseResults;
}

async function main(): Promise<void> {
  const config = parseEvaluationConfig(process.env);
  const dataset = createRetrievalEvaluationDataset({
    documentId: config.documentId,
    ...(config.atlasDocumentId
      ? { atlasDocumentId: config.atlasDocumentId }
      : {}),
  });
  const quietLogger = { info: () => undefined, error: () => undefined };
  const vectorResults = await evaluate(
    createRetrievalService(quietLogger, { rerankingEnabled: false }),
    dataset,
    config.topK,
  );
  const rerankedResults = await evaluate(
    createRetrievalService(quietLogger, { rerankingEnabled: true }),
    dataset,
    config.topK,
  );
  const comparison = compareEvaluationResults(vectorResults, rerankedResults);
  const { vector, reranked } = comparison;

  console.log("\nRetrieval Evaluation\n");
  console.log(`Cases: ${vector.cases} (${vector.relevantCases} relevant)\n`);
  console.log(comparisonRow("", "Vector", "Reranked"));
  console.log(comparisonRow("Hit@1", percentage(vector.hitAt1), percentage(reranked.hitAt1)));
  console.log(comparisonRow("Hit@3", percentage(vector.hitAt3), percentage(reranked.hitAt3)));
  console.log(comparisonRow("Hit@5", percentage(vector.hitAt5), percentage(reranked.hitAt5)));
  console.log(comparisonRow("MRR", decimal(vector.mrr), decimal(reranked.mrr)));
  console.log(comparisonRow("nDCG@3", vector.ndcgAt3 === null ? "n/a" : decimal(vector.ndcgAt3), reranked.ndcgAt3 === null ? "n/a" : decimal(reranked.ndcgAt3)));
  console.log(comparisonRow("nDCG@5", vector.ndcgAt5 === null ? "n/a" : decimal(vector.ndcgAt5), reranked.ndcgAt5 === null ? "n/a" : decimal(reranked.ndcgAt5)));
  console.log(comparisonRow("Relevant top-1 score", decimal(vector.relevantTop1AverageScore), decimal(reranked.relevantTop1AverageScore)));
  console.log(comparisonRow("Irrelevant top-1 score", decimal(vector.irrelevantTop1AverageScore), decimal(reranked.irrelevantTop1AverageScore)));
  console.log(comparisonRow("Relevant reranker score", "n/a", reranked.relevantTop1AverageRerankerScore === null ? "n/a" : decimal(reranked.relevantTop1AverageRerankerScore)));
  console.log(comparisonRow("Irrelevant reranker score", "n/a", reranked.irrelevantTop1AverageRerankerScore === null ? "n/a" : decimal(reranked.irrelevantTop1AverageRerankerScore)));
  console.log(comparisonRow("Mean latency", `${Math.round(vector.meanLatencyMs)}ms`, `${Math.round(reranked.meanLatencyMs)}ms`));
  console.log(comparisonRow("p95 latency", `${Math.round(vector.p95LatencyMs)}ms`, `${Math.round(reranked.p95LatencyMs)}ms`));

  console.log("\nReranked category breakdown:");
  for (const [category, categoryMetrics] of Object.entries(reranked.categories)) {
    console.log(categoryLine(category as EvaluationCategory, categoryMetrics));
  }

  console.log("\nIrrelevant-query scores:");
  for (const item of rerankedResults.filter(
    ({ evaluationCase }) => evaluationCase.category === "irrelevant",
  )) {
    console.log(
      `${item.evaluationCase.id}: [${item.results.map(({ score }) => decimal(score)).join(", ")}]`,
    );
  }

  if (config.errorAnalysis) {
    const analysis = analyzeRankingErrors(vectorResults, rerankedResults);
    console.log("\nReranking Error Analysis");

    for (const item of analysis.cases.filter(
      ({ change }) => change !== "unchanged",
    )) {
      printErrorCase(item, config.contentPreviews);
    }

    console.log("\nError Analysis Summary\n");
    console.log(`Improved: ${analysis.summary.improved}`);
    console.log(`Unchanged: ${analysis.summary.unchanged}`);
    console.log(`Worsened: ${analysis.summary.worsened}`);
    console.log(`Vector Hit@1 lost: ${analysis.summary.vectorHitAt1Lost}`);
    console.log(
      `Vector Hit@1 recovered: ${analysis.summary.vectorHitAt1Recovered}`,
    );
  }

  if (config.reviewMode) {
    printReviewMode(vectorResults, rerankedResults);
  }

  if (config.writeResults) {
    console.log(
      `\nDetailed results: ${await writeMachineReadableResults(config.topK, vectorResults, rerankedResults)}`,
    );
  }
}

main().catch((error: unknown) => {
  console.error("Retrieval evaluation failed", error);
  process.exitCode = 1;
});
