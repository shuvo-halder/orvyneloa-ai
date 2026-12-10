import { APIError, createAuthMiddleware } from "better-auth/api";

import { getDb } from "@/lib/db/client";
import {
  LOGIN_RATE_LIMIT,
  consumeRateLimit,
  createDrizzleRateLimitStore,
} from "@/lib/security/rate-limit";

/**
 * Login attempt limiter wired into Better Auth's before-hook for
 * POST /sign-in/email (MN-P02-005, per official hooks docs).
 *
 * Bucket identifier = client IP (first X-Forwarded-For hop set by the
 * trusted reverse proxy, else X-Real-IP) + normalized email, hashed
 * before storage. Fail-closed: if the counter store is unavailable
 * the hook throws and sign-in does not proceed — for authentication
 * endpoints that is the intended posture (docs/SECURITY.md).
 */

function clientIp(headers: Headers | undefined): string {
  if (!headers) return "unknown";
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return headers.get("x-real-ip") ?? "unknown";
}

export const loginRateLimitHook = createAuthMiddleware(async (ctx) => {
  if (ctx.path !== "/sign-in/email") {
    return;
  }

  const body = (ctx.body ?? {}) as { email?: unknown };
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const identifier = `${clientIp(ctx.headers)}|${email}`;

  const result = await consumeRateLimit(
    createDrizzleRateLimitStore(getDb()),
    LOGIN_RATE_LIMIT,
    identifier,
  );

  if (!result.allowed) {
    throw new APIError("TOO_MANY_REQUESTS", {
      message: "Too many sign-in attempts. Please try again later.",
    });
  }
});
