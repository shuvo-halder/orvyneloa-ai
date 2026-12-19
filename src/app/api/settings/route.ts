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
import { getDb } from "@/lib/db/client";
import { getEffectiveSettings, upsertSettings } from "@/lib/db/repositories/settings";
import { aiModels, aiProviders } from "@/lib/db/schema";
import { updateSettingsSchema, validateSettingsPatch } from "@/lib/validation/settings";

/**
 * Settings API (MN-P06-001; expanded in MN-P06-004).
 * GET returns effective settings (defaults when no row exists).
 * PATCH validates shape + confirmation rules + FK existence.
 */
export async function GET() {
  try {
    const user = await requireApiUser();
    if (!user) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
    return jsonResponse(await getEffectiveSettings(getDb(), user.id));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireApiUser();
    if (!user) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
    assertRequestOrigin(request);
    await enforceApiRateLimit(user.id);

    const input = updateSettingsSchema.parse(await readJsonBody(request));
    const confirmationError = validateSettingsPatch(input);
    if (confirmationError) {
      return errorResponse("VALIDATION_ERROR", confirmationError, 422);
    }

    const db = getDb();
    if (input.defaultProviderId) {
      const [provider] = await db
        .select({ id: aiProviders.id })
        .from(aiProviders)
        .where(eq(aiProviders.id, input.defaultProviderId))
        .limit(1);
      if (!provider) {
        return errorResponse("VALIDATION_ERROR", "Default provider does not exist.", 422);
      }
    }
    if (input.defaultModelId) {
      const [model] = await db
        .select({ id: aiModels.id })
        .from(aiModels)
        .where(eq(aiModels.id, input.defaultModelId))
        .limit(1);
      if (!model) {
        return errorResponse("VALIDATION_ERROR", "Default model does not exist.", 422);
      }
    }

    const patch = { ...input };
    delete patch.confirmFreeOnlyDisable;
    delete patch.confirmFallbackConsent;

    // Issue #39: persist consent/audit timestamps so enablement and
    // the free-only-disable decision are recorded, not just checked.
    const auditPatch: typeof patch & {
      fallbackConsentedAt?: Date;
      freeOnlyDisabledConfirmedAt?: Date;
    } = { ...patch };
    if (input.fallbackEnabled === true && input.confirmFallbackConsent === true) {
      auditPatch.fallbackConsentedAt = new Date();
    }
    if (input.freeOnly === false && input.confirmFreeOnlyDisable === true) {
      auditPatch.freeOnlyDisabledConfirmedAt = new Date();
    }

    const updated = await upsertSettings(db, user.id, auditPatch);
    return jsonResponse(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
