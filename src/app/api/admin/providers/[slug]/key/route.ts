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
  deleteProviderApiKey,
  grantProviderConsent,
  listProviderKeyStatuses,
  saveProviderApiKey,
  setProviderEnabled,
} from "@/lib/db/repositories/provider-credentials";
import { isValidApiKeyShape, normalizeApiKeyInput } from "@/lib/security/credential-crypto";

/**
 * Provider API-key management (admin panel, 2026-12-24).
 * PUT    /api/admin/providers/[slug]/key — save/replace key (encrypted,
 *        write-only), records consent, enables the provider.
 * DELETE /api/admin/providers/[slug]/key — delete stored key.
 * The plaintext key is never returned, logged, or audited.
 */

const saveKeySchema = z.object({
  apiKey: z
    .string()
    .transform(normalizeApiKeyInput)
    .refine(
      isValidApiKeyShape,
      "API key format looks invalid — paste the full key, without spaces.",
    ),
  // Consent may already be on record (provider_consents); the handler
  // accepts either a fresh `true` here or existing recorded consent.
  consent: z.boolean().optional(),
});

export async function PUT(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const user = await requireAdminApiUser();
    assertRequestOrigin(request);
    await enforceAdminKeyRateLimit(user.id);

    const { slug } = await params;
    const config = getExternalProviderConfig(slug);
    if (!config) return errorResponse("NOT_FOUND", "Provider not found.", 404);

    const input = saveKeySchema.parse(await readJsonBody(request, 4096));
    const db = getDb();
    if (input.consent !== true) {
      const items = await listProviderKeyStatuses(db, user.id);
      const current = items.find((item) => item.slug === config.slug);
      if (!current?.consented) {
        return errorResponse(
          "VALIDATION_ERROR",
          `Consent is required: tick the consent box so selected context can be sent to ${config.displayName}.`,
          422,
        );
      }
    }
    const { keyMasked } = await saveProviderApiKey(db, user.id, config.slug, input.apiKey);
    if (input.consent === true) await grantProviderConsent(db, user.id, config.slug);
    await setProviderEnabled(db, user.id, config.slug, true);

    const items = await listProviderKeyStatuses(db, user.id);
    return jsonResponse({
      slug: config.slug,
      keyMasked,
      item: items.find((item) => item.slug === config.slug) ?? null,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      const issue = error.issues[0];
      return errorResponse(
        "VALIDATION_ERROR",
        issue?.path[0] === "apiKey"
          ? "API key format looks invalid — paste the full key, without spaces."
          : "Invalid API key submission.",
        422,
        {
          issues: error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
        },
      );
    }
    if (error instanceof Error && error.message.includes("MASTER_KEY")) {
      return errorResponse("PROVIDER_CONFIG_INVALID", error.message, 422);
    }
    return handleApiError(error);
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const user = await requireAdminApiUser();
    assertRequestOrigin(request);
    await enforceAdminKeyRateLimit(user.id);

    const { slug } = await params;
    const config = getExternalProviderConfig(slug);
    if (!config) return errorResponse("NOT_FOUND", "Provider not found.", 404);

    const db = getDb();
    const deleted = await deleteProviderApiKey(db, user.id, config.slug);
    const items = await listProviderKeyStatuses(db, user.id);
    return jsonResponse({
      slug: config.slug,
      deleted,
      item: items.find((item) => item.slug === config.slug) ?? null,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
