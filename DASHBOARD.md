# LLM Gateway — Dashboard Plan

## Tech Stack

| Layer | Choice | Reason |
|---|---|---|
| Framework | Next.js (App Router) | Server components fetch Redis directly — no extra API hop |
| UI primitives | shadcn/ui + Tailwind | Unstyled, composable, visually clean |
| Charts | Recharts | Declarative, React-native, plays well with Tailwind colour tokens |
| Embeddings chart | D3.js | Custom zoom/pan/force interactions Recharts can't do |
| Language | TypeScript | Shared types with the gateway |

---

## Part 1 — Existing Data (build these first)

The current `/v1/chat/metrics/:date` endpoint already exposes everything below.
No backend changes needed — just build the frontend.

### 1.1 Daily Request Volume
- **Chart:** Line chart, x = date, y = `request_count`
- **Data:** `GET /v1/chat/metrics/:date` → `request_count`

### 1.2 Cache Hit Rate
- **Chart:** Line chart with area fill, y = `cache_hit_count / request_count * 100` (%)
- **Data:** `cache_hit_count`, `request_count`
- **Callout card:** today's hit rate % with delta vs yesterday

### 1.3 Daily Cost & Cost Saved
- **Chart:** Grouped bar — `cost_usd` vs `cost_saved_usd` per day
- **Insight:** shows ROI of the semantic cache in dollar terms

### 1.4 Token Usage Split
- **Chart:** Stacked bar — `input_token` vs `output_token` per day
- **Data:** `input`, `output`, `total`

### 1.5 Cache Hit vs Miss Ratio
- **Chart:** Donut chart, single day view
- **Data:** `cache_hit_count` vs `request_count - cache_hit_count`

### 1.6 Summary Stat Cards (top of dashboard)
Four KPI cards updated daily:
- Total requests
- Cache hit rate %
- Total cost (USD)
- Total cost saved (USD)

---

## Part 2 — Backend Additions

These require instrumentation changes before the charts can be built.

---

### 2.1 Per-Model Breakdown

**Goal:** Stacked bar of cost/tokens broken down by model (GPT-4o-mini vs GPT-4o vs OpenRouter models).

**Steps:**
1. `src/lib/metrics.ts` — add `model` param to `recordMetric(token, model)` and `recordCacheHit(usage, model)`
2. Write to a secondary key: `metrics:daily:{date}:model:{model}` alongside the existing aggregate key
3. Add `GET /v1/chat/metrics/models/:date` endpoint in `metrics.ts` controller — scan all `metrics:daily:{date}:model:*` keys and return a map of `{ [model]: { input, output, cost } }`
4. `src/controllers/chat.ts` — pass `completion.model` into `recordMetric` and `recordCacheHit` calls

**Charts:**
- Stacked bar: cost per model per day
- Stacked bar: tokens per model per day
- Pie: model distribution by request count

---

### 2.2 Latency Tracking

**Goal:** Line chart of average + p95 response latency over time.

**Steps:**
1. `src/controllers/chat.ts` — record `const start = Date.now()` before `getCompletion()`, compute `const latency = Date.now() - start` after
2. `src/lib/metrics.ts` — add `recordLatency(latencyMs: number)`:
   - `HINCRBYFLOAT metrics:daily:{date} latency_sum {latencyMs}`
   - `HINCRBY metrics:daily:{date} latency_count 1`
   - `LPUSH latency:samples:{date} {latencyMs}` + `LTRIM latency:samples:{date} 0 999` (keep last 1000 samples for percentile calc)
3. `GET /v1/chat/metrics/:date` — add `latency_avg` (sum/count) and `latency_p95` (sort samples, take 95th index) to the response
4. Pass `latency` into `recordMetric` call in `chat.ts`

**Charts:**
- Line: average latency per day
- Line: p95 latency per day (overlay on same chart)

---

### 2.3 Provider Tracking

**Goal:** Know which provider (OpenRouter vs OpenAI fallback) served each request and how often the circuit breaker trips.

**Steps:**
1. `src/controllers/chat.ts` — modify `getCompletion()` to return `{ completion, provider: string }` alongside the result (each adapter can expose a `name` property)
2. Add `name = 'openrouter'` to `OpenRouterAdapter` and `name = 'openai'` to `OpenAIAdapter` via the `LLMProvider` interface
3. `src/lib/metrics.ts` — add `recordMetric(token, model, provider)` and write `HINCRBY metrics:daily:{date} provider:{provider} 1`
4. `GET /v1/chat/metrics/:date` — return provider counts in response

**Charts:**
- Donut: provider split (OpenRouter vs OpenAI) per day
- Line: OpenAI fallback count per day (proxy for circuit breaker health)

---

### 2.4 Error Rate

**Goal:** Track request errors over time as a % of total requests.

**Steps:**
1. `src/lib/metrics.ts` — add `recordError()`: `HINCRBY metrics:daily:{date} error_count 1`
2. `src/controllers/chat.ts` outer catch — call `recordError()` before sending the 500
3. `GET /v1/chat/metrics/:date` — include `error_count` in response
4. Compute `error_rate = error_count / request_count * 100` in the dashboard

**Charts:**
- Line: error rate % per day
- Stat card: today's error rate with colour indicator (green < 1%, amber < 5%, red ≥ 5%)

---

### 2.5 Similarity Score Histogram

**Goal:** Histogram showing the distribution of cache hit similarity scores — how confident are the cache hits?

**Steps:**
1. `src/lib/cache.ts findSimilar()` — on a cache hit, bucket the score into ranges: `0–0.05`, `0.05–0.10`, `0.10–0.15`
2. `src/lib/metrics.ts` — add `recordSimilarityBucket(bucket: string)`: `HINCRBY metrics:daily:{date} similarity:{bucket} 1`
3. `GET /v1/chat/metrics/:date` — return similarity bucket counts
4. Alternatively: `LPUSH similarity:scores:{date} {score}` + `LTRIM` for a raw distribution

**Charts:**
- Histogram / bar: count of cache hits per similarity bucket
- Insight: a spike in the 0.10–0.15 bucket means borderline hits — consider tightening `SIMILARITY_THRESHOLD`

---

### 2.6 Request Log (Redis Streams)

**Goal:** Live feed table of recent requests — prompt snippet, model, provider, latency, cost, cache hit.

**Steps:**
1. `src/lib/metrics.ts` — add `logRequest(entry: RequestLogEntry)`:
   ```ts
   XADD requests:log * prompt "..." model "..." provider "..." latency_ms "..." cost "..." cache_hit "true/false" tokens_total "..."
   XTRIM requests:log MAXLEN ~ 1000
   ```
2. `src/controllers/chat.ts` — call `logRequest()` at the end of both cache-hit and cache-miss paths
3. New endpoint `GET /v1/requests/recent?limit=50` — `XREVRANGE requests:log + - COUNT 50`, parse entries, return array
4. New route file `src/controllers/requests.ts`, registered in `app.ts`

**Charts / UI:**
- Live table: timestamp, prompt (truncated), model, provider, latency, cost, cache hit badge
- Sortable/filterable by model, provider, cache hit

---

### 2.7 Semantic Embeddings Scatter Plot

**Goal:** 2D scatter of all cached prompt embeddings — see semantic clusters of what users are asking about.

**Steps:**
1. New endpoint `GET /v1/cache/embeddings`:
   - `SCAN` for all `cache:entry:*` keys
   - `HGETALL` each: extract `prompt_vector` (Float32 blob), `prompt_text`, `model`
   - Decode each blob back to `Float32Array`
   - Run PCA (2 components) server-side using `ml-pca` npm package — fast, no Python needed
   - Return array of `{ x, y, prompt_text, model, cost }`
2. New route in `src/controllers/cache.ts`
3. Dashboard: D3 scatter plot, colour-coded by model, hover tooltip shows prompt snippet
4. Optional: add k-means clustering labels (colour by cluster, not model) for a more "organic" feel

**Notes:**
- PCA on 384-dim vectors is cheap even for thousands of entries
- Subsample to 500 points max if the cache grows large
- This is the most unique chart in the dashboard — worth the effort

---

## Part 3 — Dashboard Pages

```
/                     → Overview (KPI cards + daily sparklines)
/metrics              → Full time-series charts (cost, tokens, requests, latency)
/models               → Per-model breakdown charts
/cache                → Cache hit rate, similarity histogram, embeddings scatter
/requests             → Live request log table
/providers            → Provider split, circuit breaker health
```

---

## Build Order

1. **Backend instrumentation first** (Parts 2.1–2.6) — no frontend blocked on this
2. **Next.js project scaffold** — set up alongside the gateway (monorepo or separate `dashboard/` dir)
3. **Part 1 charts** — build and validate with live data from existing endpoints
4. **Part 2 charts** — add as backend endpoints land
5. **Embeddings scatter** — last, after the rest is stable
