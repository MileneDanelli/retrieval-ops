import { z } from "zod";

import { maxUploadSizeBytes, maxUploadSizeMb } from "@/shared/config";

export const supportedDocumentMimeTypes = [
  "application/pdf",
  "text/plain",
  "text/markdown",
] as const;

export const createDocumentInputSchema = z
  .object({
    name: z.string().trim().min(1).max(255),
    mimeType: z.string().trim().min(1).max(255),
    size: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
    storageKey: z.string().trim().min(1).max(1024),
  })
  .strict();

export const documentIdSchema = z.uuid();

export const uploadDocumentInputSchema = z.object({
  file: z
    .file({ error: "A file is required" })
    .min(1, { error: "The file must not be empty" })
    .max(maxUploadSizeBytes, {
      error: `The file must not exceed ${maxUploadSizeMb} MB`,
    })
    .mime([...supportedDocumentMimeTypes], {
      error: "Supported file types are PDF, plain text, and Markdown",
    }),
});

export type CreateDocumentInput = z.infer<
  typeof createDocumentInputSchema
>;

export type UploadDocumentInput = z.infer<
  typeof uploadDocumentInputSchema
>;
