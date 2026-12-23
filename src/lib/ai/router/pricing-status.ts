import type { ModelDefinition } from "@/lib/ai/providers/types";
import { DEFAULT_PRICING_MAX_AGE_DAYS, isPerpetualPricingModel } from "./eligibility";

/**
 * Pricing badge derivation (MN-P06-003). Pure + unit-tested.
 * Unknown or stale pricing is never presented as free.
 */

export type PricingBadgeTone = "verified-free" | "stale" | "unknown" | "paid";

export interface PricingBadge {
  tone: PricingBadgeTone;
  label: string;
}

export function getPricingBadge(
  model: Pick<
    ModelDefinition,
    | "providerSlug"
    | "pricingStatus"
    | "freeEligible"
    | "pricingVerifiedAt"
    | "inputPricePerMillion"
    | "outputPricePerMillion"
  >,
  now: Date = new Date(),
  maxAgeDays: number = DEFAULT_PRICING_MAX_AGE_DAYS,
): PricingBadge {
  if (model.pricingStatus === "verified_paid") {
    return { tone: "paid", label: "Paid — not eligible in free-only mode" };
  }
  if (model.pricingStatus !== "verified_free" || !model.freeEligible) {
    return { tone: "unknown", label: "Pricing unknown — ineligible in free-only mode" };
  }
  // Issue #70: mock pricing is perpetual (issue #26) — the badge
  // must not read stale while eligibility still allows the model.
  if (isPerpetualPricingModel(model as ModelDefinition)) {
    return { tone: "verified-free", label: "Free (local mock provider)" };
  }
  if (!model.pricingVerifiedAt) {
    return { tone: "unknown", label: "Pricing unverified — ineligible in free-only mode" };
  }
  const verifiedAt = Date.parse(model.pricingVerifiedAt);
  const ageMs = now.getTime() - verifiedAt;
  if (Number.isNaN(verifiedAt) || ageMs < 0 || ageMs > maxAgeDays * 24 * 60 * 60 * 1000) {
    return {
      tone: "stale",
      label: `Verification stale (>${maxAgeDays}d) — ineligible in free-only mode`,
    };
  }
  return {
    tone: "verified-free",
    label: `Free verified ${model.pricingVerifiedAt.slice(0, 10)}`,
  };
}
