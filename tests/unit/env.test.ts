import { describe, expect, it } from "vitest";

import { parseServerEnv } from "@/lib/validation/env";

const validProduction = {
  NODE_ENV: "production",
  BETTER_AUTH_SECRET: "x".repeat(48),
  BETTER_AUTH_URL: "https://orvyneloa.example.org",
  APP_URL: "https://orvyneloa.example.org",
  DATABASE_URL: "postgresql://user:pass@db:5432/orvyneloa",
  SESSION_COOKIE_SECURE: "true",
} as const;

describe("parseServerEnv", () => {
  it("applies safe development defaults", () => {
    const env = parseServerEnv({ NODE_ENV: "development" });

    expect(env.NODE_ENV).toBe("development");
    expect(env.FREE_ONLY_DEFAULT).toBe(true);
    expect(env.OPENAI_COMPATIBLE_ENABLED).toBe(false);
    expect(env.PROVIDER_FALLBACK_DEFAULT).toBe(false);
    expect(env.PRICING_MAX_AGE_DAYS).toBe(30);
  });

  it("parses the wired operator tuning values (issue #22)", () => {
    const env = parseServerEnv({
      NODE_ENV: "development",
      FREE_ONLY_DEFAULT: "false",
      PROVIDER_FALLBACK_DEFAULT: "true",
      DEFAULT_CONTEXT_TOKEN_LIMIT: "8000",
      DEFAULT_MAX_OUTPUT_TOKENS: "1024",
      CONTEXT_SAFETY_TOKENS: "256",
      STREAM_PERSIST_INTERVAL_MS: "250",
      PROVIDER_REQUEST_TIMEOUT_MS: "45000",
      SESSION_TTL_DAYS: "3",
      RATE_LIMIT_LOGIN_MAX_ATTEMPTS: "5",
      RATE_LIMIT_LOGIN_WINDOW_SECONDS: "120",
      RATE_LIMIT_CHAT_MAX_REQUESTS: "7",
      RATE_LIMIT_CHAT_WINDOW_SECONDS: "30",
    });

    expect(env.FREE_ONLY_DEFAULT).toBe(false);
    expect(env.PROVIDER_FALLBACK_DEFAULT).toBe(true);
    expect(env.DEFAULT_CONTEXT_TOKEN_LIMIT).toBe(8000);
    expect(env.DEFAULT_MAX_OUTPUT_TOKENS).toBe(1024);
    expect(env.CONTEXT_SAFETY_TOKENS).toBe(256);
    expect(env.STREAM_PERSIST_INTERVAL_MS).toBe(250);
    expect(env.PROVIDER_REQUEST_TIMEOUT_MS).toBe(45000);
    expect(env.SESSION_TTL_DAYS).toBe(3);
    expect(env.RATE_LIMIT_LOGIN_MAX_ATTEMPTS).toBe(5);
    expect(env.RATE_LIMIT_LOGIN_WINDOW_SECONDS).toBe(120);
    expect(env.RATE_LIMIT_CHAT_MAX_REQUESTS).toBe(7);
    expect(env.RATE_LIMIT_CHAT_WINDOW_SECONDS).toBe(30);
  });

  it("no longer accepts dead env vars removed from the schema (issue #22)", () => {
    const env = parseServerEnv({ NODE_ENV: "development" });
    for (const dead of [
      "MOCK_PROVIDER_ENABLED",
      "OPENAI_COMPATIBLE_DEFAULT_MODEL",
      "ALLOW_EXTERNAL_PROVIDER_TESTS",
      "BACKUP_DIR",
      "BACKUP_RETENTION_DAYS",
    ] as const) {
      expect(env).not.toHaveProperty(dead);
    }
  });

  it("accepts a complete valid production configuration", () => {
    const env = parseServerEnv({ ...validProduction });

    expect(env.BETTER_AUTH_URL).toBe("https://orvyneloa.example.org");
    expect(env.SESSION_COOKIE_SECURE).toBe(true);
  });

  it("rejects production without BETTER_AUTH_SECRET", () => {
    expect(() =>
      parseServerEnv({
        NODE_ENV: "production",
        BETTER_AUTH_URL: "https://orvyneloa.example.org",
        DATABASE_URL: "postgresql://user:pass@db:5432/orvyneloa",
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
