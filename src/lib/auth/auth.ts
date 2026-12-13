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

function trustedOrigins(): string[] {
  const raw = process.env.TRUSTED_ORIGINS ?? "";
  return raw
    .split(",")
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
}

export const auth = betterAuth({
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
    expiresIn: SESSION_TTL_SECONDS,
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
