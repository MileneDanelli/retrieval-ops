export type QdrantConfig = {
  url: string;
  apiKey?: string;
  collectionName: string;
};

export function getQdrantConfig(): QdrantConfig {
  const url = process.env.QDRANT_URL;
  const apiKey = process.env.QDRANT_API_KEY || undefined;
  const collectionName =
    process.env.QDRANT_COLLECTION || "document_chunks";

  if (!url) {
    throw new Error("QDRANT_URL is not configured");
  }

  if (!collectionName.trim()) {
    throw new Error("QDRANT_COLLECTION must not be empty");
  }

  return { url, apiKey, collectionName };
}
