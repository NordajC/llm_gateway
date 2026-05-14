import { FastifyInstance } from "fastify";
import { redis } from "../lib/cache";
import { RequestMetricEvent } from "../types";

interface ObservabilityQuery {
    start?: string;
    end?: string;
    limit?: string;
}

interface DailyRollup {
    date: string;
    request_count: number;
    error_count: number;
    cache_hit_count: number;
    cache_miss_count: number;
    input: number;
    output: number;
    total: number;
    cost: number;
    cost_saved: number;
    latency_total_ms: number;
    latency_values: number[];
}

interface DimensionRollup {
    name: string;
    request_count: number;
    error_count: number;
    cache_hit_count: number;
    input: number;
    output: number;
    total: number;
    cost: number;
    cost_saved: number;
    fallback_count: number;
    latency_total_ms: number;
    latency_values: number[];
}

interface ErrorRollup {
    message: string;
    count: number;
    last_seen: string;
    providers: string[];
}

const dateRegex = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const maxRangeDays = 90;
const defaultLogLimit = 500;
const maxLogLimit = 1000;

export default async function observabilityController(fastify: FastifyInstance) {
    fastify.get<{ Querystring: ObservabilityQuery }>(
        "/v1/chat/observability",
        async (request, reply) => {
            const range = resolveRange(request.query.start, request.query.end);

            if (!range) {
                return reply.status(400).send({ error: "Invalid date range. Use start and end as yyyy-mm-dd." });
            }

            const limit = resolveLimit(request.query.limit);
            const requests = await fetchRequestEvents(range.start, range.end, limit);

            return reply.status(200).send({
                range,
                summary: summarizeRequests(requests),
                series: buildDailySeries(range.start, range.end, requests),
                providers: buildDimensionSeries(requests, "provider"),
                models: buildDimensionSeries(requests, "model"),
                errors: buildErrorSeries(requests),
                requests,
            });
        }
    );

    fastify.get<{ Querystring: ObservabilityQuery }>(
        "/v1/chat/requests",
        async (request, reply) => {
            const range = resolveRange(request.query.start, request.query.end);

            if (!range) {
                return reply.status(400).send({ error: "Invalid date range. Use start and end as yyyy-mm-dd." });
            }

            const requests = await fetchRequestEvents(
                range.start,
                range.end,
                resolveLimit(request.query.limit)
            );

            return reply.status(200).send(requests);
        }
    );
}

async function fetchRequestEvents(start: string, end: string, limit: number) {
    const rawEvents = await redis.lrange("metrics:requests", 0, limit - 1);

    return rawEvents
        .map(parseRequestEvent)
        .filter((event): event is RequestMetricEvent => {
            return event !== null && event.date >= start && event.date <= end;
        });
}

function summarizeRequests(requests: RequestMetricEvent[]) {
    const latencyValues = requests.map((event) => event.latency_ms).filter((value) => value >= 0);
    const requestCount = requests.length;
    const errorCount = requests.filter((event) => event.status === "error").length;
    const cacheHitCount = requests.filter((event) => event.cache_status === "hit").length;
    const totalCost = sum(requests, "cost");
    const costSaved = sum(requests, "cost_saved");

    return {
        request_count: requestCount,
        error_count: errorCount,
        error_rate: requestCount ? errorCount / requestCount : 0,
        cache_hit_count: cacheHitCount,
        cache_miss_count: requests.filter((event) => event.cache_status === "miss").length,
        cache_hit_rate: requestCount ? cacheHitCount / requestCount : 0,
        input: sum(requests, "input"),
        output: sum(requests, "output"),
        total: sum(requests, "total"),
        cost: totalCost,
        cost_saved: costSaved,
        cache_roi: totalCost + costSaved ? costSaved / (totalCost + costSaved) : 0,
        avg_latency_ms: average(latencyValues),
        p95_latency_ms: percentile(latencyValues, 95),
        fallback_count: sum(requests, "fallback_count"),
        provider_count: new Set(requests.map((event) => event.provider).filter(Boolean)).size,
        model_count: new Set(requests.map((event) => event.model).filter(Boolean)).size,
    };
}

function buildDailySeries(start: string, end: string, requests: RequestMetricEvent[]) {
    const days = new Map<string, DailyRollup>();

    getDatesInRange(start, end).forEach((date) => {
        days.set(date, {
            date,
            request_count: 0,
            error_count: 0,
            cache_hit_count: 0,
            cache_miss_count: 0,
            input: 0,
            output: 0,
            total: 0,
            cost: 0,
            cost_saved: 0,
            latency_total_ms: 0,
            latency_values: [],
        });
    });

    requests.forEach((event) => {
        const day = days.get(event.date);
        if (!day) return;

        day.request_count += 1;
        day.error_count += event.status === "error" ? 1 : 0;
        day.cache_hit_count += event.cache_status === "hit" ? 1 : 0;
        day.cache_miss_count += event.cache_status === "miss" ? 1 : 0;
        day.input += event.input;
        day.output += event.output;
        day.total += event.total;
        day.cost += event.cost;
        day.cost_saved += event.cost_saved;
        day.latency_total_ms += event.latency_ms;
        day.latency_values.push(event.latency_ms);
    });

    return Array.from(days.values()).map(formatDailyRollup);
}

function buildDimensionSeries(
    requests: RequestMetricEvent[],
    key: "provider" | "model"
) {
    const dimensions = new Map<string, DimensionRollup>();

    requests.forEach((event) => {
        const name = event[key] || "unknown";
        const dimension = dimensions.get(name) ?? {
            name,
            request_count: 0,
            error_count: 0,
            cache_hit_count: 0,
            input: 0,
            output: 0,
            total: 0,
            cost: 0,
            cost_saved: 0,
            fallback_count: 0,
            latency_total_ms: 0,
            latency_values: [],
        };

        dimension.request_count += 1;
        dimension.error_count += event.status === "error" ? 1 : 0;
        dimension.cache_hit_count += event.cache_status === "hit" ? 1 : 0;
        dimension.input += event.input;
        dimension.output += event.output;
        dimension.total += event.total;
        dimension.cost += event.cost;
        dimension.cost_saved += event.cost_saved;
        dimension.fallback_count += event.fallback_count;
        dimension.latency_total_ms += event.latency_ms;
        dimension.latency_values.push(event.latency_ms);

        dimensions.set(name, dimension);
    });

    return Array.from(dimensions.values())
        .sort((a, b) => b.request_count - a.request_count)
        .map(formatDimensionRollup);
}

function buildErrorSeries(requests: RequestMetricEvent[]) {
    const errors = new Map<string, ErrorRollup>();

    requests
        .filter((event) => event.status === "error")
        .forEach((event) => {
            const message = event.error || "Unknown error";
            const current = errors.get(message) ?? {
                message,
                count: 0,
                last_seen: event.timestamp,
                providers: [],
            };

            current.count += 1;
            current.last_seen = current.last_seen > event.timestamp ? current.last_seen : event.timestamp;
            current.providers = Array.from(new Set([...current.providers, event.provider]));

            errors.set(message, current);
        });

    return Array.from(errors.values()).sort((a, b) => b.count - a.count);
}

function formatDailyRollup(day: DailyRollup) {
    return {
        date: day.date,
        request_count: day.request_count,
        error_count: day.error_count,
        error_rate: day.request_count ? day.error_count / day.request_count : 0,
        cache_hit_count: day.cache_hit_count,
        cache_miss_count: day.cache_miss_count,
        cache_hit_rate: day.request_count ? day.cache_hit_count / day.request_count : 0,
        input: day.input,
        output: day.output,
        total: day.total,
        cost: day.cost,
        cost_saved: day.cost_saved,
        avg_latency_ms: day.request_count ? day.latency_total_ms / day.request_count : 0,
        p95_latency_ms: percentile(day.latency_values, 95),
    };
}

function formatDimensionRollup(dimension: DimensionRollup) {
    return {
        name: dimension.name,
        request_count: dimension.request_count,
        error_count: dimension.error_count,
        error_rate: dimension.request_count ? dimension.error_count / dimension.request_count : 0,
        cache_hit_count: dimension.cache_hit_count,
        cache_hit_rate: dimension.request_count ? dimension.cache_hit_count / dimension.request_count : 0,
        input: dimension.input,
        output: dimension.output,
        total: dimension.total,
        cost: dimension.cost,
        cost_saved: dimension.cost_saved,
        fallback_count: dimension.fallback_count,
        avg_latency_ms: dimension.request_count
            ? dimension.latency_total_ms / dimension.request_count
            : 0,
        p95_latency_ms: percentile(dimension.latency_values, 95),
    };
}

function parseRequestEvent(value: string): RequestMetricEvent | null {
    try {
        const event = JSON.parse(value) as Partial<RequestMetricEvent>;
        const timestamp = typeof event.timestamp === "string" ? event.timestamp : new Date().toISOString();

        return {
            id: typeof event.id === "string" ? event.id : crypto.randomUUID(),
            timestamp,
            date: typeof event.date === "string" ? event.date : timestamp.slice(0, 10),
            request_id: typeof event.request_id === "string" ? event.request_id : "unknown",
            route: typeof event.route === "string" ? event.route : "/v1/chat/completions",
            status: event.status === "error" ? "error" : "success",
            status_code: Number(event.status_code || 200),
            cache_status:
                event.cache_status === "hit" || event.cache_status === "miss"
                    ? event.cache_status
                    : event.status === "error"
                        ? "error"
                        : "miss",
            stream: event.stream === true,
            provider: typeof event.provider === "string" ? event.provider : "unknown",
            model: typeof event.model === "string" ? event.model : "unknown",
            requested_model: typeof event.requested_model === "string" ? event.requested_model : undefined,
            input: Number(event.input || 0),
            output: Number(event.output || 0),
            total: Number(event.total || 0),
            cost: Number(event.cost || 0),
            cost_saved: Number(event.cost_saved || 0),
            latency_ms: Number(event.latency_ms || 0),
            fallback_count: Number(event.fallback_count || 0),
            failed_providers: Array.isArray(event.failed_providers) ? event.failed_providers : [],
            error: typeof event.error === "string" ? event.error : undefined,
        } satisfies RequestMetricEvent;
    } catch {
        return null;
    }
}

function resolveRange(start: string | undefined, end: string | undefined) {
    if (!isValidDate(start) || !isValidDate(end)) return null;
    if (parseDate(start) > parseDate(end)) return null;
    if (daysBetween(start, end) > maxRangeDays) return null;

    return {
        start,
        end,
        days: daysBetween(start, end),
    };
}

function resolveLimit(limit: string | undefined) {
    const parsed = Number(limit || defaultLogLimit);
    if (!Number.isFinite(parsed)) return defaultLogLimit;
    return Math.min(Math.max(Math.floor(parsed), 1), maxLogLimit);
}

function isValidDate(date: string | undefined): date is string {
    if (!date || !dateRegex.test(date)) return false;
    return formatDate(parseDate(date)) === date;
}

function parseDate(date: string): Date {
    const [year, month, day] = date.split("-").map(Number);
    return new Date(Date.UTC(year, month - 1, day));
}

function formatDate(date: Date): string {
    return date.toISOString().slice(0, 10);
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

function daysBetween(start: string, end: string): number {
    return Math.floor((parseDate(end).getTime() - parseDate(start).getTime()) / 86400000) + 1;
}

function percentile(values: number[], percentileValue: number) {
    if (!values.length) return 0;

    const sorted = [...values].sort((a, b) => a - b);
    const index = Math.ceil((percentileValue / 100) * sorted.length) - 1;

    return sorted[Math.max(index, 0)] ?? 0;
}

function average(values: number[]) {
    return values.length ? values.reduce((total, value) => total + value, 0) / values.length : 0;
}

function sum<T>(items: T[], key: keyof T) {
    return items.reduce((total, item) => total + Number(item[key] || 0), 0);
}
