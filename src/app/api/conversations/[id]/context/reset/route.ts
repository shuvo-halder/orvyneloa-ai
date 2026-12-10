import { getDb } from "@/lib/db/client";
import {
  resetConversationContext,
  serializeConversation,
} from "@/lib/db/repositories/conversations";
import {
  assertRequestOrigin,
  enforceApiRateLimit,
  errorResponse,
  handleApiError,
  jsonResponse,
  requireApiUser,
} from "@/lib/api/http";
import { conversationIdSchema } from "@/lib/validation/conversations";

/**
 * POST /api/conversations/[id]/context/reset (MN-P05-002).
 * Clears the active branch leaf without deleting stored history.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireApiUser();
    if (!user) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);

    assertRequestOrigin(request);
    await enforceApiRateLimit(user.id);

    const { id } = await params;
    const parsed = conversationIdSchema.safeParse(id);
    if (!parsed.success) return errorResponse("NOT_FOUND", "Resource not found.", 404);

    const updated = await resetConversationContext(getDb(), user.id, parsed.data);
    if (!updated) return errorResponse("NOT_FOUND", "Resource not found.", 404);

    return jsonResponse(serializeConversation(updated));
  } catch (error) {
    return handleApiError(error);
  }
}
