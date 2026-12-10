import { getDb } from "@/lib/db/client";
import {
  createConversation,
  listConversations,
  serializeConversation,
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
import {
  createConversationSchema,
  listConversationsQuerySchema,
} from "@/lib/validation/conversations";

function encodeCursor(offset: number): string {
  return Buffer.from(String(offset), "utf8").toString("base64url");
}

function decodeCursor(cursor: string | undefined): number {
  if (!cursor) return 0;
  const decoded = Buffer.from(cursor, "base64url").toString("utf8");
  const offset = Number.parseInt(decoded, 10);
  return Number.isFinite(offset) && offset >= 0 ? offset : 0;
}

export async function GET(request: Request) {
  try {
    const user = await requireApiUser();
    if (!user) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);

    const url = new URL(request.url);
    const query = listConversationsQuerySchema.parse(
      Object.fromEntries(url.searchParams.entries()),
    );

    const { items, nextOffset } = await listConversations(getDb(), user.id, {
      archived: query.archived,
      query: query.q,
      limit: query.limit,
      offset: decodeCursor(query.cursor),
    });

    return jsonResponse({
      items: items.map(serializeConversation),
      nextCursor: nextOffset !== null ? encodeCursor(nextOffset) : null,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    if (!user) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);

    assertRequestOrigin(request);
    await enforceApiRateLimit(user.id);

    const input = createConversationSchema.parse(await readJsonBody(request));
    const created = await createConversation(getDb(), user.id, input);

    return jsonResponse(serializeConversation(created), 201);
  } catch (error) {
    return handleApiError(error);
  }
}
