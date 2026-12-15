import { APIError, createAuthMiddleware, getIP } from "better-auth/api";

import { getDb } from "@/lib/db/client";
import {
  consumeRateLimit,
  createDrizzleRateLimitStore,
  loginRateLimitPolicies,
} from "@/lib/security/rate-limit";
import { parseServerEnv, parseTrustedProxyIps } from "@/lib/validation/env";

/**
 * Login attempt limiter wired into Better Auth's before-hook for
 * POST /sign-in/email (MN-P02-005; hardened in issue #12).
 *
 * Two independent buckets, both checked before sign-in proceeds:
 * 1. Per-email bucket (primary): keyed by the normalized email only.
 *    Rotating or spoofing IP headers cannot reset it. Tradeoff (in
 *    this single-user app): an attacker who knows the owner's email
 *    can trigger the 5-minute lockout window — accepted, and far
 *    preferable to unlimited guessing.
 * 2. Per-IP bucket (secondary, generous 60/5min): the client IP is
 *    resolved via Better Auth `getIP` ONLY when trusted proxies are
 *    configured (`TRUSTED_PROXY_IPS` env -> `advanced.ipAddress
 *    .trustedProxies`, which strips trusted hops from the right).
 *    Without trusted proxies the identifier is the constant
 *    "direct" — client-supplied forwarded headers are ignored.
 *
 * Fail-closed: if the counter store is unavailable the hook throws
 * and sign-in does not proceed (docs/SECURITY.md).
 */

export interface LoginIdentifiers {
  emailIdentifier: string | null;
  ipIdentifier: string;
}

/**
 * Pure identifier resolution (unit-tested). `resolvedIp` must come
 * from `getIP` under a trusted-proxy configuration; when trusted
 * proxies are not configured it is ignored entirely.
 */
export function resolveLoginIdentifiers(input: {
  email: string;
  trustedProxyEnabled: boolean;
  resolvedIp: string | null;
}): LoginIdentifiers {
  const email = input.email.trim().toLowerCase();
  return {
    emailIdentifier: email.length > 0 ? email : null,
    ipIdentifier: input.trustedProxyEnabled && input.resolvedIp ? input.resolvedIp : "direct",
  };
}

export const loginRateLimitHook = createAuthMiddleware(async (ctx) => {
  if (ctx.path !== "/sign-in/email") {
    return;
  }

  const body = (ctx.body ?? {}) as { email?: unknown };
  const email = typeof body.email === "string" ? body.email : "";

  const trustedProxyIps = parseTrustedProxyIps(process.env.TRUSTED_PROXY_IPS);
  const trustedProxyEnabled = trustedProxyIps.length > 0;

  let resolvedIp: string | null = null;
  if (trustedProxyEnabled) {
    try {
      const requestLike = (ctx.request ?? ctx.headers) as Parameters<typeof getIP>[0];
      resolvedIp = getIP(requestLike, ctx.context.options) ?? null;
    } catch {
      resolvedIp = null;
    }
  }

  const identifiers = resolveLoginIdentifiers({
    email,
    trustedProxyEnabled,
    resolvedIp,
  });

  const store = createDrizzleRateLimitStore(getDb());

  // Issue #22: honor RATE_LIMIT_LOGIN_* env tuning (previously the
  // hard-coded constants silently ignored operator configuration).
  const serverEnv = parseServerEnv(process.env);
  const loginPolicies = loginRateLimitPolicies({
    maxAttempts: serverEnv.RATE_LIMIT_LOGIN_MAX_ATTEMPTS,
    windowSeconds: serverEnv.RATE_LIMIT_LOGIN_WINDOW_SECONDS,
  });

  if (identifiers.emailIdentifier) {
    const emailResult = await consumeRateLimit(
      store,
      loginPolicies.email,
      identifiers.emailIdentifier,
    );
    if (!emailResult.allowed) {
      throw new APIError("TOO_MANY_REQUESTS", {
        message: "Too many sign-in attempts. Please try again later.",
      });
    }
  }

  const ipResult = await consumeRateLimit(store, loginPolicies.ip, identifiers.ipIdentifier);
  if (!ipResult.allowed) {
    throw new APIError("TOO_MANY_REQUESTS", {
      message: "Too many sign-in attempts. Please try again later.",
    });
  }
});
