import { and, eq } from "drizzle-orm";

import { MODELS, PROVIDERS } from "@/lib/ai/router/registry";
import { errorResponse, handleApiError, jsonResponse, requireApiUser } from "@/lib/api/http";
import { getDb } from "@/lib/db/client";
import { aiProviders, providerConsents } from "@/lib/db/schema";

export async function GET() {
  try {
    const user = await requireApiUser();
    if (!user) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);

    const db = getDb();
    const items = await Promise.all(
      PROVIDERS.map(async (provider) => {
        const providerModels = MODELS.filter((m) => m.providerSlug === provider.slug);
        const latestPricingVerifiedAt =
          providerModels
            .map((m) => m.pricingVerifiedAt)
            .filter((v): v is string => Boolean(v))
            .sort()
            .at(-1) ?? null;

        let consented = !provider.requiresConsent;
        let isEnabled = provider.isEnabled;
        let notes: string | null = null;
        let seeded = false;
        let consentedAt: string | null = null;

        try {
          const [row] = await db
            .select()
            .from(aiProviders)
            .where(eq(aiProviders.slug, provider.slug))
            .limit(1);
          if (row) {
            seeded = true;
            isEnabled = row.isEnabled;
            notes = row.notes;
            const [consent] = await db
              .select({
                revokedAt: providerConsents.revokedAt,
                consentedAt: providerConsents.consentedAt,
              })
              .from(providerConsents)
              .where(
                and(eq(providerConsents.providerId, row.id), eq(providerConsents.userId, user.id)),
              )
              .limit(1);
            consented = Boolean(consent && consent.revokedAt === null);
            consentedAt = consent?.consentedAt?.toISOString() ?? null;
          }
        } catch {
          // DB unavailable: report registry defaults honestly below.
        }

        return {
          slug: provider.slug,
          displayName: provider.displayName,
          adapterKind: provider.adapterKind,
          isEnabled,
          requiresConsent: provider.requiresConsent,
          consented,
          consentedAt,
          seeded,
          notes,
          modelCount: providerModels.length,
          latestPricingVerifiedAt,
        };
      }),
    );

    return jsonResponse({ items });
  } catch (error) {
    return handleApiError(error);
  }
}
