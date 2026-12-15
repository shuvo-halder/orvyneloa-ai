import { asc, desc, eq } from "drizzle-orm";

import { errorResponse, handleApiError, requireApiUser } from "@/lib/api/http";
import { user as authUser } from "@/lib/db/auth-schema";
import { getDb } from "@/lib/db/client";
import { serializeConversation } from "@/lib/db/repositories/conversations";
import { serializeMessage } from "@/lib/db/repositories/messages";
import { getEffectiveSettings } from "@/lib/db/repositories/settings";
import {
  aiProviders,
  conversations,
  conversationSummaries,
  messages,
  providerConsents,
  usageLogs,
} from "@/lib/db/schema";

/**
 * GET /api/data/export — full owner-data export (MN-P06-006).
 * Whitelisted fields only: no password hashes, session tokens,
 * provider credentials, idempotency keys, or search vectors.
 */
export async function GET() {
  try {
    const userSession = await requireApiUser();
    if (!userSession) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);

    const db = getDb();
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

    const conversationRows = await db
      .select()
      .from(conversations)
      .where(eq(conversations.userId, userSession.id))
      .orderBy(desc(conversations.updatedAt));

    // Issue #21: deterministic chronological order inside each
    // conversation (createdAt, id tie-break) instead of DB-arbitrary.
    const messageRows = await db
      .select({ message: messages, conversationId: messages.conversationId })
      .from(messages)
      .innerJoin(conversations, eq(messages.conversationId, conversations.id))
      .where(eq(conversations.userId, userSession.id))
      .orderBy(asc(messages.createdAt), asc(messages.id));

    const messagesByConversation = new Map<string, ReturnType<typeof serializeMessage>[]>();
    for (const { message } of messageRows) {
      const list = messagesByConversation.get(message.conversationId) ?? [];
      list.push(serializeMessage(message));
      messagesByConversation.set(message.conversationId, list);
    }

    const summaryRows = await db
      .select({ summary: conversationSummaries })
      .from(conversationSummaries)
      .innerJoin(conversations, eq(conversationSummaries.conversationId, conversations.id))
      .where(eq(conversations.userId, userSession.id))
      .orderBy(desc(conversationSummaries.createdAt));

    const consentRows = await db
      .select({
        providerSlug: aiProviders.slug,
        consentedAt: providerConsents.consentedAt,
        revokedAt: providerConsents.revokedAt,
      })
      .from(providerConsents)
      .innerJoin(aiProviders, eq(providerConsents.providerId, aiProviders.id))
      .where(eq(providerConsents.userId, userSession.id));

    // Issue #21: export ALL usage rows (previously silently capped
    // at the latest 500), newest first with an id tie-break.
    const usageRows = await db
      .select()
      .from(usageLogs)
      .where(eq(usageLogs.userId, userSession.id))
      .orderBy(desc(usageLogs.createdAt), desc(usageLogs.id));

    const payload = {
      format: "orvyneloa.data-export",
      version: 1,
      exportedAt: new Date().toISOString(),
      account: {
        id: account.id,
        name: account.name,
        email: account.email,
        emailVerified: account.emailVerified,
        createdAt: account.createdAt.toISOString(),
      },
      settings,
      conversations: conversationRows.map((row) => ({
        ...serializeConversation(row),
        messages: messagesByConversation.get(row.id) ?? [],
      })),
      summaries: summaryRows.map(({ summary }) => ({
        id: summary.id,
        conversationId: summary.conversationId,
        coversFromMessageId: summary.coversFromMessageId,
        coversToMessageId: summary.coversToMessageId,
        content: summary.content,
        tokenCountEstimated: summary.tokenCountEstimated,
        createdAt: summary.createdAt.toISOString(),
      })),
      providerConsents: consentRows.map((row) => ({
        providerSlug: row.providerSlug,
        consentedAt: row.consentedAt.toISOString(),
        revokedAt: row.revokedAt?.toISOString() ?? null,
      })),
      usage: usageRows.map((row) => ({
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
      })),
    };

    return new Response(JSON.stringify(payload, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="orvyneloa-data-export-${new Date().toISOString().slice(0, 10)}.json"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
