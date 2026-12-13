import { describe, expect, it } from "vitest";

import {
  MODELS,
  PROVIDERS,
  getModelById,
  getProviderBySlug,
  listModelsByProvider,
  modelDefinitionFromDbRow,
  validateModelDefinition,
} from "@/lib/ai/router/registry";
import type { ModelDefinition } from "@/lib/ai/providers/types";

describe("registry (MN-P04-004)", () => {
  it("ships mock enabled and external provider disabled with no models", () => {
    expect(getProviderBySlug("mock")?.isEnabled).toBe(true);
    expect(getProviderBySlug("mock")?.requiresConsent).toBe(false);

    const external = getProviderBySlug("openai-compatible");
    expect(external?.isEnabled).toBe(false);
    expect(external?.requiresConsent).toBe(true);
    expect(listModelsByProvider("openai-compatible")).toEqual([]);
  });

  it("exposes mock models with capabilities and limits", () => {
    expect(getModelById("mock-fast")?.contextWindow).toBe(32000);
    expect(getModelById("mock-deep")?.capabilities).toContain("streaming");
    expect(MODELS.every((m) => m.providerSlug === "mock")).toBe(true);
  });

  it("validates every shipped definition", () => {
    for (const model of MODELS) {
      expect(validateModelDefinition(model)).toEqual([]);
    }
    expect(PROVIDERS.map((p) => p.slug)).toContain("mock");
  });

  it("rejects fail-open definitions", () => {
    const base: ModelDefinition = {
      id: "bad-1",
      providerSlug: "mock",
      modelKey: "bad-1",
      displayName: "Bad",
      contextWindow: 1000,
      maxOutputTokens: 100,
      capabilities: ["text"],
      isEnabled: true,
      freeEligible: true,
      pricingStatus: "unknown",
      inputPricePerMillion: null,
      outputPricePerMillion: null,
      pricingVerifiedAt: null,
    };

    expect(validateModelDefinition(base).join(" ")).toContain("fail-closed");
    expect(
      validateModelDefinition({ ...base, pricingStatus: "verified_free", freeEligible: true }),
    ).toContain("verified_free requires zero input and output prices");
    expect(validateModelDefinition({ ...base, contextWindow: 0 }).join(" ")).toContain(
      "contextWindow must be positive",
    );
    expect(
      validateModelDefinition({ ...base, providerSlug: "nope", freeEligible: false }).join(" "),
    ).toContain("unknown providerSlug");
  });
});

describe("modelDefinitionFromDbRow (issue #7)", () => {
  it("maps DB rows faithfully, including pricing source and disabled state", () => {
    const definition = modelDefinitionFromDbRow({
      id: "db-uuid-1",
      providerSlug: "mock",
      modelKey: "mock-fast",
      displayName: "Mock Fast (DB)",
      contextWindow: 128000,
      maxOutputTokens: 1024,
      capabilities: ["streaming", "text", 42],
      isEnabled: false,
      freeEligible: true,
      pricingStatus: "verified_free",
      inputPricePerMillion: "0",
      outputPricePerMillion: "0",
      pricingSourceUrl: "https://provider.test/pricing",
      pricingVerifiedAt: new Date("2026-12-01T00:00:00.000Z"),
    });

    expect(definition.id).toBe("db-uuid-1");
    expect(definition.isEnabled).toBe(false);
    expect(definition.capabilities).toEqual(["streaming", "text"]);
    expect(definition.pricingSourceUrl).toBe("https://provider.test/pricing");
    expect(definition.pricingVerifiedAt).toBe("2026-12-01T00:00:00.000Z");
  });
});
