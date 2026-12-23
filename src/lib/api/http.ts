import { NextResponse } from "next/server";
import { z } from "zod";

import { ResourceNotFoundError, getSessionUser } from "@/lib/auth/guards";
import type { SessionUser } from "@/lib/auth/auth";
import { getDb } from "@/lib/db/client";
import {
  OriginRejectedError,
  assertTrustedOrigin,
  trustedOriginsFromEnv,
} from "@/lib/security/origin";
import {
  consumeRateLimit,
  createDrizzleRateLimitStore,
  type RateLimitPolicy,
} from "@/lib/security/rate-limit";
import { parseServerEnv } from "@/lib/validation/env";

/**
 * Shared API helpers (MN-P02-006): stable error envelope, session
 * gating, JSON body limits, origin checks, and error mapping.
 * Error responses never include secrets, stack traces, SQL, or raw
 * upstream/provider payloads.
 */

export class HttpError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details?: unknown;

  constructor(code: string, message: string, status: number, details?: unknown) {
    super(message);
    this.name = "HttpError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

const NO_STORE = { "Cache-Control": "no-store" } as const;

export function errorResponse(
  code: string,
  message: string,
  status: number,
  details?: unknown,
): NextResponse {
  return NextResponse.json(
    {
      error: {
        code,
        message,
        requestId: crypto.randomUUID(),
        ...(details !== undefined ? { details } : {}),
      },
    },
    { status, headers: NO_STORE },
  );
}

export function jsonResponse(data: unknown, status = 200): NextResponse {
  return NextResponse.json(data, { status, headers: NO_STORE });
}

export async function requireApiUser(): Promise<SessionUser | null> {
  return getSessionUser();
}

export function assertRequestOrigin(request: Request): void {
  const allowed = trustedOriginsFromEnv(parseServerEnv(process.env));
  assertTrustedOrigin(request.headers.get("origin"), allowed);
}

/** True when the Content-Type header carries the JSON media type (issue #15). */
export function isJsonMediaType(contentType: string | null | undefined): boolean {
  if (!contentType) return false;
  return contentType.split(";")[0]?.trim().toLowerCase() === "application/json";
}


/** Read a request body, aborting as soon as maxBytes is exceeded. */
export async function readBodyWithCap(request: Request, maxBytes: number): Promise<string> {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined);
        throw new HttpError("PAYLOAD_TOO_LARGE", "Request body is too large.", 413);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(merged);
}

export async function readJsonBody(request: Request, maxBytes = 32_768): Promise<unknown> {
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > maxBytes) {
    throw new HttpError("PAYLOAD_TOO_LARGE", "Request body is too large.", 413);
  }

  // Issue #59: stream-read with a hard byte cap. request.text()
  // would buffer a multi-GB chunked body fully before the limit
  // could apply (Content-Length is absent/lying for chunked).
  const text = await readBodyWithCap(request, maxBytes);
  if (!text.trim()) return {};

  // Issue #15: a non-empty JSON body must declare the JSON media
  // type, so header-less/simple requests (e.g. text/plain CSRF
  // probes) cannot smuggle a body past the origin layer. Empty
  // bodies stay tolerated for bodyless POSTs.
  if (!isJsonMediaType(request.headers.get("content-type"))) {
    throw new HttpError("UNSUPPORTED_MEDIA_TYPE", "Request body must be application/json.", 415);
  }

  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new HttpError("VALIDATION_ERROR", "Request body must be valid JSON.", 400);
  }
}

const API_RATE_LIMIT: RateLimitPolicy = { bucket: "api", limit: 120, windowSeconds: 60 };

export async function enforceApiRateLimit(userId: string): Promise<void> {
  const result = await consumeRateLimit(
    createDrizzleRateLimitStore(getDb()),
    API_RATE_LIMIT,
    userId,
  );

  if (!result.allowed) {
    throw new HttpError("RATE_LIMITED", "Too many requests. Please slow down.", 429);
  }
}

export function handleApiError(error: unknown): NextResponse {
  if (error instanceof HttpError) {
    return errorResponse(error.code, error.message, error.status, error.details);
  }
  if (error instanceof ResourceNotFoundError) {
    return errorResponse("NOT_FOUND", "Resource not found.", 404);
  }
  if (error instanceof OriginRejectedError) {
    return errorResponse("ORIGIN_REJECTED", "Request origin is not trusted.", 403);
  }
  if (error instanceof z.ZodError) {
    return errorResponse("VALIDATION_ERROR", "Invalid request.", 400, {
      issues: error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    });
  }
  if (error instanceof Error && error.name === "ActiveStreamConflictError") {
    return errorResponse("STREAM_ACTIVE", error.message, 409);
  }
  if (error instanceof Error && error.name === "ConversationValidationError") {
    return errorResponse("VALIDATION_ERROR", error.message, 422);
  }

  // Log only the error name server-side; never leak internals to clients.
  console.error("API error", error instanceof Error ? error.name : "unknown");
  return errorResponse("INTERNAL_ERROR", "Something went wrong.", 500);
}
