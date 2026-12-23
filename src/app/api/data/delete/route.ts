import { and, eq } from "drizzle-orm";
import { verifyPassword } from "better-auth/crypto";

import {
  assertRequestOrigin,
  errorResponse,
  handleApiError,
  jsonResponse,
  readJsonBody,
  requireApiUser,
} from "@/lib/api/http";
import { auth, shouldUseSecureCookies } from "@/lib/auth/auth";
import { getDb } from "@/lib/db/client";
import { consumeRateLimit, createDrizzleRateLimitStore } from "@/lib/security/rate-limit";
import { account, user } from "@/lib/db/auth-schema";
import { deleteDataSchema } from "@/lib/validation/data";

/**
 * POST /api/data/delete (MN-P06-006; hardened in issue #14).
 * High-risk, irreversible. Requires ALL of:
 * - a valid (DB-validated, cookie-cache-bypassing) session,
 * - trusted origin (CSRF layer),
 * - the exact typed confirmation "DELETE",
 * - the account's current password (re-verified against the
 *   credential hash — a stolen session alone is not enough),
 * - strict rate limiting (3/hour/user).
 * The session is revoked and its cookie cleared before the user row
 * (and its cascades) is deleted.
 */
export async function POST(request: Request) {
  try {
    const sessionUser = await requireApiUser();
    if (!sessionUser) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
    assertRequestOrigin(request);

    const input = deleteDataSchema.parse(await readJsonBody(request));

    const db = getDb();
    const rate = await consumeRateLimit(
      createDrizzleRateLimitStore(db),
      { bucket: "data-delete", limit: 3, windowSeconds: 3600 },
      sessionUser.id,
    );
    if (!rate.allowed) {
      return errorResponse("RATE_LIMITED", "Too many deletion attempts. Try again later.", 429);
    }

    const [credential] = await db
      .select({ password: account.password })
      .from(account)
      .where(and(eq(account.userId, sessionUser.id), eq(account.providerId, "credential")))
      .limit(1);

    const passwordValid = credential?.password
      ? await verifyPassword({ hash: credential.password, password: input.password }).catch(
          () => false,
        )
      : false;
    if (!passwordValid) {
      return errorResponse("REAUTH_FAILED", "Password verification failed.", 401);
    }

    // Revoke the DB session first (cookie cache is bypassed by guards,
    // so revocation takes effect immediately), then delete the user.
    await auth.api.signOut({ headers: request.headers }).catch(() => undefined);

    await db.delete(user).where(eq(user.id, sessionUser.id));

    const response = jsonResponse({ deleted: true });
    try {
      const context = await auth.$context;
      const cookieName = context.authCookies.sessionToken.name;
      // Issue #74: same derivation as session config, so a
      // __Secure- prefixed cookie is cleared with Secure set.
      const secure = shouldUseSecureCookies();
      response.headers.set(
        "set-cookie",
        `${cookieName}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}`,
      );
    } catch {
      // Cookie clearing is best-effort; the DB session is already revoked.
    }
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
