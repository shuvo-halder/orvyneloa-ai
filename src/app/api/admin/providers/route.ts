import { requireAdminApiUser } from "@/lib/api/admin";
import { handleApiError, jsonResponse } from "@/lib/api/http";
import { getDb } from "@/lib/db/client";
import { listProviderKeyStatuses } from "@/lib/db/repositories/provider-credentials";

/** GET /api/admin/providers — masked key status per provider (admin). */
export async function GET() {
  try {
    const user = await requireAdminApiUser();
    const items = await listProviderKeyStatuses(getDb(), user.id);
    return jsonResponse({ items });
  } catch (error) {
    return handleApiError(error);
  }
}
