import { eq } from "drizzle-orm";

import {
  assertRequestOrigin,
  enforceApiRateLimit,
  errorResponse,
  handleApiError,
  jsonResponse,
  readJsonBody,
  requireApiUser,
} from "@/lib/api/http";
import { getProviderBySlug, getModelById, validateModelDefinition } from "@/lib/ai/router/registry";
import type { ModelDefinition } from "@/lib/ai/providers/types";
import { getDb } from "@/lib/db/client";
import { aiModels, aiProviders } from "@/lib/db/schema";
import { updateModelSchema } from "@/lib/validation/models";

/**
 * PATCH /api/models/[id] (MN-P06-003). [id] is a registry model id
 * (e.g. "mock-fast") or a DB model UUID. Registry-only models are
 * seeded into the catalog on first edit. Merged definitions must
 * pass registry invariants; marking a model verified-free requires
 * zero prices, an https source URL, and a verification timestamp.
 * No endpoint/credential fields are accepted (strict schema).
 */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireApiUser();
    if (!user) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
    assertRequestOrigin(request);
    await enforceApiRateLimit(user.id);

    const { id } = await params;
    const input = updateModelSchema.parse(await readJsonBody(request));
    const db = getDb();

    // Resolve current definition: DB row wins, else registry.
    const [dbRow] = await db
      .select({ model: aiModels, slug: aiProviders.slug })
      .from(aiModels)
      .innerJoin(aiProviders, eq(aiModels.providerId, aiProviders.id))
      .where(eq(aiModels.id, id))
      .limit(1);

    const registryModel = getModelById(id);
    if (!dbRow && !registryModel) {
      return errorResponse("NOT_FOUND", "Model not found.", 404);
    }

    const current: ModelDefinition = dbRow
      ? {
          id: dbRow.model.id,
          providerSlug: dbRow.slug,
          modelKey: dbRow.model.modelKey,
          displayName: dbRow.model.displayName,
          contextWindow: dbRow.model.contextWindow,
          maxOutputTokens: dbRow.model.maxOutputTokens,
          capabilities: Array.isArray(dbRow.model.capabilities)
            ? (dbRow.model.capabilities as string[])
            : ["streaming", "text"],
          isEnabled: dbRow.model.isEnabled,
          freeEligible: dbRow.model.freeEligible,
          pricingStatus: dbRow.model.pricingStatus,
          inputPricePerMillion: dbRow.model.inputPricePerMillion,
          outputPricePerMillion: dbRow.model.outputPricePerMillion,
          pricingSourceUrl: dbRow.model.pricingSourceUrl,
          pricingVerifiedAt: dbRow.model.pricingVerifiedAt?.toISOString() ?? null,
        }
      : (registryModel as ModelDefinition);

    const merged: ModelDefinition = {
      ...current,
      ...(input.isEnabled !== undefined ? { isEnabled: input.isEnabled } : {}),
      ...(input.displayName !== undefined ? { displayName: input.displayName } : {}),
      ...(input.freeEligible !== undefined ? { freeEligible: input.freeEligible } : {}),
      ...(input.pricingStatus !== undefined ? { pricingStatus: input.pricingStatus } : {}),
      ...(input.inputPricePerMillion !== undefined
        ? { inputPricePerMillion: input.inputPricePerMillion }
        : {}),
      ...(input.outputPricePerMillion !== undefined
        ? { outputPricePerMillion: input.outputPricePerMillion }
        : {}),
      ...(input.pricingSourceUrl !== undefined ? { pricingSourceUrl: input.pricingSourceUrl } : {}),
      ...(input.pricingVerifiedAt !== undefined
        ? { pricingVerifiedAt: input.pricingVerifiedAt }
        : {}),
    };

    const wantsFree = merged.freeEligible || merged.pricingStatus === "verified_free";
    // Issue #9: source/date are required only when pricing fields are
    // being changed — a pure enable/disable toggle must not be blocked
    // by a registry model that has no recorded source URL.
    const pricingTouched =
      input.pricingStatus !== undefined ||
      input.freeEligible !== undefined ||
      input.inputPricePerMillion !== undefined ||
      input.outputPricePerMillion !== undefined ||
      input.pricingSourceUrl !== undefined ||
      input.pricingVerifiedAt !== undefined;
    if (wantsFree && pricingTouched) {
      if (!merged.pricingSourceUrl) {
        return errorResponse(
          "VALIDATION_ERROR",
          "A pricing source URL is required to mark a model verified free.",
          422,
        );
      }
      if (!merged.pricingVerifiedAt) {
        return errorResponse(
          "VALIDATION_ERROR",
          "A pricing verification timestamp is required to mark a model verified free.",
          422,
        );
      }
    }

    const issues = validateModelDefinition(merged);
    if (issues.length > 0) {
      return errorResponse(
        "VALIDATION_ERROR",
        `Invalid model definition: ${issues.join("; ")}`,
        422,
      );
    }

    // Ensure provider + model rows exist, then apply.
    const providerDefinition = getProviderBySlug(merged.providerSlug);
    if (!providerDefinition) {
      return errorResponse("NOT_FOUND", "Provider not found.", 404);
    }

    let [providerRow] = await db
      .select({ id: aiProviders.id })
      .from(aiProviders)
      .where(eq(aiProviders.slug, merged.providerSlug))
      .limit(1);
    if (!providerRow) {
      const [inserted] = await db
        .insert(aiProviders)
        .values({
          slug: providerDefinition.slug,
          displayName: providerDefinition.displayName,
          adapterKind: providerDefinition.adapterKind,
          isEnabled: providerDefinition.isEnabled,
          requiresConsent: providerDefinition.requiresConsent,
          capabilities: {},
        })
        .returning({ id: aiProviders.id });
      providerRow = inserted;
    }
    if (!providerRow) return errorResponse("NOT_FOUND", "Provider not found.", 404);

    const patchValues = {
      displayName: merged.displayName,
      isEnabled: merged.isEnabled,
      freeEligible: merged.freeEligible,
      pricingStatus: merged.pricingStatus,
      inputPricePerMillion: merged.inputPricePerMillion,
      outputPricePerMillion: merged.outputPricePerMillion,
      pricingSourceUrl: merged.pricingSourceUrl ?? null,
      pricingVerifiedAt: merged.pricingVerifiedAt ? new Date(merged.pricingVerifiedAt) : null,
    };

    if (dbRow) {
      const [updated] = await db
        .update(aiModels)
        .set(patchValues)
        .where(eq(aiModels.id, dbRow.model.id))
        .returning();
      return jsonResponse({ ...merged, id: updated?.id ?? merged.id });
    }

    const [inserted] = await db
      .insert(aiModels)
      .values({
        providerId: providerRow.id,
        modelKey: merged.modelKey,
        displayName: merged.displayName,
        contextWindow: merged.contextWindow,
        maxOutputTokens: merged.maxOutputTokens,
        capabilities: [...merged.capabilities],
        isEnabled: merged.isEnabled,
        freeEligible: merged.freeEligible,
        pricingStatus: merged.pricingStatus,
        inputPricePerMillion: merged.inputPricePerMillion,
        outputPricePerMillion: merged.outputPricePerMillion,
        currency: null,
        pricingSourceUrl: merged.pricingSourceUrl ?? null,
        pricingVerifiedAt: merged.pricingVerifiedAt ? new Date(merged.pricingVerifiedAt) : null,
      })
      .returning();

    return jsonResponse({ ...merged, id: inserted?.id ?? merged.id });
  } catch (error) {
    return handleApiError(error);
  }
}
