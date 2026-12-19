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
  /**
   * Optional (issue #23): delete buckets expired at or before `now`
   * and return how many rows were removed. Stores that support it get
   * opportunistic throttled cleanup from `consumeRateLimit`.
   */
  cleanupExpired?(now: Date): Promise<number>;
}

/** Mutable throttle state for opportunistic cleanup (issue #23). */
export interface RateLimitCleanupState {
  /** Epoch ms of the last cleanup attempt; 0 = never. */
  lastCleanupAtMs: number;
}

/** Minimum in-process interval between opportunistic cleanups. */
export const RATE_LIMIT_CLEANUP_INTERVAL_MS = 10 * 60 * 1000;

const defaultCleanupState: RateLimitCleanupState = { lastCleanupAtMs: 0 };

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

/**
 * Env-derived policies (issue #22): production callers pass the
 * parsed RATE_LIMIT_* values so operator tuning actually applies.
 * The constants above remain the documented defaults.
 */
export function chatRateLimitPolicy(limits: {
  maxRequests: number;
  windowSeconds: number;
}): RateLimitPolicy {
  return { bucket: "chat", limit: limits.maxRequests, windowSeconds: limits.windowSeconds };
}

/** Login buckets: per-email at the configured attempt budget; per-IP at 6x (issue #22). */
export function loginRateLimitPolicies(limits: { maxAttempts: number; windowSeconds: number }): {
  email: RateLimitPolicy;
  ip: RateLimitPolicy;
} {
  return {
    email: {
      bucket: "login-email",
      limit: limits.maxAttempts,
      windowSeconds: limits.windowSeconds,
    },
    ip: {
      bucket: "login-ip",
      limit: limits.maxAttempts * 6,
      windowSeconds: limits.windowSeconds,
    },
  };
}

/**
 * Export buckets (issue #31): full-account export is the heaviest
 * read in the app, so it gets a tight budget; single-conversation
 * export is lighter but still dedicated (not the generic API bucket).
 */
export const ACCOUNT_EXPORT_RATE_LIMIT: RateLimitPolicy = {
  bucket: "data-export",
  limit: 3,
  windowSeconds: 3600,
};

export const CONVERSATION_EXPORT_RATE_LIMIT: RateLimitPolicy = {
  bucket: "conversation-export",
  limit: 30,
  windowSeconds: 3600,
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

/**
 * Best-effort opportunistic cleanup (issue #23): runs the store's
 * expired-bucket sweep at most once per interval per process, and
 * never throws into the request path — a cleanup failure is
 * swallowed (and still throttles, so a broken sweep cannot hammer
 * the DB on every request). Returns rows removed (0 when skipped,
 * unsupported, or failed).
 */
export async function maybeCleanupExpiredRateLimits(
  store: RateLimitStore,
  now: Date = new Date(),
  state: RateLimitCleanupState = defaultCleanupState,
  intervalMs: number = RATE_LIMIT_CLEANUP_INTERVAL_MS,
): Promise<number> {
  if (!store.cleanupExpired) return 0;
  if (now.getTime() - state.lastCleanupAtMs < intervalMs) return 0;

  // Stamp before awaiting so concurrent consumes do not stampede.
  state.lastCleanupAtMs = now.getTime();
  try {
    return await store.cleanupExpired(now);
  } catch {
    return 0;
  }
}

export async function consumeRateLimit(
  store: RateLimitStore,
  policy: RateLimitPolicy,
  identifier: string,
  now: Date = new Date(),
  cleanupState: RateLimitCleanupState = defaultCleanupState,
): Promise<RateLimitResult> {
  const { windowStart, expiresAt } = rateLimitWindow(now, policy.windowSeconds);
  const key = rateLimitKey(policy.bucket, identifier);
  const count = await store.increment(key, windowStart, expiresAt);

  // Issue #23: every production consume path (chat, login, API,
  // data-delete) funnels through here, so expired buckets are swept
  // opportunistically instead of accumulating forever.
  await maybeCleanupExpiredRateLimits(store, now, cleanupState);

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
    async cleanupExpired(now) {
      return cleanupExpiredRateLimits(db, now);
    },
  };
}

/**
 * Delete expired buckets. Returns how many rows were removed.
 * Called opportunistically (throttled) from `consumeRateLimit` via
 * `maybeCleanupExpiredRateLimits` (issue #23).
 */
export async function cleanupExpiredRateLimits(db: Db, now: Date = new Date()): Promise<number> {
  const deleted = await db
    .delete(rateLimits)
    .where(lte(rateLimits.expiresAt, now))
    .returning({ key: rateLimits.key });

  return deleted.length;
}
