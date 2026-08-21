import assert from "node:assert/strict";
import test from "node:test";

import type { GenerationProvider } from "./generation-provider";
import { GenerationProviderError } from "./generation.errors";
import { GenerationService } from "./generation.service";

const input = {
  systemPrompt: "system",
  userPrompt: "question",
  context: "context",
};

test("retries transient failures with bounded exponential backoff", async () => {
  let attempts = 0;
  const backoffs: number[] = [];
  const provider: GenerationProvider = {
    async generate() {
      attempts += 1;
      if (attempts < 3) {
        throw new GenerationProviderError(
          "temporarily overloaded",
          "upstream",
          true,
        );
      }
      return { text: "answer" };
    },
  };
  const generation = new GenerationService(provider, {
    maxAttempts: 3,
    initialBackoffMs: 10,
    sleep: async (milliseconds) => {
      backoffs.push(milliseconds);
    },
  });

  assert.deepEqual(await generation.generate(input), { text: "answer" });
  assert.equal(attempts, 3);
  assert.deepEqual(backoffs, [10, 20]);
});

test("stops after the configured number of transient attempts", async () => {
  let attempts = 0;
  const failure = new GenerationProviderError(
    "temporarily overloaded",
    "upstream",
    true,
  );
  const generation = new GenerationService(
    {
      async generate() {
        attempts += 1;
        throw failure;
      },
    },
    {
      maxAttempts: 3,
      initialBackoffMs: 0,
      sleep: async () => undefined,
    },
  );

  await assert.rejects(generation.generate(input), failure);
  assert.equal(attempts, 3);
});

test("does not retry non-transient provider failures", async () => {
  let attempts = 0;
  const failure = new GenerationProviderError(
    "invalid response",
    "invalid_response",
    false,
  );
  const generation = new GenerationService(
    {
      async generate() {
        attempts += 1;
        throw failure;
      },
    },
    {
      maxAttempts: 3,
      sleep: async () => undefined,
    },
  );

  await assert.rejects(generation.generate(input), failure);
  assert.equal(attempts, 1);
});
