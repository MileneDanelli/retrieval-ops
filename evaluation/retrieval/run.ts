import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import { z } from "zod";

import { createRetrievalService } from "../../src/modules/retrieval";

import { compareEvaluationResults } from "./comparison";
import {
  createRetrievalEvaluationDataset,
  type EvaluationCategory,
} from "./dataset";
import {
  calculateEvaluationMetrics,
  isExpectedMatch,
  type EvaluationCaseResult,
} from "./metrics";

const configSchema = z.object({
  documentId: z.uuid(),
  topK: z.coerce.number().int().min(5).max(100).default(10),
  writeResults: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),
});

function getConfig() {
  const parsed = configSchema.safeParse({
    documentId: process.env.RETRIEVAL_EVAL_DOCUMENT_ID,
    topK: process.env.RETRIEVAL_EVAL_TOP_K,
    writeResults: process.env.RETRIEVAL_EVAL_WRITE_RESULTS,
  });

  if (!parsed.success) {
    throw new Error(
      "Invalid retrieval evaluation configuration. Set RETRIEVAL_EVAL_DOCUMENT_ID to an indexed document UUID and RETRIEVAL_EVAL_TOP_K to an integer from 5 to 100.",
    );
  }

  return parsed.data;
}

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
    ? `Hit@1 ${percentage(metrics.hitAt1 ?? 0)}, Hit@3 ${percentage(metrics.hitAt3 ?? 0)}, MRR ${decimal(metrics.mrr ?? 0)}`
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
            ({ id, score, documentId, chunkIndex, page }) => ({
              id,
              score,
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
  const config = getConfig();
  const dataset = createRetrievalEvaluationDataset({
    documentId: config.documentId,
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
