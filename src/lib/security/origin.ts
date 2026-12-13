/**
 * Origin validation for custom state-changing API routes (MN-P02-004).
 *
 * Better Auth routes enforce their own trusted-origin rules. Custom
 * ModelNest mutations additionally call `isTrustedOrigin` so a
 * cross-site request carrying the session cookie is rejected even if
 * it reaches a route handler. Pure functions — unit-tested without I/O.
 */

export class OriginRejectedError extends Error {
  readonly code = "ORIGIN_REJECTED" as const;

  constructor() {
    super("Request origin is not trusted.");
    this.name = "OriginRejectedError";
  }
}

/** Parse a comma-separated origin allowlist into normalized origins. */
export function parseTrustedOrigins(raw: string | undefined): Set<string> {
  const origins = new Set<string>();
  if (!raw) return origins;

  for (const part of raw.split(",")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    try {
      origins.add(new URL(trimmed).origin);
    } catch {
      // Ignore malformed entries; valid config comes from TRUSTED_ORIGINS.
    }
  }

  return origins;
}

function normalizedOrigin(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

/**
 * Decide whether a request origin is trusted.
 *
 * - No Origin header: NOT trusted (issue #15). Every caller of this
 *   check is a cookie-authenticated browser mutation, and modern
 *   browsers always send Origin on POST/PATCH/DELETE fetches; a
 *   header-less "simple request" must not fall through to SameSite
 *   alone. There is no non-browser API client to accommodate.
 * - Origin present: must be in the allowlist or equal the app origin.
 */
export function isTrustedOrigin(
  originHeader: string | null | undefined,
  allowedOrigins: ReadonlySet<string>,
  appOrigin?: string | null,
): boolean {
  const origin = normalizedOrigin(originHeader);
  if (origin === null) return false;
  if (allowedOrigins.has(origin)) return true;
  const normalizedApp = normalizedOrigin(appOrigin);
  return normalizedApp !== null && normalizedApp === origin;
}

export function assertTrustedOrigin(
  originHeader: string | null | undefined,
  allowedOrigins: ReadonlySet<string>,
  appOrigin?: string | null,
): void {
  if (!isTrustedOrigin(originHeader, allowedOrigins, appOrigin)) {
    throw new OriginRejectedError();
  }
}

/** Build the allowlist used by server entrypoints from environment. */
export function trustedOriginsFromEnv(env: {
  TRUSTED_ORIGINS?: string;
  APP_URL?: string;
  BETTER_AUTH_URL?: string;
}): Set<string> {
  const origins = parseTrustedOrigins(env.TRUSTED_ORIGINS);
  for (const candidate of [env.APP_URL, env.BETTER_AUTH_URL]) {
    const origin = normalizedOrigin(candidate);
    if (origin) origins.add(origin);
  }
  return origins;
}
