import { describe, expect, it } from "vitest";

import { toProviderHistory } from "@/lib/ai/context/history";

describe("toProviderHistory (issue #66)", () => {
  it("excludes empty failed/cancelled assistants, keeps partials and users", () => {
    expect(
      toProviderHistory([
        { role: "user", content: "hi", status: "completed" },
        { role: "assistant", content: "", status: "failed" },
        { role: "user", content: "again", status: "completed" },
        { role: "assistant", content: "partial", status: "interrupted" },
        { role: "assistant", content: "  ", status: "cancelled" },
        { role: "system", content: "ignore", status: "completed" },
      ]),
    ).toEqual([
      { role: "user", content: "hi" },
      { role: "user", content: "again" },
      { role: "assistant", content: "partial" },
    ]);
  });
});
