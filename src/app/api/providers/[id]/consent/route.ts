import { and, eq } from "drizzle-orm";

import { getProviderBySlug } from "@/lib/ai/router/registry";
import {
  assertRequestOrigin,
  enforceApiRateLimit,
  errorResponse,
  handleApiError,
  jsonResponse,
  requireApiUser,
} from "@/lib/api/http";
import { getDb } from "@/lib/db/client";
import { aiProviders, providerConsents } from "@/lib/db/schema";

/**
 * Provider consent endpoints (MN-P04-008).
 * POST   /api/providers/[id]/consent  — grant (seeds the catalog row
 *                                        from the registry when absent)
 * DELETE /api/providers/[id]/consent  — revoke for future requests
 * [id] is the provider slug.
 */

async function ensureProviderRow(slug: string) {
  const definition = getProviderBySlug(slug);
  if (!definition) return null;

  const db = getDb();
  const [existing] = await db
    .select({ id: aiProviders.id })
    .from(aiProviders)
    .where(eq(aiProviders.slug, slug))
    .limit(1);
  if (existing) return existing.id;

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
    .returning({ id: aiProviders.id });

  return inserted?.id ?? null;
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireApiUser();
    if (!user) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
    assertRequestOrigin(request);
    // Issue #37: consent mutations are rate-limited like other APIs.
    await enforceApiRateLimit(user.id);

    const { id: slug } = await params;
    const providerId = await ensureProviderRow(slug);
    if (!providerId) return errorResponse("NOT_FOUND", "Provider not found.", 404);

    const db = getDb();
    const now = new Date();
    await db
      .insert(providerConsents)
      .values({ userId: user.id, providerId, consentedAt: now, revokedAt: null })
      .onConflictDoUpdate({
        target: [providerConsents.userId, providerConsents.providerId],
        set: { consentedAt: now, revokedAt: null },
      });

    return jsonResponse({ providerSlug: slug, consented: true, consentedAt: now.toISOString() });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireApiUser();
    if (!user) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
    assertRequestOrigin(request);
    await enforceApiRateLimit(user.id);

    const { id: slug } = await params;
    const db = getDb();
    const [provider] = await db
      .select({ id: aiProviders.id })
      .from(aiProviders)
      .where(eq(aiProviders.slug, slug))
      .limit(1);
    if (!provider) return errorResponse("NOT_FOUND", "Provider not found.", 404);

    await db
      .update(providerConsents)
      .set({ revokedAt: new Date() })
      .where(
        and(eq(providerConsents.userId, user.id), eq(providerConsents.providerId, provider.id)),
      );

    return jsonResponse({ providerSlug: slug, consented: false });
  } catch (error) {
    return handleApiError(error);
  }
}
