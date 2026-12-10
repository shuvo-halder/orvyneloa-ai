import { errorResponse, handleApiError, requireApiUser } from "@/lib/api/http";
import { getDb } from "@/lib/db/client";
import { getOwnedConversation } from "@/lib/db/repositories/conversations";
import { getActiveBranchMessages, listConversationMessages } from "@/lib/db/repositories/messages";
import {
  conversationToJson,
  conversationToMarkdown,
  exportFilename,
  type ExportConversation,
  type ExportMessage,
} from "@/lib/chat/export";
import { conversationIdSchema } from "@/lib/validation/conversations";

/**
 * GET /api/conversations/[id]/export?format=markdown|json (MN-P05-006).
 * Markdown exports the active branch; JSON exports the complete
 * message tree (ADR-014). Ownership enforced; no secrets included.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireApiUser();
    if (!user) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);

    const { id } = await params;
    const parsed = conversationIdSchema.safeParse(id);
    if (!parsed.success) return errorResponse("NOT_FOUND", "Resource not found.", 404);

    const formatParam = new URL(request.url).searchParams.get("format") ?? "markdown";
    if (formatParam !== "markdown" && formatParam !== "json") {
      return errorResponse("VALIDATION_ERROR", "format must be markdown or json.", 400);
    }

    const db = getDb();
    const conversation = await getOwnedConversation(db, user.id, parsed.data);
    if (!conversation) return errorResponse("NOT_FOUND", "Resource not found.", 404);

    const exportConversation: ExportConversation = {
      id: conversation.id,
      title: conversation.title,
      selectedModelId: conversation.selectedModelId,
      systemPrompt: conversation.systemPrompt,
      createdAt: conversation.createdAt.toISOString(),
      updatedAt: conversation.updatedAt.toISOString(),
    };

    const toExportMessage = (m: {
      id: string;
      parentMessageId: string | null;
      role: string;
      content: string;
      status: string;
      providerSlug: string | null;
      modelKey: string | null;
      errorCategory: string | null;
      createdAt: Date;
    }): ExportMessage => ({
      id: m.id,
      parentId: m.parentMessageId,
      role: m.role,
      content: m.content,
      status: m.status,
      providerSlug: m.providerSlug,
      modelKey: m.modelKey,
      errorCategory: m.errorCategory,
      createdAt: m.createdAt.toISOString(),
    });

    const exportedAt = new Date().toISOString();
    if (formatParam === "json") {
      const all = await listConversationMessages(db, user.id, parsed.data);
      const body = conversationToJson(exportConversation, all.map(toExportMessage), exportedAt);
      return new Response(body, {
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": `attachment; filename="${exportFilename(exportConversation, "json")}"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const active = await getActiveBranchMessages(db, user.id, parsed.data);
    const body = conversationToMarkdown(
      exportConversation,
      active.map(toExportMessage),
      exportedAt,
    );
    return new Response(body, {
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": `attachment; filename="${exportFilename(exportConversation, "md")}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
