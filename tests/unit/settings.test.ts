import { describe, expect, it } from "vitest";

import {
  resolveUsageWindow,
  updateSettingsSchema,
  usageQuerySchema,
  validateSettingsPatch,
} from "@/lib/validation/settings";
import {
  DEFAULT_SETTINGS,
  buildSettingsSet,
  toEffectiveSettings,
} from "@/lib/db/repositories/settings";

describe("updateSettingsSchema (MN-P06-001)", () => {
  it("accepts a valid patch and rejects unknown keys (strict)", () => {
    expect(updateSettingsSchema.parse({ freeOnly: true }).freeOnly).toBe(true);
    expect(updateSettingsSchema.parse({ theme: "dark" }).theme).toBe("dark");
    expect(() => updateSettingsSchema.parse({ apiKey: "secret" })).toThrow();
    expect(() => updateSettingsSchema.parse({})).toThrow();
  });

  it("bounds context/output limits", () => {
    expect(() => updateSettingsSchema.parse({ contextTokenLimit: 10 })).toThrow();
    expect(() => updateSettingsSchema.parse({ maxOutputTokens: 0 })).toThrow();
    expect(() => updateSettingsSchema.parse({ maxOutputTokens: 100_000 })).toThrow();
    expect(
      updateSettingsSchema.parse({ contextTokenLimit: null, maxOutputTokens: null }),
    ).toMatchObject({ contextTokenLimit: null, maxOutputTokens: null });
  });

  it("rejects disabling free-only, with or without confirmation", () => {
    expect(validateSettingsPatch({ freeOnly: false })).toContain("cannot be disabled");
    expect(validateSettingsPatch({ freeOnly: false, confirmFreeOnlyDisable: true })).toContain(
      "cannot be disabled",
    );
    expect(validateSettingsPatch({ freeOnly: true })).toBeNull();
  });

  it("requires explicit consent to enable fallback (issue #39)", () => {
    expect(validateSettingsPatch({ fallbackEnabled: true })).toContain("consent");
    expect(
      validateSettingsPatch({ fallbackEnabled: true, confirmFallbackConsent: true }),
    ).toBeNull();
    expect(validateSettingsPatch({ fallbackEnabled: false })).toBeNull();
    expect(
      updateSettingsSchema.parse({ fallbackEnabled: true, confirmFallbackConsent: true }),
    ).toMatchObject({ fallbackEnabled: true, confirmFallbackConsent: true });
  });
});

describe("toEffectiveSettings defaults", () => {
  it("fails closed (freeOnly on, fallback/summarization off) with no row", () => {
    // Issue #22: no-row defaults now come from FREE_ONLY_DEFAULT /
    // PROVIDER_FALLBACK_DEFAULT env (both default fail-closed).
    const effective = toEffectiveSettings(null);
    expect(effective.freeOnly).toBe(true);
    expect(effective.fallbackEnabled).toBe(false);
    expect(effective.summarizationEnabled).toBe(false);
    // Issue #39: no consent/audit timestamps without a row.
    expect(effective.fallbackConsentedAt).toBeNull();
    expect(effective.freeOnlyDisabledConfirmedAt).toBeNull();
    expect(DEFAULT_SETTINGS.freeOnly).toBe(true);
    expect(DEFAULT_SETTINGS.fallbackEnabled).toBe(false);
    expect(DEFAULT_SETTINGS.summarizationEnabled).toBe(false);
  });

  it("ignores a legacy saved freeOnly=false", () => {
    const row = {
      defaultProviderId: null,
      defaultModelId: null,
      systemPrompt: null,
      contextTokenLimit: null,
      maxOutputTokens: null,
      theme: "system",
      freeOnly: false,
      fallbackEnabled: false,
      summarizationEnabled: false,
      fallbackConsentedAt: null,
      freeOnlyDisabledConfirmedAt: null,
    } as Parameters<typeof toEffectiveSettings>[0];
    expect(toEffectiveSettings(row).freeOnly).toBe(true);
  });
});

describe("usage window (MN-P06-005 foundation)", () => {
  it("defaults to the last 30 days and caps span at 90 days", () => {
    const now = new Date("2026-12-10T00:00:00.000Z");

    const def = resolveUsageWindow({}, now);
    expect(def.to).toEqual(now);
    expect(now.getTime() - def.from.getTime()).toBe(30 * 24 * 60 * 60 * 1000);

    const capped = resolveUsageWindow({ from: "2026-01-01T00:00:00.000Z" }, now);
    expect(now.getTime() - capped.from.getTime()).toBe(90 * 24 * 60 * 60 * 1000);
  });

  it("rejects invalid usage query values", () => {
    expect(() => usageQuerySchema.parse({ status: "bogus" })).toThrow();
    expect(() => usageQuerySchema.parse({ limit: "0" })).toThrow();
    expect(usageQuerySchema.parse({}).limit).toBe(50);
  });
});

describe("routingSettingsPatch (issue #52)", () => {
  it("carries confirmation flags the server requires", async () => {
    const { routingSettingsPatch, validateSettingsPatch } =
      await import("@/lib/validation/settings");
    expect(routingSettingsPatch("freeOnly", false)).toEqual({
      freeOnly: false,
      confirmFreeOnlyDisable: true,
    });
    expect(routingSettingsPatch("freeOnly", true)).toEqual({ freeOnly: true });
    expect(routingSettingsPatch("fallbackEnabled", true)).toEqual({
      fallbackEnabled: true,
      confirmFallbackConsent: true,
    });
    expect(routingSettingsPatch("fallbackEnabled", false)).toEqual({ fallbackEnabled: false });
    expect(validateSettingsPatch(routingSettingsPatch("freeOnly", false))).toContain(
      "cannot be disabled",
    );
    for (const patch of [
      routingSettingsPatch("freeOnly", true),
      routingSettingsPatch("fallbackEnabled", true),
      routingSettingsPatch("fallbackEnabled", false),
    ]) {
      expect(validateSettingsPatch(patch)).toBeNull();
    }
  });
});

describe("buildSettingsSet audit timestamps (issue #54)", () => {
  it("persists fallback consent and free-only-disable timestamps", () => {
    const at = new Date("2026-12-23T00:00:00.000Z");
    expect(buildSettingsSet({ fallbackEnabled: true, fallbackConsentedAt: at })).toMatchObject({
      fallbackEnabled: true,
      fallbackConsentedAt: at,
    });
    expect(buildSettingsSet({ freeOnly: false, freeOnlyDisabledConfirmedAt: at })).toMatchObject({
      freeOnly: false,
      freeOnlyDisabledConfirmedAt: at,
    });
    expect(buildSettingsSet({ theme: "dark" })).toEqual({ theme: "dark" });
  });
});
