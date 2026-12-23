import { describe, expect, it } from "vitest";

import { abortActiveStream } from "@/components/chat/chat-workspace";

describe("abortActiveStream (issue #53)", () => {
  it("aborts the in-flight controller and clears the ref", () => {
    const controller = new AbortController();
    const ref: { current: AbortController | null } = { current: controller };
    abortActiveStream(ref);
    expect(controller.signal.aborted).toBe(true);
    expect(ref.current).toBeNull();
  });

  it("is a no-op when no stream is active", () => {
    const ref: { current: AbortController | null } = { current: null };
    expect(() => abortActiveStream(ref)).not.toThrow();
    expect(ref.current).toBeNull();
  });
});
