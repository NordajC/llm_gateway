# Gotchas

## Overview Chart Readability And Axis Scaling

### What Happened

The `/overview` dashboard charts had a few related UI issues:

- `Selected Day Hit Mix` used large hit/miss boxes inside a parent card, which made it feel like a card inside a card and consumed too much vertical space.
- `Token Usage` could render without y-axis labels when the selected range contained all-zero token data.
- `Request Volume`, `Cache Hit Rate`, `Cost And Savings`, and `Token Usage` had crowded x-axis date labels for multi-day ranges.
- Empty `Request Volume` and `Token Usage` charts showed a y-axis top value of `4`, which was confusing without knowing it was an empty-state scale.

### Why It Happened

The charts relied too much on default Recharts behavior. That was fine for ideal data, but weak for dashboard empty states:

- All-zero stacked token bars caused Recharts to suppress `Token Usage` y-axis tick labels.
- Passing every daily date label directly to the x-axis made 14-day and 30-day ranges too dense.
- The hit/miss summary was modeled as two large stat cards even though it belonged inside a single summary panel.
- The API/dashboard data shape may include current fields such as `input` and `output`, or older Redis-style fields such as `input_token` and `output_token`, so chart inputs needed explicit normalization.

The `4` y-axis top is intentional for empty data. `getRoundedTop(0)` returns `4` so an empty chart still has a readable scale instead of collapsing. When real data exists, the axis automatically scales up to a rounded ceiling based on the largest value in the selected range.

### How It Was Fixed

The overview chart component now:

- Normalizes metric values before they reach Recharts, including fallback support for `input_token`, `output_token`, and `total_token`.
- Provides explicit y-axis ticks and domains for request, hit-rate, cost, and token charts.
- Samples x-axis date ticks to a maximum of six labels while keeping the final date visible.
- Uses grouped input/output bars for `Token Usage` instead of stacked all-zero bars, which prevents the missing y-axis label edge case.
- Replaces the large hit/miss nested boxes with one progress bar and compact rows separated by dividers.
- Uses the same dashboard card styling, typography, and subdued background treatment as the rest of the overview page.

### Future Dashboard Chart Guidelines

For new dashboard charts:

- Do not rely only on chart-library auto ticks. Define explicit y-axis ticks and a domain, including a readable empty-state scale.
- Treat all-zero data, missing data, and low-volume data as first-class states. Verify each one before calling the chart done.
- Keep x-axis date labels sparse. For small dashboard cards, cap visible date ticks around five or six labels and preserve the end date.
- Normalize API data at the chart boundary so older field names or stringified numeric values do not break scales.
- Avoid card-in-card chart layouts. Use dividers, compact rows, progress bars, or inline summaries inside a single panel.
- Keep legends visible but compact, and make sure labels explain units such as percent, dollars, requests, or tokens.
- Use one font family across the dashboard and avoid decorative gradients or opacity choices that reduce readability.
- Verify with Playwright on desktop and mobile. Check that y-axis labels exist, x-axis labels are not cramped, legends fit, and there is no horizontal overflow.

## Dashboard RAM Spike From Next.js Turbopack

### What Happened

Running the Docker stack and opening the dashboard caused system RAM usage to jump sharply, from roughly 7 GB to the low 20 GB range.

Docker was initially suspected because the spike happened while Redis/API services were running. After checking container memory with `docker stats`, the containers were not the main source:

- `redis-stack` was around 129-140 MiB.
- `gateway` was around 23 MiB.

The actual spike happened when the dashboard frontend compiled with Next.js 16's default Turbopack dev server. Opening the dashboard triggered compilation of `/`, and Turbopack spawned a very large number of PostCSS worker processes:

- Process name pattern: `dashboard/.next/dev/build/postcss.js`
- Observed count: 2,351 dashboard/PostCSS-related processes
- Aggregate RSS sample: around 40 GB

This matched the user-visible RAM pressure.

### Why It Happened

The dashboard is a Next.js app created with `create-next-app`, not Vite. Next.js 16 defaults to Turbopack for `next dev` and `next build`.

The dashboard CSS imports Tailwind/PostCSS tooling through `dashboard/src/app/globals.css`:

```css
@import "tailwindcss";
@import "tw-animate-css";
@import "shadcn/tailwind.css";
```

Turbopack is a Rust-based bundler. For JavaScript-based PostCSS processing, it delegates work to Node.js worker processes. In this project, the Turbopack/PostCSS path did not settle into a small bounded worker pool. It repeatedly spawned `postcss.js` worker processes during CSS compilation.

The production build also hit the same Turbopack/PostCSS path and failed with an internal Turbopack error involving:

```txt
PostCssTransformedAsset -> evaluate_webpack_loader -> creating new process -> binding to a port
```

This points to a Turbopack/PostCSS interaction in this Next 16 + Tailwind v4 setup, not intentional app logic.

### How It Was Fixed

The dashboard scripts were changed to use webpack instead of Turbopack by default:

```json
{
  "dev": "next dev --webpack",
  "dev:turbo": "next dev",
  "build": "next build --webpack"
}
```

This keeps a `dev:turbo` script available for future testing, but normal dashboard development and builds now avoid the runaway Turbopack/PostCSS worker path.

After the change:

- Dashboard dev compiled successfully through webpack.
- Dashboard dev stayed around 990 MiB RSS in the measured run.
- `npm run build` passed for the API.
- `cd dashboard && npm run build` passed for the dashboard.

### Related Cleanup

A few supporting changes were made to reduce avoidable Docker overhead:

- Root `npm run docker:up` now starts only `redis-stack`.
- Root `npm run docker:up:all` starts the full Compose stack when needed.
- Added `.dockerignore` so Docker builds do not include `node_modules`, `dashboard/node_modules`, or `dashboard/.next`.
- Updated the Dockerfile to use `npm ci`, copy only API source, and run the API dev command.
- Fixed the mock server volume mount in `docker-compose.yml`.
- Removed `test/test-redis-search.ts` from the API TypeScript build include list so `npm run build` only compiles `src/**/*`.

### Current Run Commands

For local development:

```bash
npm run docker:up
npm run dev

cd dashboard
npm run dev -- -p 3001
```

Use `npm run docker:up:all` only when the gateway and mock server should also run inside Docker.
