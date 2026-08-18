import { z } from "zod";

export const retrievalSearchInputSchema = z
  .object({
    query: z.string().trim().min(1).max(2_000),
    topK: z.number().int().min(1).max(100).optional(),
    documentId: z.uuid().optional(),
  })
  .strict();

export type RetrievalSearchInput = z.infer<
  typeof retrievalSearchInputSchema
>;
