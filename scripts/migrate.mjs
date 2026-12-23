#!/usr/bin/env node
/**
 * Production migration runner (issues #40/#43).
 *
 * Applies version-controlled Drizzle migrations from ./drizzle to
 * DATABASE_URL using only `pg` (traced into the standalone bundle;
 * drizzle-orm itself is bundled into server chunks and not
 * importable from the standalone output). Bookkeeping matches
 * drizzle-kit's exactly: schema/table drizzle.__drizzle_migrations,
 * hash = sha256(sql file), created_at = journal `when`, so
 * `pnpm db:migrate` and this runner interoperate. Forward-only;
 * each migration runs in its own transaction with its bookkeeping
 * row. Never drops data.
 *
 * Usage: DATABASE_URL=postgres://... node scripts/migrate.mjs
 */
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error("DATABASE_URL is required");
  process.exit(1);
}

const drizzleDir = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "drizzle",
);
const journal = JSON.parse(
  await readFile(path.join(drizzleDir, "meta", "_journal.json"), "utf8"),
);

const pool = new pg.Pool({ connectionString });
try {
  await pool.query("create schema if not exists drizzle");
  await pool.query(
    `create table if not exists drizzle.__drizzle_migrations (
       id serial primary key,
       hash text not null,
       created_at bigint
     )`,
  );
  const applied = new Set(
    (await pool.query("select hash from drizzle.__drizzle_migrations")).rows.map(
      (r) => r.hash,
    ),
  );

  let count = 0;
  for (const entry of journal.entries) {
    const sql = await readFile(path.join(drizzleDir, `${entry.tag}.sql`), "utf8");
    const hash = createHash("sha256").update(sql).digest("hex");
    if (applied.has(hash)) continue;
    const client = await pool.connect();
    try {
      await client.query("begin");
      // Drizzle statement breakpoints are SQL comments in the file;
      // pg executes the whole script as one multi-statement query.
      await client.query(sql.replaceAll("--> statement-breakpoint", ""));
      await client.query(
        "insert into drizzle.__drizzle_migrations (hash, created_at) values ($1, $2)",
        [hash, entry.when],
      );
      await client.query("commit");
      count += 1;
      console.log(`applied ${entry.tag}`);
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }
  }
  console.log(
    count === 0
      ? "migrations already up to date"
      : `migrations applied successfully (${count} new)`,
  );
} finally {
  await pool.end();
}
