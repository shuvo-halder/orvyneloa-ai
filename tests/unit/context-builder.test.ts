import { describe, expect, it } from "vitest";

import { buildContext, resolveContextLimits } from "@/lib/ai/context/context-builder";
import { estimateMessagesTokens, estimateTokens } from "@/lib/ai/context/token-estimator";

describe("resolveContextLimits (MN-P05-001)", () => {
  it("clamps user limits to model limits", () => {
    const limits = resolveContextLimits({
      modelContextWindow: 32000,
      modelMaxOutputTokens: 2048,
      userContextLimit: 1_000_000,
      userMaxOutputTokens: 999_999,
    });

    expect(limits.contextLimit).toBe(32000);
    expect(limits.maxOutputTokens).toBe(2048);
    expect(limits.safetyMarginTokens).toBe(512);
  });

  it("reserves output + safety margin from the input budget", () => {
    const limits = resolveContextLimits({
      modelContextWindow: 2000,
      modelMaxOutputTokens: 5000,
      userMaxOutputTokens: 5000,
    });

    // 2000 - 512 safety - 1 => output capped at 1487.
    expect(limits.maxOutputTokens).toBe(1487);
    expect(
      limits.contextLimit - limits.maxOutputTokens - limits.safetyMarginTokens,
    ).toBeGreaterThan(0);
  });

  it("throws when no positive input budget remains", () => {
    expect(() =>
      resolveContextLimits({
        modelContextWindow: 512,
        modelMaxOutputTokens: 2048,
      }),
    ).toThrow(/no room/);
  });

  it("honors smaller user limits", () => {
    const limits = resolveContextLimits({
      modelContextWindow: 64000,
      modelMaxOutputTokens: 4096,
      userContextLimit: 8000,
      userMaxOutputTokens: 500,
    });

    expect(limits.contextLimit).toBe(8000);
    expect(limits.maxOutputTokens).toBe(500);
  });
});

describe("buildContext determinism and boundaries (MN-P05-001)", () => {
  it("selects a contiguous newest suffix (no cherry-picking past a gap)", () => {
    const huge = "h".repeat(4000);
    const built = buildContext({
      history: [
        { role: "user", content: "first" },
        { role: "assistant", content: huge },
        { role: "user", content: "latest" },
      ],
      contextLimit: 1000,
      maxOutputTokens: 100,
      safetyMarginTokens: 100,
    });

    // "latest" fits; the huge assistant message does not, and selection
    // stops there instead of reaching back to "first".
    expect(built.messages.map((m) => m.content)).toEqual(["latest"]);
    expect(built.droppedMessageCount).toBe(2);
    expect(built.truncated).toBe(true);
  });

  it("is deterministic for identical inputs", () => {
    const input = {
      systemPrompt: "sys",
      history: [
        { role: "user" as const, content: "q1" },
        { role: "assistant" as const, content: "a1" },
        { role: "user" as const, content: "q2" },
      ],
      contextLimit: 5000,
      maxOutputTokens: 500,
      safetyMarginTokens: 100,
    };

    expect(buildContext(input)).toEqual(buildContext(input));
  });

  it("never includes messages from another conversation (single-history input)", () => {
    // By construction the builder only sees the array it is given; the
    // orchestrator passes exactly one conversation's active branch.
    const built = buildContext({
      history: [{ role: "user", content: "only this conversation" }],
      contextLimit: 5000,
      maxOutputTokens: 500,
    });

    expect(built.messages).toHaveLength(1);
    expect(built.messages[0]?.content).toBe("only this conversation");
  });

  it("estimator is monotonic and message overhead is accounted", () => {
    expect(estimateTokens("a".repeat(800))).toBeGreaterThan(estimateTokens("a"));
    expect(estimateMessagesTokens([{ role: "user", content: "hi" }])).toBeGreaterThan(
      estimateTokens("hi"),
    );
  });
});

describe("estimateTokens script awareness (issue #57)", () => {
  it("does not under-budget CJK/Bengali by ~3x", () => {
    // 10,000 CJK chars must estimate near/above 10,000 tokens, not 3,125.
    expect(estimateTokens("漢".repeat(10_000))).toBeGreaterThanOrEqual(10_000);
    expect(estimateTokens("আ".repeat(1_000))).toBeGreaterThanOrEqual(1_000);
    // ASCII stays in the previous ballpark.
    expect(estimateTokens("a".repeat(4_000))).toBeLessThan(2_000);
    expect(estimateTokens("a".repeat(4_000))).toBeGreaterThan(1_000);
  });
});
