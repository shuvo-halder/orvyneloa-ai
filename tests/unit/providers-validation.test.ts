import { describe, expect, it } from "vitest";

import { updateProviderSchema } from "@/lib/validation/providers";

describe("updateProviderSchema (MN-P06-002)", () => {
  it("accepts metadata-only patches", () => {
    expect(updateProviderSchema.parse({ isEnabled: true }).isEnabled).toBe(true);
    expect(updateProviderSchema.parse({ notes: null }).notes).toBeNull();
  });

  it("rejects endpoint/credential fields (strict)", () => {
    expect(() => updateProviderSchema.parse({ baseURL: "https://evil.test" })).toThrow();
    expect(() => updateProviderSchema.parse({ apiKey: "secret" })).toThrow();
    expect(() => updateProviderSchema.parse({})).toThrow();
  });
});
