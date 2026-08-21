import { z } from "zod";

const booleanEnvironmentValue = z
  .enum(["true", "false"])
  .default("false")
  .transform((value) => value === "true");

const configSchema = z.object({
  documentId: z.uuid(),
  atlasDocumentId: z.uuid().optional(),
  topK: z.coerce.number().int().min(5).max(100).default(10),
  writeResults: booleanEnvironmentValue,
  errorAnalysis: booleanEnvironmentValue,
  contentPreviews: booleanEnvironmentValue,
  reviewMode: booleanEnvironmentValue,
});

export type RetrievalEvaluationConfig = z.infer<typeof configSchema> & {
  errorAnalysis: boolean;
  contentPreviews: boolean;
  reviewMode: boolean;
};

export function parseEvaluationConfig(
  environment: Readonly<Record<string, string | undefined>>,
): RetrievalEvaluationConfig {
  const parsed = configSchema.safeParse({
    documentId: environment.RETRIEVAL_EVAL_DOCUMENT_ID,
    atlasDocumentId: environment.RETRIEVAL_EVAL_ATLAS_DOCUMENT_ID,
    topK: environment.RETRIEVAL_EVAL_TOP_K,
    writeResults: environment.RETRIEVAL_EVAL_WRITE_RESULTS,
    errorAnalysis: environment.RETRIEVAL_EVAL_ERROR_ANALYSIS,
    contentPreviews: environment.RETRIEVAL_EVAL_CONTENT_PREVIEWS,
    reviewMode: environment.RETRIEVAL_EVAL_REVIEW,
  });

  if (!parsed.success) {
    throw new Error(
      "Invalid retrieval evaluation configuration. Set RETRIEVAL_EVAL_DOCUMENT_ID to an indexed document UUID, RETRIEVAL_EVAL_TOP_K to an integer from 5 to 100, and boolean flags explicitly to true or false.",
    );
  }

  return {
    ...parsed.data,
    errorAnalysis: parsed.data.errorAnalysis || parsed.data.contentPreviews,
  };
}
