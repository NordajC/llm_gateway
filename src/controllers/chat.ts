import { FastifyInstance } from "fastify";
import { workerPool } from "../lib/worker-pool";
import { openAIAdapter } from "../adapters/openai";
import { openRouterAdapter } from "../adapters/openrouter";
import { findSimilar, saveToCache } from "../lib/cache"
import { LLMProvider } from "../adapters/base";
import { ChatCompletionRequest, ChatCompletionResponse, TokenUsage } from "../types";
import { recordCacheHit, recordMetric, recordRequestEvent } from "../lib/metrics";
import { chatSchema } from "../schema/chat";

type CompletionResult = {
    completion: ChatCompletionResponse | AsyncIterable<ChatCompletionResponse>;
    provider: string;
    failedProviders: string[];
};

type ProviderError = Error & {
    failedProviders?: string[];
};

export default async function chatController(fastify: FastifyInstance) {

    fastify.post('/v1/chat/completions', { schema: chatSchema }, async (request, reply) => {
        const body = request.body as ChatCompletionRequest;
        const messages = body.messages;
        const shouldStream = body.stream === true;
        const startedAt = Date.now();

        try {

            //Get the last message's content
            const lastMessage = messages[messages.length - 1]; // Grab the last one
            const rawText = lastMessage.content as string;

            // Normalize the text (Lowercase + Trim) per the Spec
            const normalizedText = rawText.toLowerCase().trim();

            // Send to the "Brain" (Your Worker Pool)
            request.log.info({ text: normalizedText }, "Generating embedding");
            const vector = await workerPool.getEmbedding(normalizedText);

            const res = await findSimilar(vector)

            if (res) {
                request.log.info('cache hit')
                request.log.info(res)
                const formattedResponse = {
                    model: res.model || 'redis-cache',
                    choices: [
                        {
                            message: {
                                role: "assistant",
                                content: res.response_text
                            }
                        }
                    ]
                };
                //recodring the token usage statistics - fire and forget
                recordCacheHit(res.usage);
                recordRequestEvent(createRequestEvent({
                    requestId: request.id,
                    body,
                    startedAt,
                    status: 'success',
                    statusCode: 200,
                    cacheStatus: 'hit',
                    provider: 'redis-cache',
                    model: res.model || 'redis-cache',
                    usage: res.usage,
                    costSaved: res.usage?.cost || 0,
                }));
                

                return reply.status(200).send(formattedResponse)
            }


            if (!shouldStream) {
                try {
                    request.log.info('cache miss')
                    const result = await getCompletion([openRouterAdapter, openAIAdapter], { messages, stream: false });
                    const completion = result.completion as ChatCompletionResponse;

                    // const completion = {
                    //     model: "mocked-openai-backup",
                    //     choices: [           // 1. The Array
                    //         {                  // 2. The First Item (choices[0])
                    //             message: {      // 3. The Message Object
                    //                 content: "..."

                    //             }
                    //         }
                    //     ]
                    // }

                    const responseText = completion.choices[0].message.content; // Extract the text

                    saveToCache(normalizedText, vector, responseText, completion.model, 604800, completion.usage);

                    if (completion.usage) {
                        recordMetric(completion.usage);
                    }
                    recordRequestEvent(createRequestEvent({
                        requestId: request.id,
                        body,
                        startedAt,
                        status: 'success',
                        statusCode: 200,
                        cacheStatus: 'miss',
                        provider: result.provider,
                        model: completion.model,
                        usage: completion.usage,
                        fallbackCount: result.failedProviders.length,
                        failedProviders: result.failedProviders,
                    }));

                    return reply.send(completion);

                } catch (error) {
                    throw error;
                }
            } else {
                reply.raw.writeHead(200, {
                    'Content-Type': 'text/event-stream',
                    'Cache-Control': 'no-cache',
                    'Connection': 'keep-alive'
                });

                const result = await getCompletion([openRouterAdapter, openAIAdapter], { messages, stream: true });
                const stream = result.completion as AsyncIterable<ChatCompletionResponse>;

                let fullResponse = '';
                let model = 'unknown';  // Default fallback
                let finalUsage: TokenUsage | null = null;

                for await (const chunk of stream) {
                    reply.raw.write(`data: ${JSON.stringify(chunk)}\n\n`)

                    // Capture model from first chunk
                    if (chunk.model) {
                        model = chunk.model;
                    }

                    // if (chunk.usage) {
                    //     usage.input = chunk.usage.input,
                    //         usage.cost = chunk.usage.cost,
                    //         usage.output = chunk.usage.output,
                    //         usage.total = chunk.usage.total
                    // }

                    // Controller just takes what it's given
                    if (chunk.usage) {
                        finalUsage = chunk.usage;
                    }


                    const content = chunk.choices[0]?.message?.content || "";

                    fullResponse += content
                }

                reply.raw.write('data: [DONE]\n\n');
                reply.raw.end();

                if (model !== 'unknown' && model !== undefined) {
                    saveToCache(normalizedText, vector, fullResponse, model, 604800, finalUsage ?? undefined);
                }

                if (finalUsage) {
                    recordMetric(finalUsage);
                }
                recordRequestEvent(createRequestEvent({
                    requestId: request.id,
                    body,
                    startedAt,
                    status: 'success',
                    statusCode: 200,
                    cacheStatus: 'miss',
                    provider: result.provider,
                    model,
                    usage: finalUsage ?? undefined,
                    fallbackCount: result.failedProviders.length,
                    failedProviders: result.failedProviders,
                }));
            }
        } catch (error) {
            request.log.error(`❌ Controller Error: ${error}`);
            const providerError = error as ProviderError;
            recordRequestEvent(createRequestEvent({
                requestId: request.id,
                body,
                startedAt,
                status: 'error',
                statusCode: 500,
                cacheStatus: 'error',
                provider: 'none',
                model: body.model || 'unknown',
                usage: undefined,
                fallbackCount: providerError.failedProviders?.length ?? 0,
                failedProviders: providerError.failedProviders ?? [],
                error: error instanceof Error ? error.message : 'Internal server error',
            }));
            return reply.status(500).send({ error: "Internal server error" })
        }
    });
}


async function getCompletion(providers: LLMProvider[], params: ChatCompletionRequest): Promise<CompletionResult> {
    const failedProviders: string[] = [];

    for (const provider of providers) {
        try {
            const completion = await provider.complete(params);
            return {
                completion,
                provider: provider.providerName,
                failedProviders,
            };
        } catch (error) {
            failedProviders.push(provider.providerName);
            console.warn(`⚠️ Provider failed:`, error);
        }
    }

    // every single provider in the loop failed
    const error = new Error("All providers failed") as ProviderError;
    error.failedProviders = failedProviders;
    throw error;
}

function createRequestEvent({
    requestId,
    body,
    startedAt,
    status,
    statusCode,
    cacheStatus,
    provider,
    model,
    usage,
    costSaved = 0,
    fallbackCount = 0,
    failedProviders = [],
    error,
}: {
    requestId: string;
    body: ChatCompletionRequest;
    startedAt: number;
    status: 'success' | 'error';
    statusCode: number;
    cacheStatus: 'hit' | 'miss' | 'error';
    provider: string;
    model: string;
    usage?: TokenUsage;
    costSaved?: number;
    fallbackCount?: number;
    failedProviders?: string[];
    error?: string;
}) {
    const timestamp = new Date().toISOString();

    return {
        id: crypto.randomUUID(),
        timestamp,
        date: timestamp.slice(0, 10),
        request_id: requestId,
        route: '/v1/chat/completions',
        status,
        status_code: statusCode,
        cache_status: cacheStatus,
        stream: body.stream === true,
        provider,
        model,
        requested_model: body.model,
        input: usage?.input || 0,
        output: usage?.output || 0,
        total: usage?.total || 0,
        cost: status === 'success' && cacheStatus === 'miss' ? usage?.cost || 0 : 0,
        cost_saved: costSaved,
        latency_ms: Math.max(Date.now() - startedAt, 0),
        fallback_count: fallbackCount,
        failed_providers: failedProviders,
        error,
    };
}
