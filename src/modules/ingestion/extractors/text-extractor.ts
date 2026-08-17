export interface TextExtractor {
  readonly supportedMimeTypes: readonly string[];
  extract(data: Uint8Array): Promise<string>;
}

export class UnsupportedDocumentMimeTypeError extends Error {
  constructor(mimeType: string) {
    super(`Unsupported document MIME type: ${mimeType}`);
    this.name = "UnsupportedDocumentMimeTypeError";
  }
}

export class TextExtractorRegistry {
  constructor(private readonly extractors: readonly TextExtractor[]) {}

  get(mimeType: string): TextExtractor {
    const extractor = this.extractors.find((candidate) =>
      candidate.supportedMimeTypes.includes(mimeType),
    );

    if (!extractor) {
      throw new UnsupportedDocumentMimeTypeError(mimeType);
    }

    return extractor;
  }
}
