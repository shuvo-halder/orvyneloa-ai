import { describe, expect, it, vi } from "vitest";

import { buildContext } from "@/lib/ai/context/context-builder";
import { estimateTokens } from "@/lib/ai/context/token-estimator";
import { MockProviderAdapter } from "@/lib/ai/providers/mock";
import { consumeProviderStream } from "@/lib/ai/streaming/runner";
import type {
  ProviderChatRequest,
  ProviderEvent,
  ProviderFinishReason,
} from "@/lib/ai/providers/types";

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

  // Issue #20: finish reasons other than `stop` must never be
  // silently stored as completed.
  function finishingAdapter(reason: ProviderFinishReason, withDelta: boolean) {
    return {
      slug: "finishing",
      displayName: "Finishing",
      async *streamChat(): AsyncIterable<ProviderEvent> {
        if (withDelta) yield { type: "delta", text: "partial reply" };
        yield { type: "finish", reason };
      },
    };
  }

  it("maps a length finish after deltas to interrupted with a truncation error", async () => {
    const outcome = await consumeProviderStream({
      adapter: finishingAdapter("length", true),
      request,
      signal: new AbortController().signal,
    });

    expect(outcome.status).toBe("interrupted");
    expect(outcome.finishReason).toBe("length");
    expect(outcome.content).toBe("partial reply");
    expect(outcome.error?.code).toBe("output_truncated");
    expect(outcome.error?.retryable).toBe(true);
  });

  it("maps a length finish with no deltas to failed", async () => {
    const outcome = await consumeProviderStream({
      adapter: finishingAdapter("length", false),
      request,
      signal: new AbortController().signal,
    });

    expect(outcome.status).toBe("failed");
    expect(outcome.error?.code).toBe("output_truncated");
  });

  it("maps a content_filter finish with no deltas to failed content_policy", async () => {
    const outcome = await consumeProviderStream({
      adapter: finishingAdapter("content_filter", false),
      request,
      signal: new AbortController().signal,
    });

    expect(outcome.status).toBe("failed");
    expect(outcome.content).toBe("");
    expect(outcome.error?.code).toBe("content_policy");
    expect(outcome.error?.retryable).toBe(false);
  });

  it("maps a content_filter finish after deltas to interrupted, keeping partial content", async () => {
    const outcome = await consumeProviderStream({
      adapter: finishingAdapter("content_filter", true),
      request,
      signal: new AbortController().signal,
    });

    expect(outcome.status).toBe("interrupted");
    expect(outcome.content).toBe("partial reply");
    expect(outcome.error?.code).toBe("content_policy");
  });

  it("maps an error finish to failed (retryable) before any delta", async () => {
    const outcome = await consumeProviderStream({
      adapter: finishingAdapter("error", false),
      request,
      signal: new AbortController().signal,
    });

    expect(outcome.status).toBe("failed");
    expect(outcome.error?.code).toBe("provider_unavailable");
    expect(outcome.error?.retryable).toBe(true);
  });

  it("maps a cancelled finish to cancelled", async () => {
    const outcome = await consumeProviderStream({
      adapter: finishingAdapter("cancelled", true),
      request,
      signal: new AbortController().signal,
    });

    expect(outcome.status).toBe("cancelled");
    expect(outcome.error?.code).toBe("cancelled");
  });

  it("calls iterator.return() when the stream finishes (issue #27)", async () => {
    const returnSpy = vi.fn(async (): Promise<IteratorResult<ProviderEvent>> => ({
      done: true,
      value: undefined as never,
    }));
    let step = 0;
    const tracked = {
      slug: "tracked",
      displayName: "Tracked",
      streamChat() {
        return {
          [Symbol.asyncIterator]: () => ({
            next: async (): Promise<IteratorResult<ProviderEvent>> => {
              step += 1;
              return step === 1
                ? { done: false, value: { type: "delta", text: "hi" } as ProviderEvent }
                : { done: false, value: { type: "finish", reason: "stop" } as ProviderEvent };
            },
            return: returnSpy,
          }),
        };
      },
    };

    const outcome = await consumeProviderStream({
      adapter: tracked,
      request,
      signal: new AbortController().signal,
    });

    expect(outcome.status).toBe("completed");
    expect(returnSpy).toHaveBeenCalledTimes(1);
  });

  it("calls iterator.return() on idle timeout without hanging on a stuck iterator (issue #27)", async () => {
    const returnSpy = vi.fn(() => new Promise<IteratorResult<ProviderEvent>>(() => undefined));
    let step = 0;
    const stuck = {
      slug: "stuck",
      displayName: "Stuck",
      streamChat() {
        return {
          [Symbol.asyncIterator]: () => ({
            next: async (): Promise<IteratorResult<ProviderEvent>> => {
              step += 1;
              if (step === 1) {
                return { done: false, value: { type: "delta", text: "partial" } as ProviderEvent };
              }
              return new Promise<IteratorResult<ProviderEvent>>(() => undefined);
            },
            return: returnSpy,
          }),
        };
      },
    };

    const outcome = await consumeProviderStream({
      adapter: stuck,
      request,
      signal: new AbortController().signal,
      idleTimeoutMs: 25,
    });

    expect(outcome.status).toBe("interrupted");
    expect(outcome.error?.code).toBe("timeout");
    expect(returnSpy).toHaveBeenCalled();
  });

  it("does not misattribute onPartial failures to the provider (issue #27)", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    try {
      const outcome = await consumeProviderStream({
        adapter,
        request,
        signal: new AbortController().signal,
        onPartial: () => {
          throw new Error("persistence exploded with secret detail");
        },
      });

      expect(outcome.status).toBe("interrupted");
      expect(outcome.error?.code).toBe("unknown");
      expect(outcome.error?.retryable).toBe(false);
      expect(outcome.error?.message).not.toContain("persistence exploded");
      expect(errorSpy).toHaveBeenCalledWith("Stream consumer callback failed", "Error");
    } finally {
      errorSpy.mockRestore();
    }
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

describe("content cap (issue #72)", () => {
  it("aborts as interrupted beyond the accumulated cap", async () => {
    const adapter = {
      slug: "mock",
      displayName: "Mock",
      async *streamChat() {
        for (let i = 0; i < 100; i++) yield { type: "delta", text: "x".repeat(100) } as const;
        yield { type: "finish", reason: "stop" } as const;
      },
    };
    const outcome = await consumeProviderStream({
      adapter: adapter as never,
      request: { modelKey: "m", messages: [], maxOutputTokens: 10 },
      signal: new AbortController().signal,
      maxContentChars: 250,
    });
    expect(outcome.status).toBe("interrupted");
    expect(outcome.content.length).toBe(250);
    expect(outcome.error?.code).toBe("output_truncated");
  });
});
