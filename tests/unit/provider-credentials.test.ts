import { randomBytes } from "node:crypto";

import { describe, expect, it } from "vitest";

import { testProviderConnection } from "@/lib/ai/providers/openai-compatible";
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
  });
});
