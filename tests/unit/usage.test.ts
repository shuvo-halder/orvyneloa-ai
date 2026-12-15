import { afterEach, describe, expect, it, vi } from "vitest";

import type { Db } from "@/lib/db/client";
import { recordUsageLog, type InsertUsageLogInput } from "@/lib/db/repositories/usage";

const input: InsertUsageLogInput = {
  userId: "user-1",
  requestId: "req-1",
  providerSlug: "mock",
  modelKey: "mock-fast",
  status: "success",
};

function fakeDb(values: () => Promise<unknown>): Db {
  return {
    insert: () => ({ values }),
  } as unknown as Db;
}

describe("recordUsageLog (issue #21)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns true when the insert succeeds", async () => {
    const values = vi.fn(async () => undefined);
    await expect(recordUsageLog(fakeDb(values), input)).resolves.toBe(true);
    expect(values).toHaveBeenCalledTimes(1);
  });

  it("surfaces insert failures in the server log instead of swallowing them", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const db = fakeDb(async () => {
      throw new Error("boom");
    });

    await expect(recordUsageLog(db, input)).resolves.toBe(false);
    expect(errorSpy).toHaveBeenCalledWith("Usage log insert failed", "Error");
  });
});
