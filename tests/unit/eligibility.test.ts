import { describe, expect, it } from "vitest";

import type { ModelDefinition, ProviderDefinition } from "@/lib/ai/providers/types";
import {
  evaluateEligibility,
  isPerpetualPricingModel,
  selectAutoModel,
} from "@/lib/ai/router/eligibility";
import { MODELS, PROVIDERS, getProviderBySlug } from "@/lib/ai/router/registry";

const NOW = new Date("2026-12-20T00:00:00.000Z");
const mockProvider = getProviderBySlug("mock") as ProviderDefinition;
const externalProvider: ProviderDefinition = {
  slug: "openai-compatible",
  displayName: "OpenAI-compatible (external)",
  adapterKind: "openai_compatible",
  isEnabled: true,
  requiresConsent: true,
};

function model(overrides: Partial<ModelDefinition>): ModelDefinition {
  return {
    id: "test-model",
    providerSlug: "mock",
    modelKey: "test-model",
    displayName: "Test",
    contextWindow: 32000,
    maxOutputTokens: 2048,
    capabilities: ["streaming", "text"],
    isEnabled: true,
    freeEligible: true,
    pricingStatus: "verified_free",
    inputPricePerMillion: "0",
    outputPricePerMillion: "0",
    pricingVerifiedAt: "2026-12-10T00:00:00.000Z",
    ...overrides,
  };
}

describe("evaluateEligibility (MN-P04-005)", () => {
  it("accepts shipped mock models in free-only mode", () => {
    for (const m of MODELS.filter((model) => model.providerSlug === "mock")) {
      expect(
        evaluateEligibility(m, mockProvider, { freeOnly: true, consented: false, now: NOW })
          .eligible,
      ).toBe(true);
    }
  });

  it("rejects unknown and paid pricing in free-only mode", () => {
    const unknown = model({
      pricingStatus: "unknown",
      freeEligible: false,
      inputPricePerMillion: null,
      outputPricePerMillion: null,
    });
    expect(
      evaluateEligibility(unknown, mockProvider, { freeOnly: true, consented: true, now: NOW })
        .reasons,
    ).toContain("pricing_unknown");

    const paid = model({
      pricingStatus: "verified_paid",
      freeEligible: false,
      inputPricePerMillion: "1",
      outputPricePerMillion: "2",
    });
    expect(
      evaluateEligibility(paid, mockProvider, { freeOnly: true, consented: true, now: NOW })
        .reasons,
    ).toContain("pricing_paid");
  });

  it("rejects stale pricing verification (30-day default boundary)", () => {
    // Issue #26: the freshness rule applies to external providers;
    // mock models are perpetual (covered by the next test).
    const stale = model({
      providerSlug: "openai-compatible",
      pricingVerifiedAt: "2026-11-01T00:00:00.000Z",
    });
    expect(
      evaluateEligibility(stale, externalProvider, { freeOnly: true, consented: true, now: NOW })
        .reasons,
    ).toContain("pricing_stale");

    const fresh = model({
      providerSlug: "openai-compatible",
      pricingVerifiedAt: "2026-11-25T00:00:00.000Z",
    });
    expect(
      evaluateEligibility(fresh, externalProvider, { freeOnly: true, consented: true, now: NOW })
        .eligible,
    ).toBe(true);
  });

  it("never goes stale for mock provider models (issue #26 perpetual pricing)", () => {
    // A mock model verified long ago stays eligible in free-only mode.
    const ancient = model({ providerSlug: "mock", pricingVerifiedAt: "2020-01-01T00:00:00.000Z" });
    expect(isPerpetualPricingModel(ancient)).toBe(true);
    expect(
      evaluateEligibility(ancient, mockProvider, { freeOnly: true, consented: false, now: NOW })
        .eligible,
    ).toBe(true);

    // The shipped mock models stay eligible far in the future too.
    const farFuture = new Date("2099-01-01T00:00:00.000Z");
    for (const m of MODELS.filter((model) => model.providerSlug === "mock")) {
      expect(
        evaluateEligibility(m, mockProvider, { freeOnly: true, consented: false, now: farFuture })
          .eligible,
      ).toBe(true);
    }

    // Non-mock providers keep the freshness rule.
    const external = model({
      providerSlug: "openai-compatible",
      pricingVerifiedAt: "2020-01-01T00:00:00.000Z",
    });
    expect(isPerpetualPricingModel(external)).toBe(false);
    expect(
      evaluateEligibility(external, externalProvider, {
        freeOnly: true,
        consented: true,
        now: NOW,
      }).reasons,
    ).toContain("pricing_stale");
  });

  it("rejects nonzero prices even when marked verified_free", () => {
    const lying = model({ inputPricePerMillion: "0.5" });
    expect(
      evaluateEligibility(lying, mockProvider, { freeOnly: true, consented: true, now: NOW })
        .reasons,
    ).toContain("pricing_paid");
  });

  it("requires consent and capabilities and sufficient context", () => {
    const m = model({ providerSlug: "openai-compatible" });
    expect(
      evaluateEligibility(m, externalProvider, { freeOnly: true, consented: false, now: NOW })
        .reasons,
    ).toContain("consent_required");
    expect(
      evaluateEligibility(m, externalProvider, { freeOnly: true, consented: true, now: NOW })
        .eligible,
    ).toBe(true);

    expect(
      evaluateEligibility(model({}), mockProvider, {
        freeOnly: true,
        consented: true,
        now: NOW,
        requiredCapabilities: ["vision"],
      }).reasons,
    ).toContain("missing_capability");

    expect(
      evaluateEligibility(model({}), mockProvider, {
        freeOnly: true,
        consented: true,
        now: NOW,
        requiredContextTokens: 999_999,
      }).reasons,
    ).toContain("context_too_small");
  });

  it("rejects disabled provider/model", () => {
    expect(
      evaluateEligibility(
        model({}),
        { ...mockProvider, isEnabled: false },
        { freeOnly: true, consented: true, now: NOW },
      ).reasons,
    ).toContain("provider_disabled");
    expect(
      evaluateEligibility(model({ isEnabled: false }), mockProvider, {
        freeOnly: true,
        consented: true,
        now: NOW,
      }).reasons,
    ).toContain("model_disabled");
  });

  it("rejects paid models even when free-only is off", () => {
    const paid = model({
      pricingStatus: "verified_paid",
      freeEligible: false,
      inputPricePerMillion: "1",
      outputPricePerMillion: "1",
    });
    expect(
      evaluateEligibility(paid, mockProvider, { freeOnly: false, consented: true, now: NOW })
        .reasons,
    ).toContain("pricing_paid");
  });
});

describe("selectAutoModel", () => {
  const providers = new Map(PROVIDERS.map((p) => [p.slug, p]));

  it("never selects a paid model in free-only mode", () => {
    const paid = model({
      id: "paid-first",
      pricingStatus: "verified_paid",
      freeEligible: false,
      inputPricePerMillion: "3",
      outputPricePerMillion: "3",
    });
    const selected = selectAutoModel([paid, ...MODELS], {
      providers,
      freeOnly: true,
      consented: false,
      now: NOW,
    });
    expect(selected?.id).toBe("mock-fast");
  });

  it("prefers an eligible external model over the mock", () => {
    const external = model({
      id: "gemini-3.5-flash-lite",
      providerSlug: "openai-compatible",
      modelKey: "gemini-3.5-flash-lite",
      pricingVerifiedAt: "2026-12-23T00:00:00.000Z",
    });
    const withExternal = new Map(providers);
    withExternal.set("openai-compatible", externalProvider);
    const selected = selectAutoModel([...MODELS, external], {
      providers: withExternal,
      freeOnly: true,
      consented: true,
      now: new Date("2026-12-23T12:00:00.000Z"),
    });
    expect(selected?.id).toBe("gemini-3.5-flash-lite");
  });

  it("returns null when nothing is eligible", () => {
    const paid = model({
      id: "paid-only",
      pricingStatus: "verified_paid",
      freeEligible: false,
      inputPricePerMillion: "3",
      outputPricePerMillion: "3",
    });
    expect(
      selectAutoModel([paid], { providers, freeOnly: true, consented: true, now: NOW }),
    ).toBeNull();
  });
});
