import { FastifyInstance } from "fastify";
import { redis } from '../lib/cache';
import { MetricsParams } from "../types";

export default async function metricsController(fastify: FastifyInstance) {

    fastify.get<{ Params: MetricsParams }>(`/v1/chat/metrics/:date`, async (request, reply) => {

        const { date } = request.params;

        try {
            const dateRegex = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
            if (!date || !dateRegex.test(date)) {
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
            return reply.status(200).send({
                request_count: Number(data.request_count || 0),
                cache_hit_count: Number(data.cache_hit_count || 0), // New
                input: Number(data.input_token || 0),
                output: Number(data.output_token || 0),
                total: Number(data.total_token_usage || 0),
                cost: Number(data.cost_usd || 0),
                cost_saved: Number(data.cost_saved_usd || 0) // New
            })
        } catch (e) {
            request.log.error('Error while fetching usage information.')
            return reply.status(400).send(e)
        }
    })
}