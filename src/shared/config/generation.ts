export type GenerationConfig = {
  apiKey: string;
  baseUrl: string;
  model: string;
  timeoutMs: number;
  maxTokens: number;
};

const DEFAULT_MODEL = "nvidia/nemotron-3-ultra-550b-a55b:free";

function positiveInteger(
  name: string,
  value: string,
  maximum: number,
): number {
  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed <= 0 || parsed > maximum) {
    throw new Error(`${name} must be an integer between 1 and ${maximum}`);
  }

  return parsed;
}

export function getGenerationConfig(): GenerationConfig {
  const apiKey = process.env.OPENROUTER_API_KEY;
  const baseUrl =
    process.env.OPENROUTER_BASE_URL || "https://openrouter.ai/api/v1";
  const model = process.env.GENERATION_MODEL || DEFAULT_MODEL;
  const timeoutMs = positiveInteger(
    "GENERATION_TIMEOUT_MS",
    process.env.GENERATION_TIMEOUT_MS || "60000",
    300_000,
  );
  const maxTokens = positiveInteger(
    "GENERATION_MAX_TOKENS",
    process.env.GENERATION_MAX_TOKENS || "1200",
    32_000,
  );

  if (!apiKey) {
    throw new Error("OPENROUTER_API_KEY is not configured");
  }
  if (!model.trim()) {
    throw new Error("GENERATION_MODEL must not be empty");
  }

  return { apiKey, baseUrl, model, timeoutMs, maxTokens };
}
