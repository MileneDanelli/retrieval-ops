import type { RetrievalResult } from "@/modules/retrieval";

export type ContextEntry = {
  citationIndex: number;
  result: RetrievalResult;
  content: string;
};

export type BuiltContext = {
  text: string;
  entries: ContextEntry[];
  characterCount: number;
};

export type ContextBuilderOptions = {
  maxChunks: number;
  maxCharacters: number;
};

export class ContextBuilder {
  constructor(private readonly options: ContextBuilderOptions) {
    if (!Number.isInteger(options.maxChunks) || options.maxChunks <= 0) {
      throw new Error("maxChunks must be a positive integer");
    }
    if (
      !Number.isInteger(options.maxCharacters) ||
      options.maxCharacters <= 0
    ) {
      throw new Error("maxCharacters must be a positive integer");
    }
  }

  build(results: RetrievalResult[]): BuiltContext {
    const entries: ContextEntry[] = [];
    let text = "";

    for (const result of results.slice(0, this.options.maxChunks)) {
      const citationIndex = entries.length + 1;
      const separator = text ? "\n\n" : "";
      const header = this.formatHeader(citationIndex, result);
      const availableContentCharacters =
        this.options.maxCharacters -
        text.length -
        separator.length -
        header.length;

      if (availableContentCharacters <= 0) {
        break;
      }

      const content = result.content.slice(0, availableContentCharacters);
      text += `${separator}${header}${content}`;
      entries.push({ citationIndex, result, content });

      if (content.length < result.content.length) {
        break;
      }
    }

    return { text, entries, characterCount: text.length };
  }

  private formatHeader(
    citationIndex: number,
    result: RetrievalResult,
  ): string {
    return [
      `[${citationIndex}]`,
      `documentId: ${result.documentId}`,
      `chunkIndex: ${result.chunkIndex}`,
      ...(result.page === undefined ? [] : [`page: ${result.page}`]),
      "content:",
      "",
    ].join("\n");
  }
}
