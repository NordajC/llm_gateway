Software Design Document: Resilient LLM Optimization Gateway

Attribute

Detail

Author: Jordan Chong

Status

MVP Specification

Version

1.0.0

Tech Stack

Node.js (Fastify), Redis Stack, Transformers.js, Opossum

1. System Overview

1.1 The Problem

Production LLM applications face three critical issues:

Cost: Redundant queries (e.g., "Explain recursion" vs "What is recursion") generate unnecessary billable tokens.

Latency: Round-trip times to OpenAI/Anthropic often exceed 2-5 seconds.

Reliability: Provider outages cause immediate application failure.

1.2 The Solution

A Resilient API Gateway acting as a middleware proxy. It intercepts requests to provide:

Semantic Caching: Uses vector similarity to serve cached responses for "intent-matched" queries (saving money/time).

Circuit Breakers: Detects provider failures and automatically reroutes traffic to a fallback provider (ensuring uptime).

Non-Blocking Throughput: Offloads heavy vector calculations to Worker Threads to keep the API responsive.

2. Architecture Design

The system follows a Gateway Pattern enhanced with Sidecar Workers for ML tasks.

2.1 High-Level Data Flow

Client sends POST /v1/chat/completions.

Gateway (Main Thread) validates the schema.

Worker Thread computes the text embedding (Vector) for the prompt.

Redis Service performs a Vector Similarity Search (KNN).

IF Match (> 0.95): Return cached response immediately.

IF Miss: Proceed to Provider Logic.

Circuit Breaker wraps the call to the Primary Provider (OpenAI).

IF Success: Stream response to client AND buffer chunks for the cache.

IF Fail: Trip circuit -> Reroute to Secondary Provider (Anthropic).

2.2 Component Interaction

Fastify Server: Handles HTTP/SSE connections.

Worker Pool (Piscina/Worker Threads): Runs Xenova/transformers.js to convert text to vectors (384 dimensions).

Redis Stack:

RediSearch: Stores vectors and handles KNN queries.

RedisJSON: Stores the actual cached text and metadata.

3. Database Design (Redis)

We rely on Redis Stack for hybrid vector and document storage.

3.1 Key Namespaces

cache:entry:{uuid} -> The JSON document containing the cache data.

metrics:daily:{date} -> Hash map for tracking daily stats.

3.2 Schema: cache:entry (JSON)

{
  "prompt_text": "Explain Quantum Physics like I'm 5",
  "prompt_vector": [0.123, 0.432, ...],  // Float32 Array (384 dims)
  "response_text": "Imagine you have a magical coin...",
  "model_used": "gpt-4o-mini",
  "provider": "openai",
  "metadata": {
    "tokens_input": 15,
    "tokens_output": 150,
    "cost_saved": 0.00045,
    "created_at": 1715000000
  }
}


3.3 Index Definition (RediSearch)

We create an index idx:llm_cache on the prompt_vector field.

Algorithm: HNSW (Hierarchical Navigable Small World) for speed.

Distance Metric: Cosine Similarity.

Threshold: 0.95 (Configurable via ENV).

4. API Specification

4.1 Endpoint: POST /v1/chat/completions

Description: Unified endpoint compatible with OpenAI's client SDKs.

Request Body:

{
  "messages": [
    { "role": "user", "content": "Hello world" }
  ],
  "model": "gpt-4o-mini", // Optional preference
  "stream": true
}


Headers:

x-request-id: UUID (Generated if missing)

Response (Streamed):
Standard Server-Sent Events (SSE) format matching OpenAI.

Response (Error - All Circuits Open):

{
  "error": {
    "code": "upstream_unavailable",
    "message": "All LLM providers are currently unreachable. Please try again later."
  }
}


4.2 Endpoint: GET /health

Description: Checks Redis connection and Worker Thread status.

4.3 Endpoint: GET /metrics

Description: Returns business metrics for observability.

{
  "uptime": 3600,
  "cache_hit_rate": 0.35,
  "total_cost_saved_usd": 4.50,
  "circuit_status": {
    "openai": "OPEN",
    "anthropic": "CLOSED"
  }
}


5. Resilience & Configuration

5.1 Circuit Breaker Policy (Opossum)

Timeout: 10,000ms (If provider takes too long, fail fast).

Error Threshold: 50% (If half of requests fail, trip the breaker).

Reset Timeout: 30,000ms (Wait 30s before trying to recover).

5.2 Environment Variables (.env)

# Server
PORT=3000
NODE_ENV=development

# Redis
REDIS_URL=redis://localhost:6379

# AI Providers
OPENAI_API_KEY=sk-...
ANTHROPIC_API_KEY=sk-...

# Semantic Cache
SIMILARITY_THRESHOLD=0.95


6. Project Structure (Scaffold)

.
├── docker-compose.yml       # Redis Stack + App
├── scripts
│   └── mock-server.js       # Standalone script to simulate OpenAI outages
├── src
│   ├── app.ts               # Fastify entry point
│   ├── config
│   │   └── env.ts           # Zod env validation
│   ├── controllers
│   │   └── chat.ts          # Main request handler
│   ├── lib
│   │   ├── cache.ts         # Redis Vector logic
│   │   ├── circuit.ts       # Opossum wrappers
│   │   └── worker-pool.ts   # Worker thread manager
│   ├── services
│   │   ├── openai.ts        # Provider Adapter
│   │   └── anthropic.ts     # Fallback Adapter
│   ├── types
│   │   └── index.ts         # Shared interfaces (CacheEntry, etc.)
│   └── workers
│       └── embedding.ts     # CPU-heavy Transformer logic
└── test
    └── simulation.ts        # Script to run load tests

7. Implementation Roadmap

Phase 1: The "plumbing"

[ x ] Initialize Fastify + TypeScript.

[ x ] Set up docker-compose with Redis Stack.

[ x ] Implement the POST endpoint (Passthrough only).

Phase 2: The "Brain" (Vectors)

[ x ] Set up Worker Threads.

[ x ] Implement transformers.js inside the worker.

[ x ] Implement Redis Vector Search logic.

Phase 3: The "Shield" (Resilience)

[ x ] Wrap OpenAI calls in Opossum.

[ x ] Build the Fallback logic (Anthropic).

[ x ] Create the mock server to test failures.

Phase 4: Observability

[ ] Add Request ID tracing (Pino).

[ ] Build the /metrics endpoint.