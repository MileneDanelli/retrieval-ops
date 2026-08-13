export class DocumentNotFoundError extends Error {
  constructor(documentId: string) {
    super(`Document ${documentId} was not found`);
    this.name = "DocumentNotFoundError";
  }
}

export class DocumentIngestionEnqueueError extends Error {
  constructor(documentId: string, options?: ErrorOptions) {
    super(`Could not enqueue document ${documentId} for ingestion`, options);
    this.name = "DocumentIngestionEnqueueError";
  }
}
