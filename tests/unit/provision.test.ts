import { describe, expect, it } from "vitest";

import { normalizeAdminEmail, validateAdminInput } from "@/lib/auth/provision";

describe("validateAdminInput (MN-P02-002)", () => {
  it("normalizes name and email", () => {
    const validated = validateAdminInput({
      name: "  ModelNest Admin  ",
      email: "  ADMIN@Example.COM ",
      password: "a-very-long-password",
    });

    expect(validated.name).toBe("ModelNest Admin");
    expect(validated.email).toBe("admin@example.com");
  });

  it("rejects empty names and invalid emails", () => {
    expect(() =>
      validateAdminInput({ name: " ", email: "a@b.co", password: "a-very-long-password" }),
    ).toThrow(/ADMIN_NAME/);
    expect(() =>
      validateAdminInput({
        name: "Admin",
        email: "not-an-email",
        password: "a-very-long-password",
      }),
    ).toThrow(/ADMIN_EMAIL/);
  });

  it("rejects short passwords without echoing the value", () => {
    const secret = "shortpw";
    let message = "";
    try {
      validateAdminInput({ name: "Admin", email: "a@b.co", password: secret });
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }

    expect(message).toContain("ADMIN_PASSWORD");
    expect(message).not.toContain(secret);
  });

  it("normalizeAdminEmail trims and lowercases", () => {
    expect(normalizeAdminEmail("  User@Example.Org ")).toBe("user@example.org");
  });
});
