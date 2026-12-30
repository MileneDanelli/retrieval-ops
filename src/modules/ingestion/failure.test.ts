import assert from "node:assert/strict";
import test from "node:test";
import { describeFailure } from "./failure";

test("shows provider status and guidance without copying raw error details", () => {
  const reason = describeFailure("embeddings", new Error("OpenRouter embeddings request failed (404)"));
  assert.match(reason, /HTTP 404/);
  assert.match(reason, /EMBEDDING_MODEL/);
  assert.doesNotMatch(describeFailure("storage", new Error("ENOENT /private/file.pdf")), /private/);
  assert.doesNotMatch(describeFailure("embeddings", new Error("unknown private input")), /private/);
});

test("distinguishes unreadable documents from incompatible vectors", () => {
  assert.match(describeFailure("extraction", new Error("The PDF contains no extractable text")), /OCR/);
  assert.match(describeFailure("indexing", new Error("Qdrant collection dimension mismatch: expected 256")), /vector sizes/);
});
