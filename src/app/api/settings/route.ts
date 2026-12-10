import { z } from "zod";

import {
  errorResponse,
  handleApiError,
  jsonResponse,
  requireApiUser,
  assertRequestOrigin,
  readJsonBody,
} from "@/lib/api/http";
import { getDb } from "@/lib/db/client";
import { userSettings } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

/**
 * Minimal settings endpoint (MN-P04-008 foundation; full settings
 * UI/API is MN-P06-001). Currently exposes freeOnly + fallbackEnabled.
 */

const patchSchema = z
  .object({
    freeOnly: z.boolean().optional(),
    fallbackEnabled: z.boolean().optional(),
    summarizationEnabled: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: "At least one field is required." });

async function loadSettings(userId: string) {
  const db = getDb();
  const [row] = await db
    .select()
    .from(userSettings)
    .where(eq(userSettings.userId, userId))
    .limit(1);
  return row ?? null;
}

export async function GET() {
  try {
    const user = await requireApiUser();
    if (!user) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
    const row = await loadSettings(user.id);
    return jsonResponse({
      freeOnly: row?.freeOnly ?? true,
      fallbackEnabled: row?.fallbackEnabled ?? false,
      summarizationEnabled: row?.summarizationEnabled ?? false,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireApiUser();
    if (!user) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
    assertRequestOrigin(request);

    const input = patchSchema.parse(await readJsonBody(request));
    const db = getDb();

    const values: {
      userId: string;
      freeOnly?: boolean;
      fallbackEnabled?: boolean;
      summarizationEnabled?: boolean;
    } = {
      userId: user.id,
    };
    if (input.freeOnly !== undefined) values.freeOnly = input.freeOnly;
    if (input.fallbackEnabled !== undefined) values.fallbackEnabled = input.fallbackEnabled;
    if (input.summarizationEnabled !== undefined) {
      values.summarizationEnabled = input.summarizationEnabled;
    }

    const [row] = await db
      .insert(userSettings)
      .values(values)
      .onConflictDoUpdate({
        target: userSettings.userId,
        set: {
          ...(input.freeOnly !== undefined ? { freeOnly: input.freeOnly } : {}),
          ...(input.fallbackEnabled !== undefined
            ? { fallbackEnabled: input.fallbackEnabled }
            : {}),
          ...(input.summarizationEnabled !== undefined
            ? { summarizationEnabled: input.summarizationEnabled }
            : {}),
        },
      })
      .returning();

    return jsonResponse({
      freeOnly: row?.freeOnly ?? true,
      fallbackEnabled: row?.fallbackEnabled ?? false,
      summarizationEnabled: row?.summarizationEnabled ?? false,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
