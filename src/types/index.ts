export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string
}

export interface TokenUsage{
  input: number,
  output: number,
  total: number,
  cost: number
}

export interface ChatCompletionRequest {
  model?: string;
  messages: ChatMessage[];
  stream?: boolean;
}

export interface ChatCompletionResponse {
  model: string
  choices: {
    message: ChatMessage
  }[],
  usage?: TokenUsage
}

export interface MetricsParams {
  date: string
}