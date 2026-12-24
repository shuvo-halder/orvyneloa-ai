import { testProviderConnection } from "@/lib/ai/providers/openai-compatible";
import { getExternalProviderConfig } from "@/lib/ai/router/registry";
import { enforceAdminTestRateLimit, requireAdminApiUser } from "@/lib/api/admin";
import { assertRequestOrigin, errorResponse, handleApiError, jsonResponse } from "@/lib/api/http";
import { getDb } from "@/lib/db/client";
import {
  recordAdminAudit,
  resolveProviderApiKey,
} from "@/lib/db/repositories/provider-credentials";

/**
 * POST /api/admin/providers/[slug]/test — smallest authenticated
 * request to the provider (models/key endpoint) through the secure
 * fetch. Reports ok/fail only; never the key or upstream body.
 */
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const user = await requireAdminApiUser();
    assertRequestOrigin(request);
    await enforceAdminTestRateLimit(user.id);

    const { slug } = await params;
    const config = getExternalProviderConfig(slug);
    if (!config) return errorResponse("NOT_FOUND", "Provider not found.", 404);

    const db = getDb();
    const apiKey = await resolveProviderApiKey(db, config.slug);
    if (!apiKey) {
      return errorResponse(
        "VALIDATION_ERROR",
        `No API key saved for ${config.displayName} yet.`,
        422,
      );
    }

    const result = await testProviderConnection({
      baseURL: config.baseURL,
      apiKey,
      allowedHosts: config.allowedHosts,
      testPath: config.testPath,
    });
    await recordAdminAudit(
      db,
      user.id,
      "provider_connection_tested",
      config.slug,
      result.ok ? "ok" : `failed:${result.status ?? "network"}`,
    );
    return jsonResponse({ slug: config.slug, ...result });
  } catch (error) {
    return handleApiError(error);
  }
}
