import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { streamText } from "ai";

import {
  providerError,
  type NormalizedProviderError,
  type ProviderAdapter,
  type ProviderChatRequest,
  type ProviderEvent,
} from "./types";

/**
 * OpenAI-compatible adapter (MN-P04-003, ADR-003/ADR-010).
 *
 * Built on the Vercel AI SDK (`ai` + `@ai-sdk/openai-compatible`)
 * behind our provider-independent contract. The endpoint is a fixed
 * server-side HTTPS URL whose host must be on an explicit allowlist —
 * never user input. Credentials come from server environment only.
 * This adapter is disabled in the registry until a concrete provider
 * is verified (ADR-020); constructing it with incomplete config
 * throws a safe validation error (no secret values in messages).
 */

export interface OpenAICompatibleConfig {
  /** Provider slug for attribution (default legacy "openai-compatible"). */
  slug?: string;
  displayName?: string;
  baseURL: string;
  apiKey: string;
  allowedHosts: readonly string[];
  /** Total request timeout in ms (issue #22: PROVIDER_REQUEST_TIMEOUT_MS). */
  requestTimeoutMs?: number;
  /** Test seam: replaces global fetch inside the AI SDK provider. */
  fetchImpl?: typeof fetch;
  /**
   * DNS-publicness resolver override (issues #32/#49). When omitted
   * and no test fetchImpl is injected, a real dns.lookup check runs.
   */
  resolvePublicHost?: (hostname: string) => Promise<boolean>;
}

export function validateOpenAICompatibleConfig(config: {
  baseURL: string;
  apiKey: string;
  allowedHosts: readonly string[];
  requestTimeoutMs?: number;
}): string[] {
  const issues: string[] = [];

  let url: URL | undefined;
  try {
    url = new URL(config.baseURL);
  } catch {
    issues.push("baseURL must be a valid URL");
  }

  if (url) {
    if (url.protocol !== "https:") issues.push("baseURL must use https");
    if (url.username || url.password) {
      issues.push("baseURL must not contain embedded credentials");
    }
    if (url.hash) issues.push("baseURL must not contain a fragment");

    const allowed = config.allowedHosts.map(normalizeHostname).filter(Boolean);
    if (allowed.length === 0) {
      issues.push("allowedHosts must not be empty");
    } else if (!allowed.includes(normalizeHostname(url.hostname))) {
      issues.push("baseURL host is not on the allowlist");
    }
  }

  if (!config.apiKey.trim()) issues.push("apiKey is required");

  if (
    config.requestTimeoutMs !== undefined &&
    (!Number.isFinite(config.requestTimeoutMs) || config.requestTimeoutMs <= 0)
  ) {
    issues.push("requestTimeoutMs must be a positive number");
  }

  return issues;
}

/**
 * Auth headers per provider. Gemini's newer `AQ.` auth keys are
 * rejected when sent only as `Authorization: Bearer` (401
 * ACCESS_TOKEN_TYPE_UNSUPPORTED / multiple-credentials 400 on the
 * OpenAI-compatible endpoint); Google accepts them via
 * `x-goog-api-key`, with a placeholder Bearer satisfying the
 * OpenAI-compatible layer's Authorization requirement. Classic
 * `AIza…` keys also work via `x-goog-api-key`. Other providers use
 * the standard Bearer header.
 */
export function providerAuthHeaders(baseURL: string, apiKey: string): Record<string, string> {
  let hostname = "";
  try {
    hostname = new URL(baseURL).hostname.toLowerCase();
  } catch {
    hostname = "";
  }
  if (hostname === "generativelanguage.googleapis.com") {
    return { Authorization: "Bearer not-used", "x-goog-api-key": apiKey };
  }
  return { Authorization: `Bearer ${apiKey}` };
}

function errorStatus(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  const record = error as Record<string, unknown>;
  for (const key of ["status", "statusCode"] as const) {
    const value = record[key];
    if (typeof value === "number") return value;
  }
  const response = record["response"];
  if (typeof response === "object" && response !== null) {
    const status = (response as Record<string, unknown>)["status"];
    if (typeof status === "number") return status;
  }
  return undefined;
}

function errorText(error: unknown): string {
  if (error instanceof Error) return error.message.toLowerCase();
  if (typeof error === "string") return error.toLowerCase();
  if (typeof error === "object" && error !== null) {
    const message = (error as Record<string, unknown>)["message"];
    if (typeof message === "string") return message.toLowerCase();
  }
  return "";
}

/**
 * Map arbitrary SDK/transport errors to safe normalized errors.
 * Upstream messages are never forwarded (they may contain secrets).
 */
export function normalizeProviderSdkError(error: unknown): NormalizedProviderError {
  const status = errorStatus(error);
  const text = errorText(error);
  const name = error instanceof Error ? error.name.toLowerCase() : "";

  if (name === "aborterror" || text.includes("aborted")) {
    return providerError("cancelled", "Request cancelled.");
  }
  if (
    status === 401 ||
    status === 403 ||
    text.includes("unauthorized") ||
    text.includes("invalid api key") ||
    text.includes("incorrect api key")
  ) {
    return providerError(
      "authentication_failed",
      "The provider rejected the configured credentials.",
      {
        status,
      },
    );
  }
  if (status === 429 || text.includes("rate limit") || text.includes("too many requests")) {
    const quota =
      text.includes("quota") ||
      text.includes("insufficient") ||
      text.includes("billing") ||
      text.includes("credit");
    return quota
      ? providerError("quota_exhausted", "The provider reports that quota is exhausted.", {
          status,
        })
      : providerError("rate_limited", "The provider rate limit was reached.", {
          retryable: true,
          status,
        });
  }
  if (
    text.includes("content policy") ||
    text.includes("content_filter") ||
    text.includes("safety") ||
    text.includes("moderation")
  ) {
    return providerError(
      "content_policy",
      "The provider rejected this request under its content policy.",
      {
        status,
      },
    );
  }
  if (status === 400 || text.includes("invalid request")) {
    return providerError("invalid_request", "The provider rejected the request as invalid.", {
      status,
    });
  }
  if (text.includes("timed out") || text.includes("timeout")) {
    return providerError("timeout", "The provider did not respond in time.", {
      retryable: true,
      status,
    });
  }
  if (status !== undefined && status >= 500) {
    return providerError("provider_unavailable", "The provider is temporarily unavailable.", {
      retryable: true,
      status,
    });
  }
  if (status !== undefined) {
    return providerError("provider_unavailable", "The provider returned an error.", { status });
  }
  return providerError("network_error", "Could not reach the provider.", { retryable: true });
}

function mapFinishReason(reason: string): "stop" | "length" | "content_filter" | "error" {
  switch (reason) {
    case "length":
      return "length";
    case "content-filter":
      return "content_filter";
    case "error":
      return "error";
    default:
      return "stop";
  }
}

/**
 * True for IP literals that must never be contacted by server-side
 * provider fetches (issue #32): private (RFC 1918), loopback,
 * link-local (incl. cloud metadata 169.254.169.254), unspecified,
 * CGNAT shared space, documentation, and multicast/reserved ranges,
 * IPv4 and IPv6 (including IPv4-mapped IPv6).
 */
export function isNonPublicIp(literal: string): boolean {
  const ip = normalizeHostname(literal);
  // Unwrap IPv4-mapped IPv6 (::ffff:a.b.c.d).
  const mapped = ip.startsWith("::ffff:") ? ip.slice("::ffff:".length) : ip;
  const family = isIP(mapped);
  if (family === 4) {
    const parts = mapped.split(".").map((p) => Number.parseInt(p, 10));
    const [a, b] = parts as [number, number];
    if (a === 10) return true; // private
    if (a === 127) return true; // loopback
    if (a === 0) return true; // unspecified / software
    if (a === 192 && b === 168) return true; // private
    if (a === 172 && b >= 16 && b <= 31) return true; // private
    if (a === 169 && b === 254) return true; // link-local (cloud metadata)
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT shared
    if (a === 192 && b === 0) return true; // 192.0.0.0/24 + 192.0.2.0/24 TEST-NET-1
    if (a === 198 && (b === 18 || b === 19)) return true; // benchmarking
    if (a === 198 && b === 51) return true; // TEST-NET-2
    if (a === 203 && b === 0) return true; // TEST-NET-3
    if (a >= 224) return true; // multicast + reserved (incl. 240/4, broadcast)
    return false;
  }
  if (family === 6) {
    if (ip === "::1" || ip === "::") return true; // loopback / unspecified
    if (ip.startsWith("fc") || ip.startsWith("fd")) return true; // unique-local fc00::/7
    if (
      ip.startsWith("fe8") ||
      ip.startsWith("fe9") ||
      ip.startsWith("fea") ||
      ip.startsWith("feb")
    ) {
      return true; // link-local fe80::/10
    }
    if (ip.startsWith("ff")) return true; // multicast
    if (ip.startsWith("2001:db8")) return true; // documentation
    // IPv4-mapped: judge the embedded IPv4.
    if (mapped !== ip) return isNonPublicIp(mapped);
    return false;
  }
  return true; // not an IP literal at all — caller decides; fail closed here
}

/** WHATWG URL hostnames keep brackets on IPv6 literals (issue #49). */
export function normalizeHostname(hostname: string): string {
  const host = hostname.trim().toLowerCase();
  return host.startsWith("[") && host.endsWith("]") ? host.slice(1, -1) : host;
}

type LookupFn = (
  hostname: string,
  options: { all: true },
) => Promise<Array<{ address: string; family: number }>>;

/**
 * Default production DNS check (issue #49): the hostname must resolve
 * and EVERY returned address must be public. Fails closed on lookup
 * errors or empty results. Note: fetch re-resolves, so a TTL-0
 * rebinding TOCTOU window remains; address pinning would need a
 * custom agent (documented residual risk in docs/SECURITY.md).
 */
export async function resolvePublicHostname(
  hostname: string,
  lookupFn: LookupFn = lookup as LookupFn,
): Promise<boolean> {
  const host = normalizeHostname(hostname);
  if (isIP(host) !== 0) return !isNonPublicIp(host);
  try {
    const addresses = await lookupFn(host, { all: true });
    return addresses.length > 0 && addresses.every((a) => !isNonPublicIp(a.address));
  } catch {
    return false;
  }
}

/**
 * Wrap a fetch implementation for provider calls (issue #32):
 * - every request URL must be https and on the operator allowlist;
 * - IP-literal hosts in non-public ranges are rejected outright;
 * - redirects are followed manually, one hop at a time, and every
 *   hop re-validates the same rules (a compromised/misbehaving
 *   upstream cannot bounce conversation context to internal hosts).
 *
 * `resolvePublic` overrides the DNS-resolution check (test seam);
 * when omitted here no DNS check runs, so production callers must
 * pass one — createOpenAICompatibleAdapter wires the real
 * dns.lookup-based resolvePublicHostname by default (issue #49).
 */
export function createSecureProviderFetch(options: {
  allowedHosts: readonly string[];
  fetchImpl?: typeof fetch;
  resolvePublic?: (hostname: string) => Promise<boolean>;
  maxRedirects?: number;
}): typeof fetch {
  const allowed = new Set(options.allowedHosts.map(normalizeHostname).filter(Boolean));
  const baseFetch = options.fetchImpl ?? fetch;
  const maxRedirects = options.maxRedirects ?? 3;

  async function assertUrlAllowed(rawUrl: string): Promise<URL> {
    let url: URL;
    try {
      url = new URL(rawUrl);
    } catch {
      throw new Error("Invalid provider URL");
    }
    if (url.protocol !== "https:") throw new Error("Provider URL must use https");
    // Port pinning (security review 2026-12-23): an allowlisted
    // host must not be reachable on arbitrary ports.
    if (url.port !== "" && url.port !== "443") {
      throw new Error("Provider URL must use port 443");
    }
    const host = normalizeHostname(url.hostname);
    if (!allowed.has(host)) throw new Error("Provider host is not on the allowlist");
    if (isIP(host) !== 0 && isNonPublicIp(host)) {
      throw new Error("Provider host resolves to a non-public address");
    }
    if (options.resolvePublic && isIP(host) === 0) {
      const isPublic = await options.resolvePublic(host).catch(() => false);
      if (!isPublic) throw new Error("Provider host resolves to a non-public address");
    }
    return url;
  }

  const secureFetch: typeof fetch = async (input, init) => {
    let currentInput: RequestInfo | URL = input;
    let currentInit: RequestInit | undefined = init;
    let currentUrl: string;

    if (typeof Request !== "undefined" && input instanceof Request) {
      currentUrl = input.url;
      currentInit = {
        method: input.method,
        headers: input.headers,
        body: input.body,
        signal: input.signal,
        ...(input.redirect !== "follow" ? { redirect: input.redirect } : {}),
      };
    } else {
      currentUrl = String(input);
    }

    for (let hop = 0; ; hop++) {
      const url = await assertUrlAllowed(currentUrl);
      const response = await baseFetch(url, { ...currentInit, redirect: "manual" });

      if (response.status < 300 || response.status >= 400) return response;
      const location = response.headers.get("location");
      if (!location) return response;
      if (hop >= maxRedirects) throw new Error("Too many redirects from provider");

      const nextUrl = new URL(location, url).toString();
      const next = await assertUrlAllowed(nextUrl);
      // Security review 2026-12-23 (supersedes #71 header
      // stripping): refuse cross-host redirects outright — a
      // 307/308 would replay the conversation body to the second
      // host even with credentials stripped.
      if (normalizeHostname(next.hostname) !== normalizeHostname(url.hostname)) {
        await response.body?.cancel().catch(() => undefined);
        throw new Error("Provider redirect to a different host refused");
      }
      await response.body?.cancel().catch(() => undefined);
      currentUrl = nextUrl;
      // Method/body: preserve only for 307/308 (replayable); other
      // redirects downgrade to a bodyless GET per fetch semantics.
      if (response.status !== 307 && response.status !== 308) {
        currentInit = { ...currentInit, method: "GET", body: undefined };
        delete (currentInit as { body?: RequestInit["body"] }).body;
      }
      currentInput = nextUrl;
      void currentInput;
    }
  };

  return secureFetch;
}

export function createOpenAICompatibleAdapter(config: OpenAICompatibleConfig): ProviderAdapter {
  const issues = validateOpenAICompatibleConfig(config);
  if (issues.length > 0) {
    throw new Error(`Invalid OpenAI-compatible configuration: ${issues.join("; ")}`);
  }

  const authHeaders = providerAuthHeaders(config.baseURL, config.apiKey);
  const provider = createOpenAICompatible({
    name: `orvyneloa-${config.slug ?? "openai-compatible"}`,
    baseURL: config.baseURL,
    // Gemini AQ. keys travel in x-goog-api-key; the SDK's Bearer
    // value is then a placeholder (see providerAuthHeaders).
    apiKey: authHeaders.Authorization.replace(/^Bearer /, ""),
    headers: authHeaders,
    includeUsage: true,
    // Issue #32: all provider traffic goes through the validating
    // fetch wrapper (allowlist + https + public-IP + guarded
    // redirects), including when a test fetchImpl is injected.
    fetch: createSecureProviderFetch({
      allowedHosts: config.allowedHosts,
      fetchImpl: config.fetchImpl,
      // Issue #49: production (no injected test fetch) always gets
      // the real DNS publicness check; tests injecting fetchImpl
      // must opt in via resolvePublicHost explicitly.
      resolvePublic:
        config.resolvePublicHost ?? (config.fetchImpl ? undefined : resolvePublicHostname),
    }),
  });

  return {
    slug: config.slug ?? "openai-compatible",
    displayName: config.displayName ?? "OpenAI-compatible (external)",
    async *streamChat(
      request: ProviderChatRequest,
      signal: AbortSignal,
    ): AsyncIterable<ProviderEvent> {
      if (signal.aborted) {
        yield { type: "error", error: providerError("cancelled", "Request cancelled.") };
        return;
      }

      try {
        const result = streamText({
          model: provider.chatModel(request.modelKey),
          messages: request.messages.map((m) => ({ role: m.role, content: m.content })),
          abortSignal: signal,
          maxRetries: 0,
          // Issue #22: total request timeout from env (AI SDK `timeout`).
          ...(config.requestTimeoutMs !== undefined ? { timeout: config.requestTimeoutMs } : {}),
          ...(request.maxOutputTokens !== undefined
            ? { maxOutputTokens: request.maxOutputTokens }
            : {}),
          ...(request.temperature !== undefined ? { temperature: request.temperature } : {}),
        });

        for await (const part of result.fullStream) {
          if (signal.aborted) {
            yield {
              type: "error",
              error: providerError("cancelled", "Request cancelled."),
            };
            return;
          }

          switch (part.type) {
            case "text-delta":
              yield { type: "delta", text: part.text };
              break;
            case "finish-step": {
              const usage = part.usage as {
                inputTokens?: number | undefined;
                outputTokens?: number | undefined;
              };
              yield {
                type: "usage",
                usage: {
                  inputTokensReported: usage.inputTokens ?? null,
                  outputTokensReported: usage.outputTokens ?? null,
                  inputTokensEstimated: null,
                  outputTokensEstimated: null,
                },
              };
              break;
            }
            case "finish":
              yield { type: "finish", reason: mapFinishReason(part.finishReason) };
              return;
            case "abort":
              yield {
                type: "error",
                error: providerError("cancelled", "Request cancelled."),
              };
              return;
            case "error":
              yield { type: "error", error: normalizeProviderSdkError(part.error) };
              return;
            default:
              break;
          }
        }
      } catch (error) {
        yield { type: "error", error: normalizeProviderSdkError(error) };
      }
    },
  };
}

/**
 * Smallest authenticated request for the admin panel Test button:
 * GET {baseURL}{testPath} with the key, through the same secure
 * fetch (allowlist/https/port/DNS/no cross-host redirect). Returns a
 * safe outcome only — never the key or upstream body.
 */
export async function testProviderConnection(config: {
  baseURL: string;
  apiKey: string;
  allowedHosts: readonly string[];
  testPath: string;
  fetchImpl?: typeof fetch;
  resolvePublicHost?: (hostname: string) => Promise<boolean>;
  timeoutMs?: number;
}): Promise<{ ok: boolean; status: number | null; message: string }> {
  const issues = validateOpenAICompatibleConfig(config);
  if (issues.length > 0) {
    return { ok: false, status: null, message: "Provider configuration is invalid." };
  }
  const secureFetch = createSecureProviderFetch({
    allowedHosts: config.allowedHosts,
    fetchImpl: config.fetchImpl,
    resolvePublic:
      config.resolvePublicHost ?? (config.fetchImpl ? undefined : resolvePublicHostname),
  });
  const base = config.baseURL.endsWith("/") ? config.baseURL : `${config.baseURL}/`;
  try {
    const response = await secureFetch(new URL(config.testPath, base).toString(), {
      method: "GET",
      headers: providerAuthHeaders(config.baseURL, config.apiKey),
      signal: AbortSignal.timeout(config.timeoutMs ?? 10_000),
    });
    await response.body?.cancel().catch(() => undefined);
    if (response.ok) return { ok: true, status: response.status, message: "Connection OK." };
    if (response.status === 401 || response.status === 403) {
      return { ok: false, status: response.status, message: "The provider rejected this API key." };
    }
    if (response.status === 429) {
      return { ok: false, status: 429, message: "Rate limited by the provider; key may still be valid." };
    }
    return { ok: false, status: response.status, message: "The provider returned an error." };
  } catch {
    return { ok: false, status: null, message: "Could not reach the provider." };
  }
}
