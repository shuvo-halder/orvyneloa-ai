import { describe, expect, it } from "vitest";

import { buildContext } from "@/lib/ai/context/context-builder";
import { summarizeSegment } from "@/lib/ai/context/summarizer";

const HISTORY = [
  { id: "0", role: "user" as const, content: "alpha first question" },
  { id: "1", role: "assistant" as const, content: "beta answer" },
  { id: "2", role: "user" as const, content: "gamma follow-up" },
];

describe("summarizeSegment (MN-P05-003)", () => {
  it("is disabled by default (opt-in required)", () => {
    expect(summarizeSegment(HISTORY, { enabled: false })).toEqual({ status: "disabled" });
  });

  it("returns empty when there is nothing to summarize", () => {
    expect(summarizeSegment([], { enabled: true })).toEqual({ status: "empty" });
    expect(summarizeSegment([{ id: "1", role: "user", content: "  " }], { enabled: true })).toEqual(
      {
        status: "empty",
      },
    );
  });

  it("builds a labeled extractive summary with an estimate", () => {
    const result = summarizeSegment(HISTORY, { enabled: true });

    expect(result.status).toBe("ok");
    if (result.status === "ok") {
      expect(result.content).toContain("Extractive summary");
      expect(result.content).toContain("alpha first question");
      expect(result.content).toContain("beta answer");
      expect(result.tokenCountEstimated).toBeGreaterThan(0);
    }
  });

  it("caps very long summaries", () => {
    const messages = Array.from({ length: 50 }, (_, i) => ({
      id: String(i),
      role: "user",
      content: "x".repeat(500),
    }));
    const result = summarizeSegment(messages, { enabled: true });
    expect(result.status).toBe("ok");
    if (result.status === "ok") {
      expect(result.content.length).toBeLessThanOrEqual(2400);
    }
  });
});

describe("buildContext with summary (MN-P05-003)", () => {
  it("includes the summary only when it fits the budget", () => {
    const withSummary = buildContext({
      summary: "Extractive summary of earlier messages.",
      history: [{ role: "user", content: "latest" }],
      contextLimit: 5000,
      maxOutputTokens: 500,
      safetyMarginTokens: 100,
    });
    expect(
      withSummary.messages.some((m) => m.content.includes("Earlier conversation summary")),
    ).toBe(true);

    const withoutRoom = buildContext({
      summary: "s".repeat(10000),
      history: [{ role: "user", content: "latest" }],
      contextLimit: 1000,
      maxOutputTokens: 100,
      safetyMarginTokens: 100,
    });
    expect(withoutRoom.messages).toHaveLength(1);
    expect(withoutRoom.messages[0]?.content).toBe("latest");
  });
});
