import assert from "node:assert/strict";
import test from "node:test";

import { RecursiveTextChunker } from "./recursive-text-chunker";

test("prefers paragraph boundaries and assigns stable indexes", () => {
  const chunker = new RecursiveTextChunker({
    chunkSize: 30,
    chunkOverlap: 0,
  });
  const chunks = chunker.chunk(
    "First short paragraph.\n\nSecond short paragraph.\n\nThird.",
  );

  assert.deepEqual(
    chunks.map((chunk) => chunk.index),
    chunks.map((_, index) => index),
  );
  assert.ok(chunks.every((chunk) => chunk.content.length <= 30));
  assert.equal(chunks[0]?.content, "First short paragraph.");
});

test("carries character overlap into the next chunk without splitting words", () => {
  const chunker = new RecursiveTextChunker({
    chunkSize: 24,
    chunkOverlap: 8,
  });
  const chunks = chunker.chunk(
    "alpha bravo charlie delta echo foxtrot golf hotel india",
  );

  assert.ok(chunks.length > 1);
  assert.ok(chunks[1]?.content.startsWith("charlie"));
  assert.ok(chunks.every((chunk) => chunk.content.length <= 24));
});

test("uses a hard character split for an uninterrupted long word", () => {
  const chunker = new RecursiveTextChunker({
    chunkSize: 5,
    chunkOverlap: 0,
  });

  assert.deepEqual(
    chunker.chunk("abcdefghij").map((chunk) => chunk.content),
    ["abcde", "fghij"],
  );
});

test("rejects invalid chunk configuration", () => {
  assert.throws(
    () => new RecursiveTextChunker({ chunkSize: 10, chunkOverlap: 10 }),
    /chunkOverlap/,
  );
});
