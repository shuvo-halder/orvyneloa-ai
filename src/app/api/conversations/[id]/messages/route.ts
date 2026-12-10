import { getDb } from "@/lib/db/client";
import { getOwnedConversation } from "@/lib/db/repositories/conversations";
import {
  getActiveBranchMessages,
  getMessagePath,
  listConversationMessages,
  reconcileStaleStreamingMessages,
  serializeMessage,
} from "@/lib/db/repositories/messages";
import { errorResponse, handleApiError, jsonResponse, requireApiUser } from "@/lib/api/http";
import { conversationIdSchema } from "@/lib/validation/conversations";
import { listMessagesQuerySchema } from "@/lib/validation/messages";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireApiUser();
    if (!user) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);

    const { id } = await params;
    const parsedId = conversationIdSchema.safeParse(id);
    if (!parsedId.success) {
      return errorResponse("NOT_FOUND", "Resource not found.", 404);
    }

    const url = new URL(request.url);
    const query = listMessagesQuerySchema.parse(Object.fromEntries(url.searchParams.entries()));

    // Recovery on read (MN-P05-007): stale streams become interrupted
    // with partial content preserved before the branch is served.
    await reconcileStaleStreamingMessages(getDb(), 5).catch(() => 0);

    const rows = query.leafId
      ? await getMessagePath(getDb(), user.id, query.leafId)
      : query.branch === "all"
        ? await listConversationMessages(getDb(), user.id, parsedId.data)
        : await getActiveBranchMessages(getDb(), user.id, parsedId.data);

    const conversation = await getOwnedConversation(getDb(), user.id, parsedId.data);

    return jsonResponse({
      items: rows.map(serializeMessage),
      activeLeafMessageId: conversation?.activeLeafMessageId ?? null,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
