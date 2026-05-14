import { LLMProvider } from "./base";
import { ChatCompletionRequest, ChatCompletionResponse } from "../types/index";
import OpenAI from "openai";
import { createCircuit } from "../lib/circuit";
import { calculateCosts } from "../lib/pricing";

export class OpenAIAdapter implements LLMProvider {
    providerName = 'openai';
    private client: OpenAI;
    private breaker: any;

    constructor() {
        this.client = new OpenAI({
            apiKey: process.env.OPENAI_API_KEY,
        });

        this.breaker = createCircuit(this._internalComplete.bind(this));
    }

    private async _internalComplete(params: ChatCompletionRequest): Promise<ChatCompletionResponse | AsyncIterable<ChatCompletionResponse>> {
        const completion = await this.client.chat.completions.create({
            model: params.model || "gpt-4o-mini",
            messages: params.messages,
            stream: params.stream || false,
        });

        if (params.stream) {
            const stream = completion as AsyncIterable<OpenAI.Chat.Completions.ChatCompletionChunk>;
            return this._streamTransformer(stream);
        } else {
            const result = completion as OpenAI.Chat.Completions.ChatCompletion;

            //might need to check if usage is present in an if check
            const prompt_tokens = result.usage?.prompt_tokens ?? 0;
            const completion_tokens = result.usage?.completion_tokens ?? 0;
            const total_tokens = result.usage?.total_tokens?? 0;

            const totalCost = calculateCosts(result.model, prompt_tokens,  completion_tokens);

            

            return {
                model: result.model,
                choices: result.choices.map(c => ({
                    message: {
                        role: c.message.role,
                        content: c.message.content || ""
                    }
                })),
                usage: {
                    input: prompt_tokens,
                    output: completion_tokens, 
                    total: total_tokens,
                    cost : totalCost || 0
                }
            };
        }
    }

    private async *_streamTransformer(stream: AsyncIterable<OpenAI.Chat.Completions.ChatCompletionChunk>): AsyncIterable<ChatCompletionResponse> {
        for await (const chunk of stream) {
            if (!chunk.choices || chunk.choices.length === 0) continue;

            yield {
                model: chunk.model,
                choices: chunk.choices.map(c => ({
                    message: {
                        role: (c.delta.role || "assistant") as 'system' | 'user' | 'assistant',
                        content: c.delta.content || ""
                    }
                }))
            };
        }
    }

    async complete(params: ChatCompletionRequest): Promise<ChatCompletionResponse | AsyncIterable<ChatCompletionResponse>> {
        return await this.breaker.fire(params);
    }
}

export const openAIAdapter = new OpenAIAdapter();
