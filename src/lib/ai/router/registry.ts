import type { ModelDefinition, PricingStatus, ProviderDefinition } from "@/lib/ai/providers/types";

/**
 * Provider/model registry (MN-P04-004, ADR-003/ADR-004/ADR-020).
 *
 * Code-side catalog constants mirror the `ai_providers` / `ai_models`
 * tables (docs/DATABASE.md). The mock provider is enabled for
 * development/tests. No external provider or model is enabled until
 * its access, pricing, privacy, and availability are verified and
 * recorded in docs/PROVIDERS.md — the OpenAI-compatible entry ships
 * disabled with no models.
 */

export const PROVIDERS: readonly ProviderDefinition[] = [
  {
    slug: "mock",
    displayName: "Mock Provider",
    adapterKind: "mock",
    isEnabled: true,
    requiresConsent: false,
  },
  {
    slug: "gemini",
    displayName: "Google Gemini",
    adapterKind: "openai_compatible",
    isEnabled: false,
    requiresConsent: true,
  },
  {
    slug: "groq",
    displayName: "Groq",
    adapterKind: "openai_compatible",
    isEnabled: false,
    requiresConsent: true,
  },
  {
    slug: "openrouter",
    displayName: "OpenRouter",
    adapterKind: "openai_compatible",
    isEnabled: false,
    requiresConsent: true,
  },
];

/**
 * Fixed server-side endpoint configuration per external provider
 * (admin panel, 2026-12-24). Base URLs and host allowlists are code
 * constants — never user input — so the SSRF protections in
 * openai-compatible.ts (https, port 443, DNS publicness, no
 * cross-host redirects) apply unchanged per provider.
 */
export interface ExternalProviderConfig {
  slug: string;
  displayName: string;
  baseURL: string;
  allowedHosts: readonly string[];
  /** Authenticated GET path (relative to baseURL) for Test connection. */
  testPath: string;
  /** Where the owner creates an API key. */
  keyHelpUrl: string;
  /** Consent disclosure shown before enabling/key save. */
  consentNote: string;
}

export const EXTERNAL_PROVIDERS: readonly ExternalProviderConfig[] = [
  {
    slug: "gemini",
    displayName: "Google Gemini",
    baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/",
    allowedHosts: ["generativelanguage.googleapis.com"],
    testPath: "models",
    keyHelpUrl: "https://aistudio.google.com/apikey",
    consentNote:
      "Selected conversation context is sent to Google. On the Gemini free tier, prompts and outputs may be used by Google to improve its products.",
  },
  {
    slug: "groq",
    displayName: "Groq",
    baseURL: "https://api.groq.com/openai/v1",
    allowedHosts: ["api.groq.com"],
    testPath: "models",
    keyHelpUrl: "https://console.groq.com/keys",
    consentNote:
      "Selected conversation context is sent to Groq. Free-plan quota is rate-limited; requests beyond quota are rejected.",
  },
  {
    slug: "openrouter",
    displayName: "OpenRouter",
    baseURL: "https://openrouter.ai/api/v1",
    allowedHosts: ["openrouter.ai"],
    // /models is public on OpenRouter; /key requires a valid key.
    testPath: "key",
    keyHelpUrl: "https://openrouter.ai/keys",
    consentNote:
      "Selected conversation context is sent to OpenRouter and routed to the model's upstream provider. Only :free models are seeded; free variants are rate-limited (20/min, 50/day without purchased credits).",
  },
];

/** Legacy single-slot slug (pre-2026-12-24) maps to Gemini. */
export const LEGACY_PROVIDER_SLUG = "openai-compatible";

export function normalizeProviderSlug(slug: string): string {
  return slug === LEGACY_PROVIDER_SLUG ? "gemini" : slug;
}

export function getExternalProviderConfig(
  slug: string,
): ExternalProviderConfig | undefined {
  const normalized = normalizeProviderSlug(slug);
  return EXTERNAL_PROVIDERS.find((provider) => provider.slug === normalized);
}

const MOCK_VERIFIED_AT = "2026-12-10T00:00:00.000Z";

/**
 * Non-negative decimal price format for per-million-token prices
 * (issue #26): digits with an optional fractional part, no sign, no
 * exponent, no commas/currency symbols. Zero is allowed ("0",
 * "0.00"); empty/negative/garbage strings are not.
 */
export const PRICE_PER_MILLION_REGEX = /^\d+(\.\d+)?$/;

export function isValidPricePerMillion(value: string | null): boolean {
  return value === null || PRICE_PER_MILLION_REGEX.test(value.trim());
}

export const MODELS: readonly ModelDefinition[] = [
  {
    id: "mock-fast",
    providerSlug: "mock",
    modelKey: "mock-fast",
    displayName: "Mock Fast",
    contextWindow: 32000,
    maxOutputTokens: 2048,
    capabilities: ["streaming", "text"],
    isEnabled: true,
    freeEligible: true,
    pricingStatus: "verified_free",
    inputPricePerMillion: "0",
    outputPricePerMillion: "0",
    pricingVerifiedAt: MOCK_VERIFIED_AT,
  },
  {
    id: "mock-deep",
    providerSlug: "mock",
    modelKey: "mock-deep",
    displayName: "Mock Deep",
    contextWindow: 64000,
    maxOutputTokens: 4096,
    capabilities: ["streaming", "text"],
    isEnabled: true,
    freeEligible: true,
    pricingStatus: "verified_free",
    inputPricePerMillion: "0",
    outputPricePerMillion: "0",
    pricingVerifiedAt: MOCK_VERIFIED_AT,
  },
  {
    id: "gemini-3.5-flash-lite",
    providerSlug: "gemini",
    modelKey: "gemini-3.5-flash-lite",
    displayName: "Gemini 3.5 Flash-Lite",
    contextWindow: 1000000,
    maxOutputTokens: 65536,
    capabilities: ["streaming", "text"],
    isEnabled: true,
    freeEligible: true,
    pricingStatus: "verified_free",
    inputPricePerMillion: "0",
    outputPricePerMillion: "0",
    pricingSourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    pricingVerifiedAt: "2026-12-23T00:00:00.000Z",
  },
  {
    id: "groq-gpt-oss-120b",
    providerSlug: "groq",
    modelKey: "openai/gpt-oss-120b",
    displayName: "GPT-OSS 120B (Groq)",
    contextWindow: 131072,
    maxOutputTokens: 65536,
    capabilities: ["streaming", "text"],
    isEnabled: true,
    freeEligible: true,
    pricingStatus: "verified_free",
    inputPricePerMillion: "0",
    outputPricePerMillion: "0",
    pricingSourceUrl: "https://console.groq.com/docs/rate-limits",
    pricingVerifiedAt: "2026-12-24T00:00:00.000Z",
  },
  {
    id: "groq-gpt-oss-20b",
    providerSlug: "groq",
    modelKey: "openai/gpt-oss-20b",
    displayName: "GPT-OSS 20B (Groq)",
    contextWindow: 131072,
    maxOutputTokens: 65536,
    capabilities: ["streaming", "text"],
    isEnabled: true,
    freeEligible: true,
    pricingStatus: "verified_free",
    inputPricePerMillion: "0",
    outputPricePerMillion: "0",
    pricingSourceUrl: "https://console.groq.com/docs/rate-limits",
    pricingVerifiedAt: "2026-12-24T00:00:00.000Z",
  },
  {
    id: "openrouter-gemma-4-31b-free",
    providerSlug: "openrouter",
    modelKey: "google/gemma-4-31b-it:free",
    displayName: "Gemma 4 31B (free, OpenRouter)",
    contextWindow: 262144,
    maxOutputTokens: 32768,
    capabilities: ["streaming", "text"],
    isEnabled: true,
    freeEligible: true,
    pricingStatus: "verified_free",
    inputPricePerMillion: "0",
    outputPricePerMillion: "0",
    pricingSourceUrl: "https://openrouter.ai/api/v1/models",
    pricingVerifiedAt: "2026-12-24T00:00:00.000Z",
  },
];

export interface DbModelRowLike {
  id: string;
  providerSlug: string;
  modelKey: string;
  displayName: string;
  contextWindow: number;
  maxOutputTokens: number | null;
  capabilities: unknown;
  isEnabled: boolean;
  freeEligible: boolean;
  pricingStatus: ModelDefinition["pricingStatus"];
  inputPricePerMillion: string | null;
  outputPricePerMillion: string | null;
  pricingSourceUrl?: string | null;
  pricingVerifiedAt: Date | string | null;
}

/** Map a DB `ai_models` row (+ provider slug) to a ModelDefinition (issue #7). */
export function modelDefinitionFromDbRow(row: DbModelRowLike): ModelDefinition {
  return {
    id: row.id,
    providerSlug: row.providerSlug,
    modelKey: row.modelKey,
    displayName: row.displayName,
    contextWindow: row.contextWindow,
    maxOutputTokens: row.maxOutputTokens,
    capabilities: Array.isArray(row.capabilities)
      ? row.capabilities.filter((c): c is string => typeof c === "string")
      : ["streaming", "text"],
    isEnabled: row.isEnabled,
    freeEligible: row.freeEligible,
    pricingStatus: row.pricingStatus,
    inputPricePerMillion: row.inputPricePerMillion,
    outputPricePerMillion: row.outputPricePerMillion,
    pricingSourceUrl: row.pricingSourceUrl ?? null,
    pricingVerifiedAt:
      row.pricingVerifiedAt instanceof Date
        ? row.pricingVerifiedAt.toISOString()
        : row.pricingVerifiedAt,
  };
}

export function getProviderBySlug(slug: string): ProviderDefinition | undefined {
  const normalized = normalizeProviderSlug(slug);
  return PROVIDERS.find((provider) => provider.slug === normalized);
}

export function getModelById(id: string): ModelDefinition | undefined {
  return MODELS.find((model) => model.id === id);
}

export function getModelByKey(providerSlug: string, modelKey: string): ModelDefinition | undefined {
  return MODELS.find((model) => model.providerSlug === providerSlug && model.modelKey === modelKey);
}

export function listModelsByProvider(providerSlug: string): ModelDefinition[] {
  return MODELS.filter((model) => model.providerSlug === providerSlug);
}

/**
 * Validate a model definition against registry invariants.
 * Returns a list of problems (empty when valid). Used for seeded
 * catalog data and future admin-managed entries.
 */
export function validateModelDefinition(model: ModelDefinition): string[] {
  const issues: string[] = [];

  if (!model.id.trim()) issues.push("id must not be empty");
  if (!model.providerSlug.trim()) issues.push("providerSlug must not be empty");
  if (!model.modelKey.trim()) issues.push("modelKey must not be empty");
  if (model.contextWindow <= 0) issues.push("contextWindow must be positive");
  if (model.maxOutputTokens !== null && model.maxOutputTokens <= 0) {
    issues.push("maxOutputTokens must be positive when set");
  }
  if (!getProviderBySlug(model.providerSlug)) {
    issues.push(`unknown providerSlug: ${model.providerSlug}`);
  }

  const zeroPrice = (value: string | null) => value !== null && Number(value) === 0;

  for (const [field, value] of [
    ["inputPricePerMillion", model.inputPricePerMillion],
    ["outputPricePerMillion", model.outputPricePerMillion],
  ] as const) {
    if (!isValidPricePerMillion(value)) {
      issues.push(`${field} must be a non-negative decimal (e.g. "0", "0.50", "2.5")`);
    }
  }

  if (model.pricingStatus === "verified_free") {
    if (!zeroPrice(model.inputPricePerMillion) || !zeroPrice(model.outputPricePerMillion)) {
      issues.push("verified_free requires zero input and output prices");
    }
    if (!model.pricingVerifiedAt) {
      issues.push("verified_free requires a pricingVerifiedAt timestamp");
    } else if (Number.isNaN(Date.parse(model.pricingVerifiedAt))) {
      issues.push("pricingVerifiedAt must be a valid timestamp");
    }
    if (!model.freeEligible) {
      issues.push("verified_free models should be marked freeEligible");
    }
  }

  if (model.freeEligible && model.pricingStatus !== "verified_free") {
    issues.push("freeEligible requires pricingStatus verified_free (fail-closed)");
  }

  return issues;
}

export function isZeroPrice(value: string | null): boolean {
  // Regex-strict (security review 2026-12-23): Number("") and
  // Number("0x0") are 0, but blank/hex are not verified-free prices.
  return value !== null && /^0(\.0+)?$/.test(value.trim());
}

export type { PricingStatus };
