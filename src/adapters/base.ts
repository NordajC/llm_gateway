import { ChatCompletionRequest, ChatCompletionResponse } from '../types/index'

export interface LLMProvider {
    providerName: string;
    complete(params: ChatCompletionRequest): Promise<ChatCompletionResponse | AsyncIterable<ChatCompletionResponse>>;
}


