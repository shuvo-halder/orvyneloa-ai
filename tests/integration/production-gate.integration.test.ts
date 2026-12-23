import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, describe, expect, it } from "vitest";

import { evaluateEligibility } from "@/lib/ai/router/eligibility";
import { getModelById, getProviderBySlug } from "@/lib/ai/router/registry";
import { provisionAdministrator } from "@/lib/auth/provision";
import type { Db } from "@/lib/db/client";
import * as appSchema from "@/lib/db/schema";
import * as authSchema from "@/lib/db/auth-schema";
import {
  createConversation,
  getOwnedConversation,
  listConversations,
} from "@/lib/db/repositories/conversations";
import {
  ActiveStreamConflictError,
  createAssistantMessage,
  createUserMessage,
  finalizeAssistantMessage,
  getActiveBranchMessages,
  transitionAssistantMessage,
} from "@/lib/db/repositories/messages";
import { getSettingsRow, upsertSettings } from "@/lib/db/repositories/settings";
import { consumeRateLimit, createDrizzleRateLimitStore } from "@/lib/security/rate-limit";

/**
 * Production-gate integration suite (issues #40/#42, MN-P07-002).
 *
 * Runs only against a disposable migrated PostgreSQL database
 * (TEST_DATABASE_URL preferred). Covers the scenarios the release
 * gate names: ownership isolation, the migration-0008 single
 * active-stream index, transactional rollback, rate-limit
 * enforcement, free-only fail-closed eligibility, settings consent
 * persistence, admin provisioning idempotency, and restart
 * persistence (fresh pool reads previously written data).
 */

const connectionString = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;
const describeDatabase = connectionString ? describe : describe.skip;

function makeDb(pool: Pool): Db {
  return drizzle(pool, { schema: { ...appSchema, ...authSchema } }) as unknown as Db;
}

async function insertUser(pool: Pool, label: string): Promise<string> {
  const userId = crypto.randomUUID();
  const now = new Date();
  await pool.query(
    'insert into "user" (id, name, email, email_verified, created_at, updated_at) values ($1, $2, $3, true, $4, $4)',
    [userId, label, `${userId}@example.test`, now],
  );
  return userId;
}

describeDatabase("production gate integration (requires TEST_DATABASE_URL)", () => {
  it("ownership: another user cannot read, list, or write into a conversation", async () => {
    const pool = new Pool({ connectionString });
    const db = makeDb(pool);
    const owner = await insertUser(pool, "Owner");
    const intruder = await insertUser(pool, "Intruder");
    try {
      const conversation = await createConversation(db, owner, { title: "private" });
      await createUserMessage(db, owner, {
        conversationId: conversation.id,
        content: "secret question",
      });

      expect(await getOwnedConversation(db, intruder, conversation.id)).toBeNull();
      const intruderList = await listConversations(db, intruder, {});
      expect(intruderList.items.map((c) => c.id)).not.toContain(conversation.id);
      await expect(
        createUserMessage(db, intruder, {
          conversationId: conversation.id,
          content: "injected",
        }),
      ).rejects.toThrow();
      await expect(getActiveBranchMessages(db, intruder, conversation.id)).rejects.toThrow();
    } finally {
      await pool.query('delete from "user" where id in ($1, $2)', [owner, intruder]);
      await pool.end();
    }
  });

  it("migration 0008: second active assistant violates the partial unique index", async () => {
    const pool = new Pool({ connectionString });
    const db = makeDb(pool);
    const userId = await insertUser(pool, "Stream Race");
    try {
      const conversation = await createConversation(db, userId, { title: "race" });
      const userMessage = await createUserMessage(db, userId, {
        conversationId: conversation.id,
        content: "hi",
      });
      const first = await createAssistantMessage(db, userId, {
        conversationId: conversation.id,
        parentMessageId: userMessage.id,
        providerSlug: "mock",
        modelKey: "mock-fast",
      });

      await expect(
        createAssistantMessage(db, userId, {
          conversationId: conversation.id,
          parentMessageId: userMessage.id,
          providerSlug: "mock",
          modelKey: "mock-fast",
        }),
      ).rejects.toBeInstanceOf(ActiveStreamConflictError);

      // After the first reaches a terminal state a new turn is allowed.
      await transitionAssistantMessage(db, userId, first.id, "streaming");
      await finalizeAssistantMessage(db, userId, first.id, {
        status: "completed",
        content: "done",
      });
      const second = await createAssistantMessage(db, userId, {
        conversationId: conversation.id,
        parentMessageId: first.id,
        providerSlug: "mock",
        modelKey: "mock-fast",
      });
      expect(second.status).toBe("pending");
      await finalizeAssistantMessage(db, userId, second.id, { status: "failed" });
    } finally {
      await pool.query('delete from "user" where id = $1', [userId]);
      await pool.end();
    }
  });

  it("transaction: invalid parent rolls back insert and leaf advancement", async () => {
    const pool = new Pool({ connectionString });
    const db = makeDb(pool);
    const userId = await insertUser(pool, "Tx Rollback");
    try {
      const conversation = await createConversation(db, userId, { title: "tx" });
      const first = await createUserMessage(db, userId, {
        conversationId: conversation.id,
        content: "first",
      });

      await expect(
        createUserMessage(db, userId, {
          conversationId: conversation.id,
          content: "orphan",
          parentMessageId: crypto.randomUUID(),
        }),
      ).rejects.toThrow();

      const reloaded = await getOwnedConversation(db, userId, conversation.id);
      expect(reloaded?.activeLeafMessageId).toBe(first.id);
      const branch = await getActiveBranchMessages(db, userId, conversation.id);
      expect(branch.map((m) => m.content)).toEqual(["first"]);
    } finally {
      await pool.query('delete from "user" where id = $1', [userId]);
      await pool.end();
    }
  });

  it("rate limit: drizzle store enforces the policy limit in PostgreSQL", async () => {
    const pool = new Pool({ connectionString });
    const db = makeDb(pool);
    const store = createDrizzleRateLimitStore(db);
    const policy = { bucket: "integration-test", limit: 3, windowSeconds: 300 };
    const identifier = crypto.randomUUID();
    try {
      const results = [];
      for (let i = 0; i < 5; i += 1) {
        results.push(await consumeRateLimit(store, policy, identifier));
      }
      expect(results.map((r) => r.allowed)).toEqual([true, true, true, false, false]);
      expect(results[4]?.remaining).toBe(0);
    } finally {
      await pool.query("delete from rate_limits where key like 'integration-test:%'");
      await pool.end();
    }
  });

  it("free-only: paid/unknown models fail closed, verified-free mock passes", () => {
    const provider = getProviderBySlug("mock");
    const model = getModelById("mock-fast");
    expect(provider).toBeTruthy();
    expect(model).toBeTruthy();
    if (!provider || !model) return;

    expect(
      evaluateEligibility(model, provider, { freeOnly: true, consented: false }).eligible,
    ).toBe(true);

    const paid = {
      ...model,
      pricingStatus: "verified_paid" as const,
      freeEligible: false,
      inputPricePerMillion: "1.00",
    };
    const paidResult = evaluateEligibility(paid, provider, {
      freeOnly: true,
      consented: false,
    });
    expect(paidResult.eligible).toBe(false);
    expect(paidResult.reasons).toContain("pricing_paid");

    const unknown = { ...model, pricingStatus: "unknown" as const, freeEligible: false };
    const unknownResult = evaluateEligibility(unknown, provider, {
      freeOnly: true,
      consented: false,
    });
    expect(unknownResult.eligible).toBe(false);
    expect(unknownResult.reasons).toContain("pricing_unknown");
  });

  it("settings: consent/audit timestamps persist through upsert (issue #54)", async () => {
    const pool = new Pool({ connectionString });
    const db = makeDb(pool);
    const userId = await insertUser(pool, "Settings Consent");
    try {
      const consentedAt = new Date();
      await upsertSettings(db, userId, {
        fallbackEnabled: true,
        fallbackConsentedAt: consentedAt,
        freeOnlyDisabledConfirmedAt: consentedAt,
      });
      const row = await getSettingsRow(db, userId);
      expect(row?.fallbackEnabled).toBe(true);
      expect(row?.fallbackConsentedAt?.getTime()).toBe(consentedAt.getTime());
      expect(row?.freeOnlyDisabledConfirmedAt?.getTime()).toBe(consentedAt.getTime());
    } finally {
      await pool.query('delete from "user" where id = $1', [userId]);
      await pool.end();
    }
  });

  it("admin provisioning is idempotent and stores a hashed credential", async () => {
    const pool = new Pool({ connectionString });
    const db = makeDb(pool);
    const email = `gate-admin-${crypto.randomUUID()}@example.test`;
    try {
      const first = await provisionAdministrator(db, {
        name: "Gate Admin",
        email,
        password: "Gate-Test-Password-123!",
      });
      expect(first.status).toBe("created");
      const second = await provisionAdministrator(db, {
        name: "Gate Admin",
        email,
        password: "Gate-Test-Password-123!",
      });
      expect(second.status).toBe("already-exists");

      const { rows } = await pool.query<{ password: string | null }>(
        'select a.password from account a join "user" u on u.id = a.user_id where u.email = $1',
        [email],
      );
      expect(rows).toHaveLength(1);
      expect(rows[0]?.password).toBeTruthy();
      expect(rows[0]?.password).not.toContain("Gate-Test-Password-123!");
    } finally {
      await pool.query('delete from "user" where email = $1', [email]);
      await pool.end();
    }
  });

  it("restart persistence: a fresh pool reads data written before 'restart'", async () => {
    const poolA = new Pool({ connectionString });
    const dbA = makeDb(poolA);
    const userId = await insertUser(poolA, "Restart");
    let conversationId = "";
    try {
      const conversation = await createConversation(dbA, userId, {
        title: "survives restart",
      });
      conversationId = conversation.id;
      const userMessage = await createUserMessage(dbA, userId, {
        conversationId,
        content: "remember me",
      });
      const assistant = await createAssistantMessage(dbA, userId, {
        conversationId,
        parentMessageId: userMessage.id,
        providerSlug: "mock",
        modelKey: "mock-fast",
      });
      await transitionAssistantMessage(dbA, userId, assistant.id, "streaming");
      await finalizeAssistantMessage(dbA, userId, assistant.id, {
        status: "completed",
        content: "remembered",
      });
    } finally {
      await poolA.end();
    }

    // Simulated process restart: brand-new pool, no shared state.
    const poolB = new Pool({ connectionString });
    const dbB = makeDb(poolB);
    try {
      const reloaded = await getOwnedConversation(dbB, userId, conversationId);
      expect(reloaded?.title).toBe("survives restart");
      const branch = await getActiveBranchMessages(dbB, userId, conversationId);
      expect(branch.map((m) => m.content)).toEqual(["remember me", "remembered"]);
    } finally {
      await poolB.query('delete from "user" where id = $1', [userId]);
      await poolB.end();
    }
  });

  afterAll(async () => {
    const { closeDb } = await import("@/lib/db/client");
    await closeDb();
  });
});
