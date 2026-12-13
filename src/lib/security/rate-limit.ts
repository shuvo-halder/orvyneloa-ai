import { createHash } from "node:crypto";

import { lte, sql } from "drizzle-orm";

import { rateLimits } from "@/lib/db/schema";
import type { Db } from "@/lib/db/client";

/**
 * PostgreSQL-backed fixed-window rate limiting (MN-P02-005, ADR-002).
 *
 * No Redis: counters live in the `rate_limits` table. Identifiers
 * (emails, IPs, user ids) are SHA-256 hashed before storage so raw
 * personal data never lands in the bucket key. The core `consume`
 * logic depends only on a small store interface, which keeps it unit
 * testable without a database; the Drizzle store is the production
 * implementation.
 */

export interface RateLimitStore {
  /**
   * Atomically increment the counter for `key` within the given window
   * and return the new count. Implementations must reset the counter
   * when the stored window differs from `windowStart`.
   */
  increment(key: string, windowStart: Date, expiresAt: Date): Promise<number>;
}

export interface RateLimitPolicy {
  /** Bucket prefix, e.g. "login". */
  bucket: string;
  /** Maximum allowed attempts per window. */
  limit: number;
  /** Window length in seconds. */
  windowSeconds: number;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  /** Attempts remaining after this consume (0 when blocked). */
  remaining: number;
  /** Fixed-window reset instant. */
  resetAt: Date;
}

export const LOGIN_RATE_LIMIT: RateLimitPolicy = {
  bucket: "login",
  limit: 10,
  windowSeconds: 300,
};

/**
 * Issue #12 fix: the primary login bucket is keyed by the normalized
 * email alone (IP-independent), so rotating spoofed forwarded headers
 * cannot reset it. A generous per-IP bucket sits behind it.
 */
export const LOGIN_EMAIL_RATE_LIMIT: RateLimitPolicy = {
  bucket: "login-email",
  limit: 10,
  windowSeconds: 300,
};

export const LOGIN_IP_RATE_LIMIT: RateLimitPolicy = {
  bucket: "login-ip",
  limit: 60,
  windowSeconds: 300,
};

export const CHAT_RATE_LIMIT: RateLimitPolicy = {
  bucket: "chat",
  limit: 20,
  windowSeconds: 60,
};

export function hashRateLimitIdentifier(identifier: string): string {
  return createHash("sha256").update(identifier).digest("hex");
}

export function rateLimitKey(bucket: string, identifier: string): string {
  return `${bucket}:${hashRateLimitIdentifier(identifier)}`;
}

/** Epoch-aligned fixed window containing `now`. */
export function rateLimitWindow(
  now: Date,
  windowSeconds: number,
): { windowStart: Date; expiresAt: Date } {
  const windowMs = windowSeconds * 1000;
  const startMs = Math.floor(now.getTime() / windowMs) * windowMs;
  return {
    windowStart: new Date(startMs),
    expiresAt: new Date(startMs + windowMs),
  };
}

export async function consumeRateLimit(
  store: RateLimitStore,
  policy: RateLimitPolicy,
  identifier: string,
  now: Date = new Date(),
): Promise<RateLimitResult> {
  const { windowStart, expiresAt } = rateLimitWindow(now, policy.windowSeconds);
  const key = rateLimitKey(policy.bucket, identifier);
  const count = await store.increment(key, windowStart, expiresAt);

  return {
    allowed: count <= policy.limit,
    limit: policy.limit,
    remaining: Math.max(0, policy.limit - count),
    resetAt: expiresAt,
  };
}

/** Drizzle/PostgreSQL store implementation (production path). */
export function createDrizzleRateLimitStore(db: Db): RateLimitStore {
  return {
    async increment(key, windowStart, expiresAt) {
      const [row] = await db
        .insert(rateLimits)
        .values({ key, windowStart, count: 1, expiresAt })
        .onConflictDoUpdate({
          target: rateLimits.key,
          set: {
            count: sql`case when ${rateLimits.windowStart} < ${windowStart} then 1 else ${rateLimits.count} + 1 end`,
            windowStart: sql`greatest(${rateLimits.windowStart}, ${windowStart})`,
            expiresAt: sql`case when ${rateLimits.windowStart} < ${windowStart} then ${expiresAt} else ${rateLimits.expiresAt} end`,
          },
        })
        .returning({ count: rateLimits.count });

      return row?.count ?? 1;
    },
  };
}

/** Delete expired buckets. Returns how many rows were removed. */
export async function cleanupExpiredRateLimits(db: Db, now: Date = new Date()): Promise<number> {
  const deleted = await db
    .delete(rateLimits)
    .where(lte(rateLimits.expiresAt, now))
    .returning({ key: rateLimits.key });

  return deleted.length;
}
