# Retrieval evaluation

This harness evaluates `RetrievalService` directly against a manually labeled
dataset. It does not call the HTTP endpoint and does not change production
retrieval behavior.

## Corpus and cases

Set `RETRIEVAL_EVAL_DOCUMENT_ID` to the UUID of the indexed document represented
by the labels in `dataset.ts`. All corpus references are injected there from this
single configuration value. Each case has a stable ID, query, category, and
optionally an expected document ID and expected chunk indexes. A case without an
expected document or chunk is treated as irrelevant.

The included labels describe the current CV evaluation corpus. If the corpus or
chunking changes, update the queries and expected chunk indexes together. Add a
case by appending one object to `createRetrievalEvaluationDataset`.

## Run

```bash
RETRIEVAL_EVAL_DOCUMENT_ID=<indexed-document-uuid> pnpm eval:retrieval
```

The runner executes cases sequentially to avoid unnecessary provider bursts.
`RETRIEVAL_EVAL_TOP_K` defaults to 10 and must be at least 5 so Hit@5 is
measurable. Set `RETRIEVAL_EVAL_WRITE_RESULTS=true` to write a gitignored report
to `evaluation/results/retrieval.json`. The report excludes chunk content.

Set `RETRIEVAL_EVAL_ERROR_ANALYSIS=true` to print rank comparisons for relevant
cases where vector and reranked ranks differ. Setting
`RETRIEVAL_EVAL_CONTENT_PREVIEWS=true` is sufficient to enable that analysis and
adds whitespace-normalized, maximum 200-character previews in the interactive
terminal only. Content is never added to the generated JSON report by these
flags.

Each run evaluates the same cases twice: vector-only retrieval and vector
retrieval followed by reranking. Reranking must be configured with
`RERANK_MODEL`; `RETRIEVAL_CANDIDATE_K` controls the Qdrant candidate pool while
the evaluation top K controls how many final results are scored.

## Metric semantics

- A result matches when its document ID matches, and its chunk index also matches
  when expected chunk indexes are supplied.
- Hit@K is the fraction of relevant cases with at least one match in the first K
  results. Irrelevant cases are excluded from its denominator.
- Reciprocal rank is `1 / rank` for the first matching expected chunk, or zero
  when none is found. MRR averages this over relevant cases.
- Relevant and irrelevant top-1 averages use the returned top score; a case with
  no result contributes zero. Vector and reranker score averages are reported
  separately because their scales are not interchangeable.
- Mean latency is the arithmetic mean of complete service-call latency. p95 uses
  the nearest-rank method (`ceil(0.95 * count)`).
- Irrelevant cases print every returned top-K score. These observations are for
  later threshold analysis only; the harness applies no threshold.
