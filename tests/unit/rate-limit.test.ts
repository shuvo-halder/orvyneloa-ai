import { describe, expect, it } from "vitest";

import {
  LOGIN_RATE_LIMIT,
  consumeRateLimit,
  rateLimitKey,
  rateLimitWindow,
  type RateLimitStore,
} from "@/lib/security/rate-limit";

/** In-memory store implementing the same fixed-window semantics. */
class MemoryStore implements RateLimitStore {
  private rows = new Map<string, { count: number; windowStart: number }>();

  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- part of the store interface
  async increment(key: string, windowStart: Date, _expiresAt: Date): Promise<number> {
    const startMs = windowStart.getTime();
    const existing = this.rows.get(key);

    if (!existing || existing.windowStart < startMs) {
      this.rows.set(key, { count: 1, windowStart: startMs });
      return 1;
    }

    existing.count += 1;
    return existing.count;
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
});
