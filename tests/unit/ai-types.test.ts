import { describe, expect, it } from "vitest";

import { providerError } from "@/lib/ai/providers/types";

describe("providerError", () => {
  it("defaults retryable to false and omits status when unset", () => {
    const error = providerError("timeout", "Timed out.");
    expect(error).toEqual({ code: "timeout", message: "Timed out.", retryable: false });
    expect("status" in error).toBe(false);
  });

  it("keeps explicit retryable/status", () => {
    expect(providerError("rate_limited", "Slow down.", { retryable: true, status: 429 })).toEqual({
      code: "rate_limited",
      message: "Slow down.",
      retryable: true,
      status: 429,
    });
  });
});
