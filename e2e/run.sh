#!/usr/bin/env bash
# Run from the repository root. Never point the test worker at the user's queue.
set -euo pipefail

export POSTGRES_USER=retrieval_ops POSTGRES_DB=retrieval_ops POSTGRES_PASSWORD=retrieval_ops
export POSTGRES_PORT=127.0.0.1:25432 REDIS_PORT=127.0.0.1:26379 QDRANT_HTTP_PORT=127.0.0.1:26333
export DATABASE_URL=postgresql://retrieval_ops:retrieval_ops@127.0.0.1:25432/retrieval_ops
export REDIS_URL=redis://127.0.0.1:26379 QDRANT_URL=http://127.0.0.1:26333
export QDRANT_API_KEY='' QDRANT_COLLECTION=qa_chunks
export OPENROUTER_BASE_URL=http://127.0.0.1:23901 OPENROUTER_API_KEY=test-only
export EMBEDDING_MODEL=test-embedding GENERATION_MODEL=test-generation RERANK_ENABLED=false
if [[ "${E2E_LOCAL_E5:-0}" == "1" ]]; then
  export EMBEDDING_MODEL=Xenova/multilingual-e5-small EMBEDDING_BATCH_SIZE=4
fi
export APP_USERNAME=qa APP_PASSWORD=qa-only-test-password
export E2E_URL=http://127.0.0.1:3100
unset E2E_SITES

uploads=$(mktemp -d)
export LOCAL_STORAGE_ROOT="$uploads"
project="retrieval-qa-$(node -p 'crypto.randomUUID()')"
compose=(docker compose --env-file /dev/null -f docker-compose.yml -p "$project")

cleanup() {
  "${compose[@]}" down --volumes
  rm -rf -- "$uploads"
}
trap cleanup EXIT

"${compose[@]}" up -d --wait --wait-timeout 90
node node_modules/drizzle-kit/bin.cjs migrate
node node_modules/next/dist/bin/next build --webpack
node node_modules/@playwright/test/cli.js test "$@"
