import { describe, expect, it } from "vitest";

import { MockProviderAdapter, buildMockReply } from "@/lib/ai/providers/mock";
import type { ProviderChatRequest, ProviderEvent } from "@/lib/ai/providers/types";

async function collect(
  adapter: MockProviderAdapter,
  request: ProviderChatRequest,
  signal = new AbortController().signal,
): Promise<ProviderEvent[]> {
  const events: ProviderEvent[] = [];
  for await (const event of adapter.streamChat(request, signal)) {
    events.push(event);
  }
  return events;
}

const baseRequest: ProviderChatRequest = {
  modelKey: "mock-fast",
  messages: [
    { role: "system", content: "Be helpful." },
    { role: "user", content: "hello mock" },
  ],
};

describe("MockProviderAdapter (MN-P04-002)", () => {
  it("is deterministic: same request yields identical events", async () => {
    const adapter = new MockProviderAdapter();
    const first = await collect(adapter, baseRequest);
    const second = await collect(adapter, baseRequest);

    expect(first).toEqual(second);
    expect(
      first
        .filter((e) => e.type === "delta")
        .map((e) => (e.type === "delta" ? e.text : ""))
        .join(""),
    ).toBe(buildMockReply(baseRequest));
    expect(first.at(-1)).toEqual({ type: "finish", reason: "stop" });
  });

  it("emits usage before finish", async () => {
    const adapter = new MockProviderAdapter();
    const events = await collect(adapter, {
      ...baseRequest,
      mock: { reportedInputTokens: 11, reportedOutputTokens: 22 },
    });

    const usage = events.find((e) => e.type === "usage");
    expect(usage).toEqual({
      type: "usage",
      usage: {
        inputTokensReported: 11,
        outputTokensReported: 22,
        inputTokensEstimated: null,
        outputTokensEstimated: null,
      },
    });
  });

  it("injects a normalized error at the requested chunk", async () => {
    const adapter = new MockProviderAdapter();
    const events = await collect(adapter, {
      ...baseRequest,
      mock: { failAtChunk: 1, errorCode: "quota_exhausted", chunkSize: 8 },
    });

    const last = events.at(-1);
    expect(last?.type).toBe("error");
    if (last?.type === "error") {
      expect(last.error.code).toBe("quota_exhausted");
      expect(last.error.retryable).toBe(true);
    }
    expect(events.some((e) => e.type === "finish")).toBe(false);
  });

  it("stops with a cancelled error when the signal is aborted", async () => {
    const adapter = new MockProviderAdapter();
    const controller = new AbortController();
    controller.abort();

    const events = await collect(adapter, baseRequest, controller.signal);

    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ type: "error", error: { code: "cancelled" } });
  });

  it("uses the last user message, not system text", () => {
    const reply = buildMockReply({
      modelKey: "mock-deep",
      messages: [
        { role: "system", content: "SYSTEMSECRET" },
        { role: "user", content: "first" },
        { role: "assistant", content: "reply" },
        { role: "user", content: "latest question" },
      ],
    });

    expect(reply).toContain("latest question");
    expect(reply).not.toContain("SYSTEMSECRET");
    expect(reply).toContain("mock-deep");
  });
});
