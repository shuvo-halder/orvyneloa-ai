import { hashPassword } from "better-auth/crypto";
import { eq } from "drizzle-orm";

import { account, user } from "@/lib/db/auth-schema";
import type { Db } from "@/lib/db/client";

/**
 * Single-administrator provisioning (MN-P02-002).
 *
 * Public sign-up is disabled in the Better Auth configuration, so the
 * administrator is created here directly against the generated auth
 * schema (ADR-007): one `user` row plus one `credential` account row
 * whose `accountId` is the user's id, per Better Auth's convention.
 * Password hashing is delegated to Better Auth's own `hashPassword`
 * (scrypt). The plaintext password is never logged or returned.
 */

export const ADMIN_PASSWORD_MIN_LENGTH = 12;

export interface AdminProvisioningInput {
  name: string;
  email: string;
  password: string;
}

export type ProvisionResult =
  { status: "created"; userId: string } | { status: "already-exists"; userId: string };

export function normalizeAdminEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Validate operator-supplied provisioning input.
 * Error messages never echo the password value.
 */
export function validateAdminInput(input: AdminProvisioningInput): AdminProvisioningInput {
  const name = input.name.trim();
  const email = normalizeAdminEmail(input.email);

  if (name.length === 0) {
    throw new Error("ADMIN_NAME must not be empty.");
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("ADMIN_EMAIL must be a valid email address.");
  }
  if (input.password.length < ADMIN_PASSWORD_MIN_LENGTH) {
    throw new Error(
      `ADMIN_PASSWORD must be at least ${ADMIN_PASSWORD_MIN_LENGTH} characters (matches the Better Auth password policy).`,
    );
  }

  return { name, email, password: input.password };
}

/**
 * Idempotently provision the single administrator.
 *
 * - No user with the email: creates user + credential account atomically.
 * - User + credential account exist: returns `already-exists` and
 *   changes nothing (safe to re-run, including in production).
 * - User exists without a credential account: throws, so an operator
 *   reviews the partial state instead of silently resetting a password.
 */
export async function provisionAdministrator(
  db: Db,
  rawInput: AdminProvisioningInput,
): Promise<ProvisionResult> {
  const input = validateAdminInput(rawInput);

  const [existingUser] = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.email, input.email))
    .limit(1);

  if (!existingUser) {
    // Single-user app with no role system: ANY existing account is
    // the administrator. Refuse to silently create a second
    // full-access account from a typo'd ADMIN_EMAIL (security
    // review 2026-12-23, issue #41 follow-up).
    const [anyUser] = await db.select({ id: user.id }).from(user).limit(1);
    if (anyUser) {
      throw new Error(
        "An administrator account already exists with a different email. " +
          "Provisioning will not create a second account; review manually.",
      );
    }
  }

  if (existingUser) {
    const [existingAccount] = await db
      .select({ id: account.id })
      .from(account)
      .where(eq(account.userId, existingUser.id))
      .limit(1);

    if (!existingAccount) {
      throw new Error(
        "A user with ADMIN_EMAIL exists but has no credential account. Review manually; provisioning will not silently reset its password.",
      );
    }

    return { status: "already-exists", userId: existingUser.id };
  }

  const passwordHash = await hashPassword(input.password);
  const now = new Date();
  const userId = crypto.randomUUID();
  const accountId = crypto.randomUUID();

  await db.transaction(async (tx) => {
    await tx.insert(user).values({
      id: userId,
      name: input.name,
      email: input.email,
      emailVerified: true,
      image: null,
      createdAt: now,
      updatedAt: now,
    });

    await tx.insert(account).values({
      id: accountId,
      userId,
      // Better Auth convention: credential accounts use the linked
      // user's stable id as accountId.
      accountId: userId,
      providerId: "credential",
      password: passwordHash,
      createdAt: now,
      updatedAt: now,
    });
  });

  return { status: "created", userId };
}
