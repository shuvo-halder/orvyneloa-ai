import { getDb } from "@/lib/db/client";
import {
  deleteConversation,
  getOwnedConversation,
  serializeConversation,
  updateConversation,
} from "@/lib/db/repositories/conversations";
import {
  assertRequestOrigin,
  enforceApiRateLimit,
  errorResponse,
  handleApiError,
  jsonResponse,
  readJsonBody,
  requireApiUser,
} from "@/lib/api/http";
import { conversationIdSchema, updateConversationSchema } from "@/lib/validation/conversations";

function notFoundResponse() {
  return errorResponse("NOT_FOUND", "Resource not found.", 404);
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireApiUser();
    if (!user) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);

    const { id } = await params;
    const parsed = conversationIdSchema.safeParse(id);
    if (!parsed.success) return notFoundResponse();

    const conversation = await getOwnedConversation(getDb(), user.id, parsed.data);
    if (!conversation) return notFoundResponse();

    return jsonResponse(serializeConversation(conversation));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireApiUser();
    if (!user) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);

    assertRequestOrigin(request);
    await enforceApiRateLimit(user.id);

    const { id } = await params;
    const parsedId = conversationIdSchema.safeParse(id);
    if (!parsedId.success) return notFoundResponse();

    const input = updateConversationSchema.parse(await readJsonBody(request));
    const updated = await updateConversation(getDb(), user.id, parsedId.data, input);
    if (!updated) return notFoundResponse();

    return jsonResponse(serializeConversation(updated));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireApiUser();
    if (!user) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);

    assertRequestOrigin(request);
    await enforceApiRateLimit(user.id);

    const { id } = await params;
    const parsed = conversationIdSchema.safeParse(id);
    if (!parsed.success) return notFoundResponse();

    const deleted = await deleteConversation(getDb(), user.id, parsed.data);
    if (!deleted) return notFoundResponse();

    return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return handleApiError(error);
  }
}
