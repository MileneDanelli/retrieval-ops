import { z } from "zod";

export const answerInputSchema = z
  .object({
    query: z.string().trim().min(1).max(2_000),
    documentId: z.uuid().optional(),
    topK: z.number().int().min(1).max(20).optional(),
  })
  .strict();

export type AnswerInput = z.infer<typeof answerInputSchema>;
