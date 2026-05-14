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

export type RequestMetricStatus = 'success' | 'error';
export type RequestMetricCacheStatus = 'hit' | 'miss' | 'error';

export interface RequestMetricEvent {
  id: string;
  timestamp: string;
  date: string;
  request_id: string;
  route: string;
  status: RequestMetricStatus;
  status_code: number;
  cache_status: RequestMetricCacheStatus;
  stream: boolean;
  provider: string;
  model: string;
  requested_model?: string;
  input: number;
  output: number;
  total: number;
  cost: number;
  cost_saved: number;
  latency_ms: number;
  fallback_count: number;
  failed_providers: string[];
  error?: string;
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
