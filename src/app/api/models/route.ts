import { eq } from "drizzle-orm";

import { evaluateEligibility } from "@/lib/ai/router/eligibility";
import { MODELS, getProviderBySlug } from "@/lib/ai/router/registry";
import { errorResponse, handleApiError, jsonResponse, requireApiUser } from "@/lib/api/http";
import type { Db } from "@/lib/db/client";
import { getDb } from "@/lib/db/client";
import { providerConsents, aiProviders, userSettings } from "@/lib/db/schema";

async function isConsented(db: Db, userId: string, providerSlug: string): Promise<boolean> {
  try {
    const [provider] = await db
      .select({ id: aiProviders.id })
      .from(aiProviders)
      .where(eq(aiProviders.slug, providerSlug))
      .limit(1);
    if (!provider) return false;
    const [consent] = await db
      .select({ revokedAt: providerConsents.revokedAt })
      .from(providerConsents)
      .where(eq(providerConsents.providerId, provider.id))
      .limit(1);
    return Boolean(consent && consent.revokedAt === null && userId);
  } catch {
    return false;
  }
}

async function freeOnlyForUser(db: Db, userId: string): Promise<boolean> {
  try {
    const [row] = await db
      .select({ freeOnly: userSettings.freeOnly })
      .from(userSettings)
      .where(eq(userSettings.userId, userId))
      .limit(1);
    return row?.freeOnly ?? true;
  } catch {
    return true;
  }
}

export async function GET() {
  try {
    const user = await requireApiUser();
    if (!user) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);

    const db = getDb();
    const freeOnly = await freeOnlyForUser(db, user.id);

    const items = await Promise.all(
      MODELS.map(async (model) => {
        const provider = getProviderBySlug(model.providerSlug);
        const consented = provider?.requiresConsent
          ? await isConsented(db, user.id, model.providerSlug)
          : true;
        const eligibility = provider
          ? evaluateEligibility(model, provider, { freeOnly, consented })
          : { eligible: false, reasons: ["provider_disabled" as const] };
        return {
          id: model.id,
          providerSlug: model.providerSlug,
          providerDisplayName: provider?.displayName ?? model.providerSlug,
          modelKey: model.modelKey,
          displayName: model.displayName,
          contextWindow: model.contextWindow,
          maxOutputTokens: model.maxOutputTokens,
          capabilities: model.capabilities,
          eligible: eligibility.eligible,
          reasons: eligibility.reasons,
          pricingStatus: model.pricingStatus,
          pricingVerifiedAt: model.pricingVerifiedAt,
          pricingSourceUrl: model.pricingSourceUrl ?? null,
          inputPricePerMillion: model.inputPricePerMillion,
          outputPricePerMillion: model.outputPricePerMillion,
          freeEligible: model.freeEligible,
          isEnabled: model.isEnabled,
          requiresConsent: provider?.requiresConsent ?? false,
          consented,
        };
      }),
    );

    return jsonResponse({ items, freeOnly });
  } catch (error) {
    return handleApiError(error);
  }
}
