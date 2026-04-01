import { redis } from './cache';
import { TokenUsage } from '../types';

//records the token usage

export function recordMetric(token: TokenUsage) {
    const date = getDate();

    const pipeline = redis.pipeline()
    const key = `metrics:daily:${date}`;

    pipeline.hincrby(key, 'request_count', 1);
    pipeline.hincrby(key, 'input_token', token.input);
    pipeline.hincrby(key, 'output_token', token.output);
    pipeline.hincrby(key, 'total_token_usage', token.total);
    pipeline.hincrbyfloat(key, 'cost_usd', token.cost);
    pipeline.exec()
}

function getDate(): string {
    const today = new Date().toISOString().split('T')[0]; // "2023-10-27"
    return today;
}