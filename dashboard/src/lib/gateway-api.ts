import { formatDate, parseDate } from "@/lib/dates";

export type DailyMetrics = {
  date: string;
  request_count: number;
  cache_hit_count: number;
  input: number;
  output: number;
  total: number;
  cost: number;
  cost_saved: number;
};

export type MetricsRangeResult = {
  data: DailyMetrics[];
  error?: string;
};

export type RequestMetricEvent = {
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

export type DailyObservability = {
  date: string;
  request_count: number;
  error_count: number;
  error_rate: number;
  cache_hit_count: number;
  cache_miss_count: number;
  cache_hit_rate: number;
  input: number;
  output: number;
  total: number;
  cost: number;
  cost_saved: number;
  avg_latency_ms: number;
  p95_latency_ms: number;
};

export type DimensionMetric = {
  name: string;
  request_count: number;
  error_count: number;
  error_rate: number;
  cache_hit_count: number;
  cache_hit_rate: number;
  input: number;
  output: number;
  total: number;
  cost: number;
  cost_saved: number;
  fallback_count: number;
  avg_latency_ms: number;
  p95_latency_ms: number;
};

export type ErrorMetric = {
  message: string;
  count: number;
  last_seen: string;
  providers: string[];
};

export type ObservabilitySummary = {
  request_count: number;
  error_count: number;
  error_rate: number;
  cache_hit_count: number;
  cache_miss_count: number;
  cache_hit_rate: number;
  input: number;
  output: number;
  total: number;
  cost: number;
  cost_saved: number;
  cache_roi: number;
  avg_latency_ms: number;
  p95_latency_ms: number;
  fallback_count: number;
  provider_count: number;
  model_count: number;
};

export type ObservabilityData = {
  range: {
    start: string;
    end: string;
    days: number;
  };
  summary: ObservabilitySummary;
  series: DailyObservability[];
  providers: DimensionMetric[];
  models: DimensionMetric[];
  errors: ErrorMetric[];
  requests: RequestMetricEvent[];
};

export type ObservabilityResult = {
  data: ObservabilityData;
  error?: string;
};

const zeroMetric = (date: string): DailyMetrics => ({
  date,
  request_count: 0,
  cache_hit_count: 0,
  input: 0,
  output: 0,
  total: 0,
  cost: 0,
  cost_saved: 0,
});

export function gatewayBaseUrl() {
  const url =
    process.env.GATEWAY_API_URL ??
    process.env.NEXT_PUBLIC_GATEWAY_API_URL ??
    "http://localhost:3000";

  return url.replace(/\/$/, "");
}

export async function fetchMetricsRange(
  start: string,
  end: string
): Promise<MetricsRangeResult> {
  const endpoint = `${gatewayBaseUrl()}/v1/chat/metrics?start=${start}&end=${end}`;

  try {
    const response = await fetch(endpoint, { cache: "no-store" });

    if (!response.ok) {
      return {
        data: fallbackRange(start, end),
        error: `Metrics API returned ${response.status}`,
      };
    }

    const data = (await response.json()) as DailyMetrics[];
    return { data: fillMetricsRange(start, end, data) };
  } catch (error) {
    return {
      data: fallbackRange(start, end),
      error: error instanceof Error ? error.message : "Unable to reach gateway",
    };
  }
}

export async function fetchObservabilityRange(
  start: string,
  end: string,
  limit = 500
): Promise<ObservabilityResult> {
  const endpoint = `${gatewayBaseUrl()}/v1/chat/observability?start=${start}&end=${end}&limit=${limit}`;

  try {
    const response = await fetch(endpoint, { cache: "no-store" });

    if (!response.ok) {
      return {
        data: fallbackObservability(start, end),
        error: `Observability API returned ${response.status}`,
      };
    }

    const data = (await response.json()) as ObservabilityData;
    return { data: normalizeObservability(start, end, data) };
  } catch (error) {
    return {
      data: fallbackObservability(start, end),
      error: error instanceof Error ? error.message : "Unable to reach gateway",
    };
  }
}

function fillMetricsRange(start: string, end: string, data: DailyMetrics[]) {
  const byDate = new Map(data.map((metric) => [metric.date, metric]));
  return fallbackRange(start, end).map((metric) => ({
    ...metric,
    ...byDate.get(metric.date),
  }));
}

function fallbackRange(start: string, end: string) {
  const dates: DailyMetrics[] = [];
  const cursor = parseDate(start);
  const last = parseDate(end);

  while (cursor <= last) {
    dates.push(zeroMetric(formatDate(cursor)));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  return dates;
}

function normalizeObservability(
  start: string,
  end: string,
  data: ObservabilityData
): ObservabilityData {
  const seriesByDate = new Map(data.series.map((day) => [day.date, day]));

  const series = fallbackRange(start, end).map((metric) => ({
    date: metric.date,
    request_count: 0,
    error_count: 0,
    error_rate: 0,
    cache_hit_count: 0,
    cache_miss_count: 0,
    cache_hit_rate: 0,
    input: 0,
    output: 0,
    total: 0,
    cost: 0,
    cost_saved: 0,
    avg_latency_ms: 0,
    p95_latency_ms: 0,
    ...seriesByDate.get(metric.date),
  }));

  return {
    ...data,
    range: data.range ?? {
      start,
      end,
      days: series.length,
    },
    summary: data.summary ?? emptySummary(),
    series,
    providers: data.providers ?? [],
    models: data.models ?? [],
    errors: data.errors ?? [],
    requests: data.requests ?? [],
  };
}

function fallbackObservability(start: string, end: string): ObservabilityData {
  const series = fallbackRange(start, end).map((metric) => ({
    date: metric.date,
    request_count: 0,
    error_count: 0,
    error_rate: 0,
    cache_hit_count: 0,
    cache_miss_count: 0,
    cache_hit_rate: 0,
    input: 0,
    output: 0,
    total: 0,
    cost: 0,
    cost_saved: 0,
    avg_latency_ms: 0,
    p95_latency_ms: 0,
  }));

  return {
    range: {
      start,
      end,
      days: series.length,
    },
    summary: emptySummary(),
    series,
    providers: [],
    models: [],
    errors: [],
    requests: [],
  };
}

function emptySummary(): ObservabilitySummary {
  return {
    request_count: 0,
    error_count: 0,
    error_rate: 0,
    cache_hit_count: 0,
    cache_miss_count: 0,
    cache_hit_rate: 0,
    input: 0,
    output: 0,
    total: 0,
    cost: 0,
    cost_saved: 0,
    cache_roi: 0,
    avg_latency_ms: 0,
    p95_latency_ms: 0,
    fallback_count: 0,
    provider_count: 0,
    model_count: 0,
  };
}
