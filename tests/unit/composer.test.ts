import { describe, expect, it } from "vitest";

import { shouldSendMessageOnKeyDown } from "@/components/chat/composer";
import { chunkText, mockReplyFor } from "@/lib/chat/mock-stream";

describe("shouldSendMessageOnKeyDown", () => {
  it("sends on Enter without shift", () => {
    expect(shouldSendMessageOnKeyDown({ key: "Enter", shiftKey: false })).toBe(true);
  });

  it("does not send on Shift+Enter or other keys", () => {
    expect(shouldSendMessageOnKeyDown({ key: "Enter", shiftKey: true })).toBe(false);
    expect(shouldSendMessageOnKeyDown({ key: "a", shiftKey: false })).toBe(false);
  });

  it("never sends while an IME composition is active (issue #38)", () => {
    expect(shouldSendMessageOnKeyDown({ key: "Enter", shiftKey: false, isComposing: true })).toBe(
      false,
    );
    expect(shouldSendMessageOnKeyDown({ key: "Enter", shiftKey: false, keyCode: 229 })).toBe(false);
    expect(shouldSendMessageOnKeyDown({ key: "Enter", shiftKey: false, isComposing: false })).toBe(
      true,
    );
  });
});

describe("mock stream helpers", () => {
  it("builds a deterministic reply mentioning the prompt", () => {
    const reply = mockReplyFor("hello world");
    expect(reply).toContain("Mock response");
    expect(reply).toContain("hello world");
    expect(mockReplyFor("hello world")).toBe(reply);
  });

  it("chunks text losslessly", () => {
    expect(chunkText("", 4)).toEqual([]);
    expect(chunkText("abcdefghij", 4)).toEqual(["abcd", "efgh", "ij"]);
    expect(chunkText("abc", 10)).toEqual(["abc"]);
    expect(chunkText("abcdefghij", 4).join("")).toBe("abcdefghij");
  });
});
