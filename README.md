# LLM Gateway

API Gateway designed for Large Language Model (LLM) applications. It features semantic caching, worker-thread embedding generation, and circuit breakers to ensure reliability, speed, and cost-efficiency.

## Features

-   **Semantic Caching**: Uses Redis Stack (Vector Search) to cache LLM responses based on the semantic similarity of prompts. If a user asks a similar question to one already answered, the cached response is returned instantly, saving API costs and reducing latency.
-   **High Performance**: Built on [Fastify](https://www.fastify.io/) for low overhead and high throughput.
-   **Worker Pool**: Offloads heavy embedding generation tasks to worker threads to keep the main event loop non-blocking.
-   **OpenAI Compatible API**: Exposes a `/v1/chat/completions` endpoint that works with existing OpenAI client libraries.
-   **Multi-Provider Support**: Integrated with OpenRouter to access a wide range of LLM models.
-   **Resilience**: Includes circuit breaker patterns (via `opossum`) to handle upstream failures gracefully.

## 🛠️ Tech Stack

-   **Runtime**: Node.js & TypeScript
-   **Framework**: Fastify
-   **Database**: Redis Stack (Redis + RediSearch + RedisJSON)
-   **LLM Integration**: OpenRouter SDK, OpenAI SDK
-   **Embeddings**: Local embedding generation (via `@xenova/transformers`) running in worker threads.

## 📋 Prerequisites

-   **Node.js** (v18 or higher recommended)
-   **Docker** & **Docker Compose** (for running Redis Stack)
-   **OpenRouter API Key**

## 📦 Installation

1.  **Clone the repository:**
    ```bash
    git clone <repository-url>
    cd llm-gateway
    ```

2.  **Install dependencies:**
    ```bash
    npm install
    ```

3.  **Environment Setup:**
    Create a `.env` file in the root directory (copy from `.env.example` if available) and add your configuration:
    ```env
    PORT=3000
    REDIS_URL=redis://localhost:6379
    OPENROUTER_API_KEY=your_openrouter_api_key_here
    ```

## 🏃‍♂️ Running the Application

### 1. Start Redis Stack
The application requires Redis Stack for vector search capabilities. Use the provided Docker Compose file:

```bash
npm run docker:up
```

### 2. Development Mode
Run the application in development mode with hot-reloading:

```bash
npm run dev
```

The server will start at `http://localhost:3000`.

### 3. Production Build
Build and start the production server:

```bash
npm run build
npm start
```

## 🔌 API Usage

The gateway exposes an OpenAI-compatible endpoint. You can use it with standard OpenAI libraries by changing the `baseURL`.

### Example Request (cURL)

```bash
curl http://localhost:3000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{
    "messages": [
      { "role": "user", "content": "What is the capital of France?" }
    ]
  }'
```

### Example Usage (OpenAI Node.js SDK)

```javascript
import OpenAI from 'openai';

const client = new OpenAI({
  apiKey: 'dummy', // API Key is handled by the gateway or ignored if not needed for auth yet
  baseURL: 'http://localhost:3000/v1',
});

async function main() {
  const completion = await client.chat.completions.create({
    messages: [{ role: 'user', content: 'Hello world' }],
    model: 'gpt-3.5-turbo', // Model is currently hardcoded or handled by OpenRouter adapter
  });

  console.log(completion.choices[0].message.content);
}

main();
```

## 🏗️ Architecture Highlights

### Semantic Caching Flow
1.  **Request**: User sends a chat completion request.
2.  **Embedding**: The prompt is sent to a worker thread to generate a vector embedding.
3.  **Search**: The system queries Redis for similar vectors (cosine similarity < 0.15).
4.  **Hit**: If a match is found, the cached response is returned immediately.
5.  **Miss**: If no match is found, the request is forwarded to OpenRouter.
6.  **Cache**: The new response is saved to Redis with its vector for future queries.

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## 📄 License

[ISC](LICENSE)
