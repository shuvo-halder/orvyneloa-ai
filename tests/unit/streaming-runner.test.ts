import { describe, expect, it } from "vitest";

import { buildContext } from "@/lib/ai/context/context-builder";
import { estimateTokens } from "@/lib/ai/context/token-estimator";
import { MockProviderAdapter } from "@/lib/ai/providers/mock";
import { consumeProviderStream } from "@/lib/ai/streaming/runner";
import type { ProviderChatRequest } from "@/lib/ai/providers/types";

describe("token estimator", () => {
  it("is conservative (inflated) and zero for empty text", () => {
    expect(estimateTokens("")).toBe(0);
    expect(estimateTokens("abcd")).toBeGreaterThanOrEqual(1);
    expect(estimateTokens("a".repeat(400))).toBeGreaterThan(100);
  });
});

describe("buildContext", () => {
  const history = [
    { role: "user" as const, content: "old question " + "x".repeat(2000) },
    { role: "assistant" as const, content: "old answer" },
    { role: "user" as const, content: "latest question" },
  ];

  it("keeps newest messages within budget and flags truncation", () => {
    const built = buildContext({
      systemPrompt: "Be helpful.",
      history,
      contextLimit: 400,
      maxOutputTokens: 100,
      safetyMarginTokens: 50,
    });

    expect(built.messages[0]?.role).toBe("system");
    expect(built.messages.at(-1)?.content).toBe("latest question");
    expect(built.truncated).toBe(true);
    expect(built.droppedMessageCount).toBeGreaterThan(0);
    expect(built.estimatedInputTokens).toBeLessThanOrEqual(400);
  });

  it("keeps full history when it fits", () => {
    const built = buildContext({
      history,
      contextLimit: 100000,
      maxOutputTokens: 1000,
      safetyMarginTokens: 500,
    });

    expect(built.truncated).toBe(false);
    expect(built.messages).toHaveLength(3);
  });

  it("throws instead of silently dropping the newest message (issue #10)", () => {
    expect(() =>
      buildContext({
        history: [{ role: "user", content: "x".repeat(20000) }],
        contextLimit: 300,
        maxOutputTokens: 100,
        safetyMarginTokens: 100,
      }),
    ).toThrow(/latest message does not fit/);
  });

  it("throws when the system prompt alone exceeds budget", () => {
    expect(() =>
      buildContext({
        systemPrompt: "x".repeat(10000),
        history: [],
        contextLimit: 300,
        maxOutputTokens: 100,
        safetyMarginTokens: 100,
      }),
    ).toThrow(/System prompt exceeds/);
  });
});

describe("consumeProviderStream", () => {
  const adapter = new MockProviderAdapter();
  const request: ProviderChatRequest = {
    modelKey: "mock-fast",
    messages: [{ role: "user", content: "hello" }],
  };

  it("completes with full content and reported usage", async () => {
    const partials: string[] = [];
    const outcome = await consumeProviderStream({
      adapter,
      request: { ...request, mock: { reportedInputTokens: 3, reportedOutputTokens: 9 } },
      signal: new AbortController().signal,
      onPartial: (c) => {
        partials.push(c);
      },
    });

    expect(outcome.status).toBe("completed");
    expect(outcome.content.length).toBeGreaterThan(0);
    expect(outcome.usage.inputTokensReported).toBe(3);
    expect(partials.at(-1)).toBe(outcome.content);
  });

  it("marks mid-stream failure as interrupted, never completed", async () => {
    const outcome = await consumeProviderStream({
      adapter,
      request: { ...request, mock: { failAtChunk: 2, chunkSize: 8 } },
      signal: new AbortController().signal,
    });

    expect(outcome.status).toBe("interrupted");
    expect(outcome.content.length).toBeGreaterThan(0);
    expect(outcome.emittedDelta).toBe(true);
  });

  it("marks pre-stream failure as failed", async () => {
    const outcome = await consumeProviderStream({
      adapter,
      request: { ...request, mock: { failAtChunk: 0, chunkSize: 8 } },
      signal: new AbortController().signal,
    });

    expect(outcome.status).toBe("failed");
    expect(outcome.content).toBe("");
  });

  it("cancels when the caller aborts mid-stream", async () => {
    const controller = new AbortController();
    const outcome = await consumeProviderStream({
      adapter,
      request,
      signal: controller.signal,
      onPartial: () => {
        controller.abort();
      },
    });

    expect(outcome.status).toBe("cancelled");
    expect(outcome.error?.code).toBe("cancelled");
  });

  it("times out an idle stream as interrupted/failed, not completed", async () => {
    const hanging = {
      slug: "hanging",
      displayName: "Hanging",
      async *streamChat() {
        yield { type: "delta" as const, text: "partial" };
        await new Promise(() => undefined);
      },
    };

    const outcome = await consumeProviderStream({
      adapter: hanging,
      request,
      signal: new AbortController().signal,
      idleTimeoutMs: 25,
    });

    expect(outcome.status).toBe("interrupted");
    expect(outcome.error?.code).toBe("timeout");
    expect(outcome.content).toBe("partial");
  });
});
