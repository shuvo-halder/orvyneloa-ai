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

export async function GET() {
  const databaseOk = await checkDatabaseReadiness();

  return Response.json(
    {
      status: databaseOk ? "ok" : "error",
      database: databaseOk ? "ok" : "error",
      version: packageJson.version,
    },
    { status: databaseOk ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
