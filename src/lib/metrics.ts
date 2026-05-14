import { redis } from './cache';
import { RequestMetricEvent, TokenUsage } from '../types';

const requestLogKey = 'metrics:requests';
const requestLogMaxLength = 1000;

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
    pipeline.exec().catch(err => console.error('Metrics write failed:', err))
}

export function recordCacheHit(usage: TokenUsage) {
    const date = getDate();
    const pipeline = redis.pipeline();
    const key = `metrics:daily:${date}`;

    pipeline.hincrby(key, 'request_count', 1);
    pipeline.hincrby(key, 'cache_hit_count', 1);
    
    //Track tokens served from cache
    pipeline.hincrby(key, 'cached_input_token', usage.input);
    pipeline.hincrby(key, 'cached_output_token', usage.output);

    pipeline.hincrbyfloat(key, 'cost_saved_usd', usage.cost); // SAVED cost
    pipeline.exec().catch(err => console.error('Cache metrics write failed:', err));
}

export function recordRequestEvent(event: RequestMetricEvent) {
    redis
        .pipeline()
        .lpush(requestLogKey, JSON.stringify(event))
        .ltrim(requestLogKey, 0, requestLogMaxLength - 1)
        .exec()
        .catch(err => console.error('Request metrics write failed:', err));
}

function getDate(): string {
    const today = new Date().toISOString().split('T')[0]; // "2023-10-27"
    return today;
}
