import assert from "node:assert/strict";
import test from "node:test";

import type { RetrievalResult } from "@/modules/retrieval";

import { ContextBuilder } from "./context-builder";

function result(
  chunkIndex: number,
  content: string,
  page?: number,
): RetrievalResult {
  return {
    id: `chunk-${chunkIndex}`,
    score: 0.9,
    vectorScore: 0.9,
    documentId: "11111111-1111-4111-8111-111111111111",
    chunkIndex,
    content,
    ...(page === undefined ? {} : { page }),
  };
}

test("preserves retrieval order and generates stable citation labels", () => {
  const context = new ContextBuilder({
    maxChunks: 3,
    maxCharacters: 10_000,
  }).build([
    result(8, "first", 2),
    result(3, "second"),
    result(6, "third"),
  ]);

  assert.deepEqual(
    context.entries.map(({ citationIndex, result }) => [
      citationIndex,
      result.chunkIndex,
    ]),
    [
      [1, 8],
      [2, 3],
      [3, 6],
    ],
  );
  assert.match(context.text, /^\[1\]/);
  assert.ok(context.text.indexOf("[1]") < context.text.indexOf("[2]"));
  assert.match(context.text, /page: 2/);
});

test("limits context by chunk count", () => {
  const context = new ContextBuilder({
    maxChunks: 2,
    maxCharacters: 10_000,
  }).build([result(1, "one"), result(2, "two"), result(3, "three")]);

  assert.deepEqual(
    context.entries.map(({ result }) => result.chunkIndex),
    [1, 2],
  );
  assert.doesNotMatch(context.text, /three/);
});

test("limits context by characters and truncates only the final entry", () => {
  const context = new ContextBuilder({
    maxChunks: 5,
    maxCharacters: 120,
  }).build([result(1, "a".repeat(500)), result(2, "second")]);

  assert.equal(context.characterCount, 120);
  assert.equal(context.text.length, 120);
  assert.equal(context.entries.length, 1);
  assert.ok(context.entries[0]!.content.length < 500);
});
