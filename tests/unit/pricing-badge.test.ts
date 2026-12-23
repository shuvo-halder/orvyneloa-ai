import { describe, expect, it } from "vitest";

import { getPricingBadge } from "@/lib/ai/router/pricing-status";
import { updateModelSchema } from "@/lib/validation/models";

const NOW = new Date("2026-12-20T00:00:00.000Z");

describe("getPricingBadge (MN-P06-003)", () => {
  it("labels fresh verified-free models", () => {
    const badge = getPricingBadge(
      {
        providerSlug: "openai-compatible",
        pricingStatus: "verified_free",
        freeEligible: true,
        pricingVerifiedAt: "2026-12-10T00:00:00.000Z",
        inputPricePerMillion: "0",
        outputPricePerMillion: "0",
      },
      NOW,
    );
    expect(badge.tone).toBe("verified-free");
    expect(badge.label).toContain("2026-12-10");
  });

  it("mock badge never goes stale (issue #70)", () => {
    const badge = getPricingBadge(
      {
        providerSlug: "mock",
        pricingStatus: "verified_free",
        freeEligible: true,
        pricingVerifiedAt: "2026-12-10T00:00:00.000Z",
        inputPricePerMillion: "0",
        outputPricePerMillion: "0",
      },
      new Date("2027-06-01T00:00:00.000Z"),
    );
    expect(badge.tone).toBe("verified-free");
  });

  it("never labels unknown, unverified, or stale pricing as free", () => {
    expect(
      getPricingBadge(
        {
          providerSlug: "openai-compatible",
          pricingStatus: "unknown",
          freeEligible: false,
          pricingVerifiedAt: null,
          inputPricePerMillion: null,
          outputPricePerMillion: null,
        },
        NOW,
      ).tone,
    ).toBe("unknown");
    expect(
      getPricingBadge(
        {
          providerSlug: "openai-compatible",
          pricingStatus: "verified_free",
          freeEligible: true,
          pricingVerifiedAt: "2026-10-01T00:00:00.000Z",
          inputPricePerMillion: "0",
          outputPricePerMillion: "0",
        },
        NOW,
      ).tone,
    ).toBe("stale");
    expect(
      getPricingBadge(
        {
          providerSlug: "openai-compatible",
          pricingStatus: "verified_paid",
          freeEligible: false,
          pricingVerifiedAt: "2026-12-10T00:00:00.000Z",
          inputPricePerMillion: "1",
          outputPricePerMillion: "1",
        },
        NOW,
      ).tone,
    ).toBe("paid");
  });
});

describe("updateModelSchema", () => {
  it("rejects endpoint/credential fields and non-https sources", () => {
    expect(() => updateModelSchema.parse({ baseURL: "https://x.test" })).toThrow();
    expect(() => updateModelSchema.parse({ apiKey: "secret" })).toThrow();
    expect(() => updateModelSchema.parse({ pricingSourceUrl: "http://x.test/pricing" })).toThrow();
    expect(
      updateModelSchema.parse({ pricingSourceUrl: "https://x.test/pricing" }).pricingSourceUrl,
    ).toBe("https://x.test/pricing");
  });

  it("enforces non-negative decimal price format (issue #26)", () => {
    expect(updateModelSchema.parse({ inputPricePerMillion: "0" }).inputPricePerMillion).toBe("0");
    expect(updateModelSchema.parse({ outputPricePerMillion: "2.50" }).outputPricePerMillion).toBe(
      "2.50",
    );
    expect(updateModelSchema.parse({ inputPricePerMillion: null }).inputPricePerMillion).toBeNull();
    expect(() => updateModelSchema.parse({ inputPricePerMillion: "abc" })).toThrow();
    expect(() => updateModelSchema.parse({ inputPricePerMillion: "-1" })).toThrow();
    expect(() => updateModelSchema.parse({ outputPricePerMillion: "" })).toThrow();
    expect(() => updateModelSchema.parse({ outputPricePerMillion: "1e3" })).toThrow();
  });
});
