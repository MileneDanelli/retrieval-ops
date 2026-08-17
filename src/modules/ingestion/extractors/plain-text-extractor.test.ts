import assert from "node:assert/strict";
import test from "node:test";

import { PlainTextExtractor } from "./plain-text-extractor";

test("extracts UTF-8 plain text without altering it", async () => {
  const extractor = new PlainTextExtractor();
  const content = "Hello, RetrievalOps! 👋";

  assert.equal(
    await extractor.extract(new TextEncoder().encode(content)),
    content,
  );
});

test("rejects invalid UTF-8", async () => {
  const extractor = new PlainTextExtractor();

  await assert.rejects(() => extractor.extract(Uint8Array.from([0xff])));
});
