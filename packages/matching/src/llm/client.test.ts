import { afterEach, describe, expect, it, vi } from "vitest";
import { createGeminiClient, interactionText } from "./client";

const config = { apiKey: "test-key", model: "gemini-4-carbon", baseUrl: "https://example.test/v1beta/" };

afterEach(() => vi.unstubAllGlobals());

describe("Gemini Interactions client", () => {
  it("reads text from model_output steps and skips thoughts", () => {
    expect(
      interactionText({
        steps: [
          { type: "thought" },
          { type: "model_output", content: [{ type: "text", text: "O" }, { type: "text", text: "K" }] },
        ],
      }),
    ).toBe("OK");
  });

  it("posts to /interactions with the key in a header, not the URL", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ status: "completed", steps: [{ type: "model_output", content: [{ type: "text", text: "hi" }] }] })),
    );
    vi.stubGlobal("fetch", fetchMock);
    await expect(createGeminiClient(config).complete("hello")).resolves.toBe("hi");
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://example.test/v1beta/interactions");
    expect(url).not.toContain("test-key");
    expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe("test-key");
    expect(JSON.parse(init.body as string)).toMatchObject({ model: "models/gemini-4-carbon", input: "hello" });
  });

  it("throws on HTTP errors without leaking the key", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 429 })));
    const err = await createGeminiClient(config).complete("x").catch((e: Error) => e);
    expect(String(err)).toContain("429");
    expect(String(err)).not.toContain("test-key");
  });
});
