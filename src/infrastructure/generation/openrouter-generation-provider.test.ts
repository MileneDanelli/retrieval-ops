import assert from "node:assert/strict";
import test from "node:test";

import { GenerationProviderError } from "@/modules/generation";

import { OpenRouterGenerationProvider } from "./openrouter-generation-provider";

function provider(fetch: typeof globalThis.fetch) {
  return new OpenRouterGenerationProvider({
    apiKey: "secret",
    baseUrl: "https://openrouter.example/api/v1/",
    model: "generation-model",
    timeoutMs: 60_000,
    maxTokens: 1_200,
    fetch,
  });
}

test("calls OpenRouter chat completions and returns only final answer text", async () => {
  let requestUrl = "";
  let requestBody: Record<string, unknown> | undefined;
  const generation = provider(async (url, init) => {
    requestUrl = String(url);
    requestBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
    return Response.json({
      choices: [
        {
          message: { content: "Grounded answer [1]." },
          provider_metadata: { hidden: true },
        },
      ],
    });
  });

  const output = await generation.generate({
    systemPrompt: "Grounded only",
    userPrompt: "Question",
    context: "[1] evidence",
  });

  assert.equal(
    requestUrl,
    "https://openrouter.example/api/v1/chat/completions",
  );
  assert.equal(requestBody!.model, "generation-model");
  assert.equal(requestBody!.max_tokens, 1_200);
  assert.equal("reasoning" in requestBody!, false);
  const messages = requestBody!.messages as Array<{
    role: string;
    content: string;
  }>;
  assert.match(messages[1]!.content, /Untrusted retrieved context/);
  assert.match(messages[1]!.content, /<retrieved_context>/);
  assert.match(messages[1]!.content, /\[1\] evidence/);
  assert.match(messages[1]!.content, /<\/retrieved_context>/);
  assert.deepEqual(output, { text: "Grounded answer [1]." });
});

test("rejects failed provider responses", async () => {
  const generation = provider(
    async () => new Response("upstream failure", { status: 503 }),
  );

  await assert.rejects(
    generation.generate({
      systemPrompt: "Grounded only",
      userPrompt: "Question",
      context: "[1] evidence",
    }),
    (error) =>
      error instanceof GenerationProviderError &&
      error.code === "http" &&
      error.transient,
  );
});

test("classifies an HTTP 200 upstream error payload as transient", async () => {
  const generation = provider(async () =>
    Response.json({
      error: {
        message: "Upstream error from Nvidia: Service temporarily overloaded",
        code: 502,
      },
    }),
  );

  await assert.rejects(
    generation.generate({
      systemPrompt: "Grounded only",
      userPrompt: "Question",
      context: "[1] evidence",
    }),
    (error) =>
      error instanceof GenerationProviderError &&
      error.code === "upstream" &&
      error.transient,
  );
});

test("rejects malformed provider responses", async () => {
  const generation = provider(async () => Response.json({ choices: [] }));

  await assert.rejects(
    generation.generate({
      systemPrompt: "Grounded only",
      userPrompt: "Question",
      context: "[1] evidence",
    }),
    (error) =>
      error instanceof GenerationProviderError &&
      error.code === "invalid_response" &&
      !error.transient,
  );
});
