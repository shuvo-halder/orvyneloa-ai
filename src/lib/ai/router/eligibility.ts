import type { ModelDefinition, ProviderDefinition } from "@/lib/ai/providers/types";
import { isZeroPrice } from "./registry";

/**
 * Fail-closed model eligibility and auto selection (MN-P04-005, ADR-004).
 *
 * A model is usable only when every applicable rule passes. Unknown
 * pricing, stale verification, missing consent, disabled state, or
 * insufficient context all make a model ineligible — the router then
 * fails with a clear error instead of silently routing anywhere.
 */

export type EligibilityReasonCode =
  | "provider_disabled"
  | "model_disabled"
  | "consent_required"
  | "missing_capability"
  | "context_too_small"
  | "pricing_unknown"
  | "pricing_paid"
  | "pricing_stale"
  | "not_free_eligible";

export interface EligibilityInput {
  freeOnly: boolean;
  /** Whether the user has consented to this provider (external only). */
  consented: boolean;
  requiredCapabilities?: readonly string[];
  /** Estimated input tokens the request needs to fit. */
  requiredContextTokens?: number;
  /** Pricing freshness window; default 30 days (ADR-004). */
  pricingMaxAgeDays?: number;
  now?: Date;
}

export interface EligibilityResult {
  eligible: boolean;
  reasons: EligibilityReasonCode[];
}

export const DEFAULT_PRICING_MAX_AGE_DAYS = 30;

/**
 * Providers whose pricing never goes stale (issue #26): the local
 * mock provider has no real pricing to verify, so its free status
 * is perpetual — a hard-coded verified-at date would make the
 * default dev provider die by calendar after the freshness window.
 */
const PERPETUAL_PRICING_PROVIDER_SLUGS: ReadonlySet<string> = new Set(["mock"]);

export function isPerpetualPricingModel(model: ModelDefinition): boolean {
  return PERPETUAL_PRICING_PROVIDER_SLUGS.has(model.providerSlug);
}

export function evaluateEligibility(
  model: ModelDefinition,
  provider: ProviderDefinition,
  input: EligibilityInput,
): EligibilityResult {
  const reasons: EligibilityReasonCode[] = [];
  const now = input.now ?? new Date();
  const maxAgeDays = input.pricingMaxAgeDays ?? DEFAULT_PRICING_MAX_AGE_DAYS;

  if (!provider.isEnabled) reasons.push("provider_disabled");
  if (!model.isEnabled) reasons.push("model_disabled");

  if (provider.requiresConsent && !input.consented) {
    reasons.push("consent_required");
  }

  for (const capability of input.requiredCapabilities ?? []) {
    if (!model.capabilities.includes(capability)) {
      reasons.push("missing_capability");
      break;
    }
  }

  if (
    input.requiredContextTokens !== undefined &&
    input.requiredContextTokens > model.contextWindow
  ) {
    reasons.push("context_too_small");
  }

  // Paid, unknown, and stale models never run. A saved freeOnly=false
  // cannot open them: the flag is ignored on purpose.
  void input.freeOnly;
  if (!model.freeEligible || model.pricingStatus !== "verified_free") {
    reasons.push(model.pricingStatus === "verified_paid" ? "pricing_paid" : "pricing_unknown");
    if (!model.freeEligible && model.pricingStatus === "verified_free") {
      reasons.push("not_free_eligible");
    }
  } else {
    if (!isZeroPrice(model.inputPricePerMillion) || !isZeroPrice(model.outputPricePerMillion)) {
      reasons.push("pricing_paid");
    }
    // Issue #26: mock pricing is perpetual (see
    // isPerpetualPricingModel) — never stale by calendar date.
    if (!isPerpetualPricingModel(model)) {
      if (!model.pricingVerifiedAt) {
        reasons.push("pricing_unknown");
      } else {
        const verifiedAt = Date.parse(model.pricingVerifiedAt);
        const ageMs = now.getTime() - verifiedAt;
        if (Number.isNaN(verifiedAt) || ageMs < 0 || ageMs > maxAgeDays * 24 * 60 * 60 * 1000) {
          reasons.push("pricing_stale");
        }
      }
    }
  }

  return { eligible: reasons.length === 0, reasons };
}

export interface AutoSelectionContext extends EligibilityInput {
  /** Providers by slug for eligibility evaluation. */
  providers: ReadonlyMap<string, ProviderDefinition>;
}

/**
 * Auto mode: pick the first eligible model in candidate order.
 * Returns null when nothing is eligible — callers must surface a
 * clear error, never fall back to a paid/unknown model (ADR-004).
 */
export function selectAutoModel(
  candidates: readonly ModelDefinition[],
  context: AutoSelectionContext,
): ModelDefinition | null {
  // Prefer a real external model over the local mock when both are
  // eligible (Gemini enablement, 2026-12-23); mock stays the fallback.
  const ordered = [...candidates].sort(
    (a, b) => Number(a.providerSlug === "mock") - Number(b.providerSlug === "mock"),
  );
  for (const model of ordered) {
    const provider = context.providers.get(model.providerSlug);
    if (!provider) continue;
    if (evaluateEligibility(model, provider, context).eligible) {
      return model;
    }
  }
  return null;
}
