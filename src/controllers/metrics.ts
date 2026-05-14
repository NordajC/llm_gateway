import { FastifyInstance } from "fastify";
import { redis } from '../lib/cache';
import { MetricsParams } from "../types";

interface MetricsRangeQuery {
    start?: string;
    end?: string;
}

interface DailyMetrics {
    date: string;
    request_count: number;
    cache_hit_count: number;
    input: number;
    output: number;
    total: number;
    cost: number;
    cost_saved: number;
}

const dateRegex = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const maxRangeDays = 90;

function isValidDate(date: string | undefined): date is string {
    if (!date || !dateRegex.test(date)) return false;

    const parsed = parseDate(date);
    return formatDate(parsed) === date;
}

function parseDate(date: string): Date {
    const [year, month, day] = date.split('-').map(Number);
    return new Date(Date.UTC(year, month - 1, day));
}

function formatDate(date: Date): string {
    return date.toISOString().slice(0, 10);
}

function getDatesInRange(start: string, end: string): string[] {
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
    const msPerDay = 24 * 60 * 60 * 1000;
    return Math.floor((parseDate(end).getTime() - parseDate(start).getTime()) / msPerDay) + 1;
}

function formatMetrics(date: string, data: Record<string, string>): DailyMetrics {
    return {
        date,
        request_count: Number(data.request_count || 0),
        cache_hit_count: Number(data.cache_hit_count || 0),
        input: Number(data.input_token || 0),
        output: Number(data.output_token || 0),
        total: Number(data.total_token_usage || 0),
        cost: Number(data.cost_usd || 0),
        cost_saved: Number(data.cost_saved_usd || 0)
    };
}

export default async function metricsController(fastify: FastifyInstance) {

    fastify.get<{ Querystring: MetricsRangeQuery }>(`/v1/chat/metrics`, async (request, reply) => {

        const { start, end } = request.query;

        try {
            if (!isValidDate(start) || !isValidDate(end)) {
                request.log.warn('Invalid or missing date range. Expected yyyy-mm-dd.');
                return reply.status(400).send({ error: 'Invalid date range. Use start and end as yyyy-mm-dd.' });
            }

            if (parseDate(start) > parseDate(end)) {
                return reply.status(400).send({ error: 'Start date must be before or equal to end date.' });
            }

            const rangeDays = daysBetween(start, end);
            if (rangeDays > maxRangeDays) {
                return reply.status(400).send({ error: `Date range cannot exceed ${maxRangeDays} days.` });
            }

            const dates = getDatesInRange(start, end);
            const pipeline = redis.pipeline();

            dates.forEach((date) => {
                pipeline.hgetall(`metrics:daily:${date}`);
            });

            const results = await pipeline.exec();

            if (!results) {
                request.log.warn('Redis returned no metrics range results.');
                return reply.status(500).send({ error: 'Unable to fetch metrics range.' });
            }

            const metrics = results.map(([error, data], index) => {
                if (error) {
                    request.log.warn({ error, date: dates[index] }, 'Error while fetching daily metrics.');
                    return formatMetrics(dates[index], {});
                }

                return formatMetrics(dates[index], (data || {}) as Record<string, string>);
            });

            return reply.status(200).send(metrics);
        } catch (e) {
            request.log.error('Error while fetching metrics range.');
            return reply.status(400).send(e);
        }
    });

    fastify.get<{ Params: MetricsParams }>(`/v1/chat/metrics/:date`, async (request, reply) => {

        const { date } = request.params;

        try {
            if (!isValidDate(date)) {
                request.log.warn('Invalid or missing date format. Expected yyyy-mm-dd.');
                return reply.status(400).send({ error: 'Invalid date format. Use yyyy-mm-dd.' });
            }

            const key = `metrics:daily:${date}`;
            const data = await redis.hgetall(key);

            if (Object.entries(data).length === 0) {
                request.log.warn('Error while fetching usage information.');
                return reply.status(404).send({ error: 'No data for this date' });
            }

            //format data object?


            request.log.info(`Token Usage information for ${date}:`);

            // Inside GET /v1/chat/metrics/:date
            const { date: _date, ...metrics } = formatMetrics(date, data);
            return reply.status(200).send(metrics)
        } catch (e) {
            request.log.error('Error while fetching usage information.')
            return reply.status(400).send(e)
        }
    })
}
