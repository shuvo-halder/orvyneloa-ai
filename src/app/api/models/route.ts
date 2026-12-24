import { and, eq } from "drizzle-orm";

import { evaluateEligibility } from "@/lib/ai/router/eligibility";
import { MODELS, getProviderBySlug, modelDefinitionFromDbRow } from "@/lib/ai/router/registry";
import type { ModelDefinition, ProviderDefinition } from "@/lib/ai/providers/types";
import { errorResponse, handleApiError, jsonResponse, requireApiUser } from "@/lib/api/http";
import { getDb } from "@/lib/db/client";
import { aiModels, aiProviders, providerConsents } from "@/lib/db/schema";
import { getEffectiveSettings } from "@/lib/db/repositories/settings";
import { credentialedProviderSlugs } from "@/lib/db/repositories/provider-credentials";
import { normalizeProviderSlug } from "@/lib/ai/router/registry";

/**
 * GET /api/models — effective catalog (issue #7): DB rows win when
 * seeded (including toggle state), registry constants are the dev
 * fallback. Eligibility is server-evaluated per user.
 */
export async function GET() {
  try {
    const user = await requireApiUser();
    if (!user) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);

    const db = getDb();

    // Issue #70: display must match enforcement — env-aware
    // effective settings (FREE_ONLY_DEFAULT when no row saved).
    // Fail closed to free-only if settings cannot be read.
    let freeOnly = true;
    try {
      freeOnly = (await getEffectiveSettings(db, user.id)).freeOnly;
    } catch {
      freeOnly = true;
    }

    let definitions: ModelDefinition[] = [...MODELS];
    const providerOverrides = new Map<string, ProviderDefinition>();
    const consentBySlug = new Map<string, boolean>();

    try {
      const [modelRows, providerRows] = await Promise.all([
        db
          .select({ model: aiModels, slug: aiProviders.slug })
          .from(aiModels)
          .innerJoin(aiProviders, eq(aiModels.providerId, aiProviders.id)),
        db.select().from(aiProviders),
      ]);

      for (const row of providerRows) {
        const base = getProviderBySlug(row.slug);
        providerOverrides.set(row.slug, {
          slug: row.slug,
          displayName: row.displayName,
          adapterKind: base?.adapterKind ?? "openai_compatible",
          isEnabled: row.isEnabled,
          requiresConsent: (base?.requiresConsent ?? false) || row.requiresConsent,
        });

        const [consent] = await db
          .select({ revokedAt: providerConsents.revokedAt })
          .from(providerConsents)
          .where(and(eq(providerConsents.providerId, row.id), eq(providerConsents.userId, user.id)))
          .limit(1);
        consentBySlug.set(row.slug, Boolean(consent && consent.revokedAt === null));
      }

      if (modelRows.length > 0) {
        definitions = modelRows.map(({ model, slug }) =>
          modelDefinitionFromDbRow({
            id: model.id,
            providerSlug: slug,
            modelKey: model.modelKey,
            displayName: model.displayName,
            contextWindow: model.contextWindow,
            maxOutputTokens: model.maxOutputTokens,
            capabilities: model.capabilities,
            isEnabled: model.isEnabled,
            freeEligible: model.freeEligible,
            pricingStatus: model.pricingStatus,
            inputPricePerMillion: model.inputPricePerMillion,
            outputPricePerMillion: model.outputPricePerMillion,
            pricingSourceUrl: model.pricingSourceUrl,
            pricingVerifiedAt: model.pricingVerifiedAt,
          }),
        );
      }
    } catch {
      // DB unavailable/unseeded: registry catalog below (honest fallback).
    }

    const credentialed = await credentialedProviderSlugs(db).catch(() => new Set<string>());
    const items = definitions.map((model) => {
      const provider =
        providerOverrides.get(model.providerSlug) ?? getProviderBySlug(model.providerSlug);
      const consented = provider?.requiresConsent
        ? (consentBySlug.get(model.providerSlug) ?? false)
        : true;
      const baseEligibility = provider
        ? evaluateEligibility(model, provider, { freeOnly, consented })
        : { eligible: false, reasons: ["provider_disabled" as const] };
      // Display = enforcement: external model without a saved key
      // (admin panel) is not eligible even if enabled + consented.
      const hasCredential =
        model.providerSlug === "mock" ||
        credentialed.has(normalizeProviderSlug(model.providerSlug));
      const eligibility = hasCredential
        ? baseEligibility
        : {
            eligible: false,
            reasons: [...new Set([...baseEligibility.reasons, "provider_disabled" as const])],
          };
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
    });

    return jsonResponse({ items, freeOnly });
  } catch (error) {
    return handleApiError(error);
  }
}
