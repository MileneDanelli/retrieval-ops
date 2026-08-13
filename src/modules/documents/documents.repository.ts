import { desc, eq } from "drizzle-orm";

import { db } from "@/infrastructure/database/client";
import { documents } from "@/infrastructure/database/schema";

import type { Document, NewDocument } from "./documents.types";

type DocumentStatus = Document["status"];

export interface DocumentsRepositoryContract {
  create(input: NewDocument): Promise<Document>;
  findAll(): Promise<Document[]>;
  findById(id: string): Promise<Document | null>;
  updateStatus(id: string, status: DocumentStatus): Promise<Document | null>;
}

export class DocumentsRepository implements DocumentsRepositoryContract {
  async create(input: NewDocument): Promise<Document> {
    const [document] = await db.insert(documents).values(input).returning();

    if (!document) {
      throw new Error("The document could not be created");
    }

    return document;
  }

  async findAll(): Promise<Document[]> {
    return db.select().from(documents).orderBy(desc(documents.createdAt));
  }

  async findById(id: string): Promise<Document | null> {
    const [document] = await db
      .select()
      .from(documents)
      .where(eq(documents.id, id))
      .limit(1);

    return document ?? null;
  }

  async updateStatus(
    id: string,
    status: DocumentStatus,
  ): Promise<Document | null> {
    const [document] = await db
      .update(documents)
      .set({ status })
      .where(eq(documents.id, id))
      .returning();

    return document ?? null;
  }
}

export const documentsRepository = new DocumentsRepository();
