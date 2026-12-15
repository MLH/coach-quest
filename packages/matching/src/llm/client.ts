// LLM boundary. The engine only depends on `LlmClient`; callers inject one.
// Gemini handles soft judgments and explanations only (RULES.md §6) and is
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

/** Shape of an Interactions API response (only the parts we read). */
interface InteractionResponse {
  status?: string;
  steps?: { type?: string; content?: { type?: string; text?: string }[] }[];
}

/** Joins the text of every `model_output` step; thought steps are skipped. */
export function interactionText(data: InteractionResponse): string {
  return (data.steps ?? [])
    .filter((step) => step.type === "model_output")
    .flatMap((step) => step.content ?? [])
    .filter((part) => part.type === "text")
    .map((part) => part.text ?? "")
    .join("");
}

/**
 * Gemini Interactions API (how Gemini 4 Carbon is served):
 * POST {baseUrl}/interactions with { model: "models/<id>", input, generation_config }.
 * The key goes in the `x-goog-api-key` header, never in the URL.
 */
export function createGeminiClient(config: GeminiConfig): LlmClient {
  let baseUrlEnd = config.baseUrl.length;
  while (baseUrlEnd > 0 && config.baseUrl[baseUrlEnd - 1] === "/") baseUrlEnd -= 1;
  const url = `${config.baseUrl.slice(0, baseUrlEnd)}/interactions`;
  const model = config.model.startsWith("models/") ? config.model : `models/${config.model}`;
  return {
    async complete(prompt, opts = {}) {
      const res = await fetch(url, {
        method: "POST",
        signal: opts.signal,
        headers: { "Content-Type": "application/json", "x-goog-api-key": config.apiKey },
        body: JSON.stringify({
          model,
          input: prompt,
          generation_config: { max_output_tokens: 4096, thinking_level: "low" },
        }),
      });
      if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
      const data = (await res.json()) as InteractionResponse;
      if (data.status && data.status !== "completed") throw new Error(`Gemini interaction ${data.status}`);
      const text = interactionText(data);
      if (!text) throw new Error("Gemini returned no text");
      return text;
    },
  };
}
