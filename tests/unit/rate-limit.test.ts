import { describe, expect, it } from "vitest";

import {
  LOGIN_RATE_LIMIT,
  chatRateLimitPolicy,
  consumeRateLimit,
  loginRateLimitPolicies,
  maybeCleanupExpiredRateLimits,
  rateLimitKey,
  rateLimitWindow,
  type RateLimitCleanupState,
  type RateLimitStore,
} from "@/lib/security/rate-limit";

/** In-memory store implementing the same fixed-window semantics. */
class MemoryStore implements RateLimitStore {
  private rows = new Map<string, { count: number; windowStart: number; expiresAt: number }>();

  get rowCount(): number {
    return this.rows.size;
  }

  has(key: string): boolean {
    return this.rows.has(key);
  }

  async increment(key: string, windowStart: Date, expiresAt: Date): Promise<number> {
    const startMs = windowStart.getTime();
    const existing = this.rows.get(key);

    if (!existing || existing.windowStart < startMs) {
      this.rows.set(key, { count: 1, windowStart: startMs, expiresAt: expiresAt.getTime() });
      return 1;
    }

    existing.count += 1;
    return existing.count;
  }

  async cleanupExpired(now: Date): Promise<number> {
    let removed = 0;
    for (const [key, row] of this.rows) {
      if (row.expiresAt <= now.getTime()) {
        this.rows.delete(key);
        removed += 1;
      }
    }
    return removed;
  }
}

describe("rateLimitWindow", () => {
  it("aligns windows to the epoch", () => {
    const { windowStart, expiresAt } = rateLimitWindow(new Date("2026-12-10T12:07:30.000Z"), 300);

    expect(windowStart.toISOString()).toBe("2026-12-10T12:05:00.000Z");
    expect(expiresAt.toISOString()).toBe("2026-12-10T12:10:00.000Z");
  });
});

describe("consumeRateLimit", () => {
  it("allows up to the limit and blocks after it", async () => {
    const store = new MemoryStore();
    const now = new Date("2026-12-10T12:07:00.000Z");
    const policy = { bucket: "login", limit: 3, windowSeconds: 300 };

    const results = [];
    for (let i = 0; i < 4; i++) {
      results.push(await consumeRateLimit(store, policy, "203.0.113.1|a@example.com", now));
    }

    expect(results.map((r) => r.allowed)).toEqual([true, true, true, false]);
    expect(results[0]?.remaining).toBe(2);
    expect(results[3]?.remaining).toBe(0);
    expect(results[3]?.resetAt.toISOString()).toBe("2026-12-10T12:10:00.000Z");
  });

  it("resets in the next window", async () => {
    const store = new MemoryStore();
    const policy = { bucket: "login", limit: 1, windowSeconds: 60 };

    const first = await consumeRateLimit(store, policy, "id", new Date("2026-12-10T12:07:10.000Z"));
    const blocked = await consumeRateLimit(
      store,
      policy,
      "id",
      new Date("2026-12-10T12:07:50.000Z"),
    );
    const nextWindow = await consumeRateLimit(
      store,
      policy,
      "id",
      new Date("2026-12-10T12:08:05.000Z"),
    );

    expect(first.allowed).toBe(true);
    expect(blocked.allowed).toBe(false);
    expect(nextWindow.allowed).toBe(true);
  });

  it("keeps identifiers separate per bucket and hashes raw values", async () => {
    const key = rateLimitKey("login", "203.0.113.9|secret@example.com");

    expect(key.startsWith("login:")).toBe(true);
    expect(key).not.toContain("203.0.113.9");
    expect(key).not.toContain("secret@example.com");
    expect(rateLimitKey("chat", "x")).not.toBe(rateLimitKey("login", "x"));
  });

  it("LOGIN_RATE_LIMIT matches the documented defaults", () => {
    expect(LOGIN_RATE_LIMIT).toEqual({ bucket: "login", limit: 10, windowSeconds: 300 });
  });

  it("builds env-derived chat/login policies (issue #22)", () => {
    expect(chatRateLimitPolicy({ maxRequests: 7, windowSeconds: 30 })).toEqual({
      bucket: "chat",
      limit: 7,
      windowSeconds: 30,
    });
    expect(loginRateLimitPolicies({ maxAttempts: 5, windowSeconds: 120 })).toEqual({
      email: { bucket: "login-email", limit: 5, windowSeconds: 120 },
      ip: { bucket: "login-ip", limit: 30, windowSeconds: 120 },
    });
  });
});

describe("opportunistic cleanup of expired buckets (issue #23)", () => {
  const policy = { bucket: "chat", limit: 20, windowSeconds: 60 };
  const t0 = new Date("2026-12-10T12:00:00.000Z");

  it("consumeRateLimit sweeps expired rows once the interval elapses", async () => {
    const store = new MemoryStore();
    const state: RateLimitCleanupState = { lastCleanupAtMs: 0 };

    await consumeRateLimit(store, policy, "user-a", t0, state);
    const keyA = rateLimitKey("chat", "user-a");
    expect(store.has(keyA)).toBe(true);

    // 11 minutes later: the t0 row (60s window) is long expired.
    await consumeRateLimit(store, policy, "user-b", new Date(t0.getTime() + 11 * 60 * 1000), state);

    expect(store.has(keyA)).toBe(false);
    expect(store.rowCount).toBe(1); // only the fresh user-b row remains
  });

  it("does not sweep again within the throttle interval", async () => {
    const store = new MemoryStore();
    const state: RateLimitCleanupState = { lastCleanupAtMs: 0 };

    await consumeRateLimit(store, policy, "user-a", t0, state); // cleanup runs (last=0)
    await consumeRateLimit(store, policy, "user-b", t0, state);
    const keyB = rateLimitKey("chat", "user-b");

    // Jump past expiry but stay inside the 10-minute cleanup interval:
    // the sweep must NOT run yet.
    await consumeRateLimit(store, policy, "user-c", new Date(t0.getTime() + 5 * 60 * 1000), state);
    expect(store.has(keyB)).toBe(true);

    // After the interval, the next consume sweeps it.
    await consumeRateLimit(store, policy, "user-d", new Date(t0.getTime() + 11 * 60 * 1000), state);
    expect(store.has(keyB)).toBe(false);
  });

  it("maybeCleanupExpiredRateLimits reports removals and tolerates unsupported/throwing stores", async () => {
    const store = new MemoryStore();
    const now = new Date("2026-12-10T12:00:00.000Z");
    await store.increment("k", now, new Date(now.getTime() + 1000));

    const state: RateLimitCleanupState = { lastCleanupAtMs: 0 };
    const later = new Date(now.getTime() + 60_000);
    await expect(maybeCleanupExpiredRateLimits(store, later, state)).resolves.toBe(1);
    // Throttled: an immediate second call is a no-op.
    await expect(maybeCleanupExpiredRateLimits(store, later, state)).resolves.toBe(0);

    const bare: RateLimitStore = {
      async increment() {
        return 1;
      },
    };
    await expect(maybeCleanupExpiredRateLimits(bare, later, { lastCleanupAtMs: 0 })).resolves.toBe(
      0,
    );

    const throwing: RateLimitStore = {
      async increment() {
        return 1;
      },
      async cleanupExpired() {
        throw new Error("db unavailable");
      },
    };
    await expect(
      maybeCleanupExpiredRateLimits(throwing, later, { lastCleanupAtMs: 0 }),
    ).resolves.toBe(0);
  });
});
