import { describe, expect, it } from "vitest";

import { getActivePath, getActivePathTipId, getSiblingPosition } from "@/lib/chat/branching";
import { createSeedState, setMockActiveLeaf } from "@/lib/chat/mock-store";

const MESSAGES = [
  { id: "u1", parentId: null },
  { id: "a1", parentId: "u1" },
  { id: "a2", parentId: "u1" },
  { id: "u2", parentId: "a2" },
  { id: "a3", parentId: "u2" },
];

describe("branching helpers (MN-P05-004)", () => {
  it("walks leaf to root in chronological order", () => {
    expect(getActivePath(MESSAGES, "a3").map((m) => m.id)).toEqual(["u1", "a2", "u2", "a3"]);
    expect(getActivePath(MESSAGES, "a1").map((m) => m.id)).toEqual(["u1", "a1"]);
  });

  it("returns empty for null/missing leaf and guards cycles", () => {
    expect(getActivePath(MESSAGES, null)).toEqual([]);
    expect(getActivePath(MESSAGES, undefined)).toEqual([]);
    expect(getActivePath(MESSAGES, "missing")).toEqual([]);

    const cyclic = [
      { id: "x", parentId: "y" },
      { id: "y", parentId: "x" },
    ];
    expect(getActivePath(cyclic, "x").map((m) => m.id)).toEqual(["y", "x"]);
  });

  it("computes sibling positions", () => {
    const a1 = MESSAGES[1]!;
    const a2 = MESSAGES[2]!;

    expect(getSiblingPosition(MESSAGES, a1)).toEqual({
      index: 0,
      total: 2,
      previousId: null,
      nextId: "a2",
    });
    expect(getSiblingPosition(MESSAGES, a2)).toEqual({
      index: 1,
      total: 2,
      previousId: "a1",
      nextId: null,
    });
    expect(getSiblingPosition(MESSAGES, MESSAGES[4]!).total).toBe(1);
  });

  it("getActivePathTipId returns the active branch tip, not array-last (issue #18)", () => {
    // Switched to the older branch ending at a1: a new send must
    // parent to a1, not to a3 (the array-last message).
    expect(getActivePathTipId(MESSAGES, "a1")).toBe("a1");
    expect(getActivePathTipId(MESSAGES, "a3")).toBe("a3");
    expect(getActivePathTipId(MESSAGES, "u1")).toBe("u1");
  });

  it("getActivePathTipId falls back to array-last only when no leaf is set", () => {
    expect(getActivePathTipId(MESSAGES, null)).toBe("a3");
    expect(getActivePathTipId(MESSAGES, undefined)).toBe("a3");
    expect(getActivePathTipId([], null)).toBeNull();
    expect(getActivePathTipId(MESSAGES, "missing")).toBeNull();
  });

  it("setMockActiveLeaf updates only the target conversation", () => {
    const seed = createSeedState();
    const target = seed.conversations[0]!;
    const next = setMockActiveLeaf(seed, target.id, target.messages[0]!.id);

    expect(next.conversations.find((c) => c.id === target.id)?.activeLeafId).toBe(
      target.messages[0]!.id,
    );
    expect(seed.conversations.find((c) => c.id === target.id)?.activeLeafId).toBe(
      target.activeLeafId,
    );
  });
});
