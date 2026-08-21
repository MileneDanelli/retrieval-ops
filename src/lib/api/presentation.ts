import type {
  DocumentStatus,
  RetrievalMode,
} from "./types";

export const documentStatusPresentation: Record<
  DocumentStatus,
  { label: string; className: string }
> = {
  PENDING: {
    label: "Pending",
    className: "status-pending",
  },
  PROCESSING: {
    label: "Processing",
    className: "status-processing",
  },
  INDEXED: {
    label: "Indexed",
    className: "status-indexed",
  },
  FAILED: {
    label: "Failed",
    className: "status-failed",
  },
};

export const retrievalModeLabel: Record<RetrievalMode, string> = {
  vector: "Vector",
  reranked: "Reranked",
  vector_fallback: "Vector fallback",
};

export type AnswerToken =
  | { type: "text"; value: string }
  | { type: "citation"; value: string; citationIndex: number }
  | { type: "strong"; value: string };

export function tokenizeAnswer(answer: string): AnswerToken[] {
  return answer
    .split(/(\[\d+\]|\*\*[^*]+\*\*)/g)
    .filter(Boolean)
    .map((value): AnswerToken => {
      const citation = /^\[(\d+)\]$/.exec(value);
      if (citation) {
        return {
          type: "citation",
          value,
          citationIndex: Number(citation[1]),
        };
      }
      if (value.startsWith("**") && value.endsWith("**")) {
        return { type: "strong", value: value.slice(2, -2) };
      }
      return { type: "text", value };
    });
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatDocumentDate(value: string): string {
  return new Intl.DateTimeFormat("en", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}
