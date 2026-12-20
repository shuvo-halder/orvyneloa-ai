import { describe, expect, it } from "vitest";

import {
  ResourceNotFoundError,
  assertResourceOwner,
  sessionUserFromSession,
} from "@/lib/auth/guards";
import {
  OriginRejectedError,
  assertTrustedOrigin,
  isTrustedOrigin,
  parseTrustedOrigins,
  trustedOriginsFromEnv,
} from "@/lib/security/origin";

describe("assertResourceOwner", () => {
  it("allows the owner", () => {
    expect(() => assertResourceOwner("user-1", "user-1")).not.toThrow();
  });

  it("hides existence from non-owners with a generic not-found error", () => {
    let caught: unknown;
    try {
      assertResourceOwner("user-1", "user-2");
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ResourceNotFoundError);
    expect((caught as Error).message).toBe("Resource not found.");
  });
});

describe("sessionUserFromSession", () => {
  it("extracts the user and handles absence", () => {
    const user = { id: "u1" } as never;
    expect(sessionUserFromSession({ user })).toBe(user);
    expect(sessionUserFromSession(null)).toBeNull();
    expect(sessionUserFromSession(undefined)).toBeNull();
  });
});

describe("origin validation", () => {
  const allowed = parseTrustedOrigins("https://app.example.com, http://localhost:3000/");

  it("parses and normalizes allowlist entries", () => {
    expect(allowed.has("https://app.example.com")).toBe(true);
    expect(allowed.has("http://localhost:3000")).toBe(true);
    expect(allowed.size).toBe(2);
  });

  it("trusts allowlisted and app origins, rejects others", () => {
    expect(isTrustedOrigin("https://app.example.com", allowed)).toBe(true);
    expect(isTrustedOrigin("https://app.example.com", new Set(), "https://app.example.com")).toBe(
      true,
    );
    expect(isTrustedOrigin("https://evil.example.com", allowed)).toBe(false);
    expect(isTrustedOrigin("https://evil.example.com", allowed, "https://app.example.com")).toBe(
      false,
    );
    expect(() => assertTrustedOrigin("https://evil.example.com", allowed)).toThrow(
      OriginRejectedError,
    );
  });

  it("rejects requests without an Origin header (issue #15 fail-closed)", () => {
    expect(isTrustedOrigin(null, allowed)).toBe(false);
    expect(isTrustedOrigin(undefined, allowed)).toBe(false);
    expect(isTrustedOrigin("", allowed)).toBe(false);
    expect(isTrustedOrigin("not-a-url", allowed)).toBe(false);
    expect(() => assertTrustedOrigin(null, allowed)).toThrow(OriginRejectedError);
  });

  it("builds the allowlist from environment values", () => {
    const origins = trustedOriginsFromEnv({
      TRUSTED_ORIGINS: "https://extra.example.com",
      APP_URL: "https://orvyneloa.example.com",
      BETTER_AUTH_URL: "https://orvyneloa.example.com",
    });

    expect(origins.has("https://extra.example.com")).toBe(true);
    expect(origins.has("https://orvyneloa.example.com")).toBe(true);
  });
});
