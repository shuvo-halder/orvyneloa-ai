import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db/client", () => ({
  getDb: vi.fn(),
}));

import { getDb } from "@/lib/db/client";
import { GET, checkDatabaseReadiness, resetHealthCache } from "@/app/api/health/route";
import packageJson from "../../package.json";

const mockedGetDb = vi.mocked(getDb);

function dbWithExecute(execute: () => Promise<unknown>) {
  mockedGetDb.mockReturnValue({ execute } as never);
}

describe("GET /api/health (issue #35)", () => {
  const originalDatabaseUrl = process.env.DATABASE_URL;

  beforeEach(() => {
    resetHealthCache();
    process.env.DATABASE_URL = "postgresql://user:pass@localhost:5432/orvyneloa";
  });

  afterEach(() => {
    if (originalDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = originalDatabaseUrl;
    vi.clearAllMocks();
  });

  it("returns 200 ok with the package version when the database answers", async () => {
    dbWithExecute(async () => [{ "?column?": 1 }]);

    const response = await GET();

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      status: "ok",
      database: "ok",
      version: packageJson.version,
    });
    expect(response.headers.get("cache-control")).toContain("no-store");
  });

  it("returns 503 without leaking internals when the database fails", async () => {
    dbWithExecute(async () => {
      throw new Error("connect ECONNREFUSED secret-host");
    });

    const response = await GET();
    const body = (await response.json()) as Record<string, unknown>;

    expect(response.status).toBe(503);
    expect(body).toEqual({ status: "error", database: "error", version: packageJson.version });
    expect(JSON.stringify(body)).not.toContain("ECONNREFUSED");
    expect(JSON.stringify(body)).not.toContain("secret-host");
  });

  it("returns 503 and never touches the pool when DATABASE_URL is unset", async () => {
    delete process.env.DATABASE_URL;
    dbWithExecute(async () => [{ "?column?": 1 }]);

    const response = await GET();

    expect(response.status).toBe(503);
    expect(mockedGetDb).not.toHaveBeenCalled();
  });

  it("times out a hanging database check instead of hanging the probe", async () => {
    dbWithExecute(() => new Promise(() => undefined));

    await expect(checkDatabaseReadiness(20)).resolves.toBe(false);
  });
});
