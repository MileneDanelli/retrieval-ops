import assert from "node:assert/strict";
import test from "node:test";

import { parseEvaluationConfig } from "./config";

const documentId = "5ec81f28-8438-4bbb-9549-52a39cdd51b2";

test("content previews explicitly enable local error analysis", () => {
  const config = parseEvaluationConfig({
    RETRIEVAL_EVAL_DOCUMENT_ID: documentId,
    RETRIEVAL_EVAL_CONTENT_PREVIEWS: "true",
  });

  assert.equal(config.contentPreviews, true);
  assert.equal(config.errorAnalysis, true);
});

test("parses false explicitly without enabling error analysis", () => {
  const config = parseEvaluationConfig({
    RETRIEVAL_EVAL_DOCUMENT_ID: documentId,
    RETRIEVAL_EVAL_CONTENT_PREVIEWS: "false",
  });

  assert.equal(config.contentPreviews, false);
  assert.equal(config.errorAnalysis, false);
});

test("rejects ambiguous boolean environment values", () => {
  assert.throws(
    () =>
      parseEvaluationConfig({
        RETRIEVAL_EVAL_DOCUMENT_ID: documentId,
        RETRIEVAL_EVAL_CONTENT_PREVIEWS: "1",
      }),
    /boolean flags explicitly to true or false/,
  );
});

test("parses local ground-truth review mode explicitly", () => {
  const config = parseEvaluationConfig({
    RETRIEVAL_EVAL_DOCUMENT_ID: documentId,
    RETRIEVAL_EVAL_REVIEW: "true",
  });
  assert.equal(config.reviewMode, true);
});

test("accepts an optional synthetic Atlas evaluation document", () => {
  const atlasDocumentId = "11111111-1111-4111-8111-111111111111";
  const config = parseEvaluationConfig({
    RETRIEVAL_EVAL_DOCUMENT_ID: documentId,
    RETRIEVAL_EVAL_ATLAS_DOCUMENT_ID: atlasDocumentId,
  });

  assert.equal(config.atlasDocumentId, atlasDocumentId);
});
