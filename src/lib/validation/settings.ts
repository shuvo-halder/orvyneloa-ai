import { z } from "zod";

export const themeSchema = z.enum(["system", "light", "dark"]);

export const updateSettingsSchema = z
  .object({
    defaultProviderId: z.uuid().nullable().optional(),
    defaultModelId: z.uuid().nullable().optional(),
    systemPrompt: z.string().max(8000).nullable().optional(),
    contextTokenLimit: z.number().int().min(256).max(1_000_000).nullable().optional(),
    maxOutputTokens: z.number().int().min(1).max(32_768).nullable().optional(),
    theme: themeSchema.optional(),
    freeOnly: z.boolean().optional(),
    fallbackEnabled: z.boolean().optional(),
    summarizationEnabled: z.boolean().optional(),
    /**
     * Explicit confirmation required to disable free-only mode.
     * Disabling without it is rejected; with it, the confirmation
     * time is persisted as an audit timestamp (issue #39).
     */
    confirmFreeOnlyDisable: z.boolean().optional(),
    /**
     * Explicit consent required to enable provider fallback
     * (docs/API.md §9; issue #39). The consent time is stored in
     * `fallback_consented_at`; enabling without it is rejected.
     */
    confirmFallbackConsent: z.boolean().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field is required.",
  });

export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;
export type SettingsPatch = Omit<
  UpdateSettingsInput,
  "confirmFreeOnlyDisable" | "confirmFallbackConsent"
> & {
  /** Issue #54: server-set audit timestamps, persisted by upsertSettings. */
  fallbackConsentedAt?: Date;
  freeOnlyDisabledConfirmedAt?: Date;
};

/**
 * Pure validation of a settings patch beyond schema shape:
 * - free-only cannot be turned off; only verified free models may run;
 * - fallback can only be enabled with explicit consent (issue #39,
 *   docs/API.md §9: "Fallback cannot be enabled without consent").
 * Returns an error message or null when acceptable.
 */
export function validateSettingsPatch(patch: UpdateSettingsInput): string | null {
  if (patch.freeOnly === false) {
    return "Free-only mode cannot be disabled. Only verified free models can run.";
  }
  if (patch.fallbackEnabled === true && patch.confirmFallbackConsent !== true) {
    return "Enabling provider fallback requires explicit consent.";
  }
  return null;
}

export const usageQuerySchema = z.object({
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  providerSlug: z.string().trim().min(1).max(100).optional(),
  status: z.enum(["success", "cancelled", "interrupted", "failed"]).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

export type UsageQuery = z.infer<typeof usageQuerySchema>;

/** Bounded usage window: defaults to the last 30 days, max 90 days. */
export function resolveUsageWindow(
  query: { from?: string; to?: string },
  now: Date = new Date(),
): { from: Date; to: Date } {
  const to = query.to ? new Date(query.to) : now;
  let from = query.from ? new Date(query.from) : new Date(to.getTime() - 30 * 24 * 60 * 60 * 1000);
  const maxSpanMs = 90 * 24 * 60 * 60 * 1000;
  if (to.getTime() - from.getTime() > maxSpanMs) {
    from = new Date(to.getTime() - maxSpanMs);
  }
  if (from > to) from = new Date(to.getTime());
  return { from, to };
}

/**
 * Build the PATCH body for a routing-policy toggle (issue #52):
 * disabling free-only / enabling fallback carry their required
 * confirmation flags, so settings pages cannot forget them and
 * 422. Callers still confirm with the user first.
 */
export function routingSettingsPatch(
  field: "freeOnly" | "fallbackEnabled",
  next: boolean,
): UpdateSettingsInput {
  if (field === "freeOnly") {
    // Turning free-only off is rejected by validateSettingsPatch.
    return next ? { freeOnly: true } : { freeOnly: false, confirmFreeOnlyDisable: true };
  }
  return next
    ? { fallbackEnabled: true, confirmFallbackConsent: true }
    : { fallbackEnabled: false };
}
