import { eq } from "drizzle-orm";

import { PROVIDERS } from "@/lib/ai/router/registry";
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
        let consented = !provider.requiresConsent;
        try {
          const [row] = await db
            .select({ id: aiProviders.id })
            .from(aiProviders)
            .where(eq(aiProviders.slug, provider.slug))
            .limit(1);
          if (row) {
            const [consent] = await db
              .select({
                revokedAt: providerConsents.revokedAt,
                consentedAt: providerConsents.consentedAt,
              })
              .from(providerConsents)
              .where(eq(providerConsents.providerId, row.id))
              .limit(1);
            consented = Boolean(consent && consent.revokedAt === null);
            return {
              ...provider,
              consented,
              consentedAt: consent?.consentedAt?.toISOString() ?? null,
              seeded: true,
            };
          }
        } catch {
          // DB unavailable: report registry defaults honestly below.
        }
        return { ...provider, consented, consentedAt: null, seeded: false };
      }),
    );

    return jsonResponse({ items });
  } catch (error) {
    return handleApiError(error);
  }
}
