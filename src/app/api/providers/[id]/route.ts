import { eq } from "drizzle-orm";
import { z } from "zod";

import { getProviderBySlug } from "@/lib/ai/router/registry";
import {
  assertRequestOrigin,
  enforceApiRateLimit,
  errorResponse,
  handleApiError,
  jsonResponse,
  readJsonBody,
  requireApiUser,
} from "@/lib/api/http";
import { getDb } from "@/lib/db/client";
import { aiProviders, providerConsents } from "@/lib/db/schema";
import { updateProviderSchema } from "@/lib/validation/providers";
import { and } from "drizzle-orm";

/**
 * PATCH /api/providers/[id] (MN-P06-002). [id] is the provider slug.
 * Safe metadata only (enable flag, display name, notes). Endpoints
 * and credentials are never accepted or returned. Enabling a
 * consent-required provider without recorded consent is refused.
 */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireApiUser();
    if (!user) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
    assertRequestOrigin(request);
    await enforceApiRateLimit(user.id);

    const { id: slug } = await params;
    const definition = getProviderBySlug(slug);
    if (!definition) return errorResponse("NOT_FOUND", "Provider not found.", 404);

    const input = updateProviderSchema.parse(await readJsonBody(request));
    const db = getDb();

    // Seed the catalog row from the registry when absent.
    let [provider] = await db.select().from(aiProviders).where(eq(aiProviders.slug, slug)).limit(1);
    if (!provider) {
      const [inserted] = await db
        .insert(aiProviders)
        .values({
          slug: definition.slug,
          displayName: definition.displayName,
          adapterKind: definition.adapterKind,
          isEnabled: definition.isEnabled,
          requiresConsent: definition.requiresConsent,
          capabilities: {},
        })
        .returning();
      provider = inserted;
    }
    if (!provider) return errorResponse("NOT_FOUND", "Provider not found.", 404);

    if (input.isEnabled === true && definition.requiresConsent) {
      const [consent] = await db
        .select({ revokedAt: providerConsents.revokedAt })
        .from(providerConsents)
        .where(
          and(eq(providerConsents.userId, user.id), eq(providerConsents.providerId, provider.id)),
        )
        .limit(1);
      if (!consent || consent.revokedAt !== null) {
        return errorResponse(
          "VALIDATION_ERROR",
          "Consent is required before enabling this provider.",
          422,
        );
      }
    }

    const [updated] = await db
      .update(aiProviders)
      .set({
        ...(input.isEnabled !== undefined ? { isEnabled: input.isEnabled } : {}),
        ...(input.displayName !== undefined ? { displayName: input.displayName } : {}),
        ...(input.notes !== undefined ? { notes: input.notes } : {}),
      })
      .where(eq(aiProviders.id, provider.id))
      .returning();

    return jsonResponse({
      slug: updated?.slug ?? slug,
      displayName: updated?.displayName ?? definition.displayName,
      isEnabled: updated?.isEnabled ?? definition.isEnabled,
      notes: updated?.notes ?? null,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return errorResponse("VALIDATION_ERROR", "Invalid provider update.", 422, {
        issues: error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
      });
    }
    return handleApiError(error);
  }
}
