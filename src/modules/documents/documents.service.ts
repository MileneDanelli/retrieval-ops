import { QdrantVectorStore } from "@/infrastructure/vector-store";
import { getQdrantConfig } from "@/shared/config/qdrant";
import type { FileStorage } from "@/infrastructure/storage";
import { localFileStorage } from "@/infrastructure/storage";
import type { IngestionQueue } from "@/modules/ingestion/ingestion.types";
import { ingestionQueue } from "@/modules/ingestion/ingestion.queue";

import type {
  CreateDocumentInput,
  UploadDocumentInput,
} from "./documents.dto";
import {
  DocumentIngestionEnqueueError,
  DocumentNotFoundError,
} from "./documents.errors";
import {
  documentsRepository,
  type DocumentsRepositoryContract,
} from "./documents.repository";
import type { Document } from "./documents.types";

export class DocumentsService {
  constructor(
    private readonly repository: DocumentsRepositoryContract,
    private readonly fileStorage: FileStorage,
    private readonly ingestionQueue: IngestionQueue,
  ) {}

  async createDocument(input: CreateDocumentInput): Promise<Document> {
    return this.repository.create(input);
  }

  async uploadDocument(input: UploadDocumentInput): Promise<Document> {
    const { file } = input;
    const storedFile = await this.fileStorage.store({
      data: new Uint8Array(await file.arrayBuffer()),
      mimeType: file.type,
      originalName: file.name,
    });

    let document: Document;

    try {
      document = await this.repository.create({
        name: file.name,
        mimeType: file.type,
        size: file.size,
        storageKey: storedFile.storageKey,
      });
    } catch (error) {
      try {
        await this.fileStorage.remove(storedFile.storageKey);
      } catch (cleanupError) {
        console.error("Failed to remove orphaned document file", cleanupError);
      }

      throw error;
    }

    try {
      await this.ingestionQueue.enqueue({ documentId: document.id });
    } catch (error) {
      try {
        await this.markDocumentFailed(document.id, "Could not queue the upload. Check Redis and the ingestion queue.");
      } catch (statusError) {
        console.error(
          "Failed to mark an unqueued document as failed",
          statusError,
        );
      }

      throw new DocumentIngestionEnqueueError(document.id, {
        cause: error,
      });
    }

    return document;
  }

  async deleteDocument(id: string) {
    const document = await this.getDocumentById(id);
    if (document.status === "PENDING" || document.status === "PROCESSING") {
      return "busy";
    }

    // Keep the row until both cleanup steps succeed so deletion can be retried.
    await new QdrantVectorStore(getQdrantConfig()).removeDocumentPoints(id);
    try {
      await this.fileStorage.remove(document.storageKey);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
    await this.repository.remove(id);
    return "deleted";
  }

  async listDocuments(): Promise<Document[]> {
    return this.repository.findAll();
  }

  async getDocumentById(id: string): Promise<Document> {
    const document = await this.repository.findById(id);

    if (!document) {
      throw new DocumentNotFoundError(id);
    }

    return document;
  }

  async markDocumentProcessing(id: string): Promise<Document> {
    return this.updateDocumentStatus(id, "PROCESSING");
  }

  async markDocumentIndexed(id: string): Promise<Document> {
    return this.updateDocumentStatus(id, "INDEXED");
  }

  async markDocumentFailed(id: string, reason: string): Promise<Document> {
    return this.updateDocumentStatus(id, "FAILED", reason);
  }

  private async updateDocumentStatus(
    id: string,
    status: Document["status"],
    failureReason?: string,
  ): Promise<Document> {
    const document = await this.repository.updateStatus(id, status, failureReason);

    if (!document) {
      throw new DocumentNotFoundError(id);
    }

    return document;
  }
}

export const documentsService = new DocumentsService(
  documentsRepository,
  localFileStorage,
  ingestionQueue,
);
