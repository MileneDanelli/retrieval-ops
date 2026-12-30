import { createServer } from "node:http";

// Deterministic substitute for OpenRouter in a disposable local environment.
createServer(async (req, res) => {
  let payload = "";
  for await (const part of req) payload += part;
  const body = JSON.parse(payload);
  res.setHeader("Content-Type", "application/json");
  if (req.url === "/embeddings") {
    if (body.input.includes("simulate-missing-embedding-model")) {
      return res.writeHead(404).end();
    }
    const data = body.input.map((text, index) => ({
      index,
      embedding: [/orion/i.test(text) ? 1 : 0, /atlas/i.test(text) ? 1 : 0, 0.1],
    }));
    return res.end(JSON.stringify({ data }));
  }
  if (req.url === "/chat/completions") {
    const context = body.messages.at(-1).content.split("<retrieved_context>")[1];
    const content = context.includes("47 days") ? "Orion retains logs for **47 days** [1]." : "No match.";
    return res.end(JSON.stringify({ choices: [{ message: { content } }] }));
  }
  res.writeHead(404).end();
}).listen(23901, "127.0.0.1");
