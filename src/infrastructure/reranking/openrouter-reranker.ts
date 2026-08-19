import type {
  Reranker,
  RerankInput,
  RerankResult,
} from "@/modules/reranking";

type Fetch = typeof fetch;

type OpenRouterRerankResponse = {
  results?: Array<{
    index?: unknown;
    relevance_score?: unknown;
  }>;
};

export type OpenRouterRerankerOptions = {
  apiKey: string;
  baseUrl: string;
  model: string;
  fetch?: Fetch;
};

export class OpenRouterReranker implements Reranker {
  private readonly fetch: Fetch;

  constructor(private readonly options: OpenRouterRerankerOptions) {
    this.fetch = options.fetch ?? globalThis.fetch;
  }

  async rerank(input: RerankInput): Promise<RerankResult[]> {
    const response = await this.fetch(
      `${this.options.baseUrl.replace(/\/$/, "")}/rerank`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.options.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: this.options.model,
          query: input.query,
          documents: input.documents.map(({ content }) => content),
          top_n: Math.min(input.topK, input.documents.length),
        }),
        signal: AbortSignal.timeout(30_000),
      },
    );

    if (!response.ok) {
      const detail = (await response.text()).slice(0, 500);
      throw new Error(
        `OpenRouter rerank request failed (${response.status}): ${detail || response.statusText}`,
      );
    }

    const body = (await response.json()) as OpenRouterRerankResponse;
    if (!Array.isArray(body.results)) {
      throw new Error("OpenRouter returned an invalid rerank response");
    }

    return body.results.map((result) => {
      if (
        !Number.isInteger(result.index) ||
        (result.index as number) < 0 ||
        (result.index as number) >= input.documents.length ||
        typeof result.relevance_score !== "number" ||
        !Number.isFinite(result.relevance_score)
      ) {
        throw new Error("OpenRouter returned an invalid rerank result");
      }

      const originalIndex = result.index as number;
      return {
        documentId: input.documents[originalIndex]!.id,
        originalIndex,
        score: result.relevance_score,
      };
    });
  }

  getModel(): string {
    return this.options.model;
  }
}
