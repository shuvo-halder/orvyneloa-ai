import { z } from "zod";

/**
 * Provider metadata patch (MN-P06-002). Strict schema: endpoints and
 * credentials are intentionally NOT accepted here — provider access
 * stays server-environment configuration (ADR-010).
 */
export const updateProviderSchema = z
  .object({
    isEnabled: z.boolean().optional(),
    displayName: z.string().trim().min(1).max(120).optional(),
    notes: z.string().max(2000).nullable().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field is required.",
  });

export type UpdateProviderInput = z.infer<typeof updateProviderSchema>;
