import type { DocumentChunk, TextChunker } from "./chunker";

export type RecursiveTextChunkerOptions = {
  chunkSize: number;
  chunkOverlap: number;
};

export class RecursiveTextChunker implements TextChunker {
  private readonly chunkSize: number;
  private readonly chunkOverlap: number;

  constructor(options: RecursiveTextChunkerOptions) {
    if (!Number.isInteger(options.chunkSize) || options.chunkSize <= 0) {
      throw new Error("chunkSize must be a positive integer");
    }

    if (
      !Number.isInteger(options.chunkOverlap) ||
      options.chunkOverlap < 0 ||
      options.chunkOverlap >= options.chunkSize
    ) {
      throw new Error(
        "chunkOverlap must be a non-negative integer smaller than chunkSize",
      );
    }

    this.chunkSize = options.chunkSize;
    this.chunkOverlap = options.chunkOverlap;
  }

  chunk(text: string): DocumentChunk[] {
    if (!text) {
      return [];
    }

    const chunks: DocumentChunk[] = [];
    let start = 0;

    while (start < text.length) {
      const maximumEnd = Math.min(start + this.chunkSize, text.length);
      const end =
        maximumEnd === text.length
          ? maximumEnd
          : this.findPreferredBoundary(text, start, maximumEnd);
      const content = text.slice(start, end).trim();

      if (content) {
        chunks.push({ content, index: chunks.length });
      }

      if (end >= text.length) {
        break;
      }

      const overlapStart = Math.max(start + 1, end - this.chunkOverlap);
      start = this.findWordStart(text, overlapStart, start);
    }

    return chunks;
  }

  private findPreferredBoundary(
    text: string,
    start: number,
    maximumEnd: number,
  ): number {
    const minimumEnd = start + Math.floor(this.chunkSize / 2);
    const window = text.slice(minimumEnd, maximumEnd);

    const paragraph = window.lastIndexOf("\n\n");
    if (paragraph >= 0) {
      return minimumEnd + paragraph + 2;
    }

    const newline = window.lastIndexOf("\n");
    if (newline >= 0) {
      return minimumEnd + newline + 1;
    }

    const sentence = this.findLastMatchEnd(window, /[.!?]["')\]]?\s+/g);
    if (sentence >= 0) {
      return minimumEnd + sentence;
    }

    const whitespace = this.findLastMatchEnd(window, /\s+/g);
    if (whitespace >= 0) {
      return minimumEnd + whitespace;
    }

    return maximumEnd;
  }

  private findLastMatchEnd(value: string, pattern: RegExp): number {
    let end = -1;

    for (const match of value.matchAll(pattern)) {
      end = (match.index ?? 0) + match[0].length;
    }

    return end;
  }

  private findWordStart(
    text: string,
    candidate: number,
    previousStart: number,
  ): number {
    if (candidate === 0 || /\s/.test(text[candidate - 1] ?? "")) {
      return candidate;
    }

    let wordStart = candidate;

    while (
      wordStart > previousStart + 1 &&
      !/\s/.test(text[wordStart - 1] ?? "")
    ) {
      wordStart -= 1;
    }

    return wordStart > previousStart + 1 ? wordStart : candidate;
  }
}
