/**
 * Provider-agnostic LLM completion (S8-12 content studio).
 * Adapters live in apps/api; domain code depends only on this port.
 */
export type LlmCompletionInput = {
  system: string;
  user: string;
  maxTokens?: number;
  temperature?: number;
};

export type LlmCompletionResult = {
  text: string;
  provider: string;
  model: string;
};

export interface LlmClient {
  complete(input: LlmCompletionInput): Promise<LlmCompletionResult>;
}
