import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { auth, type SessionUser } from "@/lib/auth/auth";

/**
 * Server-side authorization helpers (MN-P02-004, ADR-008).
 *
 * Middleware/proxy checks are UX only. Every protected page, server
 * action, and route handler must call these helpers (or equivalent
 * session + ownership checks) on the server.
 */

export class ResourceNotFoundError extends Error {
  readonly code = "NOT_FOUND" as const;

  constructor() {
    super("Resource not found.");
    this.name = "ResourceNotFoundError";
  }
}

/** Extract the user from a Better Auth session value, or null. Pure. */
export function sessionUserFromSession(
  session: { user: SessionUser } | null | undefined,
): SessionUser | null {
  return session?.user ?? null;
}

/** Optional session lookup for server components/actions. */
export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await auth.api.getSession({
    headers: await headers(),
    // Issue #14: never trust the 5-minute signed cookie cache for
    // server-side authorization — always validate against the DB so
    // sign-out/deletion revokes access immediately.
    query: { disableCookieCache: true },
  });
  return sessionUserFromSession(session);
}

/**
 * Required session for pages/RSC: redirects to /login when absent.
 * Route handlers should prefer getSessionUser() and return a 401 JSON
 * error instead of a redirect.
 */
export async function requireSessionUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}

/**
 * Existence-hiding ownership assertion: a resource owned by someone
 * else is indistinguishable from a missing resource (404 semantics).
 */
export function assertResourceOwner(ownerUserId: string, sessionUserId: string): void {
  if (ownerUserId !== sessionUserId) {
    throw new ResourceNotFoundError();
  }
}
