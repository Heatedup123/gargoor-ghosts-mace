import { afterEach, describe, expect, it, vi } from "vitest";
import { clearCustomApiKey, resolveAiConfig, setCustomApiKey } from "@/lib/ai-config";
import { askGuide, checkPhoto } from "@/lib/ai.server";

const image = "data:image/jpeg;base64,/9j/2Q==";

afterEach(() => {
  vi.unstubAllGlobals();
  clearCustomApiKey();
});

describe("custom AI configuration", () => {
  it("uses built-in AI by default and never invents a missing custom key", () => {
    expect(resolveAiConfig({ provider: "builtin", model: "" })).toEqual({ provider: "builtin" });
    expect(resolveAiConfig({ provider: "openai", model: "chosen-model" })).toBeNull();
  });

  it("uses a key only for the provider it was entered for", () => {
    setCustomApiKey("openai", "test-key");
    expect(resolveAiConfig({ provider: "openai", model: "chosen-model" })).toEqual({ provider: "openai", model: "chosen-model", apiKey: "test-key" });
    expect(resolveAiConfig({ provider: "anthropic", model: "chosen-model" })).toBeNull();
  });
});

describe("custom AI providers", () => {
  it("sends the selected OpenAI model and reads the guide answer", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ choices: [{ message: { content: "Custom guide answer" } }] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await askGuide([{ role: "user", text: "How many points?" }], "Points: 25", { provider: "openai", model: "chosen-openai-model", apiKey: "test-key" });

    expect(result).toEqual({ ok: true, data: "Custom guide answer" });
    const call = fetchMock.mock.calls[0] as [string, RequestInit] | undefined;
    expect(call?.[0]).toBe("https://api.openai.com/v1/chat/completions");
    const body = JSON.parse(String(call?.[1].body)) as { model: string };
    expect(body.model).toBe("chosen-openai-model");
  });

  it("checks a photo with Anthropic and parses a fenced JSON verdict", async () => {
    const verdict = { matches: true, confidence: 91, seen: "wire trap on a deck", reason: "The trap is clearly visible." };
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ content: [{ type: "text", text: `\`\`\`json\n${JSON.stringify(verdict)}\n\`\`\`` }] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await checkPhoto(image, "wire fish trap", { provider: "anthropic", model: "chosen-anthropic-model", apiKey: "test-key" });

    expect(result).toEqual({ ok: true, data: verdict });
    const call = fetchMock.mock.calls[0] as [string, RequestInit] | undefined;
    const body = JSON.parse(String(call?.[1].body)) as { model: string; messages: { content: { source?: { data: string } }[] }[] };
    expect(call?.[0]).toBe("https://api.anthropic.com/v1/messages");
    expect(body.model).toBe("chosen-anthropic-model");
    expect(body.messages[0]?.content[0]?.source?.data).toBe("/9j/2Q==");
  });

  it("uses the selected Gemini model in the request and reads its answer", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: "Gemini guide answer" }] } }] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await askGuide([{ role: "user", text: "Hello" }], "Context", { provider: "gemini", model: "chosen gemini/model", apiKey: "test-key" });

    expect(result).toEqual({ ok: true, data: "Gemini guide answer" });
    const call = fetchMock.mock.calls[0] as [string, RequestInit] | undefined;
    expect(call?.[0]).toBe("https://generativelanguage.googleapis.com/v1beta/models/chosen%20gemini%2Fmodel:generateContent");
  });

  it("supports OpenRouter's model IDs", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ choices: [{ message: { content: "OpenRouter answer" } }] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await askGuide([{ role: "user", text: "Hello" }], "Context", { provider: "openrouter", model: "vendor/chosen-model", apiKey: "test-key" });

    expect(result).toEqual({ ok: true, data: "OpenRouter answer" });
    const call = fetchMock.mock.calls[0] as [string, RequestInit] | undefined;
    expect(call?.[0]).toBe("https://openrouter.ai/api/v1/chat/completions");
    const body = JSON.parse(String(call?.[1].body)) as { model: string };
    expect(body.model).toBe("vendor/chosen-model");
  });

  it("returns a safe key error without exposing the credential", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("no", { status: 401 }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await askGuide([{ role: "user", text: "Hello" }], "Context", { provider: "openai", model: "chosen-model", apiKey: "test-key" });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("rejected the API key");
      expect(result.error).not.toContain("test-key");
    }
  });
});
