import { FastifyInstance } from "fastify";
import { redis } from '../lib/cache';
import { MetricsParams } from "../types";
import { DPTForDepthEstimation } from "@xenova/transformers";
import { regex } from "zod";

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
                return reply.status(404);
            }

            //format data object?


            request.log.info(`Token Usage information for ${date}:`);

            return reply.status(200).send({
                request_count: Number(data.request_count),
                input: Number(data.input_token),
                output: Number(data.output_token),
                total: Number(data.total_token_usage),
                cost: Number(data.cost_usd)
            })
        } catch (e) {
            request.log.error('Error while fetching usage information.')
            return reply.status(400).send(e)
        }
    })
}