import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";

import * as authSchema from "@/lib/db/auth-schema";
import * as appSchema from "@/lib/db/schema";
import { getDb } from "@/lib/db/client";
import { loginRateLimitHook } from "@/lib/security/login-rate-limit";
import { parseTrustedProxyIps } from "@/lib/validation/env";

/**
 * Better Auth server configuration (MN-P02-001).
 *
 * - Database-backed sessions/accounts via the official Drizzle adapter.
 * - Public sign-up is disabled (`disableSignUp`); the single
 *   administrator is created by `scripts/provision-admin.ts` (MN-P02-002).
 * - UUID identifiers everywhere (`generateId: "uuid"`), matching
 *   docs/DATABASE.md.
 *
 * Secrets are read from the server environment only. Import this module
 * from server code only.
 */

const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

// Issue #22: honor SESSION_TTL_DAYS / SESSION_COOKIE_SECURE instead
// of parsing-and-ignoring them. Raw reads (like trustedOrigins below)
// keep module import free of full env validation; parseServerEnv
// still validates types/ranges on the request paths.
function sessionTtlSeconds(): number {
  const days = Number.parseInt(process.env.SESSION_TTL_DAYS ?? "", 10);
  // Cap at 30 days: an unbounded env typo must not create a
  // near-permanent sliding session (security review 2026-12-23).
  return Number.isFinite(days) && days > 0
    ? Math.min(days, 30) * 60 * 60 * 24
    : SESSION_TTL_SECONDS;
}

/** Issue #74: single source of truth for session-cookie Secure. */
export function shouldUseSecureCookies(): boolean {
  return process.env.NODE_ENV === "production" || process.env.SESSION_COOKIE_SECURE === "true";
}

function trustedOrigins(): string[] {
  const raw = process.env.TRUSTED_ORIGINS ?? "";
  return raw
    .split(",")
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
}

export const auth = betterAuth({
  // Only sign-in/sign-out/get-session/change-password are used.
  // Disable the rest of the Better Auth surface — notably
  // /verify-password, a weakly rate-limited password oracle that
  // would undermine delete-account re-auth (security review
  // 2026-12-23, issue #41 follow-up).
  disabledPaths: [
    "/sign-up/email",
    "/verify-password",
    "/update-user",
    "/list-sessions",
    "/revoke-session",
    "/revoke-sessions",
    "/revoke-other-sessions",
    "/list-accounts",
    "/delete-user",
    "/change-email",
    "/request-password-reset",
    "/reset-password",
    "/send-verification-email",
    "/verify-email",
  ],
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL,
  trustedOrigins: trustedOrigins(),
  database: drizzleAdapter(getDb(), {
    provider: "pg",
    schema: { ...appSchema, ...authSchema },
  }),
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    minPasswordLength: 12,
    maxPasswordLength: 128,
    revokeSessionsOnPasswordReset: true,
  },
  session: {
    expiresIn: sessionTtlSeconds(),
    updateAge: 60 * 60 * 24,
    cookieCache: {
      enabled: true,
      maxAge: 60 * 5,
    },
  },
  advanced: {
    database: {
      generateId: "uuid",
    },
    // Issue #22: SESSION_COOKIE_SECURE (validated in production) now
    // actually drives the Secure attribute via Better Auth.
    useSecureCookies: shouldUseSecureCookies(),
    ipAddress: {
      // Only honor forwarded IPs from configured trusted proxies
      // (issue #12). Empty = direct exposure, headers ignored.
      trustedProxies: parseTrustedProxyIps(process.env.TRUSTED_PROXY_IPS),
    },
  },
  hooks: {
    // PostgreSQL-backed login rate limiting (MN-P02-005).
    before: loginRateLimitHook,
  },
  // Must be the last plugin so cookies set during server actions and
  // RSC-adjacent calls are forwarded to the response (Better Auth docs).
  plugins: [nextCookies()],
});

export type Auth = typeof auth;
export type SessionUser = Auth["$Infer"]["Session"]["user"];
export type SessionData = Auth["$Infer"]["Session"]["session"];
