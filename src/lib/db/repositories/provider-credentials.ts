import { and, eq } from "drizzle-orm";

import {
  EXTERNAL_PROVIDERS,
  getExternalProviderConfig,
  getProviderBySlug,
  normalizeProviderSlug,
} from "@/lib/ai/router/registry";
import type { Db } from "@/lib/db/client";
import {
  adminAuditLogs,
  aiProviders,
  providerConsents,
  providerCredentials,
} from "@/lib/db/schema";
import {
  decryptApiKey,
  encryptApiKey,
  maskApiKey,
  parseMasterKey,
} from "@/lib/security/credential-crypto";
import { parseServerEnv } from "@/lib/validation/env";

/**
 * Provider credential storage for the admin panel (2026-12-24).
 * Plaintext keys exist only transiently server-side: on save (before
 * encryption) and at provider call time (after decryption). Status
 * objects returned to APIs/UI carry masked last-4 only.
 */

export interface ProviderKeyStatus {
  slug: string;
  displayName: string;
  isEnabled: boolean;
  requiresConsent: boolean;
  consented: boolean;
  hasKey: boolean;
  keyMasked: string | null;
  keyAddedAt: string | null;
  keySource: "database" | "environment" | null;
  keyHelpUrl: string;
  consentNote: string;
  masterKeyConfigured: boolean;
}

export function masterKeyFromEnv(): Buffer | null {
  return parseMasterKey(parseServerEnv(process.env).PROVIDER_CREDENTIALS_MASTER_KEY);
}

/**
 * Legacy env fallback: the single OPENAI_COMPATIBLE_* slot counts as
 * a Gemini credential when enabled with a key (pre-panel setups).
 */
export function envFallbackApiKey(slug: string): string | null {
  if (normalizeProviderSlug(slug) !== "gemini") return null;
  const env = parseServerEnv(process.env);
  if (!env.OPENAI_COMPATIBLE_ENABLED || !env.OPENAI_COMPATIBLE_API_KEY) return null;
  return env.OPENAI_COMPATIBLE_API_KEY;
}

export async function ensureProviderRow(db: Db, slug: string): Promise<string | null> {
  const normalized = normalizeProviderSlug(slug);
  const definition = getProviderBySlug(normalized);
  if (!definition) return null;
  const [existing] = await db
    .select({ id: aiProviders.id })
    .from(aiProviders)
    .where(eq(aiProviders.slug, normalized))
    .limit(1);
  if (existing) return existing.id;
  const [inserted] = await db
    .insert(aiProviders)
    .values({
      slug: definition.slug,
      displayName: definition.displayName,
      adapterKind: definition.adapterKind,
      isEnabled: definition.isEnabled,
      requiresConsent: definition.requiresConsent,
      capabilities: {},
    })
    .onConflictDoNothing({ target: aiProviders.slug })
    .returning({ id: aiProviders.id });
  if (inserted) return inserted.id;
  const [row] = await db
    .select({ id: aiProviders.id })
    .from(aiProviders)
    .where(eq(aiProviders.slug, normalized))
    .limit(1);
  return row?.id ?? null;
}

export async function recordAdminAudit(
  db: Db,
  userId: string,
  action: string,
  providerSlug: string,
  detail?: string,
): Promise<void> {
  await db
    .insert(adminAuditLogs)
    .values({ userId, action, providerSlug, detail: detail ?? null })
    .catch(() => undefined);
}

export async function listProviderKeyStatuses(
  db: Db,
  userId: string,
): Promise<ProviderKeyStatus[]> {
  const masterKeyConfigured = masterKeyFromEnv() !== null;
  const statuses: ProviderKeyStatus[] = [];
  for (const config of EXTERNAL_PROVIDERS) {
    const [provider] = await db
      .select()
      .from(aiProviders)
      .where(eq(aiProviders.slug, config.slug))
      .limit(1);
    let consented = false;
    let credential: typeof providerCredentials.$inferSelect | undefined;
    if (provider) {
      const [consent] = await db
        .select({ revokedAt: providerConsents.revokedAt })
        .from(providerConsents)
        .where(
          and(eq(providerConsents.providerId, provider.id), eq(providerConsents.userId, userId)),
        )
        .limit(1);
      consented = Boolean(consent && consent.revokedAt === null);
      [credential] = await db
        .select()
        .from(providerCredentials)
        .where(eq(providerCredentials.providerId, provider.id))
        .limit(1);
    }
    const envKey = credential ? null : envFallbackApiKey(config.slug);
    statuses.push({
      slug: config.slug,
      displayName: provider?.displayName ?? config.displayName,
      isEnabled: provider?.isEnabled ?? false,
      requiresConsent: true,
      consented,
      hasKey: Boolean(credential || envKey),
      keyMasked: credential
        ? `••••••••${credential.keyLast4}`
        : envKey
          ? maskApiKey(envKey)
          : null,
      keyAddedAt: credential?.createdAt?.toISOString() ?? null,
      keySource: credential ? "database" : envKey ? "environment" : null,
      keyHelpUrl: config.keyHelpUrl,
      consentNote: config.consentNote,
      masterKeyConfigured,
    });
  }
  return statuses;
}

/** Slugs with a usable credential (DB key or Gemini env fallback). */
export async function credentialedProviderSlugs(db: Db): Promise<Set<string>> {
  const slugs = new Set<string>();
  try {
    const rows = await db
      .select({ slug: aiProviders.slug })
      .from(providerCredentials)
      .innerJoin(aiProviders, eq(providerCredentials.providerId, aiProviders.id));
    for (const row of rows) slugs.add(normalizeProviderSlug(row.slug));
  } catch {
    // Table absent pre-migration: env fallback below still applies.
  }
  if (envFallbackApiKey("gemini")) slugs.add("gemini");
  return slugs;
}

export async function saveProviderApiKey(
  db: Db,
  userId: string,
  slug: string,
  apiKey: string,
): Promise<{ keyMasked: string }> {
  const config = getExternalProviderConfig(slug);
  if (!config) throw new Error("Unknown provider.");
  const masterKey = masterKeyFromEnv();
  if (!masterKey) {
    throw new Error(
      "PROVIDER_CREDENTIALS_MASTER_KEY is not configured on the server; keys cannot be stored.",
    );
  }
  const providerId = await ensureProviderRow(db, config.slug);
  if (!providerId) throw new Error("Unknown provider.");
  const encrypted = encryptApiKey(apiKey, config.slug, masterKey);
  const now = new Date();
  await db
    .insert(providerCredentials)
    .values({
      providerId,
      ciphertext: encrypted.ciphertext,
      iv: encrypted.iv,
      authTag: encrypted.authTag,
      keyLast4: apiKey.slice(-4),
      createdByUserId: userId,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: providerCredentials.providerId,
      set: {
        ciphertext: encrypted.ciphertext,
        iv: encrypted.iv,
        authTag: encrypted.authTag,
        keyLast4: apiKey.slice(-4),
        createdByUserId: userId,
        updatedAt: now,
      },
    });
  await recordAdminAudit(db, userId, "provider_key_saved", config.slug);
  return { keyMasked: maskApiKey(apiKey) };
}

export async function deleteProviderApiKey(
  db: Db,
  userId: string,
  slug: string,
): Promise<boolean> {
  const config = getExternalProviderConfig(slug);
  if (!config) return false;
  const [provider] = await db
    .select({ id: aiProviders.id })
    .from(aiProviders)
    .where(eq(aiProviders.slug, config.slug))
    .limit(1);
  if (!provider) return false;
  const deleted = await db
    .delete(providerCredentials)
    .where(eq(providerCredentials.providerId, provider.id))
    .returning({ providerId: providerCredentials.providerId });
  if (deleted.length > 0) {
    await recordAdminAudit(db, userId, "provider_key_deleted", config.slug);
  }
  return deleted.length > 0;
}

/**
 * Resolve the plaintext key for a provider call. Server-side only;
 * never return this from an API route. Null when no key is stored.
 */
export async function resolveProviderApiKey(db: Db, slug: string): Promise<string | null> {
  const config = getExternalProviderConfig(slug);
  if (!config) return null;
  try {
    const [row] = await db
      .select({ credential: providerCredentials })
      .from(providerCredentials)
      .innerJoin(aiProviders, eq(providerCredentials.providerId, aiProviders.id))
      .where(eq(aiProviders.slug, config.slug))
      .limit(1);
    if (row) {
      const masterKey = masterKeyFromEnv();
      if (!masterKey) return null;
      return decryptApiKey(row.credential, config.slug, masterKey);
    }
  } catch {
    // Decryption/table failure: fail closed, no key.
    return null;
  }
  return envFallbackApiKey(config.slug);
}

export async function grantProviderConsent(
  db: Db,
  userId: string,
  slug: string,
): Promise<void> {
  const providerId = await ensureProviderRow(db, slug);
  if (!providerId) return;
  const now = new Date();
  await db
    .insert(providerConsents)
    .values({ userId, providerId, consentedAt: now, revokedAt: null })
    .onConflictDoUpdate({
      target: [providerConsents.userId, providerConsents.providerId],
      set: { consentedAt: now, revokedAt: null },
    });
}

export async function setProviderEnabled(
  db: Db,
  userId: string,
  slug: string,
  isEnabled: boolean,
): Promise<void> {
  const providerId = await ensureProviderRow(db, slug);
  if (!providerId) return;
  await db
    .update(aiProviders)
    .set({ isEnabled })
    .where(eq(aiProviders.id, providerId));
  await recordAdminAudit(
    db,
    userId,
    isEnabled ? "provider_enabled" : "provider_disabled",
    normalizeProviderSlug(slug),
  );
}
