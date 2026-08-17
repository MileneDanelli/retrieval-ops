export type EmbeddingConfig = {
  apiKey: string;
  model: string;
  dimensions: number;
  batchSize: number;
};

export function getEmbeddingConfig(): EmbeddingConfig {
  const apiKey = process.env.OPENAI_API_KEY;
  const model = process.env.EMBEDDING_MODEL || "text-embedding-3-small";
  const dimensions = Number(process.env.EMBEDDING_DIMENSIONS || "1536");
  const batchSize = Number(process.env.EMBEDDING_BATCH_SIZE || "100");

  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not configured");
  }

  if (!Number.isInteger(dimensions) || dimensions <= 0) {
    throw new Error("EMBEDDING_DIMENSIONS must be a positive integer");
  }

  if (!Number.isInteger(batchSize) || batchSize <= 0) {
    throw new Error("EMBEDDING_BATCH_SIZE must be a positive integer");
  }

  return { apiKey, model, dimensions, batchSize };
}
