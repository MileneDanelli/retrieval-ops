export const DOCUMENT_INGESTION_QUEUE_NAME = "document-ingestion";
export const DOCUMENT_INGESTION_JOB_NAME = "ingest-document";

export type DocumentIngestionJobData = {
  documentId: string;
};

export interface IngestionQueue {
  enqueue(data: DocumentIngestionJobData): Promise<void>;
  close(): Promise<void>;
}
