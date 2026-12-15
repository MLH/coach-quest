// LLM boundary. The engine only depends on `LlmClient`; callers inject one.
// Gemini handles soft judgements and explanations only (RULES.md §6) and is
// never consulted on hard constraints.

export interface LlmClient {
  /** Returns the model's text reply. Implementations should honor `signal`. */
  complete(prompt: string, opts?: { signal?: AbortSignal; json?: boolean }): Promise<string>;
}

export interface GeminiConfig {
  apiKey: string;
  model: string;
  baseUrl: string;
}

/**
 * Reads GEMINI_API_KEY, GEMINI_MODEL and GEMINI_BASE_URL. Pass `process.env`
 * from the caller (this package stays free of Node typings).
 */
export function geminiConfigFromEnv(env: Record<string, string | undefined>): GeminiConfig {
  const apiKey = env.GEMINI_API_KEY;
  const model = env.GEMINI_MODEL;
  const baseUrl = env.GEMINI_BASE_URL;
  const missing = [
    !apiKey && "GEMINI_API_KEY",
    !model && "GEMINI_MODEL",
    !baseUrl && "GEMINI_BASE_URL",
  ].filter(Boolean);
  if (missing.length) throw new Error(`Missing env: ${missing.join(", ")}`);
  return { apiKey: apiKey!, model: model!, baseUrl: baseUrl! };
}

/** TODO: implement once the Gemini 4 Carbon endpoint format is confirmed. */
export function createGeminiClient(_config: GeminiConfig): LlmClient {
  return {
    async complete() {
      throw new Error("Gemini client not implemented yet");
    },
  };
}
