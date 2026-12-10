import { describe, expect, it } from "vitest";

import { formatContextNotice } from "@/lib/chat/context-notice";

describe("formatContextNotice (MN-P05-002)", () => {
  it("returns null when nothing was dropped", () => {
    expect(formatContextNotice(0)).toBeNull();
    expect(formatContextNotice(-1)).toBeNull();
  });

  it("singularizes one dropped message", () => {
    expect(formatContextNotice(1)).toContain("1 message did not fit");
  });

  it("pluralizes and states history is preserved", () => {
    const notice = formatContextNotice(12);
    expect(notice).toContain("12 messages did not fit");
    expect(notice).toContain("full conversation history is preserved");
  });
});
