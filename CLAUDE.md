# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
# Start Redis Stack (required before running the app)
npm run docker:up

# Development (hot-reload via nodemon + ts-node)
npm run dev

# Production build then run
npm run build
npm start

# Lint
npm run eslint src/**/*.ts

# Stop Redis
npm run docker:down
```

There are no automated tests. `test/simulation.ts` is a manual load-test script and `test/test-redis-search.ts` is a manual Redis probe — run them with `ts-node test/<file>.ts`.

## Environment Variables

Validated at startup by Zod in `src/config/env.ts`. Required variables:

| Variable | Default | Notes |
|---|---|---|
| `PORT` | `3000` | |
| `REDIS_URL` | `redis://localhost:6379` | Must be Redis Stack (not plain Redis) |
| `OPENROUTER_API_KEY` | — | Primary provider key |
| `OPENAI_API_KEY` | optional | Fallback provider |
| `ANTHROPIC_API_KEY` | optional | Referenced in DESIGN.md but not yet wired |
| `SIMILARITY_THRESHOLD` | `0.95` | Cosine similarity cutoff for cache hits |

## Architecture

### Request Flow

```
POST /v1/chat/completions
  → chatController (src/controllers/chat.ts)
      → workerPool.getEmbedding()       # offload to worker thread
      → findSimilar(vector)             # KNN search in Redis
          → cache HIT: return cached response + recordMetric()
          → cache MISS:
              → getCompletion([openRouterAdapter, openAIAdapter], params)
                  # tries providers in order; each is wrapped in an opossum circuit breaker
              → saveToCache()           # fire-and-forget, non-blocking
              → recordMetric()
```

### Key Components

**`src/adapters/`** — Provider adapters all implement `LLMProvider` (defined in `base.ts`). Each adapter wraps its API call in an opossum circuit breaker via `createCircuit()`. Currently: `openrouter.ts` (primary) and `openai.ts` (fallback). Adding a new provider means implementing the `LLMProvider` interface and adding it to the `providers` array in `chat.ts`.

**`src/lib/cache.ts`** — All Redis logic. Uses `ioredis` directly (not the `redis` package, which is also installed but unused). The vector index `idx:llm_cache` is created on startup with HNSW/Cosine over 384-dimensional Float32 vectors. Cache entries are stored as Redis Hashes under the `cache:entry:{uuid}` namespace with a 7-day TTL.

**`src/lib/worker-pool.ts`** — Single `Worker` thread running `src/workers/embeddings.ts`. The pool maps request UUIDs to promise resolve/reject callbacks; the worker posts back `{ id, status, vector }`. The worker loads `@xenova/transformers` (heavy ML model), which causes a noticeable cold-start delay on first request.

**`src/lib/circuit.ts`** — Opossum config: 60s timeout, 50% error threshold, 30s reset. 4xx errors are filtered out (not counted as failures); 5xx errors trip the breaker.

**`src/lib/metrics.ts`** — Fire-and-forget Redis `HINCRBY` writes to `metrics:daily:{YYYY-MM-DD}` hashes. Surfaced by `GET /metrics` via `src/controllers/metrics.ts`.

### Redis Data Model

- `cache:entry:{uuid}` — Hash: `prompt_vector` (Float32 blob), `prompt_text`, `response_text`, `model`. Indexed by `idx:llm_cache`.
- `metrics:daily:{date}` — Hash: `request_count`, `input_token`, `output_token`, `total_token_usage`, `cost_usd`.

### Similarity Threshold

The cosine distance threshold is hardcoded to `0.15` in `cache.ts:99` (not the `SIMILARITY_THRESHOLD` env var, which is parsed but not currently applied). A score ≤ 0.15 means the prompts are semantically similar enough to serve the cached response.

### Known Gaps / In-Progress Items

- `/metrics` endpoint (`src/controllers/metrics.ts`) is registered but its implementation status is unclear — verify before relying on it.
- `src/lib/circuit.ts` exports `createCircuit` but it is only used inside the adapters; it is not applied at the controller level.
- Streaming cache: streamed responses are buffered and cached after the stream ends, but `model === 'unknown'` guards the save — verify this path works end-to-end.
- `OPENROUTER_API_KEY` is read directly from `process.env` in the adapter (not from the validated `env` object) — keep them in sync.
