import { describe, expect, it } from "vitest";

import { parseServerEnv } from "@/lib/validation/env";

const validProduction = {
  NODE_ENV: "production",
  BETTER_AUTH_SECRET: "x".repeat(48),
  BETTER_AUTH_URL: "https://modelnest.example.org",
  DATABASE_URL: "postgresql://user:pass@db:5432/modelnest",
  SESSION_COOKIE_SECURE: "true",
} as const;

describe("parseServerEnv", () => {
  it("applies safe development defaults", () => {
    const env = parseServerEnv({ NODE_ENV: "development" });

    expect(env.NODE_ENV).toBe("development");
    expect(env.FREE_ONLY_DEFAULT).toBe(true);
    expect(env.OPENAI_COMPATIBLE_ENABLED).toBe(false);
    expect(env.PROVIDER_FALLBACK_DEFAULT).toBe(false);
    expect(env.MOCK_PROVIDER_ENABLED).toBe(true);
    expect(env.PRICING_MAX_AGE_DAYS).toBe(30);
  });

  it("accepts a complete valid production configuration", () => {
    const env = parseServerEnv({ ...validProduction });

    expect(env.BETTER_AUTH_URL).toBe("https://modelnest.example.org");
    expect(env.SESSION_COOKIE_SECURE).toBe(true);
  });

  it("rejects production without BETTER_AUTH_SECRET", () => {
    expect(() =>
      parseServerEnv({
        NODE_ENV: "production",
        BETTER_AUTH_URL: "https://modelnest.example.org",
        DATABASE_URL: "postgresql://user:pass@db:5432/modelnest",
        SESSION_COOKIE_SECURE: "true",
      }),
    ).toThrow(/BETTER_AUTH_SECRET/);
  });

  it("rejects placeholder secrets in production without leaking values", () => {
    const placeholder = "replace-with-a-long-random-authentication-secret-padding";
    let message = "";
    try {
      parseServerEnv({ ...validProduction, BETTER_AUTH_SECRET: placeholder });
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }

    expect(message).toContain("BETTER_AUTH_SECRET");
    expect(message).not.toContain(placeholder);
  });

  it("rejects an insecure session cookie in production", () => {
    expect(() => parseServerEnv({ ...validProduction, SESSION_COOKIE_SECURE: "false" })).toThrow(
      /SESSION_COOKIE_SECURE/,
    );
  });

  it("rejects an enabled external provider without full configuration", () => {
    expect(() =>
      parseServerEnv({ NODE_ENV: "development", OPENAI_COMPATIBLE_ENABLED: "true" }),
    ).toThrow(/OPENAI_COMPATIBLE/);
  });

  it("rejects a non-postgres DATABASE_URL", () => {
    expect(() =>
      parseServerEnv({ NODE_ENV: "development", DATABASE_URL: "mysql://localhost/db" }),
    ).toThrow(/DATABASE_URL/);
  });
});
