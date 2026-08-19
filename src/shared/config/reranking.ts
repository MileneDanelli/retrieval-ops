export type RerankingConfig = {
  enabled: boolean;
  apiKey: string;
  baseUrl: string;
  model: string;
  candidateK: number;
  topK: number;
};

function positiveInteger(name: string, value: string, maximum = 100): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0 || parsed > maximum) {
    throw new Error(`${name} must be an integer between 1 and ${maximum}`);
  }
  return parsed;
}

export function getRerankingConfig(
  enabledOverride?: boolean,
): RerankingConfig {
  const enabled =
    enabledOverride ?? process.env.RERANK_ENABLED === "true";
  const apiKey = process.env.OPENROUTER_API_KEY ?? "";
  const baseUrl =
    process.env.OPENROUTER_BASE_URL || "https://openrouter.ai/api/v1";
  const model = process.env.RERANK_MODEL ?? "";
  const candidateK = positiveInteger(
    "RETRIEVAL_CANDIDATE_K",
    process.env.RETRIEVAL_CANDIDATE_K || "10",
  );
  const topK = positiveInteger(
    "RERANK_TOP_K",
    process.env.RERANK_TOP_K || "5",
  );

  if (enabled && !apiKey) {
    throw new Error("OPENROUTER_API_KEY is not configured");
  }
  if (enabled && !model) {
    throw new Error("RERANK_MODEL is not configured");
  }
  if (enabled && candidateK < topK) {
    throw new Error("RETRIEVAL_CANDIDATE_K must be at least RERANK_TOP_K");
  }

  return { enabled, apiKey, baseUrl, model, candidateK, topK };
}
