import { describe, expect, it } from "vitest";

import {
  createOpenAICompatibleAdapter,
  normalizeProviderSdkError,
  validateOpenAICompatibleConfig,
} from "@/lib/ai/providers/openai-compatible";
import type { ProviderChatRequest, ProviderEvent } from "@/lib/ai/providers/types";

const CONFIG = {
  baseURL: "https://api.example.test/v1",
  apiKey: "test-key-value",
  allowedHosts: ["api.example.test"],
};

async function collect(adapter: ReturnType<typeof createOpenAICompatibleAdapter>) {
  const events: ProviderEvent[] = [];
  const request: ProviderChatRequest = {
    modelKey: "test-model",
    messages: [{ role: "user", content: "hi" }],
  };
  for await (const event of adapter.streamChat(request, new AbortController().signal)) {
    events.push(event);
  }
  return events;
}

describe("OpenAI-compatible config validation (MN-P04-003)", () => {
  it("accepts an allowlisted https config", () => {
    expect(validateOpenAICompatibleConfig(CONFIG)).toEqual([]);
  });

  it("rejects http, non-allowlisted hosts, embedded credentials, and missing keys", () => {
    expect(
      validateOpenAICompatibleConfig({ ...CONFIG, baseURL: "http://api.example.test/v1" }),
    ).toContain("baseURL must use https");
    expect(
      validateOpenAICompatibleConfig({ ...CONFIG, baseURL: "https://evil.test/v1" }),
    ).toContain("baseURL host is not on the allowlist");
    expect(
      validateOpenAICompatibleConfig({
        ...CONFIG,
        baseURL: "https://user:pass@api.example.test/v1",
      }),
    ).toContain("baseURL must not contain embedded credentials");
    expect(validateOpenAICompatibleConfig({ ...CONFIG, apiKey: " " })).toContain(
      "apiKey is required",
    );
    expect(() =>
      createOpenAICompatibleAdapter({ ...CONFIG, baseURL: "http://api.example.test/v1" }),
    ).toThrow(/Invalid OpenAI-compatible configuration/);
  });

  it("validates requestTimeoutMs when provided (issue #22)", () => {
    expect(validateOpenAICompatibleConfig({ ...CONFIG, requestTimeoutMs: 45_000 })).toEqual([]);
    expect(validateOpenAICompatibleConfig({ ...CONFIG, requestTimeoutMs: 0 })).toContain(
      "requestTimeoutMs must be a positive number",
    );
    expect(validateOpenAICompatibleConfig({ ...CONFIG, requestTimeoutMs: -5 })).toContain(
      "requestTimeoutMs must be a positive number",
    );
  });
});

describe("normalizeProviderSdkError", () => {
  it("maps statuses without leaking upstream messages", () => {
    const secretMessage = "invalid api key sk-live-secret-value";
    const auth = normalizeProviderSdkError({ status: 401, message: secretMessage });
    expect(auth.code).toBe("authentication_failed");
    expect(auth.message).not.toContain("sk-live-secret-value");

    expect(normalizeProviderSdkError({ status: 429, message: "rate limit exceeded" }).code).toBe(
      "rate_limited",
    );
    expect(normalizeProviderSdkError({ status: 429, message: "insufficient quota" }).code).toBe(
      "quota_exhausted",
    );
    expect(normalizeProviderSdkError({ status: 503, message: "down" }).code).toBe(
      "provider_unavailable",
    );
  });
});

describe("OpenAI-compatible adapter with local mock fetch", () => {
  it("streams deltas, usage, and finish from an SSE response", async () => {
    const seen: { url: string; authorization: string | null } = { url: "", authorization: null };

    const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
      seen.url = String(input);
      seen.authorization = new Headers(init?.headers).get("authorization");

      const encoder = new TextEncoder();
      const body = new ReadableStream({
        start(controller) {
          const lines = [
            `data: ${JSON.stringify({ id: "chatcmpl-1", object: "chat.completion.chunk", created: 0, model: "test-model", choices: [{ index: 0, delta: { role: "assistant", content: "Hel" }, finish_reason: null }] })}\n\n`,
            `data: ${JSON.stringify({ id: "chatcmpl-1", object: "chat.completion.chunk", created: 0, model: "test-model", choices: [{ index: 0, delta: { content: "lo" }, finish_reason: null }] })}\n\n`,
            `data: ${JSON.stringify({ id: "chatcmpl-1", object: "chat.completion.chunk", created: 0, model: "test-model", choices: [{ index: 0, delta: {}, finish_reason: "stop" }], usage: { prompt_tokens: 5, completion_tokens: 3, total_tokens: 8 } })}\n\n`,
            "data: [DONE]\n\n",
          ];
          for (const line of lines) controller.enqueue(encoder.encode(line));
          controller.close();
        },
      });

      return new Response(body, {
        status: 200,
        headers: { "content-type": "text/event-stream" },
      });
    }) as typeof fetch;

    const adapter = createOpenAICompatibleAdapter({ ...CONFIG, fetchImpl });
    const events = await collect(adapter);

    expect(seen.url).toContain("https://api.example.test/v1/chat/completions");
    expect(seen.authorization).toBe("Bearer test-key-value");

    const text = events
      .filter((e) => e.type === "delta")
      .map((e) => (e.type === "delta" ? e.text : ""))
      .join("");
    expect(text).toBe("Hello");
    expect(events.at(-1)).toEqual({ type: "finish", reason: "stop" });
    expect(events.some((e) => e.type === "usage")).toBe(true);
  });

  it("normalizes an upstream 401 without leaking the secret", async () => {
    const fetchImpl = (async () =>
      new Response(
        JSON.stringify({ error: { message: "Invalid API key: sk-live-secret-value" } }),
        {
          status: 401,
          headers: { "content-type": "application/json" },
        },
      )) as typeof fetch;

    const adapter = createOpenAICompatibleAdapter({ ...CONFIG, fetchImpl });
    const events = await collect(adapter);
    const last = events.at(-1);

    expect(last?.type).toBe("error");
    if (last?.type === "error") {
      expect(last.error.code).toBe("authentication_failed");
      expect(last.error.message).not.toContain("sk-live-secret-value");
    }
  });
});
