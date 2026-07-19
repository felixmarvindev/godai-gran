import type { LlmClient, LlmCompletionInput, LlmCompletionResult } from "@godai/platform-kernel";

/**
 * OpenAI-compatible chat completions (OpenRouter default).
 * Set LLM_API_KEY to enable; otherwise expand uses deterministic studio draft.
 */
export function createOpenAiCompatibleLlmClient(options: {
  apiKey: string;
  baseUrl?: string;
  model?: string;
  providerName?: string;
}): LlmClient {
  const baseUrl = (options.baseUrl ?? "https://openrouter.ai/api/v1").replace(/\/$/, "");
  const model = options.model ?? "openai/gpt-4o-mini";
  const providerName = options.providerName ?? "openrouter";

  return {
    async complete(input: LlmCompletionInput): Promise<LlmCompletionResult> {
      const response = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${options.apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": "https://godai.africa",
          "X-Title": "GRAN Content Studio",
        },
        body: JSON.stringify({
          model,
          temperature: input.temperature ?? 0.4,
          max_tokens: input.maxTokens ?? 700,
          messages: [
            { role: "system", content: input.system },
            { role: "user", content: input.user },
          ],
        }),
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`LLM ${providerName} ${response.status}: ${errText.slice(0, 200)}`);
      }

      const json = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const text = json.choices?.[0]?.message?.content?.trim();
      if (!text) {
        throw new Error(`LLM ${providerName} returned empty content`);
      }
      return { text, provider: providerName, model };
    },
  };
}
