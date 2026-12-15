import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, describe, expect, it } from "vitest";

import { checkDatabaseConnection, type Db } from "@/lib/db/client";
import * as appSchema from "@/lib/db/schema";
import * as authSchema from "@/lib/db/auth-schema";
import { cleanupExpiredRateLimits } from "@/lib/security/rate-limit";
import { summarizeUsage } from "@/lib/db/repositories/usage";
import { createConversation, getOwnedConversation } from "@/lib/db/repositories/conversations";
import {
  createAssistantMessage,
  createUserMessage,
  finalizeAssistantMessage,
  getActiveBranchMessages,
  transitionAssistantMessage,
} from "@/lib/db/repositories/messages";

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

  it("cleanupExpiredRateLimits removes expired rows and keeps fresh ones (issue #23)", async () => {
    const pool = new Pool({ connectionString });
    const db = drizzle(pool, { schema: { ...appSchema, ...authSchema } }) as unknown as Db;
    const base = `test-cleanup:${crypto.randomUUID()}`;
    const expiredKey = `${base}:expired`;
    const freshKey = `${base}:fresh`;
    const now = new Date();

    try {
      await pool.query(
        "insert into rate_limits (key, window_start, count, expires_at) values ($1, $2, 1, $3), ($4, $5, 1, $6)",
        [
          expiredKey,
          new Date(now.getTime() - 120_000),
          new Date(now.getTime() - 60_000),
          freshKey,
          now,
          new Date(now.getTime() + 60_000),
        ],
      );

      const removed = await cleanupExpiredRateLimits(db, now);
      expect(removed).toBeGreaterThanOrEqual(1);

      const { rows } = await pool.query<{ key: string }>(
        "select key from rate_limits where key in ($1, $2)",
        [expiredKey, freshKey],
      );
      expect(rows.map((r) => r.key)).toEqual([freshKey]);
    } finally {
      await pool
        .query("delete from rate_limits where key in ($1, $2)", [expiredKey, freshKey])
        .catch(() => undefined);
      await pool.end().catch(() => undefined);
    }
  });

  it("summarizeUsage aggregates ALL rows in SQL, not just the latest 500 (issue #21)", async () => {
    const pool = new Pool({ connectionString });
    const db = drizzle(pool, { schema: { ...appSchema, ...authSchema } }) as unknown as Db;
    const userId = crypto.randomUUID();
    const now = new Date();

    try {
      await pool.query(
        'insert into "user" (id, name, email, email_verified, created_at, updated_at) values ($1, $2, $3, true, $4, $4)',
        [userId, "Usage Test", `${userId}@example.test`, now],
      );

      await pool.query(
        `insert into usage_logs (user_id, request_id, provider_slug, model_key, status,
           input_tokens_reported, output_tokens_reported,
           input_tokens_estimated, output_tokens_estimated)
         select $1, gen_random_uuid(), 'mock', 'mock-fast', 'success', 1, 2, 3, 4
         from generate_series(1, 501)`,
        [userId],
      );
      await pool.query(
        `insert into usage_logs (user_id, request_id, provider_slug, model_key, status,
           input_tokens_reported, output_tokens_reported)
         values ($1, gen_random_uuid(), 'mock', 'mock-fast', 'failed', 10, 0)`,
        [userId],
      );

      const summary = await summarizeUsage(db, userId);
      const row = summary.find((s) => s.providerSlug === "mock" && s.modelKey === "mock-fast");
      expect(row).toBeTruthy();
      // 501 success + 1 failed = 502 — beyond the old silent 500 cap.
      expect(row?.requestCount).toBe(502);
      expect(row?.inputTokensReported).toBe(501 + 10);
      expect(row?.outputTokensReported).toBe(501 * 2);
      expect(row?.inputTokensEstimated).toBe(501 * 3);
      expect(row?.outputTokensEstimated).toBe(501 * 4);
      expect(row?.failedCount).toBe(1);
    } finally {
      await pool.query('delete from "user" where id = $1', [userId]).catch(() => undefined);
      await pool.end().catch(() => undefined);
    }
  });

  it("finalizing an assistant reply advances the active leaf (issue #6 regression)", async () => {
    const pool = new Pool({ connectionString });
    const db = drizzle(pool, { schema: { ...appSchema, ...authSchema } }) as unknown as Db;
    const userId = crypto.randomUUID();
    const now = new Date();

    try {
      await pool.query(
        'insert into "user" (id, name, email, email_verified, created_at, updated_at) values ($1, $2, $3, true, $4, $4)',
        [userId, "Leaf Test", `${userId}@example.test`, now],
      );

      const conversation = await createConversation(db, userId, { title: "leaf test" });
      const userMessage = await createUserMessage(db, userId, {
        conversationId: conversation.id,
        content: "question",
      });
      const assistant = await createAssistantMessage(db, userId, {
        conversationId: conversation.id,
        parentMessageId: userMessage.id,
        providerSlug: "mock",
        modelKey: "mock-fast",
      });
      await transitionAssistantMessage(db, userId, assistant.id, "streaming");

      const finalized = await finalizeAssistantMessage(db, userId, assistant.id, {
        status: "completed",
        content: "answer",
        inputTokensReported: 5,
        outputTokensReported: 7,
      });
      expect(finalized.status).toBe("completed");
      expect(finalized.inputTokensReported).toBe(5);

      const reloaded = await getOwnedConversation(db, userId, conversation.id);
      expect(reloaded?.activeLeafMessageId).toBe(assistant.id);

      const branch = await getActiveBranchMessages(db, userId, conversation.id);
      expect(branch.map((m) => m.id)).toEqual([userMessage.id, assistant.id]);

      // Issue #25: a second finalize must fail (terminal states are
      // final) instead of silently overwriting the completed row.
      await expect(
        finalizeAssistantMessage(db, userId, assistant.id, { status: "failed" }),
      ).rejects.toThrow(/Invalid message status transition/);
    } finally {
      await pool.query('delete from "user" where id = $1', [userId]).catch(() => undefined);
      await pool.end().catch(() => undefined);
    }
  });

  afterAll(async () => {
    const { closeDb } = await import("@/lib/db/client");
    await closeDb();
  });
});
