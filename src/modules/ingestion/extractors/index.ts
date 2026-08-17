import { PdfTextExtractor } from "./pdf-text-extractor";
import { PlainTextExtractor } from "./plain-text-extractor";
import { TextExtractorRegistry } from "./text-extractor";

export { PdfTextExtractor } from "./pdf-text-extractor";
export { PlainTextExtractor } from "./plain-text-extractor";
export {
  TextExtractorRegistry,
  UnsupportedDocumentMimeTypeError,
  type TextExtractor,
} from "./text-extractor";

export const textExtractorRegistry = new TextExtractorRegistry([
  new PdfTextExtractor(),
  new PlainTextExtractor(),
]);
