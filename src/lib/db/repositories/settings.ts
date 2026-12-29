import { eq } from "drizzle-orm";

import type { Db } from "@/lib/db/client";
import { userSettings } from "@/lib/db/schema";
import type { SettingsPatch } from "@/lib/validation/settings";
import { getServerEnv } from "@/lib/validation/env";

/**
 * User settings repository (MN-P06-001). One row per user, created
 * lazily on first write; reads fall back to documented defaults.
 */

export type UserSettingsRow = typeof userSettings.$inferSelect;

export interface EffectiveSettings {
  defaultProviderId: string | null;
  defaultModelId: string | null;
  systemPrompt: string | null;
  contextTokenLimit: number | null;
  maxOutputTokens: number | null;
  theme: "system" | "light" | "dark";
  freeOnly: boolean;
  fallbackEnabled: boolean;
  summarizationEnabled: boolean;
  /** Issue #39: when fallback consent was given (null = never consented). */
  fallbackConsentedAt: string | null;
  /** Issue #39: audit timestamp of the free-only-disable confirmation. */
  freeOnlyDisabledConfirmedAt: string | null;
}

export const DEFAULT_SETTINGS: EffectiveSettings = {
  defaultProviderId: null,
  defaultModelId: null,
  systemPrompt: null,
  contextTokenLimit: null,
  maxOutputTokens: null,
  theme: "system",
  freeOnly: true,
  fallbackEnabled: false,
  summarizationEnabled: false,
  fallbackConsentedAt: null,
  freeOnlyDisabledConfirmedAt: null,
};

export function toEffectiveSettings(row: UserSettingsRow | null | undefined): EffectiveSettings {
  if (!row) {
    // Issue #22: operator env defaults apply when the user has never
    // saved settings (previously FREE_ONLY_DEFAULT /
    // PROVIDER_FALLBACK_DEFAULT were parsed but never applied).
    const env = getServerEnv();
    return {
      ...DEFAULT_SETTINGS,
      // Free-only is not configurable: paid/unknown models never run.
      freeOnly: true,
      fallbackEnabled: env.PROVIDER_FALLBACK_DEFAULT,
    };
  }
  return {
    defaultProviderId: row.defaultProviderId,
    defaultModelId: row.defaultModelId,
    systemPrompt: row.systemPrompt,
    contextTokenLimit: row.contextTokenLimit,
    maxOutputTokens: row.maxOutputTokens,
    theme: row.theme,
    // Ignore any legacy saved freeOnly=false; policy is always on.
    freeOnly: true,
    fallbackEnabled: row.fallbackEnabled,
    summarizationEnabled: row.summarizationEnabled,
    fallbackConsentedAt: row.fallbackConsentedAt?.toISOString() ?? null,
    freeOnlyDisabledConfirmedAt: row.freeOnlyDisabledConfirmedAt?.toISOString() ?? null,
  };
}

export async function getSettingsRow(db: Db, userId: string): Promise<UserSettingsRow | null> {
  const [row] = await db
    .select()
    .from(userSettings)
    .where(eq(userSettings.userId, userId))
    .limit(1);
  return row ?? null;
}

export async function getEffectiveSettings(db: Db, userId: string): Promise<EffectiveSettings> {
  return toEffectiveSettings(await getSettingsRow(db, userId));
}

/** Build the column set for an upsert (issue #54: includes audit timestamps). */
export function buildSettingsSet(patch: SettingsPatch): Partial<UserSettingsRow> {
  const set: Partial<UserSettingsRow> = {};
  if (patch.defaultProviderId !== undefined) set.defaultProviderId = patch.defaultProviderId;
  if (patch.defaultModelId !== undefined) set.defaultModelId = patch.defaultModelId;
  if (patch.systemPrompt !== undefined) set.systemPrompt = patch.systemPrompt;
  if (patch.contextTokenLimit !== undefined) set.contextTokenLimit = patch.contextTokenLimit;
  if (patch.maxOutputTokens !== undefined) set.maxOutputTokens = patch.maxOutputTokens;
  if (patch.theme !== undefined) set.theme = patch.theme;
  if (patch.freeOnly !== undefined) set.freeOnly = patch.freeOnly;
  if (patch.fallbackEnabled !== undefined) set.fallbackEnabled = patch.fallbackEnabled;
  if (patch.summarizationEnabled !== undefined) {
    set.summarizationEnabled = patch.summarizationEnabled;
  }
  if (patch.fallbackConsentedAt !== undefined) {
    set.fallbackConsentedAt = patch.fallbackConsentedAt;
  }
  if (patch.freeOnlyDisabledConfirmedAt !== undefined) {
    set.freeOnlyDisabledConfirmedAt = patch.freeOnlyDisabledConfirmedAt;
  }
  return set;
}

export async function upsertSettings(
  db: Db,
  userId: string,
  patch: SettingsPatch,
): Promise<EffectiveSettings> {
  const set = buildSettingsSet(patch);

  const [row] = await db
    .insert(userSettings)
    .values({ userId, ...set })
    .onConflictDoUpdate({ target: userSettings.userId, set })
    .returning();

  return toEffectiveSettings(row);
}

/** Clear all user-set values back to (env-aware) documented defaults (MN-P06-004). */
export async function resetSettings(db: Db, userId: string): Promise<EffectiveSettings> {
  await db.delete(userSettings).where(eq(userSettings.userId, userId));
  return toEffectiveSettings(null);
}
