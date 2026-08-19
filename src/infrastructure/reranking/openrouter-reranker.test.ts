import assert from "node:assert/strict";
import test from "node:test";

import { OpenRouterReranker } from "./openrouter-reranker";

test("maps OpenRouter indexes back to application document IDs", async () => {
  let requestBody: unknown;
  const provider = new OpenRouterReranker({
    apiKey: "test-key",
    baseUrl: "https://example.test/api/v1",
    model: "test-reranker",
    fetch: async (_input, init) => {
      requestBody = JSON.parse(String(init?.body));
      return Response.json({
        results: [
          { index: 1, relevance_score: 0.95 },
          { index: 0, relevance_score: 0.3 },
        ],
      });
    },
  });

  const results = await provider.rerank({
    query: "query",
    documents: [
      { id: "a", content: "first" },
      { id: "b", content: "second" },
    ],
    topK: 1,
  });

  assert.deepEqual(requestBody, {
    model: "test-reranker",
    query: "query",
    documents: ["first", "second"],
    top_n: 1,
  });
  assert.deepEqual(results, [
    { documentId: "b", originalIndex: 1, score: 0.95 },
    { documentId: "a", originalIndex: 0, score: 0.3 },
  ]);
});

test("propagates OpenRouter failures", async () => {
  const provider = new OpenRouterReranker({
    apiKey: "test-key",
    baseUrl: "https://example.test/api/v1",
    model: "test-reranker",
    fetch: async () => new Response("unavailable", { status: 503 }),
  });

  await assert.rejects(
    () =>
      provider.rerank({
        query: "query",
        documents: [{ id: "a", content: "first" }],
        topK: 1,
      }),
    /503.*unavailable/,
  );
});
