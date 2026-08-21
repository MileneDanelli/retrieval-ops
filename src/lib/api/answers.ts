import { requestData } from "./http";
import type { AnswerResponse } from "./types";

export type AskQuestionInput = {
  query: string;
  documentId?: string;
};

export function askQuestion(input: AskQuestionInput): Promise<AnswerResponse> {
  return requestData<AnswerResponse>("/api/answers", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      query: input.query,
      ...(input.documentId ? { documentId: input.documentId } : {}),
      topK: 5,
    }),
  });
}
