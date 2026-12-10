import { eq } from "drizzle-orm";

import {
  assertRequestOrigin,
  errorResponse,
  handleApiError,
  jsonResponse,
  readJsonBody,
  requireApiUser,
} from "@/lib/api/http";
import { getDb } from "@/lib/db/client";
import { consumeRateLimit, createDrizzleRateLimitStore } from "@/lib/security/rate-limit";
import { user } from "@/lib/db/auth-schema";
import { deleteDataSchema } from "@/lib/validation/data";

/**
 * POST /api/data/delete (MN-P06-006). High-risk, irreversible:
 * requires the exact typed confirmation "DELETE", a fresh session
 * check, origin validation, and a strict rate limit. Deleting the
 * user row cascades to sessions/accounts, conversations, messages,
 * settings, consents, summaries, and usage logs (ADR-017 full
 * deletion semantics). Catalog rows (providers/models) are kept.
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
    void input;

    await db.delete(user).where(eq(user.id, sessionUser.id));

    return jsonResponse({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
