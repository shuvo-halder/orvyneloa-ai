import { Pool } from "pg";
import { afterAll, describe, expect, it } from "vitest";

import { checkDatabaseConnection } from "@/lib/db/client";

/**
 * Database integration smoke test (MN-P02-008).
 *
 * Runs only when TEST_DATABASE_URL (preferred) or DATABASE_URL points
 * at a disposable test database. Without a database the suite is
 * reported as skipped — never as passed. Live auth/ownership API
 * scenarios are added here once a database is available (ADR-021).
 */

const connectionString = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;
const describeDatabase = connectionString ? describe : describe.skip;

describeDatabase("database integration (requires TEST_DATABASE_URL)", () => {
  it("connects and can write/read/delete a rate-limit row", async () => {
    expect(connectionString).toBeTruthy();
    await expect(checkDatabaseConnection(connectionString)).resolves.toBe(true);

    const pool = new Pool({ connectionString });
    const key = `test:${crypto.randomUUID()}`;

    try {
      const now = new Date();
      await pool.query(
        "insert into rate_limits (key, window_start, count, expires_at) values ($1, $2, 1, $3)",
        [key, now, new Date(now.getTime() + 60_000)],
      );

      const { rows } = await pool.query<{ count: number }>(
        "select count from rate_limits where key = $1",
        [key],
      );
      expect(rows[0]?.count).toBe(1);
    } finally {
      await pool.query("delete from rate_limits where key = $1", [key]).catch(() => undefined);
      await pool.end().catch(() => undefined);
    }
  });

  afterAll(async () => {
    const { closeDb } = await import("@/lib/db/client");
    await closeDb();
  });
});
