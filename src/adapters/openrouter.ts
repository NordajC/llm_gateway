import OpenRouter from "@openrouter/sdk";
import { LLMProvider } from "./base";
import { ChatCompletionRequest, ChatCompletionResponse } from "../types/index"
import OpenAI from "openai";
import { createCircuit } from "../lib/circuit";
import { env } from "../config/env";

type OpenRouterTxParams = OpenAI.Chat.Completions.ChatCompletionCreateParams & {
    usage?: { include: boolean };
}

export class OpenRouterAdapter implements LLMProvider {
    providerName = 'openrouter';
    private client: OpenAI;
    private breaker: any;


    constructor() {
        this.client = new OpenAI({
            apiKey: env.OPENROUTER_API_KEY,
            baseURL: 'https://openrouter.ai/api/v1',
            timeout: 10000,
        });

        this.breaker = createCircuit(this._internalComplete.bind(this));
    }

    // request for a chat 
    private async _internalComplete(params: ChatCompletionRequest): Promise<ChatCompletionResponse | AsyncIterable<ChatCompletionResponse>> {

        const requestParams: OpenRouterTxParams = {
            model: params.model || "nvidia/nemotron-nano-12b-v2-vl:free",
            messages: params.messages,
            stream: params.stream || false,
            usage: { include: true } // Now this is "legal" in our specific type
        };

        const completion = await this.client.chat.completions.create(requestParams as any);

        if (params.stream) {
            // CASTING: We know this is a stream because we asked for stream: true
            const stream = completion as unknown as AsyncIterable<OpenAI.Chat.Completions.ChatCompletionChunk>;
            return this._streamTransformer(stream);
        } else {
            // CASTING: We know this is a standard response
            const result = completion as OpenAI.Chat.Completions.ChatCompletion;

            const orUsage = result.usage as any;

            // MAP: Transform OpenAI structure to Your Interface
            return {
                model: result.model,
                choices: result.choices.map(c => ({
                    message: {
                        role: c.message.role,
                        content: c.message.content || ""
                    }
                })),
                usage: {
                    input: orUsage?.prompt_tokens || 0,
                    output: orUsage?.completion_tokens || 0,
                    total: orUsage?.total_tokens || 0,
                    // 5. Map the Cost (Default to 0 if free/missing)
                    cost: orUsage?.cost || 0
                }
            };
        }
    }

    // HELPER: Transforms the raw OpenAI stream into ChatCompletionResponse format
    private async *_streamTransformer(stream: AsyncIterable<OpenAI.Chat.Completions.ChatCompletionChunk>): AsyncIterable<ChatCompletionResponse> {
        for await (const chunk of stream) {
            // verify the chunk has choices before trying to map
            if (!chunk.choices || chunk.choices.length === 0) continue;

            yield {
                model: chunk.model,
                choices: chunk.choices.map(c => ({
                    message: {
                        // "Delta" becomes "Message" here
                        role: (c.delta.role || "assistant") as 'system' | 'user' | 'assistant',
                        content: c.delta.content || ""
                    }
                }))
            };

            //llm usage logic
            const raw = chunk as any;

            if (raw.usage) {
                yield {
                    model: chunk.model || "unknown",
                    choices: [],
                    usage: {
                        input: raw.usage?.prompt_tokens || 0,
                        output: raw.usage?.completion_tokens || 0,
                        total: raw.usage?.total_tokens || 0,
                        cost: raw.usage.cost || 0
                    }
                }
            }
        }
    }

    async complete(params: ChatCompletionRequest): Promise<ChatCompletionResponse | AsyncIterable<ChatCompletionResponse>> {
        return await this.breaker.fire(params);
    }
}

export const openRouterAdapter = new OpenRouterAdapter();
