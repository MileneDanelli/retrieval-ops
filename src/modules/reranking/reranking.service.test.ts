import assert from "node:assert/strict";
import test from "node:test";

import type { Reranker, RerankInput } from "./index";
import { RerankingService } from "./reranking.service";

class FakeReranker implements Reranker {
  async rerank(input: RerankInput) {
    return [
      { documentId: input.documents[1]!.id, originalIndex: 1, score: 0.9 },
      { documentId: input.documents[0]!.id, originalIndex: 0, score: 0.4 },
    ];
  }

  getModel() {
    return "fake";
  }
}

test("preserves provider ordering and stable document mapping", async () => {
  const service = new RerankingService(new FakeReranker());
  const results = await service.rerank({
    query: "question",
    documents: [
      { id: "a", content: "A" },
      { id: "b", content: "B" },
    ],
    topK: 2,
  });

  assert.deepEqual(results.map(({ documentId }) => documentId), ["b", "a"]);
  assert.deepEqual(results.map(({ score }) => score), [0.9, 0.4]);
});
