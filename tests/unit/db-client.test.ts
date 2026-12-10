import { describe, expect, it } from "vitest";

import { checkDatabaseConnection } from "@/lib/db/client";

describe("checkDatabaseConnection", () => {
  it("returns false when no connection string is configured", async () => {
    await expect(checkDatabaseConnection("")).resolves.toBe(false);
  });

  it("returns false for an unreachable database instead of throwing", async () => {
    const result = await checkDatabaseConnection(
      "postgresql://user:pass@127.0.0.1:59999/modelnest_test",
    );

    expect(result).toBe(false);
  });
});
