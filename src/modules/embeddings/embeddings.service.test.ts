import assert from "node:assert/strict";
import test from "node:test";

import type { EmbeddingProvider } from "./embedding-provider";
import { EmbeddingsService } from "./embeddings.service";

class FakeProvider implements EmbeddingProvider {
  constructor(private readonly output: number[][]) {}

  async embed() {
    return this.output[0] ?? [];
  }

  async embedMany() {
    return this.output;
  }

  getDimensions() {
    return 3;
  }

  getModel() {
    return "test-embedding-model";
  }
}

test("validates batched embedding count", async () => {
  const service = new EmbeddingsService(
    new FakeProvider([[1, 2, 3]]),
  );

  await assert.rejects(
    () => service.embedMany(["first", "second"]),
    /Embedding count mismatch/,
  );
});

test("validates every embedding dimension", async () => {
  const service = new EmbeddingsService(new FakeProvider([[1, 2]]));

  await assert.rejects(
    () => service.embedMany(["content"]),
    /Embedding dimension mismatch/,
  );
});

test("returns validated batched embeddings", async () => {
  const output = [
    [1, 2, 3],
    [4, 5, 6],
  ];
  const service = new EmbeddingsService(new FakeProvider(output));

  assert.deepEqual(await service.embedMany(["first", "second"]), output);
  assert.equal(service.getDimensions(), 3);
  assert.equal(service.getModel(), "test-embedding-model");
});
