import { and, asc, desc, eq, gt, lt, or, type SQL } from "drizzle-orm";

import { errorResponse, handleApiError, requireApiUser } from "@/lib/api/http";
import { user as authUser } from "@/lib/db/auth-schema";
import { getDb } from "@/lib/db/client";
import { serializeConversation } from "@/lib/db/repositories/conversations";
import { serializeMessage } from "@/lib/db/repositories/messages";
import { getEffectiveSettings } from "@/lib/db/repositories/settings";
import {
  ACCOUNT_EXPORT_RATE_LIMIT,
  consumeRateLimit,
  createDrizzleRateLimitStore,
} from "@/lib/security/rate-limit";
import {
  aiProviders,
  conversations,
  conversationSummaries,
  messages,
  providerConsents,
  usageLogs,
} from "@/lib/db/schema";
import { EXPORT_PAGE_SIZE } from "@/lib/chat/export";

/**
 * GET /api/data/export?confirm=account-export — full owner-data
 * export (MN-P06-006; hardened in issue #31). Whitelisted fields
 * only: no password hashes, session tokens, provider credentials,
 * idempotency keys, or search vectors.
 *
 * Hardening: a dedicated rate-limit bucket (3/hour/user), an
 * explicit confirmation query parameter, and a STREAMED response —
 * conversations/messages/usage are fetched in keyset pages and
 * written chunk by chunk, so a large history never materializes as
 * one giant string in server memory.
 */
export async function GET(request: Request) {
  try {
    const userSession = await requireApiUser();
    if (!userSession) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);

    if (new URL(request.url).searchParams.get("confirm") !== "account-export") {
      return errorResponse(
        "CONFIRMATION_REQUIRED",
        "Full account export requires ?confirm=account-export.",
        400,
      );
    }

    const db = getDb();
    const rate = await consumeRateLimit(
      createDrizzleRateLimitStore(db),
      ACCOUNT_EXPORT_RATE_LIMIT,
      userSession.id,
    );
    if (!rate.allowed) {
      return errorResponse("RATE_LIMITED", "Too many export requests. Try again later.", 429);
    }

    const [account] = await db
      .select({
        id: authUser.id,
        name: authUser.name,
        email: authUser.email,
        emailVerified: authUser.emailVerified,
        createdAt: authUser.createdAt,
      })
      .from(authUser)
      .where(eq(authUser.id, userSession.id))
      .limit(1);
    if (!account) return errorResponse("NOT_FOUND", "Resource not found.", 404);

    const settings = await getEffectiveSettings(db, userSession.id);
    const exportedAt = new Date().toISOString();

    const encoder = new TextEncoder();
    let closed = false;

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const push = (chunk: string) => {
          if (closed) return;
          try {
            controller.enqueue(encoder.encode(chunk));
          } catch {
            closed = true;
          }
        };

        try {
          const consentRows = await db
            .select({
              providerSlug: aiProviders.slug,
              consentedAt: providerConsents.consentedAt,
              revokedAt: providerConsents.revokedAt,
            })
            .from(providerConsents)
            .innerJoin(aiProviders, eq(providerConsents.providerId, aiProviders.id))
            .where(eq(providerConsents.userId, userSession.id));

          push(
            `{\n  "format": "orvyneloa.data-export",\n  "version": 1,\n` +
              `  "exportedAt": ${JSON.stringify(exportedAt)},\n` +
              `  "account": ${JSON.stringify({
                id: account.id,
                name: account.name,
                email: account.email,
                emailVerified: account.emailVerified,
                createdAt: account.createdAt.toISOString(),
              })},\n` +
              `  "settings": ${JSON.stringify(settings)},\n` +
              `  "conversations": [`,
          );

          // Conversations in keyset pages: (updatedAt DESC, id DESC).
          let cursor: { updatedAt: Date; id: string } | null = null;
          let firstConversation = true;
          for (;;) {
            const conditions: SQL[] = [eq(conversations.userId, userSession.id)];
            if (cursor) {
              conditions.push(
                or(
                  lt(conversations.updatedAt, cursor.updatedAt),
                  and(
                    eq(conversations.updatedAt, cursor.updatedAt),
                    lt(conversations.id, cursor.id),
                  ),
                ) as SQL,
              );
            }
            const rows = await db
              .select()
              .from(conversations)
              .where(and(...conditions))
              .orderBy(desc(conversations.updatedAt), desc(conversations.id))
              .limit(EXPORT_PAGE_SIZE);
            if (rows.length === 0) break;

            for (const row of rows) {
              if (closed) break;
              // Issue #58: stream this conversation's messages in
              // keyset pages instead of joining one giant string.
              const convJson = JSON.stringify(serializeConversation(row));
              push(
                `${firstConversation ? "" : ","}\n${convJson.slice(0, -1)},"messages":[`,
              );
              firstConversation = false;
              let msgCursor: { createdAt: Date; id: string } | null = null;
              let firstMessage = true;
              for (;;) {
                if (closed) break;
                const conditions: SQL[] = [eq(messages.conversationId, row.id)];
                if (msgCursor) {
                  conditions.push(
                    or(
                      gt(messages.createdAt, msgCursor.createdAt),
                      and(
                        eq(messages.createdAt, msgCursor.createdAt),
                        gt(messages.id, msgCursor.id),
                      ),
                    ) as SQL,
                  );
                }
                const msgRows = await db
                  .select({ message: messages })
                  .from(messages)
                  .where(and(...conditions))
                  .orderBy(asc(messages.createdAt), asc(messages.id))
                  .limit(EXPORT_PAGE_SIZE);
                if (msgRows.length === 0) break;
                for (const { message } of msgRows) {
                  push(
                    `${firstMessage ? "" : ","}${JSON.stringify(serializeMessage(message))}`,
                  );
                  firstMessage = false;
                }
                const lastMsg = msgRows.at(-1)?.message;
                if (!lastMsg || msgRows.length < EXPORT_PAGE_SIZE) break;
                msgCursor = { createdAt: lastMsg.createdAt, id: lastMsg.id };
              }
              push(`]}`);
            }

            const last = rows.at(-1);
            if (!last || rows.length < EXPORT_PAGE_SIZE) break;
            cursor = { updatedAt: last.updatedAt, id: last.id };
          }

          // Issue #58: summaries keyset-paged (createdAt DESC, id DESC),
          // streamed one chunk per row instead of one giant stringify.
          push(`\n  ],\n  "summaries": [`);
          let summaryCursor: { createdAt: Date; id: string } | null = null;
          let firstSummary = true;
          for (;;) {
            if (closed) break;
            const conditions: SQL[] = [eq(conversations.userId, userSession.id)];
            if (summaryCursor) {
              conditions.push(
                or(
                  lt(conversationSummaries.createdAt, summaryCursor.createdAt),
                  and(
                    eq(conversationSummaries.createdAt, summaryCursor.createdAt),
                    lt(conversationSummaries.id, summaryCursor.id),
                  ),
                ) as SQL,
              );
            }
            const summaryPage = await db
              .select({ summary: conversationSummaries })
              .from(conversationSummaries)
              .innerJoin(
                conversations,
                eq(conversationSummaries.conversationId, conversations.id),
              )
              .where(and(...conditions))
              .orderBy(desc(conversationSummaries.createdAt), desc(conversationSummaries.id))
              .limit(EXPORT_PAGE_SIZE);
            if (summaryPage.length === 0) break;
            for (const { summary } of summaryPage) {
              push(
                `${firstSummary ? "" : ","}\n${JSON.stringify({
                  id: summary.id,
                  conversationId: summary.conversationId,
                  coversFromMessageId: summary.coversFromMessageId,
                  coversToMessageId: summary.coversToMessageId,
                  content: summary.content,
                  tokenCountEstimated: summary.tokenCountEstimated,
                  createdAt: summary.createdAt.toISOString(),
                })}`,
              );
              firstSummary = false;
            }
            const lastSummary = summaryPage.at(-1)?.summary;
            if (!lastSummary || summaryPage.length < EXPORT_PAGE_SIZE) break;
            summaryCursor = { createdAt: lastSummary.createdAt, id: lastSummary.id };
          }

          push(
            `\n  ],\n  "providerConsents": ${JSON.stringify(
              consentRows.map((row) => ({
                providerSlug: row.providerSlug,
                consentedAt: row.consentedAt.toISOString(),
                revokedAt: row.revokedAt?.toISOString() ?? null,
              })),
            )},\n  "usage": [`,
          );

          // Usage newest first in keyset pages: (createdAt DESC, id DESC).
          let usageCursor: { createdAt: Date; id: string } | null = null;
          let firstUsage = true;
          for (;;) {
            const conditions: SQL[] = [eq(usageLogs.userId, userSession.id)];
            if (usageCursor) {
              conditions.push(
                or(
                  lt(usageLogs.createdAt, usageCursor.createdAt),
                  and(
                    eq(usageLogs.createdAt, usageCursor.createdAt),
                    lt(usageLogs.id, usageCursor.id),
                  ),
                ) as SQL,
              );
            }
            const rows = await db
              .select()
              .from(usageLogs)
              .where(and(...conditions))
              .orderBy(desc(usageLogs.createdAt), desc(usageLogs.id))
              .limit(EXPORT_PAGE_SIZE);
            if (rows.length === 0) break;

            for (const row of rows) {
              if (closed) break;
              const serialized = {
                id: row.id,
                conversationId: row.conversationId,
                messageId: row.messageId,
                providerSlug: row.providerSlug,
                modelKey: row.modelKey,
                status: row.status,
                errorCategory: row.errorCategory,
                inputTokensReported: row.inputTokensReported,
                outputTokensReported: row.outputTokensReported,
                inputTokensEstimated: row.inputTokensEstimated,
                outputTokensEstimated: row.outputTokensEstimated,
                latencyMs: row.latencyMs,
                createdAt: row.createdAt.toISOString(),
              };
              push(`${firstUsage ? "" : ","}\n${JSON.stringify(serialized)}`);
              firstUsage = false;
            }

            const last = rows.at(-1);
            if (!last || rows.length < EXPORT_PAGE_SIZE) break;
            usageCursor = { createdAt: last.createdAt, id: last.id };
          }

          push(`\n  ]\n}\n`);
        } catch (error) {
          console.error(
            "Data export stream failed",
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
        closed = true;
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="orvyneloa-data-export-${exportedAt.slice(0, 10)}.json"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

