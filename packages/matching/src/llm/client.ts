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

/**
 * Standard Gemini REST API: POST {baseUrl}/models/{model}:generateContent with
 * the key in `x-goog-api-key`. If Gemini 4 Carbon sits behind a different
 * gateway format, only this function needs to change.
 */
export function createGeminiClient(config: GeminiConfig): LlmClient {
  const url = `${config.baseUrl.replace(/\/+$/, "")}/models/${encodeURIComponent(config.model)}:generateContent`;
  return {
    async complete(prompt, opts = {}) {
      const res = await fetch(url, {
        method: "POST",
        signal: opts.signal,
        headers: { "Content-Type": "application/json", "x-goog-api-key": config.apiKey },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.2,
            ...(opts.json ? { responseMimeType: "application/json" } : {}),
          },
        }),
      });
      if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
      const data = (await res.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
      if (!text) throw new Error("Gemini returned no text");
      return text;
    },
  };
}
