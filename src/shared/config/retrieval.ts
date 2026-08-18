const DEFAULT_RETRIEVAL_TOP_K = 10;
const MAX_RETRIEVAL_TOP_K = 100;

export function getRetrievalTopK(): number {
  const topK = Number(
    process.env.RETRIEVAL_TOP_K || DEFAULT_RETRIEVAL_TOP_K,
  );

  if (
    !Number.isInteger(topK) ||
    topK <= 0 ||
    topK > MAX_RETRIEVAL_TOP_K
  ) {
    throw new Error(
      `RETRIEVAL_TOP_K must be an integer between 1 and ${MAX_RETRIEVAL_TOP_K}`,
    );
  }

  return topK;
}
