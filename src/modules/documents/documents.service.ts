import type { FileStorage } from "@/infrastructure/storage";
import { localFileStorage } from "@/infrastructure/storage";

import type {
  CreateDocumentInput,
  UploadDocumentInput,
} from "./documents.dto";
import { DocumentNotFoundError } from "./documents.errors";
import {
  documentsRepository,
  type DocumentsRepositoryContract,
} from "./documents.repository";
import type { Document } from "./documents.types";

export class DocumentsService {
  constructor(
    private readonly repository: DocumentsRepositoryContract,
    private readonly fileStorage: FileStorage,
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

    try {
      return await this.repository.create({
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
}

export const documentsService = new DocumentsService(
  documentsRepository,
  localFileStorage,
);
