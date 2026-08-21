# Retrieval evaluation

This harness evaluates `RetrievalService` directly against a manually labeled
dataset. It runs the same cases through vector-only and reranked retrieval and
does not change production behavior.

## Ground truth and graded relevance

Ground truth is the human-reviewed set of chunks that answer a query. It lives
in `dataset.ts` as `relevantChunks`:

```ts
relevantChunks: [
  { chunkIndex: 2, relevance: 3 }, // highly relevant
  { chunkIndex: 1, relevance: 2 }, // relevant
  { chunkIndex: 9, relevance: 1 }, // somewhat relevant
]
```

The scale is 0 (irrelevant), 1 (somewhat relevant), 2 (relevant), and 3
(highly relevant). Missing chunks have relevance 0. `expectedChunkIndexes` is
temporarily accepted as binary relevance 1, but the dataset uses
`relevantChunks` as its primary source of truth.

Incomplete ground truth can make a good result look wrong. A reranker score or
position is evidence to review a chunk, never evidence for assigning its label.
Read the query and actual chunk content, then edit `relevantChunks` manually.

## Review labels

Set the indexed corpus UUID and run:

```bash
RETRIEVAL_EVAL_REVIEW=true pnpm eval:retrieval
```

For every relevant query, review mode prints the union of vector and reranked
candidates with chunk index, current judgment, vector rank, reranked rank, and a
maximum 200-character content preview. Pay particular attention to
`direct-nodejs`, `paraphrase-delivery-cycle`, and `paraphrase-mentoring`.

After reading the candidates, update that case's `relevantChunks` in
`dataset.ts`. Do not derive labels from vector or reranker scores. Re-run review
mode until the candidate pool is judged, then run `pnpm eval:retrieval` again.

## Metrics

- Hit@K is 1 when any chunk with relevance greater than zero appears in the
  first K results. It treats relevance 1 and relevance 3 equally.
- Reciprocal rank is `1 / rank` of the first result with relevance greater than
  zero. MRR averages it across relevant cases.
- DCG@K is `sum((2^relevance - 1) / log2(rank + 1))` for ranks 1 through K.
- IDCG@K applies the same calculation to the ideal descending relevance order.
- nDCG@K is `DCG@K / IDCG@K`. A document-only case with no chunk judgments has
  IDCG zero, so its nDCG is reported as unavailable and excluded from nDCG
  averages. Irrelevant queries likewise have no relevance-ranking metrics.

For example, relevance `[3, 1]` has DCG@2 of
`7/log2(2) + 1/log2(3) = 7.631`. Reversing it gives
`1/log2(2) + 7/log2(3) = 5.417`, so nDCG is `5.417 / 7.631 = 0.710`.

nDCG is particularly useful for reranking because it rewards putting the most
useful relevant chunks first, whereas Hit@K only asks whether any relevant chunk
was found.

## Run and output

```bash
RETRIEVAL_EVAL_DOCUMENT_ID=<indexed-document-uuid> pnpm eval:retrieval
```

Set `RETRIEVAL_EVAL_ATLAS_DOCUMENT_ID` to the indexed synthetic Atlas fixture
UUID to include the known semantic-scaling case. Its expected primary evidence
is chunk 18; chunk 17 is weaker supporting context. This optional case records
the observed vector-fallback miss without changing retrieval parameters.

`RETRIEVAL_EVAL_TOP_K` defaults to 10. Set
`RETRIEVAL_EVAL_ERROR_ANALYSIS=true` for nDCG-based reranking comparisons.
Setting `RETRIEVAL_EVAL_CONTENT_PREVIEWS=true` also enables analysis and adds
local terminal previews. Set `RETRIEVAL_EVAL_WRITE_RESULTS=true` to write the
gitignored `evaluation/results/retrieval.json` report. JSON output includes
judgments, metrics, ranks, and scores, but never chunk content.
