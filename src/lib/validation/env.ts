import { z } from "zod";

import { parseMasterKey } from "@/lib/security/credential-crypto";

/**
 * Server-side environment validation.
 *
 * Import this module only from server code (route handlers, server
 * components, scripts). It must never be imported by client components:
 * it reads secret-bearing variables such as BETTER_AUTH_SECRET and
 * provider API keys. No variable in this schema uses a NEXT_PUBLIC_
 * prefix.
 */

const booleanFromString = (defaultValue: boolean) =>
  z
    .string()
    .optional()
    .transform((value) => {
      if (value === undefined || value === "") return defaultValue;
      if (value === "true") return true;
      if (value === "false") return false;
      return defaultValue;
    });

const optionalUrl = z
  .string()
  .optional()
  .transform((value) => (value === "" ? undefined : value))
  .refine((value) => value === undefined || isHttpUrl(value), "must be a valid http(s) URL");

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function isHttpsUrl(value: string): boolean {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

const PLACEHOLDER_MARKERS = ["replace-with", "example.com", "changeme", "placeholder"] as const;

function containsPlaceholder(value: string): boolean {
  const lower = value.toLowerCase();
  return PLACEHOLDER_MARKERS.some((marker) => lower.includes(marker));
}

const serverEnvSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),

    APP_NAME: z.string().default("Orvyneloa"),
    APP_URL: optionalUrl,
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),

    TRUSTED_ORIGINS: z.string().default(""),
    /**
     * Comma-separated CIDR list of trusted reverse proxies. Only when
     * set are forwarded client-IP headers honored (issue #12); empty
     * means direct exposure — forwarded headers are ignored.
     */
    TRUSTED_PROXY_IPS: z.string().default(""),

    POSTGRES_USER: z.string().optional(),
    POSTGRES_PASSWORD: z.string().optional(),
    POSTGRES_DB: z.string().optional(),
    DATABASE_URL: z.string().optional(),

    BETTER_AUTH_SECRET: z.string().optional(),
    BETTER_AUTH_URL: optionalUrl,
    SESSION_TTL_DAYS: z.coerce.number().int().positive().max(30).default(7),
    SESSION_COOKIE_SECURE: booleanFromString(false),

    ADMIN_EMAIL: z.string().optional(),
    ADMIN_NAME: z.string().optional(),
    ADMIN_PASSWORD: z.string().optional(),

    FREE_ONLY_DEFAULT: booleanFromString(true),
    PRICING_MAX_AGE_DAYS: z.coerce.number().int().positive().default(30),
    PROVIDER_FALLBACK_DEFAULT: booleanFromString(false),
    PROVIDER_REQUEST_TIMEOUT_MS: z.coerce.number().int().positive().default(60000),
    PROVIDER_IDLE_TIMEOUT_MS: z.coerce.number().int().positive().default(30000),

    /**
     * Master key (base64/hex, 32 bytes) encrypting provider API keys
     * stored via the admin panel. Server env only; losing it makes
     * stored keys unrecoverable (re-enter them in the panel).
     */
    PROVIDER_CREDENTIALS_MASTER_KEY: z.string().optional(),

    OPENAI_COMPATIBLE_ENABLED: booleanFromString(false),
    OPENAI_COMPATIBLE_BASE_URL: optionalUrl,
    OPENAI_COMPATIBLE_API_KEY: z.string().optional(),
    OPENAI_COMPATIBLE_ALLOWED_HOSTS: z.string().default(""),

    DEFAULT_CONTEXT_TOKEN_LIMIT: z.coerce.number().int().positive().default(16000),
    DEFAULT_MAX_OUTPUT_TOKENS: z.coerce.number().int().positive().default(2048),
    CONTEXT_SAFETY_TOKENS: z.coerce.number().int().nonnegative().default(512),
    STREAM_PERSIST_INTERVAL_MS: z.coerce.number().int().positive().default(1000),

    RATE_LIMIT_LOGIN_WINDOW_SECONDS: z.coerce.number().int().positive().default(300),
    RATE_LIMIT_LOGIN_MAX_ATTEMPTS: z.coerce.number().int().positive().default(10),
    RATE_LIMIT_CHAT_WINDOW_SECONDS: z.coerce.number().int().positive().default(60),
    RATE_LIMIT_CHAT_MAX_REQUESTS: z.coerce.number().int().positive().default(20),
  })
  .superRefine((env, ctx) => {
    const isProduction = env.NODE_ENV === "production";

    // Placeholder secrets must never reach production.
    if (isProduction) {
      for (const [key, value] of Object.entries(env)) {
        if (typeof value === "string" && containsPlaceholder(value)) {
          ctx.addIssue({
            code: "custom",
            path: [key],
            message: `production value for ${key} still contains a placeholder`,
          });
        }
      }
    }

    if (isProduction) {
      if (!env.BETTER_AUTH_SECRET || env.BETTER_AUTH_SECRET.length < 32) {
        ctx.addIssue({
          code: "custom",
          path: ["BETTER_AUTH_SECRET"],
          message:
            "BETTER_AUTH_SECRET is required in production and must be at least 32 characters",
        });
      }
      if (!env.DATABASE_URL) {
        ctx.addIssue({
          code: "custom",
          path: ["DATABASE_URL"],
          message: "DATABASE_URL is required in production",
        });
      }
      if (!env.BETTER_AUTH_URL || !isHttpsUrl(env.BETTER_AUTH_URL)) {
        ctx.addIssue({
          code: "custom",
          path: ["BETTER_AUTH_URL"],
          message: "BETTER_AUTH_URL is required and must use https in production",
        });
      }
      if (!env.APP_URL || !isHttpsUrl(env.APP_URL)) {
        ctx.addIssue({
          code: "custom",
          path: ["APP_URL"],
          message: "APP_URL is required and must use https in production",
        });
      }
      for (const origin of env.TRUSTED_ORIGINS.split(",").map((o) => o.trim()).filter(Boolean)) {
        if (!isHttpsUrl(origin)) {
          ctx.addIssue({
            code: "custom",
            path: ["TRUSTED_ORIGINS"],
            message: "every TRUSTED_ORIGINS entry must be an https origin in production",
          });
          break;
        }
      }
      if (!env.SESSION_COOKIE_SECURE) {
        ctx.addIssue({
          code: "custom",
          path: ["SESSION_COOKIE_SECURE"],
          message: "SESSION_COOKIE_SECURE must be true in production",
        });
      }
    } else {
      if (env.BETTER_AUTH_SECRET && env.BETTER_AUTH_SECRET.length < 32) {
        ctx.addIssue({
          code: "custom",
          path: ["BETTER_AUTH_SECRET"],
          message: "BETTER_AUTH_SECRET must be at least 32 characters when set",
        });
      }
    }

    if (env.DATABASE_URL !== undefined && env.DATABASE_URL !== "") {
      if (
        !env.DATABASE_URL.startsWith("postgres://") &&
        !env.DATABASE_URL.startsWith("postgresql://")
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["DATABASE_URL"],
          message: "DATABASE_URL must start with postgres:// or postgresql://",
        });
      }
    }

    if (
      env.PROVIDER_CREDENTIALS_MASTER_KEY &&
      !parseMasterKey(env.PROVIDER_CREDENTIALS_MASTER_KEY)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["PROVIDER_CREDENTIALS_MASTER_KEY"],
        message: "must be a base64 or hex encoded 32-byte key when set",
      });
    }

    // An enabled external provider must be completely and safely configured.
    if (env.OPENAI_COMPATIBLE_ENABLED) {
      if (!env.OPENAI_COMPATIBLE_BASE_URL || !isHttpsUrl(env.OPENAI_COMPATIBLE_BASE_URL)) {
        ctx.addIssue({
          code: "custom",
          path: ["OPENAI_COMPATIBLE_BASE_URL"],
          message: "an https OPENAI_COMPATIBLE_BASE_URL is required when the provider is enabled",
        });
      }
      if (!env.OPENAI_COMPATIBLE_API_KEY) {
        ctx.addIssue({
          code: "custom",
          path: ["OPENAI_COMPATIBLE_API_KEY"],
          message: "OPENAI_COMPATIBLE_API_KEY is required when the provider is enabled",
        });
      }
      if (env.OPENAI_COMPATIBLE_ALLOWED_HOSTS.trim() === "") {
        ctx.addIssue({
          code: "custom",
          path: ["OPENAI_COMPATIBLE_ALLOWED_HOSTS"],
          message: "OPENAI_COMPATIBLE_ALLOWED_HOSTS is required when the provider is enabled",
        });
      }
    }
  });

/** Parse the TRUSTED_PROXY_IPS env value into a CIDR/address list. */
export function parseTrustedProxyIps(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
}

export type ServerEnv = z.infer<typeof serverEnvSchema>;

/**
 * Parse and validate a raw environment map. Exported separately from
 * `getServerEnv` so tests can pass explicit fixtures without touching
 * `process.env`.
 */
export function parseServerEnv(source: Record<string, string | undefined>): ServerEnv {
  const result = serverEnvSchema.safeParse(source);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("; ");
    // Never include raw values (secrets) in the thrown message.
    throw new Error(`Invalid server environment: ${issues}`);
  }
  return result.data;
}

let cachedEnv: ServerEnv | undefined;

/** Lazily parsed, cached server environment. Server-side only. */
export function getServerEnv(): ServerEnv {
  if (!cachedEnv) {
    cachedEnv = parseServerEnv(process.env);
  }
  return cachedEnv;
}
