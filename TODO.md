# TODO — Bug Fixes

## Critical

- [x] **Cache hits always return 500** (`src/controllers/chat.ts:57`)
  `recordMetric(res.usage)` — `findSimilar()` returns `{ response_text, model, score }` with no `usage` field. Fix: either skip `recordMetric` on cache hits, or store and return usage data from the cache entry.

- [x] **`calculateCosts()` crashes on unknown models** (`src/lib/pricing.ts:32`)
  `priceMap[model].input` throws if the model isn't in the map (e.g. OpenRouter's `"openai/gpt-oss-20b:free"`). Fix: add a null guard and return `0` as a fallback.

- [x] **Worker crash = all requests hang forever** (`src/lib/worker-pool.ts`)
  No `worker.on('error')` or `worker.on('exit')` handler. If the worker dies, every pending promise in `pendingRequests` is stuck indefinitely. Fix: add both handlers to reject all pending requests and restart the worker.

- [x] **Production build breaks for embeddings** (`src/lib/worker-pool.ts:18`)
  Worker is hardcoded to load `embeddings.ts` with `ts-node/register`. After `npm run build`, `__dirname` is `dist/lib/` but the compiled file is `dist/workers/embeddings.js`. Fix: detect environment and load `.js` in production, or use a conditional path based on `process.env.NODE_ENV`.

## High

- [x] **Metrics 404 response hangs** (`src/controllers/metrics.ts:23`)
  `reply.status(404)` is missing `.send()`. Fastify never finalizes the response and the client times out. Fix: change to `reply.status(404).send({ error: 'No data for this date' })`.

## Medium

- [x] **`SIMILARITY_THRESHOLD` env var is ignored** (`src/lib/cache.ts:99`)
  Threshold is hardcoded to `0.15` despite being parsed in `env.ts`. Fix: import `env` and use `env.SIMILARITY_THRESHOLD` (after converting from cosine similarity to cosine distance as needed).

- [x] **`OPENROUTER_API_KEY` not validated at startup** (`src/adapters/openrouter.ts:18`)
  Read directly from `process.env`, bypassing the Zod schema. A missing key causes a silent auth failure at request time. Fix: add `OPENROUTER_API_KEY` to `env.ts` schema and use `env.OPENROUTER_API_KEY` in the adapter.

- [ ] **Request schema never registered** (`src/schema/chat.ts`)
  `chatSchema` is defined but never imported or passed to the route in `chat.ts`. Fastify validation is fully bypassed. Fix: pass `{ schema: chatSchema }` as the route options in `chatController`.

## Low

- [ ] **Metric pipeline errors silently dropped** (`src/lib/metrics.ts:17`)
  `pipeline.exec()` is not awaited and has no `.catch()`. Fix: add `.catch(err => console.error('Metrics write failed:', err))`.

- [ ] **Dead imports in metrics controller** (`src/controllers/metrics.ts:4-5`)
  `DPTForDepthEstimation` and `regex` are imported but never used. Fix: remove both import lines.

- [ ] **Dev placeholder in error handler** (`src/controllers/chat.ts:146`)
  `reply.status(500).send({ error: "testing" })` is a leftover. Fix: replace with a meaningful message like `{ error: 'Internal server error' }`.
