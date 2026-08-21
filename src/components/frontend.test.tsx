import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";

import type { AnswerResponse } from "@/lib/api/types";

import { AnswerResult } from "./answer-result";
import { StatusBadge } from "./status-badge";
import { UploadSubmitButton } from "./upload-form";

test("renders document status with text and status-specific styling", () => {
  const markup = renderToStaticMarkup(<StatusBadge status="PROCESSING" />);

  assert.match(markup, /Processing/);
  assert.match(markup, /status-processing/);
});

test("disables upload submission while an upload is in progress", () => {
  const markup = renderToStaticMarkup(
    <UploadSubmitButton disabled uploading />,
  );

  assert.match(markup, /disabled=""/);
  assert.match(markup, /Uploading/);
});

test("renders non-contiguous citation labels using stable citation indexes", () => {
  const result: AnswerResponse = {
    answer: "Supported by two passages [2][4].",
    sources: [
      {
        citationIndex: 2,
        documentId: "doc",
        chunkIndex: 8,
        excerpt: "First supporting passage",
      },
      {
        citationIndex: 4,
        documentId: "doc",
        chunkIndex: 18,
        excerpt: "Second supporting passage",
      },
    ],
    retrieval: {
      resultCount: 5,
      rerankingEnabled: true,
      mode: "vector_fallback",
    },
  };
  const markup = renderToStaticMarkup(
    <AnswerResult result={result} documents={[]} />,
  );

  assert.match(markup, /href="#source-2"/);
  assert.match(markup, /href="#source-4"/);
  assert.match(markup, /id="source-2"/);
  assert.match(markup, /id="source-4"/);
  assert.match(markup, /Retrieval: Vector fallback/);
  assert.doesNotMatch(markup, /id="source-1"/);
});

test("renders an insufficient-context answer without a sources section", () => {
  const result: AnswerResponse = {
    answer: "I couldn't find enough information in the indexed documents to answer that.",
    sources: [],
    retrieval: {
      resultCount: 5,
      rerankingEnabled: true,
      mode: "reranked",
    },
  };
  const markup = renderToStaticMarkup(
    <AnswerResult result={result} documents={[]} />,
  );

  assert.match(markup, /couldn&#x27;t find enough information/);
  assert.doesNotMatch(markup, /id="sources-title"/);
  assert.doesNotMatch(markup, /source-card/);
});
