import { randomBytes } from "node:crypto";

import { describe, expect, it } from "vitest";

import {
  normalizeProviderSdkError,
  providerAuthHeaders,
  testProviderConnection,
} from "@/lib/ai/providers/openai-compatible";
import {
  EXTERNAL_PROVIDERS,
  getExternalProviderConfig,
  normalizeProviderSlug,
} from "@/lib/ai/router/registry";
import { isAdminUser } from "@/lib/auth/guards";
import {
  decryptApiKey,
  encryptApiKey,
  isValidApiKeyShape,
  maskApiKey,
  normalizeApiKeyInput,
  parseMasterKey,
} from "@/lib/security/credential-crypto";

const MASTER = randomBytes(32);
const FAKE_KEY = "sk-test-1234567890abcdefXYZW";

describe("credential crypto (admin panel)", () => {
  it("round-trips a key and never stores plaintext", () => {
    const encrypted = encryptApiKey(FAKE_KEY, "gemini", MASTER);
    expect(JSON.stringify(encrypted)).not.toContain(FAKE_KEY);
    expect(decryptApiKey(encrypted, "gemini", MASTER)).toBe(FAKE_KEY);
  });

  it("rejects tampered ciphertext, wrong slug, and wrong master key", () => {
    const encrypted = encryptApiKey(FAKE_KEY, "gemini", MASTER);
    const tampered = {
      ...encrypted,
      ciphertext: Buffer.from("tampered-ciphertext-value").toString("base64"),
    };
    expect(() => decryptApiKey(tampered, "gemini", MASTER)).toThrow();
    expect(() => decryptApiKey(encrypted, "groq", MASTER)).toThrow();
    expect(() => decryptApiKey(encrypted, "gemini", randomBytes(32))).toThrow();
  });

  it("parses base64/hex master keys and rejects invalid ones", () => {
    expect(parseMasterKey(MASTER.toString("base64"))?.equals(MASTER)).toBe(true);
    expect(parseMasterKey(MASTER.toString("hex"))?.equals(MASTER)).toBe(true);
    expect(parseMasterKey("too-short")).toBeNull();
    expect(parseMasterKey("")).toBeNull();
    expect(parseMasterKey(undefined)).toBeNull();
  });

  it("masks to last-4 only and validates key shape", () => {
    expect(maskApiKey(FAKE_KEY)).toBe("••••••••XYZW");
    expect(maskApiKey(FAKE_KEY)).not.toContain("sk-test");
    expect(isValidApiKeyShape(FAKE_KEY)).toBe(true);
    expect(isValidApiKeyShape("short")).toBe(false);
    expect(isValidApiKeyShape("has space in the middle of key value")).toBe(false);
    expect(isValidApiKeyShape(12345)).toBe(false);
  });

  it("accepts every provider key format incl. Gemini AQ. auth keys", () => {
    // Synthetic fakes only — shapes mirror the real formats.
    const aqKey = `AQ.${"Ab8RN9xQ".repeat(6)}a_`; // 53 chars, dot/underscore/hyphen
    expect(aqKey).toHaveLength(53);
    expect(isValidApiKeyShape(aqKey)).toBe(true);
    expect(isValidApiKeyShape(`AIza${"SyA1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q"}`)).toBe(true);
    expect(isValidApiKeyShape(`gsk_${"a1B2c3D4".repeat(6)}`)).toBe(true);
    expect(isValidApiKeyShape(`sk-or-v1-${"0123456789abcdef".repeat(4)}`)).toBe(true);
  });

  it("normalizes whitespace/quote-padded pastes before shape check", () => {
    const aqKey = `AQ.${"Ab8RN9xQ".repeat(6)}a_`;
    expect(normalizeApiKeyInput(`  ${aqKey}\n`)).toBe(aqKey);
    expect(normalizeApiKeyInput(`"${aqKey}"`)).toBe(aqKey);
    expect(isValidApiKeyShape(normalizeApiKeyInput(`\n ${aqKey} \r\n`))).toBe(true);
    expect(isValidApiKeyShape(normalizeApiKeyInput("has space in the middle of key"))).toBe(false);
  });

  it("sends every provider key as Bearer, incl. Gemini AQ. keys", () => {
    // Regression (2026-12-24): placeholder Bearer + x-goog-api-key
    // made Google's OpenAI-compat endpoint return 400 "Please pass
    // a valid API key" live. Bearer <key> is the documented auth.
    const aqKey = `AQ.${"Ab8RN9xQ".repeat(6)}a_`;
    expect(
      providerAuthHeaders("https://generativelanguage.googleapis.com/v1beta/openai/", aqKey),
    ).toEqual({ Authorization: `Bearer ${aqKey}` });
    expect(providerAuthHeaders("https://api.groq.com/openai/v1", "gsk_fake")).toEqual({
      Authorization: "Bearer gsk_fake",
    });
    expect(providerAuthHeaders("https://openrouter.ai/api/v1", "sk-or-fake")).toEqual({
      Authorization: "Bearer sk-or-fake",
    });
  });

  it("maps Gemini 400 bad-key errors to authentication_failed", () => {
    for (const message of ["Please pass a valid API key", "Invalid Auth key."]) {
      const err = Object.assign(new Error(message), { statusCode: 400 });
      expect(normalizeProviderSdkError(err).code).toBe("authentication_failed");
    }
  });
});

describe("admin guard", () => {
  it("allows only the configured admin email", () => {
    expect(isAdminUser({ email: "admin@example.com" }, "admin@example.com")).toBe(true);
    expect(isAdminUser({ email: "ADMIN@example.com" }, "admin@example.com")).toBe(true);
    expect(isAdminUser({ email: "other@example.com" }, "admin@example.com")).toBe(false);
    expect(isAdminUser(null, "admin@example.com")).toBe(false);
  });

  it("falls back to any authenticated user when ADMIN_EMAIL is unset (single-user)", () => {
    expect(isAdminUser({ email: "owner@example.com" }, undefined)).toBe(true);
    expect(isAdminUser(null, undefined)).toBe(false);
  });
});

describe("external provider catalog", () => {
  it("pins fixed https base URLs and single-host allowlists", () => {
    expect(EXTERNAL_PROVIDERS.map((p) => p.slug)).toEqual(["gemini", "groq", "openrouter"]);
    for (const provider of EXTERNAL_PROVIDERS) {
      const url = new URL(provider.baseURL);
      expect(url.protocol).toBe("https:");
      expect(provider.allowedHosts).toEqual([url.hostname]);
    }
    expect(getExternalProviderConfig("openai-compatible")?.slug).toBe("gemini");
    expect(getExternalProviderConfig("nope")).toBeUndefined();
    expect(normalizeProviderSlug("groq")).toBe("groq");
  });

  it("test connection reports ok/fail without leaking the key", async () => {
    const okFetch = (async () =>
      new Response("{}", { status: 200 })) as typeof fetch;
    const ok = await testProviderConnection({
      baseURL: "https://api.groq.com/openai/v1",
      apiKey: FAKE_KEY,
      allowedHosts: ["api.groq.com"],
      testPath: "models",
      fetchImpl: okFetch,
    });
    expect(ok.ok).toBe(true);
    expect(JSON.stringify(ok)).not.toContain(FAKE_KEY);

    const unauthorizedFetch = (async () =>
      new Response("no", { status: 401 })) as typeof fetch;
    const bad = await testProviderConnection({
      baseURL: "https://api.groq.com/openai/v1",
      apiKey: FAKE_KEY,
      allowedHosts: ["api.groq.com"],
      testPath: "models",
      fetchImpl: unauthorizedFetch,
    });
    expect(bad.ok).toBe(false);
    expect(bad.message).toContain("rejected");
    expect(bad.message).toContain("HTTP 401");

    // Google-style 400 with sanitized error code in the message.
    const google400Fetch = (async () =>
      new Response(
        JSON.stringify({
          error: { code: 400, message: "Invalid Auth key.", status: "INVALID_ARGUMENT" },
        }),
        { status: 400, headers: { "content-type": "application/json" } },
      )) as typeof fetch;
    const googleBad = await testProviderConnection({
      baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/",
      apiKey: FAKE_KEY,
      allowedHosts: ["generativelanguage.googleapis.com"],
      testPath: "models",
      fetchImpl: google400Fetch,
    });
    expect(googleBad.ok).toBe(false);
    expect(googleBad.message).toContain("HTTP 400, INVALID_ARGUMENT");
    expect(JSON.stringify(googleBad)).not.toContain(FAKE_KEY);
  });
});
