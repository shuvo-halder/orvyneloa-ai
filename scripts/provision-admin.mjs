#!/usr/bin/env node
/**
 * Production admin provisioning without devDependencies (issue #43).
 *
 * Same contract as scripts/provision-admin.ts (which needs tsx):
 * idempotent, Better Auth scrypt hashing, never prints the password.
 * Runs inside the standalone bundle (only pg + node:crypto).
 *
 * Usage: DATABASE_URL=... ADMIN_EMAIL=... ADMIN_NAME=... \
 *        ADMIN_PASSWORD=... node scripts/provision-admin.mjs
 */
import { randomBytes, scrypt } from "node:crypto";
import pg from "pg";

// Better Auth scrypt parameters (@better-auth/utils password.node):
// N=16384, r=16, p=1, dkLen=64, salt = 16 random bytes hex,
// stored as "<saltHex>:<keyHex>". Replicated with node:crypto
// because better-auth is bundled into server chunks and not
// importable from the standalone output. If Better Auth changes
// its parameters, update here and in src/lib/auth/provision.ts
// tests will catch a mismatch via login verification.
async function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const key = await new Promise((resolve, reject) => {
    scrypt(
      password.normalize("NFKC"),
      salt,
      64,
      { N: 16384, r: 16, p: 1, maxmem: 128 * 16384 * 16 * 2 },
      (err, derived) => (err ? reject(err) : resolve(derived)),
    );
  });
  return `${salt}:${key.toString("hex")}`;
}

const email = (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
const name = (process.env.ADMIN_NAME ?? "Orvyneloa Admin").trim();
const password = process.env.ADMIN_PASSWORD ?? "";

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  throw new Error("ADMIN_EMAIL must be a valid email address");
}
if (password.length < 12) {
  throw new Error("ADMIN_PASSWORD must be at least 12 characters");
}

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
try {
  const existing = await pool.query('select id from "user" where email = $1', [email]);
  if (existing.rows.length === 0) {
    const any = await pool.query('select id from "user" limit 1');
    if (any.rows.length > 0) {
      throw new Error(
        "An administrator account already exists with a different email. " +
          "Provisioning will not create a second account; review manually.",
      );
    }
  }
  if (existing.rows.length > 0) {
    const account = await pool.query("select id from account where user_id = $1", [
      existing.rows[0].id,
    ]);
    if (account.rows.length === 0) {
      throw new Error(
        "A user with ADMIN_EMAIL exists but has no credential account. Review manually.",
      );
    }
    console.log("Administrator already exists; nothing was changed.");
  } else {
    const userId = crypto.randomUUID();
    const accountId = crypto.randomUUID();
    const now = new Date();
    const passwordHash = await hashPassword(password);
    const client = await pool.connect();
    try {
      await client.query("begin");
      await client.query(
        'insert into "user" (id, name, email, email_verified, image, created_at, updated_at) values ($1,$2,$3,true,null,$4,$4)',
        [userId, name, email, now],
      );
      await client.query(
        "insert into account (id, user_id, account_id, provider_id, password, created_at, updated_at) values ($1,$2,$3,'credential',$4,$5,$5)",
        [accountId, userId, userId, passwordHash, now],
      );
      await client.query("commit");
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }
    console.log("Administrator created. Remove or rotate ADMIN_PASSWORD now.");
  }
} finally {
  await pool.end();
}
