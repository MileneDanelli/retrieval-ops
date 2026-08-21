export type RagConfig = {
  maxContextChunks: number;
  maxContextChars: number;
};

function positiveInteger(name: string, fallback: number): number {
  const raw = process.env[name];
  const parsed = Number(raw || fallback);

  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${name} must be a positive integer`);
  }

  return parsed;
}

export function getRagConfig(): RagConfig {
  return {
    maxContextChunks: positiveInteger("RAG_MAX_CONTEXT_CHUNKS", 5),
    maxContextChars: positiveInteger("RAG_MAX_CONTEXT_CHARS", 12_000),
  };
}
