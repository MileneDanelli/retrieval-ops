import type { AnswerSource } from "./answer.types";
import type { ContextEntry } from "./context-builder";

export type CitationMapping = {
  answer: string;
  sources: AnswerSource[];
  invalidCitationIndexes: number[];
};

const CITATION_PATTERN = /\[(\d+)\]/g;

export function mapAnswerCitations(
  answer: string,
  entries: ContextEntry[],
): CitationMapping {
  const entriesByIndex = new Map(
    entries.map((entry) => [entry.citationIndex, entry]),
  );
  const referencedIndexes: number[] = [];
  const invalidCitationIndexes: number[] = [];

  const sanitizedAnswer = answer.replace(
    CITATION_PATTERN,
    (citation, rawIndex: string) => {
      const citationIndex = Number(rawIndex);

      if (!entriesByIndex.has(citationIndex)) {
        if (!invalidCitationIndexes.includes(citationIndex)) {
          invalidCitationIndexes.push(citationIndex);
        }
        return "";
      }

      if (!referencedIndexes.includes(citationIndex)) {
        referencedIndexes.push(citationIndex);
      }
      return citation;
    },
  );

  const sources = referencedIndexes.map((citationIndex) => {
    const { result } = entriesByIndex.get(citationIndex)!;
    return {
      citationIndex,
      documentId: result.documentId,
      chunkIndex: result.chunkIndex,
      ...(result.page === undefined ? {} : { page: result.page }),
      excerpt: createExcerpt(result.content),
    };
  });

  return {
    answer: sanitizedAnswer.replace(/[ \t]+([.,;:!?])/g, "$1").trim(),
    sources,
    invalidCitationIndexes,
  };
}

function createExcerpt(content: string): string {
  const normalized = content.replace(/\s+/g, " ").trim();
  return normalized.length <= 300
    ? normalized
    : `${normalized.slice(0, 297)}...`;
}
