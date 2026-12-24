import { isAdminUser } from "@/lib/auth/guards";
import type { SessionUser } from "@/lib/auth/auth";
import { getDb } from "@/lib/db/client";
import {
  consumeRateLimit,
  createDrizzleRateLimitStore,
  type RateLimitPolicy,
} from "@/lib/security/rate-limit";
import { HttpError, requireApiUser } from "./http";

/**
 * Admin API gating (provider-key panel, 2026-12-24): authenticated
 * admin only. Non-admin authenticated users get 404 (existence
 * hiding); anonymous get 401.
 */
export async function requireAdminApiUser(): Promise<SessionUser> {
  const user = await requireApiUser();
  if (!user) throw new HttpError("UNAUTHENTICATED", "Authentication required.", 401);
  if (!isAdminUser(user, process.env.ADMIN_EMAIL)) {
    throw new HttpError("NOT_FOUND", "Resource not found.", 404);
  }
  return user;
}

const ADMIN_KEY_RATE_LIMIT: RateLimitPolicy = {
  bucket: "admin-provider-key",
  limit: 10,
  windowSeconds: 600,
};

const ADMIN_TEST_RATE_LIMIT: RateLimitPolicy = {
  bucket: "admin-provider-test",
  limit: 5,
  windowSeconds: 60,
};

export async function enforceAdminKeyRateLimit(userId: string): Promise<void> {
  const result = await consumeRateLimit(
    createDrizzleRateLimitStore(getDb()),
    ADMIN_KEY_RATE_LIMIT,
    userId,
  );
  if (!result.allowed) throw new HttpError("RATE_LIMITED", "Too many requests. Please slow down.", 429);
}

export async function enforceAdminTestRateLimit(userId: string): Promise<void> {
  const result = await consumeRateLimit(
    createDrizzleRateLimitStore(getDb()),
    ADMIN_TEST_RATE_LIMIT,
    userId,
  );
  if (!result.allowed) throw new HttpError("RATE_LIMITED", "Too many requests. Please slow down.", 429);
}
