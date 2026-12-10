import { z } from "zod";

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
import { getMessagePath, setActiveLeafMessage } from "@/lib/db/repositories/messages";
import { conversationIdSchema } from "@/lib/validation/conversations";

const branchSchema = z.object({
  leafMessageId: z.uuid(),
});

/**
 * POST /api/conversations/[id]/branches (MN-P05-004).
 * Switches the active branch by setting the conversation's active
 * leaf. All branches remain stored; only the active path changes.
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

    const input = branchSchema.parse(await readJsonBody(request));
    const leaf = await setActiveLeafMessage(getDb(), user.id, parsed.data, input.leafMessageId);
    const path = await getMessagePath(getDb(), user.id, leaf.id);

    return jsonResponse({
      conversationId: parsed.data,
      activeLeafMessageId: leaf.id,
      pathIds: path.map((m) => m.id),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
