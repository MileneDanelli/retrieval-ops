export type DocumentChunk = {
  content: string;
  index: number;
  metadata?: {
    page?: number;
  };
};

export interface TextChunker {
  chunk(text: string): DocumentChunk[];
}
