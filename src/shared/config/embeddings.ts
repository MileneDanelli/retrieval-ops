export const LOCAL_E5_MODEL = "Xenova/multilingual-e5-small";

export type EmbeddingConfig = {
  apiKey: string;
  baseUrl: string;
  model: string;
  batchSize: number;
};

export function getEmbeddingConfig(): EmbeddingConfig {
  const apiKey = process.env.OPENROUTER_API_KEY ?? "";
  const baseUrl =
    process.env.OPENROUTER_BASE_URL || "https://openrouter.ai/api/v1";
  const model = process.env.EMBEDDING_MODEL;
  const batchSize = Number(process.env.EMBEDDING_BATCH_SIZE || "100");

  if (model !== LOCAL_E5_MODEL && !apiKey) {
    throw new Error("OPENROUTER_API_KEY is not configured");
  }

  if (!model) {
    throw new Error("EMBEDDING_MODEL is not configured");
  }

  if (!Number.isInteger(batchSize) || batchSize <= 0) {
    throw new Error("EMBEDDING_BATCH_SIZE must be a positive integer");
  }

  return { apiKey, baseUrl, model, batchSize };
}
