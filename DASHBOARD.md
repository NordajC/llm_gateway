# LLM Gateway - Dashboard Plan

## Product Goal

Build an operational dashboard for the LLM Gateway that answers:

- How much traffic is flowing through the gateway?
- How much money is being spent and saved?
- How effective is semantic caching?
- Which models and providers are being used?
- Where are latency, errors, and fallback risks coming from?

The dashboard should feel like an internal engineering console: compact, scannable, and optimized for repeated use.

## Recommended Stack

| Layer | Choice | Reason |
|---|---|---|
| Framework | Next.js App Router | Good fit for a `dashboard/` app beside the gateway |
| UI | Tailwind + shadcn/ui | Fast to build dense, consistent dashboard screens |
| Charts | Recharts | Simple line, bar, area, and donut charts |
| Advanced charts | D3.js | Best for embeddings scatter plots and custom interactions |
| Language | TypeScript | Can share or mirror gateway response types |

Start by calling gateway HTTP endpoints from the dashboard. Direct Redis access from Next.js can be added later for admin-only views if needed.

---

## Part 1 - Existing Data: Build These First

The current endpoint is:

```txt
GET /v1/chat/metrics/:date
```

It returns daily aggregate fields:

```ts
{
  request_count: number;
  cache_hit_count: number;
  input: number;
  output: number;
  total: number;
  cost: number;
  cost_saved: number;
}
```

### 1.1 Overview KPI Cards

Show the current day plus delta vs the previous day:

- Total requests: `request_count`
- Cache hit rate: `cache_hit_count / request_count`
- Total cost: `cost`
- Cost saved: `cost_saved`
- Cache ROI: `cost_saved / (cost + cost_saved)`
- Average cost/request: `cost / request_count`

### 1.2 Daily Request Volume

- **Chart:** line chart
- **Y-axis:** `request_count`
- **Use:** shows adoption, traffic spikes, and quiet periods.

### 1.3 Cache Hit Rate

- **Chart:** area or line chart
- **Metric:** `cache_hit_count / request_count * 100`
- **Use:** shows whether semantic caching is improving over time.

### 1.4 Cache Hit vs Miss Ratio

- **Chart:** donut chart for selected day
- **Data:** `cache_hit_count` vs `request_count - cache_hit_count`
- **Use:** quick daily cache effectiveness view.

### 1.5 Daily Cost and Cost Saved

- **Chart:** grouped bar chart
- **Data:** `cost` and `cost_saved`
- **Use:** makes cache value obvious in dollar terms.

### 1.6 Token Usage

- **Chart:** stacked bar chart
- **Data:** `input` and `output`
- **Derived metrics:** `total / request_count`, `output / input`
- **Use:** highlights prompt growth, response verbosity, and expensive traffic days.

### 1.7 Recommended First Backend Improvement

Add a date range endpoint so the dashboard does not need one request per day:

```txt
GET /v1/chat/metrics?start=2026-05-01&end=2026-05-12
```

Return an array of daily records sorted by date:

```ts
type DailyMetrics = {
  date: string;
  request_count: number;
  cache_hit_count: number;
  input: number;
  output: number;
  total: number;
  cost: number;
  cost_saved: number;
};
```

---

## Part 2 - Recommended Instrumentation Additions

These add the most useful and interesting dashboard views.

### 2.1 Latency Tracking

**Goal:** show average, p95, and max latency over time.

Track separate latency for cache hits and cache misses. This makes the cache performance benefit measurable.

**Suggested Redis fields:**

```txt
metrics:daily:{date}
  latency_sum
  latency_count
  latency_max
  cache_hit_latency_sum
  cache_hit_latency_count
  cache_miss_latency_sum
  cache_miss_latency_count
```

Also keep samples for percentiles:

```txt
LPUSH latency:samples:{date} {latencyMs}
LTRIM latency:samples:{date} 0 999
```

**Charts:**

- Line: average latency
- Line: p95 latency
- Bar: cache hit avg latency vs cache miss avg latency

### 2.2 Per-Model Breakdown

**Goal:** understand which models drive cost and traffic.

Pass `completion.model` into metrics writes. For cache hits, use the cached `model`.

**Suggested key:**

```txt
metrics:daily:{date}:model:{model}
```

Track:

- request count
- cache hit count
- input tokens
- output tokens
- total tokens
- cost
- cost saved

**Charts:**

- Stacked bar: cost by model
- Stacked bar: tokens by model
- Donut: request share by model
- Table: most expensive models

### 2.3 Provider and Fallback Tracking

**Goal:** show whether OpenRouter or OpenAI served each request.

Add a `name` field to each provider adapter through `LLMProvider`, then return `{ completion, provider }` from `getCompletion()`.

Track:

```txt
provider:{provider}:request_count
provider:{provider}:error_count
provider:{provider}:latency_sum
provider:{provider}:latency_count
```

**Charts:**

- Donut: provider split
- Line: OpenAI fallback count
- Table: provider latency and error rate

### 2.4 Error Rate and Failure Types

**Goal:** make reliability visible.

Record errors in the outer chat controller catch block and, where possible, provider-specific catches.

Track:

- `error_count`
- `provider_error_count`
- `validation_error_count`
- `cache_error_count`
- `embedding_error_count`

**Charts:**

- Line: error rate percentage
- Stacked bar: errors by type
- KPI card: today error rate

### 2.5 Recent Request Log

**Goal:** power a live table of recent gateway activity.

Use Redis Streams:

```txt
XADD requests:log * request_id "..." model "..." provider "..." latency_ms "..." cost "..." cache_hit "true" tokens_total "..."
XTRIM requests:log MAXLEN ~ 1000
```

Add:

```txt
GET /v1/requests/recent?limit=50
```

Avoid storing full prompts by default. Store a short prompt preview, a prompt hash, or no prompt text at all depending on privacy requirements.

**UI:**

- Live request table
- Filters for model, provider, and cache hit/miss
- Badges for cache hit, fallback, and error

### 2.6 Cache Quality and Similarity Scores

**Goal:** show whether cache hits are strong or borderline.

In `findSimilar()`, record the Redis vector search `score` for cache hits. Bucket scores into ranges:

```txt
0.00-0.05
0.05-0.10
0.10-0.15
0.15+
```

**Charts:**

- Histogram: cache hit similarity score distribution
- Line: average similarity score over time
- KPI: borderline hit percentage

A spike near the threshold means cached answers may be less reliable and `SIMILARITY_THRESHOLD` may need tuning.

### 2.7 Streaming Metrics

**Goal:** measure streamed response experience.

For streaming requests, track:

- time to first token
- total stream duration
- streamed chunk count
- tokens per second, if usage data is available

**Charts:**

- Line: time to first token
- Line: total stream duration
- Distribution: stream duration buckets

### 2.8 Embedding and Worker Metrics

**Goal:** observe the local embedding pipeline.

Track:

- embedding generation latency
- worker pool failures
- worker queue depth, if available
- embedding cache/search failures

**Charts:**

- Line: embedding latency
- KPI: worker failures today
- Bar: cache search latency vs provider latency

### 2.9 Semantic Embeddings Scatter Plot

**Goal:** visualize cached prompt clusters.

Add:

```txt
GET /v1/cache/embeddings
```

Implementation idea:

1. `SCAN` `cache:entry:*` keys.
2. Read `prompt_vector`, `prompt_text`, `model`, `cost`.
3. Decode vectors from Redis blobs.
4. Run PCA to reduce 384 dimensions to 2.
5. Return `{ x, y, prompt_preview, model, cost }`.

**Chart:**

- D3 scatter plot
- Color by model or cluster
- Tooltip with prompt preview and model

Subsample to 500-1000 points if the cache grows large.

---

## Part 3 - Dashboard Pages

```txt
/overview   KPI cards, request volume, cost, cache hit rate
/costs      cost over time, cost saved, model spend
/cache      hit rate, similarity histogram, cache ROI, embeddings scatter
/models     model usage, tokens, cost, cache hit rate by model
/providers  provider split, fallback count, provider latency/errors
/latency    avg/p95 latency, cache hit vs miss latency, stream timing
/requests   recent request log table
/errors     error rate, failure types, recent failures
```

## Build Order

1. Build `/overview` using the existing `GET /v1/chat/metrics/:date` endpoint.
2. Add the date range metrics endpoint.
3. Add latency, model, provider, and error instrumentation.
4. Build `/costs`, `/models`, `/providers`, and `/latency`.
5. Add Redis Streams request logging and build `/requests`.
6. Add similarity score tracking and cache quality charts.
7. Add worker/embedding metrics.
8. Add the embeddings scatter plot last.

## Implementation Notes

- Keep dashboard cards compact and number-heavy.
- Prefer tables for diagnostics and charts for trends.
- Use consistent date filtering across all pages.
- Make all cost values display in USD with enough precision for small LLM costs.
- Do not expose secrets or full prompt content in dashboard responses.
- Treat `npm run build` as the minimum backend verification after instrumentation changes.
