import "dotenv/config";
import Redis from "ioredis";

type RequestMetricEvent = {
  id: string;
  timestamp: string;
  date: string;
  request_id: string;
  route: string;
  status: "success" | "error";
  status_code: number;
  cache_status: "hit" | "miss" | "error";
  stream: boolean;
  provider: string;
  model: string;
  requested_model?: string;
  input: number;
  output: number;
  total: number;
  cost: number;
  cost_saved: number;
  latency_ms: number;
  fallback_count: number;
  failed_providers: string[];
  error?: string;
};

type DailyAggregate = {
  request_count: number;
  cache_hit_count: number;
  input_token: number;
  output_token: number;
  total_token_usage: number;
  cached_input_token: number;
  cached_output_token: number;
  cost_usd: number;
  cost_saved_usd: number;
};

const requestLogKey = "metrics:requests";
const seedPrefix = "seed-dashboard";

const providerModels = [
  {
    provider: "openrouter",
    models: [
      "openai/gpt-4o-mini",
      "anthropic/claude-3.5-haiku",
      "meta-llama/llama-3.1-8b-instruct",
    ],
    tokenCost: 0.00000065,
  },
  {
    provider: "openai",
    models: ["gpt-4o-mini", "gpt-4.1-mini"],
    tokenCost: 0.00000085,
  },
] as const;

const errorMessages = [
  "Provider timeout",
  "Upstream rate limit",
  "Provider returned an invalid response",
  "Fallback provider unavailable",
] as const;

async function main() {
  const days = readNumberOption("days", 14);
  const end = readStringOption("end", formatDate(new Date()));
  const start = formatDate(addDays(parseDate(end), -(days - 1)));
  const dates = getDatesInRange(start, end);
  const redisUrl = readStringOption("redis-url", process.env.REDIS_URL || "redis://localhost:6379");
  const redis = new Redis(redisUrl, {
    lazyConnect: true,
    maxRetriesPerRequest: 2,
  });

  await redis.connect();

  const events = dates.flatMap((date, dayIndex) => buildEventsForDay(date, dayIndex));
  const daily = rollupDaily(events);
  const existingEvents = await redis.lrange(requestLogKey, 0, -1);
  const preservedEvents = existingEvents.filter((value) => !isSeedEvent(value));
  const requestLog = [
    ...events
      .slice()
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
      .map((event) => JSON.stringify(event)),
    ...preservedEvents,
  ].slice(0, 1000);

  const pipeline = redis.pipeline();

  dates.forEach((date) => {
    const key = `metrics:daily:${date}`;
    const aggregate = daily.get(date) ?? emptyDailyAggregate();

    pipeline.hset(key, {
      request_count: aggregate.request_count,
      cache_hit_count: aggregate.cache_hit_count,
      input_token: aggregate.input_token,
      output_token: aggregate.output_token,
      total_token_usage: aggregate.total_token_usage,
      cached_input_token: aggregate.cached_input_token,
      cached_output_token: aggregate.cached_output_token,
      cost_usd: aggregate.cost_usd.toFixed(6),
      cost_saved_usd: aggregate.cost_saved_usd.toFixed(6),
    });
  });

  pipeline.del(requestLogKey);

  if (requestLog.length > 0) {
    pipeline.rpush(requestLogKey, ...requestLog);
    pipeline.ltrim(requestLogKey, 0, 999);
  }

  await pipeline.exec();
  await redis.quit();

  const summary = summarize(events);
  console.log(
    JSON.stringify(
      {
        mode: "fake_data_seed",
        range: { start, end, days },
        events_written: events.length,
        daily_keys_written: dates.length,
        request_log_key: requestLogKey,
        summary,
      },
      null,
      2
    )
  );
}

function buildEventsForDay(date: string, dayIndex: number): RequestMetricEvent[] {
  const requestCount = 18 + ((dayIndex * 7) % 19) + (dayIndex % 4 === 0 ? 8 : 0);
  const events: RequestMetricEvent[] = [];

  for (let index = 0; index < requestCount; index += 1) {
    const providerConfig = providerModels[(index + dayIndex) % providerModels.length];
    const model = providerConfig.models[(index * 2 + dayIndex) % providerConfig.models.length];
    const isError = (index + dayIndex * 3) % 23 === 0;
    const isHit = !isError && (index * 5 + dayIndex) % 10 < 3;
    const input = isError ? 0 : 160 + ((index * 71 + dayIndex * 29) % 1800);
    const output = isError ? 0 : 70 + ((index * 43 + dayIndex * 31) % 850);
    const total = input + output;
    const equivalentCost = roundMoney(Math.max(0.0001, total * providerConfig.tokenCost));
    const fallbackCount = !isHit && (index + dayIndex) % 17 === 0 ? 1 : 0;
    const statusCode = isError ? [429, 502, 504][(index + dayIndex) % 3] : 200;
    const cacheStatus = isError ? "error" : isHit ? "hit" : "miss";

    events.push({
      id: `${seedPrefix}-${date}-${String(index + 1).padStart(3, "0")}`,
      timestamp: `${date}T${String(8 + (index % 11)).padStart(2, "0")}:${String((index * 13) % 60).padStart(2, "0")}:00.000Z`,
      date,
      request_id: `${seedPrefix}-req-${date}-${String(index + 1).padStart(3, "0")}`,
      route: "/v1/chat/completions",
      status: isError ? "error" : "success",
      status_code: statusCode,
      cache_status: cacheStatus,
      stream: !isError && index % 5 === 0,
      provider: providerConfig.provider,
      model,
      requested_model: model,
      input,
      output,
      total,
      cost: isHit || isError ? 0 : equivalentCost,
      cost_saved: isHit ? equivalentCost : 0,
      latency_ms: isHit
        ? 38 + ((index * 11 + dayIndex * 7) % 120)
        : isError
          ? 1500 + ((index * 131 + dayIndex * 83) % 2800)
          : 520 + ((index * 97 + dayIndex * 61) % 1700),
      fallback_count: fallbackCount,
      failed_providers: fallbackCount ? ["openrouter"] : [],
      error: isError ? errorMessages[(index + dayIndex) % errorMessages.length] : undefined,
    });
  }

  return events;
}

function rollupDaily(events: RequestMetricEvent[]) {
  const daily = new Map<string, DailyAggregate>();

  events.forEach((event) => {
    const aggregate = daily.get(event.date) ?? emptyDailyAggregate();

    aggregate.request_count += 1;
    aggregate.cache_hit_count += event.cache_status === "hit" ? 1 : 0;
    aggregate.input_token += event.input;
    aggregate.output_token += event.output;
    aggregate.total_token_usage += event.total;
    aggregate.cost_usd += event.cost;
    aggregate.cost_saved_usd += event.cost_saved;
    aggregate.cached_input_token += event.cache_status === "hit" ? event.input : 0;
    aggregate.cached_output_token += event.cache_status === "hit" ? event.output : 0;

    daily.set(event.date, aggregate);
  });

  return daily;
}

function summarize(events: RequestMetricEvent[]) {
  const requestCount = events.length;
  const cacheHitCount = events.filter((event) => event.cache_status === "hit").length;
  const errorCount = events.filter((event) => event.status === "error").length;

  return {
    request_count: requestCount,
    cache_hit_count: cacheHitCount,
    cache_hit_rate: roundPercent(cacheHitCount / requestCount),
    error_count: errorCount,
    error_rate: roundPercent(errorCount / requestCount),
    cost_usd: roundMoney(events.reduce((total, event) => total + event.cost, 0)),
    cost_saved_usd: roundMoney(events.reduce((total, event) => total + event.cost_saved, 0)),
  };
}

function emptyDailyAggregate(): DailyAggregate {
  return {
    request_count: 0,
    cache_hit_count: 0,
    input_token: 0,
    output_token: 0,
    total_token_usage: 0,
    cached_input_token: 0,
    cached_output_token: 0,
    cost_usd: 0,
    cost_saved_usd: 0,
  };
}

function isSeedEvent(value: string) {
  try {
    const event = JSON.parse(value) as Partial<RequestMetricEvent>;
    return typeof event.id === "string" && event.id.startsWith(seedPrefix);
  } catch {
    return false;
  }
}

function getDatesInRange(start: string, end: string) {
  const dates: string[] = [];
  const cursor = parseDate(start);
  const last = parseDate(end);

  while (cursor <= last) {
    dates.push(formatDate(cursor));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  return dates;
}

function parseDate(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

function formatDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

function readStringOption(name: string, fallback: string) {
  const prefix = `--${name}=`;
  return process.argv.find((arg) => arg.startsWith(prefix))?.slice(prefix.length) || fallback;
}

function readNumberOption(name: string, fallback: number) {
  const value = Number(readStringOption(name, String(fallback)));
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback;
}

function roundMoney(value: number) {
  return Number(value.toFixed(6));
}

function roundPercent(value: number) {
  return Number((value * 100).toFixed(1));
}

main().catch(async (error) => {
  console.error(error);
  process.exit(1);
});
