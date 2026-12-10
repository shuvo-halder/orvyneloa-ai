import { eq } from "drizzle-orm";
import { z } from "zod";

import { summarizeSegment } from "@/lib/ai/context/summarizer";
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
import { getActiveBranchMessages } from "@/lib/db/repositories/messages";
import { insertSummary } from "@/lib/db/repositories/summaries";
import { userSettings } from "@/lib/db/schema";
import { conversationIdSchema } from "@/lib/validation/conversations";

const bodySchema = z.object({
  throughMessageId: z.uuid().optional(),
});

/**
 * POST /api/conversations/[id]/summaries (MN-P05-003).
 * Opt-in only (user setting must be enabled). Extractive, local,
 * zero provider cost. Original messages are never modified.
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

    const db = getDb();
    const [settings] = await db
      .select({ summarizationEnabled: userSettings.summarizationEnabled })
      .from(userSettings)
      .where(eq(userSettings.userId, user.id))
      .limit(1);

    if (!settings?.summarizationEnabled) {
      return errorResponse(
        "SUMMARIZATION_DISABLED",
        "Summarization is disabled. Enable it in settings first.",
        422,
      );
    }

    const body = bodySchema.parse(await readJsonBody(request));
    const branch = await getActiveBranchMessages(db, user.id, parsed.data);

    let segmentEnd = Math.max(0, branch.length - 4);
    if (body.throughMessageId) {
      const idx = branch.findIndex((m) => m.id === body.throughMessageId);
      if (idx < 0) return errorResponse("NOT_FOUND", "Resource not found.", 404);
      segmentEnd = idx + 1;
    }

    const segment = branch.slice(0, segmentEnd);
    const result = summarizeSegment(
      segment.map((m) => ({ id: m.id, role: m.role, content: m.content })),
      { enabled: true },
    );

    if (result.status !== "ok") {
      return errorResponse(
        "VALIDATION_ERROR",
        "Nothing to summarize yet (keep at least a few messages).",
        422,
      );
    }

    const saved = await insertSummary(db, user.id, {
      conversationId: parsed.data,
      coversFromMessageId: segment[0]?.id ?? null,
      coversToMessageId: segment.at(-1)?.id ?? null,
      content: result.content,
      tokenCountEstimated: result.tokenCountEstimated,
    });

    return jsonResponse(
      {
        id: saved.id,
        coversToMessageId: saved.coversToMessageId,
        tokenCountEstimated: saved.tokenCountEstimated,
        createdAt: saved.createdAt.toISOString(),
      },
      201,
    );
  } catch (error) {
    return handleApiError(error);
  }
}
