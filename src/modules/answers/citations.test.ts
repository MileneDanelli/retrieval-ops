import assert from "node:assert/strict";
import test from "node:test";

import type { RetrievalResult } from "@/modules/retrieval";

import { mapAnswerCitations } from "./citations";
import type { ContextEntry } from "./context-builder";

function entry(index: number, chunkIndex: number): ContextEntry {
  const result: RetrievalResult = {
    id: `chunk-${chunkIndex}`,
    score: 0.8,
    vectorScore: 0.8,
    documentId: "11111111-1111-4111-8111-111111111111",
    chunkIndex,
    page: chunkIndex,
    content: `Evidence from chunk ${chunkIndex}`,
  };
  return { citationIndex: index, result, content: result.content };
}

test("maps valid citations in first-use order and excludes unused sources", () => {
  const mapped = mapAnswerCitations(
    "Claim B [2]. Claim A [1]. Repeated [2].",
    [entry(1, 10), entry(2, 20), entry(3, 30)],
  );

  assert.deepEqual(
    mapped.sources.map(({ citationIndex, chunkIndex }) => ({
      citationIndex,
      chunkIndex,
    })),
    [
      { citationIndex: 2, chunkIndex: 20 },
      { citationIndex: 1, chunkIndex: 10 },
    ],
  );
  assert.deepEqual(mapped.invalidCitationIndexes, []);
  assert.doesNotMatch(
    JSON.stringify(mapped.sources),
    /Evidence from chunk 30/,
  );
});

test("rejects invalid citations without fabricating sources", () => {
  const mapped = mapAnswerCitations(
    "Supported [1]. Unsupported [9].",
    [entry(1, 10)],
  );

  assert.equal(mapped.answer, "Supported [1]. Unsupported.");
  assert.deepEqual(mapped.invalidCitationIndexes, [9]);
  assert.deepEqual(
    mapped.sources.map(({ citationIndex, chunkIndex }) => ({
      citationIndex,
      chunkIndex,
    })),
    [{ citationIndex: 1, chunkIndex: 10 }],
  );
});

test("preserves original citation labels after filtering unused sources", () => {
  const mapped = mapAnswerCitations(
    "Claims supported by non-adjacent sources [2][4].",
    [entry(1, 10), entry(2, 20), entry(3, 30), entry(4, 40)],
  );

  assert.deepEqual(
    mapped.sources.map(({ citationIndex, chunkIndex }) => ({
      citationIndex,
      chunkIndex,
    })),
    [
      { citationIndex: 2, chunkIndex: 20 },
      { citationIndex: 4, chunkIndex: 40 },
    ],
  );
  assert.equal(mapped.answer, "Claims supported by non-adjacent sources [2][4].");
});
