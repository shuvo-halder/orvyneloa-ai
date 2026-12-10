import { z } from "zod";

/**
 * Model metadata patch (MN-P06-003). Strict schema — endpoints and
 * credentials are never accepted. Pricing verification rules are
 * enforced against the merged definition in the route handler.
 */
export const updateModelSchema = z
  .object({
    isEnabled: z.boolean().optional(),
    displayName: z.string().trim().min(1).max(160).optional(),
    freeEligible: z.boolean().optional(),
    pricingStatus: z.enum(["verified_free", "verified_paid", "unknown"]).optional(),
    inputPricePerMillion: z.string().max(32).nullable().optional(),
    outputPricePerMillion: z.string().max(32).nullable().optional(),
    pricingSourceUrl: z
      .string()
      .refine((v) => {
        try {
          return new URL(v).protocol === "https:";
        } catch {
          return false;
        }
      }, "must be an https URL")
      .nullable()
      .optional(),
    pricingVerifiedAt: z.string().datetime().nullable().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field is required.",
  });

export type UpdateModelInput = z.infer<typeof updateModelSchema>;
