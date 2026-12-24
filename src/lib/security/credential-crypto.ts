import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * Provider API-key encryption at rest (admin panel, 2026-12-24).
 *
 * AES-256-GCM with a 32-byte master key from the server environment
 * (PROVIDER_CREDENTIALS_MASTER_KEY, base64 or hex). The provider slug
 * is bound as additional authenticated data, so a ciphertext copied to
 * another provider row will not decrypt. Keys are write-only: callers
 * may store a key and later decrypt it server-side at call time, but
 * no API/UI surface ever returns the plaintext — only `maskApiKey`.
 *
 * Losing/rotating the master key makes stored keys unrecoverable;
 * they must be re-entered in the admin panel (docs/PROVIDERS.md).
 */

const ALGORITHM = "aes-256-gcm";
const IV_BYTES = 12;
const KEY_BYTES = 32;

export interface EncryptedCredential {
  ciphertext: string; // base64
  iv: string; // base64
  authTag: string; // base64
}

/** Parse a base64 or hex 32-byte master key; null when absent/invalid. */
export function parseMasterKey(raw: string | undefined | null): Buffer | null {
  if (!raw) return null;
  const value = raw.trim();
  if (!value) return null;
  if (/^[0-9a-fA-F]{64}$/.test(value)) return Buffer.from(value, "hex");
  try {
    const decoded = Buffer.from(value, "base64");
    return decoded.length === KEY_BYTES ? decoded : null;
  } catch {
    return null;
  }
}

export function encryptApiKey(
  plaintext: string,
  providerSlug: string,
  masterKey: Buffer,
): EncryptedCredential {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, masterKey, iv);
  cipher.setAAD(Buffer.from(providerSlug, "utf8"));
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return {
    ciphertext: ciphertext.toString("base64"),
    iv: iv.toString("base64"),
    authTag: cipher.getAuthTag().toString("base64"),
  };
}

/** Throws on tamper, wrong master key, or slug mismatch (GCM auth). */
export function decryptApiKey(
  encrypted: EncryptedCredential,
  providerSlug: string,
  masterKey: Buffer,
): string {
  const decipher = createDecipheriv(ALGORITHM, masterKey, Buffer.from(encrypted.iv, "base64"));
  decipher.setAAD(Buffer.from(providerSlug, "utf8"));
  decipher.setAuthTag(Buffer.from(encrypted.authTag, "base64"));
  return Buffer.concat([
    decipher.update(Buffer.from(encrypted.ciphertext, "base64")),
    decipher.final(),
  ]).toString("utf8");
}

/** Display form: never more than the last 4 characters. */
export function maskApiKey(apiKey: string): string {
  const last4 = apiKey.slice(-4);
  return `••••••••${last4}`;
}

/**
 * Normalize a pasted key: trim surrounding whitespace/newlines and one
 * pair of surrounding quotes (common copy-paste artifacts). Interior
 * characters are never altered.
 */
export function normalizeApiKeyInput(value: string): string {
  const trimmed = value.trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

/**
 * Provider key shape check: 20–512 printable ASCII chars, no spaces.
 * Deliberately permissive about vendor formats — Gemini classic
 * `AIza…` (39), Gemini auth keys `AQ.…` (~53, dot/underscore/hyphen),
 * Groq `gsk_…`, OpenRouter `sk-or-…` all pass.
 */
export function isValidApiKeyShape(value: unknown): value is string {
  return typeof value === "string" && /^[!-~]{20,512}$/.test(value);
}
