import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import * as appSchema from "./schema";
import * as authSchema from "./auth-schema";

const schema = { ...appSchema, ...authSchema };

/**
 * PostgreSQL connection module (server-side only).
 *
 * The pool is created lazily on first use so importing this module never
 * opens a connection (important for builds, tests, and client bundles).
 * In development the pool is cached on `globalThis` to survive HMR.
 */

export type Db = NodePgDatabase<typeof schema>;

interface DbGlobal {
  __orvyneloaPool?: Pool;
  __orvyneloaDb?: Db;
}

const globalForDb = globalThis as unknown as DbGlobal;

function createPool(connectionString: string): Pool {
  return new Pool({
    connectionString,
    max: 10,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 30000,
    query_timeout: 15000,
  });
}

let cachedDb: Db | undefined;
let cachedPool: Pool | undefined;

export function getDb(): Db {
  // Single shared pool for the process lifetime (issue #8): caching is
  // unconditional — production must never create a fresh Pool per call.
  // `globalThis` additionally survives dev HMR module reloads.
  const existing = cachedDb ?? globalForDb.__orvyneloaDb;
  if (existing) {
    cachedDb = existing;
    cachedPool = globalForDb.__orvyneloaPool;
    return existing;
  }

  // Note: a missing DATABASE_URL must not throw at import time — route
  // handlers and `next build` import this module before environment is
  // necessarily present. Queries will fail safely until it is configured;
  // server entrypoints validate the full environment via getServerEnv().
  const connectionString = process.env.DATABASE_URL ?? "";
  const pool = createPool(connectionString);
  const db = drizzle(pool, { schema });

  cachedDb = db;
  cachedPool = pool;
  globalForDb.__orvyneloaPool = pool;
  globalForDb.__orvyneloaDb = db;

  return db;
}

/**
 * Lightweight readiness probe (used by integration tests; the
 * /api/health route probes the shared pool with its own timeout).
 * Returns false instead of throwing when the database is unreachable.
 * Never logs the connection string.
 */
export async function checkDatabaseConnection(
  connectionString: string | undefined = process.env.DATABASE_URL,
): Promise<boolean> {
  if (!connectionString) {
    return false;
  }

  const pool = createPool(connectionString);
  try {
    await pool.query("select 1");
    return true;
  } catch {
    return false;
  } finally {
    await pool.end().catch(() => undefined);
  }
}

export async function closeDb(): Promise<void> {
  const pool = cachedPool ?? globalForDb.__orvyneloaPool;
  cachedDb = undefined;
  cachedPool = undefined;
  globalForDb.__orvyneloaPool = undefined;
  globalForDb.__orvyneloaDb = undefined;
  if (pool) {
    await pool.end().catch(() => undefined);
  }
}
