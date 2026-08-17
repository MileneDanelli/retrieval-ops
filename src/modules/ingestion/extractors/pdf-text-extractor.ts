import { PDFParse } from "pdf-parse";

import type { TextExtractor } from "./text-extractor";

export class PdfTextExtractor implements TextExtractor {
  readonly supportedMimeTypes = ["application/pdf"];

  async extract(data: Uint8Array): Promise<string> {
    const parser = new PDFParse({ data });

    try {
      const result = await parser.getText();

      if (!result.text.trim()) {
        throw new Error(
          "The PDF contains no extractable text; scanned PDFs require OCR",
        );
      }

      return result.text;
    } finally {
      await parser.destroy();
    }
  }
}
