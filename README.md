# RetrievalOps

Upload PDF, Markdown or UTF-8 text at `/documents`. Once a file is indexed, open
`/ask` to search across the library or choose a single document. Follow the
numbered citations to inspect the retrieved passages. Scanned PDFs require OCR.

## Local development

Use Node.js 22.13+ and the pnpm version pinned in `package.json`. Install Docker
with Compose v2. Create `.env` from `.env.example` if needed and configure
`OPENROUTER_API_KEY` and available models. The Next.js app and ingestion worker
must share the same database, queue, collection and document storage directory.

```sh
pnpm install --frozen-lockfile
docker compose up -d --wait
pnpm db:migrate
pnpm worker:start
```

In a second terminal, run `pnpm dev` and open <http://localhost:3000>. The local
app requires APP_USERNAME and APP_PASSWORD (at least 12 characters) in
`.env` and uses Redis for sessions. Document
text is sent to OpenRouter for embeddings. Questions and context are sent for
generation, and optional reranking also uses the provider.

## Checks

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm exec playwright install chromium
pnpm test:e2e
```

The end-to-end command requires Bash and Docker. It creates a separate Compose
project, migrates PostgreSQL, builds Next.js with Webpack, and runs Chromium at
desktop and phone viewport sizes. Keep loopback ports 3100, 23901, 25432, 26333
and 26379 free. Set `CHROMIUM_PATH` to use an existing Chromium executable.

Playwright starts the app, the ingestion worker and a deterministic OpenRouter
stand-in. Real Redis, BullMQ, PostgreSQL, Qdrant and PDF extraction are exercised.
The runner removes its own volumes and uploaded files on exit. This suite checks
the application flow. See [retrieval evaluation](evaluation/retrieval/README.md)
for model quality measurements using a labeled corpus.

## ChatGPT Sites

The [current private deployment](https://retrieval-ops.tealturtle32.chatgpt.site)
was rebuilt from the local project. Its library is independent of the
[previous deployment](https://retrieval-ops-danelli.mi-danellix.chatgpt.site).
The current deployment
has a separate source repository managed by Sites. It reuses the UI, text
normalization and chunking. Its Worker uses D1 and R2, with a separate library
for each signed-in user. PDFs are parsed in the browser. The hosted version
ranks passages by matching keywords and returns quoted text with citations.
It does not use the local database, vector service, queue or OpenRouter key.
The hosted limits are 10 MB, 1 million extracted characters and 2,000 PDF pages
per file. Changes here do not automatically update the hosted repository.

To test a locally built Sites Worker with its local D1 and R2 bindings, run
`E2E_SITES=1 E2E_URL=http://127.0.0.1:8794 pnpm exec playwright test` from this
repository. The Sites suite supplies simulated identity headers on loopback.
