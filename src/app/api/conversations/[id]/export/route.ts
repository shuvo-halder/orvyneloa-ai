import { errorResponse, handleApiError, requireApiUser } from "@/lib/api/http";
import { getDb } from "@/lib/db/client";
import { getOwnedConversation } from "@/lib/db/repositories/conversations";
import {
  getActiveBranchMessagesPage,
  listConversationMessagesPage,
  type MessagePageCursor,
} from "@/lib/db/repositories/messages";
import {
  CONVERSATION_EXPORT_RATE_LIMIT,
  consumeRateLimit,
  createDrizzleRateLimitStore,
} from "@/lib/security/rate-limit";
import {
  EXPORT_PAGE_SIZE,
  exportFilename,
  roleHeading,
  type ExportConversation,
  type ExportMessage,
} from "@/lib/chat/export";
import { conversationIdSchema } from "@/lib/validation/conversations";

/**
 * GET /api/conversations/[id]/export?format=markdown|json (MN-P05-006;
 * hardened in issue #31). Markdown exports the active branch; JSON
 * exports the complete message tree (ADR-014). Ownership enforced;
 * no secrets included.
 *
 * Hardening: a dedicated rate-limit bucket (30/hour/user) and a
 * STREAMED response — rows are fetched in pages and written chunk
 * by chunk, so very long conversations never materialize fully in
 * server memory.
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
    const rate = await consumeRateLimit(
      createDrizzleRateLimitStore(db),
      CONVERSATION_EXPORT_RATE_LIMIT,
      user.id,
    );
    if (!rate.allowed) {
      return errorResponse("RATE_LIMITED", "Too many export requests. Try again later.", 429);
    }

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

    // --- JSON: stream the complete tree in pages ---
    if (formatParam === "json") {
      const encoder = new TextEncoder();
      const stream = new ReadableStream<Uint8Array>({
        async start(controller) {
          let closed = false;
          const push = (chunk: string) => {
            if (closed) return;
            try {
              controller.enqueue(encoder.encode(chunk));
            } catch {
              closed = true;
            }
          };
          try {
            push(
              `{\n  "format": "orvyneloa.conversation",\n  "version": 1,\n` +
                `  "exportedAt": ${JSON.stringify(exportedAt)},\n` +
                `  "conversation": ${JSON.stringify({
                  id: exportConversation.id,
                  title: exportConversation.title,
                  selectedModelId: exportConversation.selectedModelId,
                  systemPrompt: exportConversation.systemPrompt,
                  createdAt: exportConversation.createdAt,
                  updatedAt: exportConversation.updatedAt,
                })},\n  "messages": [`,
            );

            // Issue #58: keyset-page from the DB, never load all rows.
            let first = true;
            let cursor: MessagePageCursor | null = null;
            for (;;) {
              if (closed) break;
              const pageRows = await listConversationMessagesPage(
                db,
                user.id,
                parsed.data,
                cursor,
                EXPORT_PAGE_SIZE,
              );
              if (pageRows.length === 0) break;
              for (const m of pageRows.map(toExportMessage)) {
                if (closed) break;
                push(
                  `${first ? "" : ","}\n${JSON.stringify({
                    id: m.id,
                    parentId: m.parentId,
                    role: m.role,
                    content: m.content,
                    status: m.status,
                    providerSlug: m.providerSlug,
                    modelKey: m.modelKey,
                    errorCategory: m.errorCategory,
                    createdAt: m.createdAt,
                  })}`,
                );
                first = false;
              }
              const lastRow = pageRows.at(-1);
              if (!lastRow || pageRows.length < EXPORT_PAGE_SIZE) break;
              cursor = { createdAt: lastRow.createdAt, id: lastRow.id };
            }
            push(`\n  ]\n}\n`);
          } catch (error) {
            console.error(
              "Conversation export stream failed",
              error instanceof Error ? error.name : "unknown",
            );
            closed = true;
          } finally {
            closed = true;
            try {
              controller.close();
            } catch {
              // Already closed by client disconnect.
            }
          }
        },
        cancel() {
          // Client disconnected; stop enqueuing further chunks.
        },
      });

      return new Response(stream, {
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": `attachment; filename="${exportFilename(exportConversation, "json")}"`,
          "Cache-Control": "no-store",
        },
      });
    }

    // --- Markdown: stream the active branch in pages ---
    const firstPage = await getActiveBranchMessagesPage(db, user.id, parsed.data, 0, EXPORT_PAGE_SIZE);
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        let closed = false;
        const push = (chunk: string) => {
          if (closed) return;
          try {
            controller.enqueue(encoder.encode(chunk));
          } catch {
            closed = true;
          }
        };
        try {
          const title =
            exportConversation.title.replace(/\s+/g, " ").trim() || "Untitled conversation";
          push(
            `# ${title}\n\n` +
              `- Conversation ID: ${exportConversation.id}\n` +
              `- Exported: ${exportedAt}\n` +
              `- Active branch messages: ${firstPage.total}\n`,
          );
          if (exportConversation.systemPrompt?.trim()) {
            push(`\n## Conversation system prompt\n\n${exportConversation.systemPrompt.trim()}\n`);
          }
          push(`\n---\n`);

          // Issue #58: page the active branch from the DB.
          let pageRows = firstPage.rows;
          for (let offset = 0; ; offset += EXPORT_PAGE_SIZE) {
            if (closed || pageRows.length === 0) break;
            if (offset > 0) {
              pageRows = (
                await getActiveBranchMessagesPage(db, user.id, parsed.data, offset, EXPORT_PAGE_SIZE)
              ).rows;
              if (pageRows.length === 0) break;
            }
            for (const m of pageRows.map(toExportMessage)) {
              if (closed) break;
              push(`\n## ${roleHeading(m)}\n\n${m.content || "_(empty)_"}\n`);
              if (m.status !== "completed") push(`\n_(status: ${m.status})_\n`);
              push(`\n`);
            }
          }
          push(`\n`);
        } catch (error) {
          console.error(
            "Conversation export stream failed",
            error instanceof Error ? error.name : "unknown",
          );
          closed = true;
        } finally {
          closed = true;
          try {
            controller.close();
          } catch {
            // Already closed by client disconnect.
          }
        }
      },
      cancel() {
        // Client disconnected; stop enqueuing further chunks.
      },
    });

    return new Response(stream, {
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
