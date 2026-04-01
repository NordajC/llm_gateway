import { ChatCompletionRequest, ChatCompletionResponse } from '../types/index'

export interface LLMProvider {
    complete(params: ChatCompletionRequest): Promise<ChatCompletionResponse | AsyncIterable<ChatCompletionResponse>>;
}



