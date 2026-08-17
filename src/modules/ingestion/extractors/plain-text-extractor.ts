import type { TextExtractor } from "./text-extractor";

export class PlainTextExtractor implements TextExtractor {
  readonly supportedMimeTypes = ["text/plain", "text/markdown"];

  async extract(data: Uint8Array): Promise<string> {
    return new TextDecoder("utf-8", { fatal: true }).decode(data);
  }
}
