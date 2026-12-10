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
  __modelnestPool?: Pool;
  __modelnestDb?: Db;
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

export function getDb(): Db {
  if (globalForDb.__modelnestDb) {
    return globalForDb.__modelnestDb;
  }

  // Note: a missing DATABASE_URL must not throw at import time — route
  // handlers and `next build` import this module before environment is
  // necessarily present. Queries will fail safely until it is configured;
  // server entrypoints validate the full environment via getServerEnv().
  const connectionString = process.env.DATABASE_URL ?? "";
  const pool = createPool(connectionString);
  const db = drizzle(pool, { schema });

  if (process.env.NODE_ENV !== "production") {
    globalForDb.__modelnestPool = pool;
    globalForDb.__modelnestDb = db;
  }

  return db;
}

/**
 * Lightweight readiness probe used by /api/health later.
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
  const pool = globalForDb.__modelnestPool;
  globalForDb.__modelnestPool = undefined;
  globalForDb.__modelnestDb = undefined;
  if (pool) {
    await pool.end().catch(() => undefined);
  }
}
