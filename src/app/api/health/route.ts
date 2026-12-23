import { sql } from "drizzle-orm";

import { getDb } from "@/lib/db/client";
import packageJson from "../../../../package.json";

/**
 * GET /api/health (docs/API.md §12; issue #35).
 *
 * Unauthenticated readiness probe for Docker/Nginx health checks:
 * 200 with `{status:"ok", database:"ok", version}` when the shared
 * database pool answers `select 1` within the timeout, otherwise
 * 503 with the same minimal shape marked error. Never exposes
 * secrets, environment values, schema details, or stack traces.
 */
export const dynamic = "force-dynamic";

export const HEALTH_DB_TIMEOUT_MS = 2_000;

/** Race a `select 1` on the shared pool against a short timeout. */
export async function checkDatabaseReadiness(
  timeoutMs: number = HEALTH_DB_TIMEOUT_MS,
): Promise<boolean> {
  if (!process.env.DATABASE_URL) return false;

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      getDb().execute(sql`select 1`),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("health db timeout")), timeoutMs);
      }),
    ]);
    return true;
  } catch {
    return false;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

// 2s in-process cache: unauthenticated probe must not translate
// 1:1 into DB pool pressure (security review 2026-12-23).
let cached: { at: number; ok: boolean } | null = null;

/** Test seam: clear the success cache between cases. */
export function resetHealthCache(): void {
  cached = null;
}

export async function GET() {
  const now = Date.now();
  // Only successes are cached so recovery is detected immediately.
  if (cached?.ok && now - cached.at <= 2_000) {
    return Response.json(
      { status: "ok", database: "ok", version: packageJson.version },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  }
  const databaseOk = await checkDatabaseReadiness();
  cached = { at: now, ok: databaseOk };

  return Response.json(
    {
      status: databaseOk ? "ok" : "error",
      database: databaseOk ? "ok" : "error",
      version: packageJson.version,
    },
    { status: databaseOk ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
