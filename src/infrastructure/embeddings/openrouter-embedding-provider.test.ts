import assert from "node:assert/strict";
import test from "node:test";

import { OpenRouterEmbeddingProvider } from "./openrouter-embedding-provider";

function createProvider(fetch: typeof globalThis.fetch, batchSize = 2) {
  return new OpenRouterEmbeddingProvider({
    apiKey: "test-key",
    baseUrl: "https://openrouter.example/api/v1/",
    model: "vendor/test-embedding-model",
    batchSize,
    fetch,
  });
}

test("uses the configured OpenRouter endpoint, credentials, and model", async () => {
  const requests: Array<{ url: string; init?: RequestInit }> = [];
  const provider = createProvider(async (input, init) => {
    requests.push({ url: input.toString(), init });

    return Response.json({
      data: [
        { index: 1, embedding: [4, 5, 6] },
        { index: 0, embedding: [1, 2, 3] },
      ],
    });
  });

  const embeddings = await provider.embedMany(["first", "second"]);
  const body = JSON.parse(String(requests[0]?.init?.body)) as {
    model: string;
    input: string[];
  };

  assert.equal(
    requests[0]?.url,
    "https://openrouter.example/api/v1/embeddings",
  );
  assert.equal(
    new Headers(requests[0]?.init?.headers).get("Authorization"),
    "Bearer test-key",
  );
  assert.equal(body.model, "vendor/test-embedding-model");
  assert.deepEqual(body.input, ["first", "second"]);
  assert.deepEqual(embeddings, [
    [1, 2, 3],
    [4, 5, 6],
  ]);
  assert.equal(provider.getDimensions(), 3);
});

test("batches requests and preserves input batch order", async () => {
  let requestCount = 0;
  const provider = createProvider(async () => {
    requestCount += 1;

    return Response.json({
      data:
        requestCount === 1
          ? [
              { index: 0, embedding: [1, 0] },
              { index: 1, embedding: [2, 0] },
            ]
          : [{ index: 0, embedding: [3, 0] }],
    });
  });

  assert.deepEqual(await provider.embedMany(["a", "b", "c"]), [
    [1, 0],
    [2, 0],
    [3, 0],
  ]);
  assert.equal(requestCount, 2);
});

test("rejects inconsistent dimensions returned by OpenRouter", async () => {
  const provider = createProvider(async () =>
    Response.json({
      data: [
        { index: 0, embedding: [1, 2, 3] },
        { index: 1, embedding: [4, 5] },
      ],
    }),
  );

  await assert.rejects(
    () => provider.embedMany(["first", "second"]),
    /dimension mismatch/,
  );
});

test("does not expose dimensions before a validated response", () => {
  const provider = createProvider(async () => Response.json({ data: [] }));

  assert.throws(() => provider.getDimensions(), /before the first/);
});

test("rejects duplicated, fractional, and out-of-range batch indexes", async () => {
  for (const index of [0, -1, 0.5, 2, "1"]) {
    const provider = createProvider(async () =>
      Response.json({ data: [{ index: 0, embedding: [1] }, { index, embedding: [2] }] }),
    );
    await assert.rejects(provider.embedMany(["a", "b"]), /invalid embedding index/);
  }
});

test("rejects an incomplete batch before later batches can mask it", async () => {
  const provider = createProvider(async () => Response.json({ data: [{ embedding: [1] }] }));
  await assert.rejects(provider.embedMany(["a", "b", "c"]), /incomplete embedding batch/);
});
