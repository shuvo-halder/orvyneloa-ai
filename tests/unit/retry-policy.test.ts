import { describe, expect, it } from "vitest";

import { canManualRetry, decideAutomaticRetry } from "@/lib/ai/streaming/retry-policy";

describe("decideAutomaticRetry (MN-P05-007)", () => {
  it("allows one pre-stream retryable failure", () => {
    expect(
      decideAutomaticRetry({
        status: "failed",
        emittedDelta: false,
        errorCode: "provider_unavailable",
        automaticAttempts: 0,
      }),
    ).toBe(true);
  });

  it("never retries automatically after a delta or on quota/rate-limit", () => {
    expect(
      decideAutomaticRetry({
        status: "interrupted",
        emittedDelta: true,
        errorCode: "provider_unavailable",
        automaticAttempts: 0,
      }),
    ).toBe(false);
    expect(
      decideAutomaticRetry({
        status: "failed",
        emittedDelta: false,
        errorCode: "quota_exhausted",
        automaticAttempts: 0,
      }),
    ).toBe(false);
    expect(
      decideAutomaticRetry({
        status: "failed",
        emittedDelta: false,
        errorCode: "rate_limited",
        automaticAttempts: 0,
      }),
    ).toBe(false);
  });

  it("denies automatic retry when the error is explicitly non-retryable (issue #28)", () => {
    // e.g. content_policy: falling back to another provider would
    // circumvent the policy refusal, so the retryable flag governs.
    expect(
      decideAutomaticRetry({
        status: "failed",
        emittedDelta: false,
        errorCode: "content_policy",
        retryable: false,
        automaticAttempts: 0,
      }),
    ).toBe(false);
    expect(
      decideAutomaticRetry({
        status: "failed",
        emittedDelta: false,
        errorCode: "timeout",
        retryable: true,
        automaticAttempts: 0,
      }),
    ).toBe(true);
  });

  it("caps automatic attempts at one", () => {
    expect(
      decideAutomaticRetry({
        status: "failed",
        emittedDelta: false,
        errorCode: "timeout",
        automaticAttempts: 1,
      }),
    ).toBe(false);
  });
});

describe("canManualRetry", () => {
  it("allows terminal non-completed states only", () => {
    expect(canManualRetry("failed")).toBe(true);
    expect(canManualRetry("interrupted")).toBe(true);
    expect(canManualRetry("cancelled")).toBe(true);
    expect(canManualRetry("streaming")).toBe(false);
    expect(canManualRetry("pending")).toBe(false);
    expect(canManualRetry("completed")).toBe(false);
  });
});
