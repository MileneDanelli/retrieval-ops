const stageMessages = {
  metadata: "Could not update the document status. Check the PostgreSQL connection.",
  storage: "Could not read the uploaded file. Check the worker’s storage directory and permissions.",
  extraction: "Text extraction failed. Check that the PDF is readable or that the text file uses UTF-8.",
  chunking: "Could not split the text into passages. Check the document content and chunk settings.",
  embeddings: "Could not generate embeddings. Check the embedding model and worker logs.",
  indexing: "Could not save the vectors. Check the Qdrant connection and collection settings.",
};

export type IngestionStage = keyof typeof stageMessages;

// Only return known messages. Provider errors can contain private paths or request data.
export function describeFailure(stage: IngestionStage, error: unknown): string {
  const message = error instanceof Error ? error.message : "";
  if (message === "Local E5 model could not load") {
    return "Could not load the local E5 model. Check the model cache and the first download from Hugging Face.";
  }
  if (stage === "storage" && error instanceof Error && "code" in error && error.code === "ENOENT") {
    return "The original file is missing from storage. Upload it again to index it.";
  }
  const status = /^OpenRouter embeddings request failed \((\d{3})\)$/.exec(message)?.[1];
  if (stage === "embeddings" && status) {
    const hints: Record<string, string> = {
      "401": "Check the OpenRouter API key.",
      "402": "Check the available OpenRouter credits.",
      "403": "Check access to the selected model.",
      "404": "Check EMBEDDING_MODEL availability and OPENROUTER_BASE_URL.",
      "429": "Rate limit reached. Wait before trying again.",
    };
    return `OpenRouter embeddings failed (HTTP ${status}). ${hints[status] ?? "Check the provider and model settings."}`;
  }
  if (message.includes("no extractable text") || message.includes("no text chunks")) {
    return "No readable text found. Use a non-empty text file or run OCR on scanned PDFs.";
  }
  if (message.startsWith("Qdrant collection dimension mismatch")) {
    return "The Qdrant collection and embedding model use different vector sizes. Check the model and collection.";
  }
  if (stage === "embeddings" && error instanceof Error && error.name === "TimeoutError") {
    return "The embedding request timed out. Check the connection to OpenRouter.";
  }
  return stageMessages[stage];
}
