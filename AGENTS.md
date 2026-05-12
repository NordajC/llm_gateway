# Repository Guidelines

## Project Structure & Module Organization

This is a Node.js/TypeScript Fastify gateway for LLM requests, semantic caching, and provider failover. Runtime source lives in `src/`:

- `src/app.ts` starts Fastify, registers routes, and initializes Redis/cache services.
- `src/controllers/` contains HTTP route handlers such as chat completions and metrics.
- `src/adapters/` wraps upstream LLM providers (`openai`, `openrouter`) behind a shared base interface.
- `src/lib/` holds cache, circuit breaker, metrics, pricing, and worker pool logic.
- `src/schema/` contains request schemas; `src/types/` contains shared TypeScript types.
- `src/workers/` contains worker-thread embedding generation.

Tests and manual checks live in `test/`. Generated build output is in `dist/`; do not edit it by hand. Operational files are at the repo root: `Dockerfile`, `docker-compose.yml`, `.env`, and docs such as `DESIGN.md`.

## Build, Test, and Development Commands

- `npm install` installs dependencies from `package-lock.json`.
- `npm run docker:up` starts Redis Stack with Docker Compose.
- `npm run docker:down` stops Docker services.
- `npm run dev` runs `src/app.ts` with `nodemon` and `ts-node`.
- `npm run build` runs `tsc` and emits JavaScript into `dist/`.
- `npm start` runs the compiled server from `dist/app.js`.
- `npm run lint` runs ESLint over `src/**/*.ts` when config is present.

For Redis-specific manual checks, run files in `test/` with `npx ts-node`, for example `npx ts-node test/test-redis-search.ts`.

## Coding Style & Naming Conventions

Use TypeScript with `strict`, `noImplicitAny`, and `strictNullChecks` enabled. Prefer domain types from `src/types/` and validation from `src/schema/`. Keep modules grouped by responsibility. Use kebab-case filenames (`worker-pool.ts`) and camelCase for variables/functions. Match surrounding style, and keep comments focused on non-obvious behavior.

## Testing Guidelines

There is no formal test framework configured yet. Treat `npm run build` as the minimum verification for all changes. For cache, Redis search, and streaming behavior, add focused scripts under `test/` and document how to run them. Redis tests require `npm run docker:up` first.

## Commit & Pull Request Guidelines

Git history currently only shows an initial commit, so no strict convention is established. Use short, imperative commit messages such as `Add provider fallback metrics` or `Fix Redis cache hit formatting`. Pull requests should describe behavior changes, list verification commands, note required environment variables, and include request/response examples for API changes.

## Security & Configuration Tips

Store secrets only in `.env`; do not commit API keys. Required local settings include `PORT`, `REDIS_URL`, and `OPENROUTER_API_KEY`. Avoid logging raw secrets or full provider payloads unless needed for local debugging.
