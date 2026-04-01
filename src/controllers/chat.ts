import { FastifyInstance } from "fastify";
import { workerPool } from "../lib/worker-pool";
import { openAIAdapter } from "../adapters/openai";
import { openRouterAdapter } from "../adapters/openrouter";
import { findSimilar, saveToCache } from "../lib/cache"
import { LLMProvider } from "../adapters/base";
import { ChatCompletionRequest, ChatCompletionResponse, TokenUsage } from "../types";
import { recordMetric } from "../lib/metrics";


export default async function chatController(fastify: FastifyInstance) {

    fastify.post('/v1/chat/completions', async (request, reply) => {
        const body = request.body as ChatCompletionRequest;
        const messages = body.messages;
        const shouldStream = body.stream === true;

        try {
            // Validation (Fail fast if messages is missing or empty)
            if (!messages || !Array.isArray(messages) || messages.length === 0) {
                return reply.status(400).send({ error: "Messages array is required" });
            }

            //Get the last message's content
            const lastMessage = messages[messages.length - 1]; // Grab the last one
            const rawText = lastMessage.content as string;

            // check if it's missing OR if it's not actually a string
            if (!rawText || typeof rawText !== 'string') {
                return reply.status(400).send({ error: "The last message must contain a valid 'content' string" });
            }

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
                //recoring the token usage statistics - fire and forget
                recordMetric(res.usage)

                return reply.status(200).send(formattedResponse)
            }


            if (!shouldStream) {
                try {
                    request.log.info('cache miss')
                    const completion = await getCompletion([openRouterAdapter, openAIAdapter], { messages, stream: false }) as ChatCompletionResponse;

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

                    // We don't await this because we don't want to slow down the user's response
                    saveToCache(normalizedText, vector, responseText, completion.model, 604800);

                    if (completion.usage) {
                        recordMetric(completion.usage);
                    }

                    return reply.send(completion);

                } catch (error) {
                    return reply.status(500).send(error)
                }
            } else {
                reply.raw.writeHead(200, {
                    'Content-Type': 'text/event-stream',
                    'Cache-Control': 'no-cache',
                    'Connection': 'keep-alive'
                });

                const stream = await getCompletion([openRouterAdapter, openAIAdapter], { messages, stream: true }) as AsyncIterable<ChatCompletionResponse>;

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
                    saveToCache(normalizedText, vector, fullResponse, model, 604800);
                }

                if (finalUsage) {
                    recordMetric(finalUsage);
                }
            }
        } catch (error) {
            request.log.error(`❌ Controller Error: ${error}`);
            return reply.status(500).send({ error: "testing" })
        }
    });
}

// Add this to the bottom of src/controllers/chat.ts

async function getCompletion(providers: LLMProvider[], params: ChatCompletionRequest): Promise<ChatCompletionResponse | AsyncIterable<ChatCompletionResponse>> {
    for (const provider of providers) {
        try {
            const completion = await provider.complete(params);
            // Success! Return immediately
            return completion;
        } catch (error) {
            // Failure! Log and continue to the next provider
            console.warn(`⚠️ Provider failed:`, error);
        }
    }

    // If we get here, every single provider in the loop failed.
    throw new Error("All providers failed");
}