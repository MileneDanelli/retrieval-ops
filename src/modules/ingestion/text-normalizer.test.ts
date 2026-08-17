import assert from "node:assert/strict";
import test from "node:test";

import { normalizeText } from "./text-normalizer";

test("normalizes line endings and excessive blank lines", () => {
  const input = "  Heading  \r\n\r\n \r\nParagraph one.  \rParagraph two.  ";

  assert.equal(
    normalizeText(input),
    "Heading\n\nParagraph one.\nParagraph two.",
  );
});

test("normalizing whitespace-only content produces an empty string", () => {
  assert.equal(normalizeText(" \r\n\t\n  "), "");
});
