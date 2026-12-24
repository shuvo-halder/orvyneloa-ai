import { z } from "zod";

import { getExternalProviderConfig } from "@/lib/ai/router/registry";
import { enforceAdminKeyRateLimit, requireAdminApiUser } from "@/lib/api/admin";
import {
  assertRequestOrigin,
  errorResponse,
  handleApiError,
  jsonResponse,
  readJsonBody,
} from "@/lib/api/http";
import { getDb } from "@/lib/db/client";
import {
  credentialedProviderSlugs,
  grantProviderConsent,
  listProviderKeyStatuses,
  setProviderEnabled,
} from "@/lib/db/repositories/provider-credentials";

/**
 * PATCH /api/admin/providers/[slug] — enable/disable a provider.
 * Enabling requires a saved key and explicit consent in the request
 * (recorded in provider_consents).
 */

const patchSchema = z.object({
  isEnabled: z.boolean(),
  consent: z.boolean().optional(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const user = await requireAdminApiUser();
    assertRequestOrigin(request);
    await enforceAdminKeyRateLimit(user.id);

    const { slug } = await params;
    const config = getExternalProviderConfig(slug);
    if (!config) return errorResponse("NOT_FOUND", "Provider not found.", 404);

    const input = patchSchema.parse(await readJsonBody(request, 4096));
    const db = getDb();

    if (input.isEnabled) {
      const credentialed = await credentialedProviderSlugs(db);
      if (!credentialed.has(config.slug)) {
        return errorResponse(
          "VALIDATION_ERROR",
          `Save an API key for ${config.displayName} before enabling it.`,
          422,
        );
      }
      const items = await listProviderKeyStatuses(db, user.id);
      const current = items.find((item) => item.slug === config.slug);
      if (!current?.consented && input.consent !== true) {
        return errorResponse(
          "VALIDATION_ERROR",
          "Consent is required: selected context is sent to this provider.",
          422,
        );
      }
      if (input.consent === true) await grantProviderConsent(db, user.id, config.slug);
    }

    await setProviderEnabled(db, user.id, config.slug, input.isEnabled);
    const items = await listProviderKeyStatuses(db, user.id);
    return jsonResponse({
      slug: config.slug,
      item: items.find((item) => item.slug === config.slug) ?? null,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return errorResponse("VALIDATION_ERROR", "Invalid provider update.", 422);
    }
    return handleApiError(error);
  }
}
