import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/security/rate-limit", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/security/rate-limit")>();
  return {
    ...actual,
    consumeRateLimit: vi.fn(),
    createDrizzleRateLimitStore: vi.fn(() => ({ increment: async () => 1 })),
  };
});

import { chatSseResponse } from "@/lib/ai/streaming/sse-response";
import { consumeRateLimit } from "@/lib/security/rate-limit";
import type { Db } from "@/lib/db/client";

const mockedConsume = vi.mocked(consumeRateLimit);

const input = {
  userId: "user-1",
  conversationId: "conv-1",
  content: "hello",
  mode: "auto" as const,
  idempotencyKey: "idem-1",
  requestId: "req-1",
};

function rateResult(allowed: boolean) {
  return {
    allowed,
    limit: 20,
    remaining: allowed ? 19 : 0,
    resetAt: new Date(),
  };
}

describe("chatSseResponse chat rate limiting (issue #37)", () => {
  afterEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  it("returns JSON 429 before preflight when the chat bucket is exhausted", async () => {
    mockedConsume.mockResolvedValue(rateResult(false));
    const preflight = vi.fn(async () => undefined);

    const response = await chatSseResponse({
      db: {} as Db,
      userId: "user-1",
      input,
      signal: new AbortController().signal,
      preflight,
    });

    expect(response.status).toBe(429);
    const body = (await response.json()) as { error: { code: string } };
    expect(body.error.code).toBe("RATE_LIMITED");
    expect(preflight).not.toHaveBeenCalled();
    expect(mockedConsume).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ bucket: "chat" }),
      "user-1",
    );
  });

  it("proceeds to streaming (SSE response) when the chat bucket allows", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    mockedConsume.mockResolvedValue(rateResult(true));
    const preflight = vi.fn(async () => undefined);

    const response = await chatSseResponse({
      db: {} as Db,
      userId: "user-1",
      input,
      signal: new AbortController().signal,
      preflight,
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/event-stream");
    expect(preflight).toHaveBeenCalledTimes(1);
    // The fake Db has no select(), so the turn fails inside the
    // stream as INTERNAL_ERROR — proving we passed the rate gate
    // and reached execution rather than being limited.
    const text = await response.text();
    expect(text).toContain("INTERNAL_ERROR");
  });
});
