/**
 * Provision the single ModelNest administrator.
 *
 * Usage (Node >= 20.9 with built-in env files, or tsx):
 *   pnpm admin:provision
 *
 * Reads ADMIN_NAME / ADMIN_EMAIL / ADMIN_PASSWORD from the environment
 * (see .env.example). Idempotent: re-running when the administrator
 * already exists changes nothing. Never prints the password.
 * Remove or rotate ADMIN_PASSWORD after provisioning.
 */
import { closeDb, getDb } from "@/lib/db/client";
import { provisionAdministrator } from "@/lib/auth/provision";

async function main(): Promise<void> {
  const name = process.env.ADMIN_NAME ?? "ModelNest Admin";
  const email = process.env.ADMIN_EMAIL ?? "";
  const password = process.env.ADMIN_PASSWORD ?? "";

  try {
    const result = await provisionAdministrator(getDb(), { name, email, password });

    if (result.status === "created") {
      console.log("Administrator created. Remove or rotate ADMIN_PASSWORD now.");
    } else {
      console.log("Administrator already exists; nothing was changed.");
    }
  } finally {
    await closeDb();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "provisioning failed";
  console.error(`Admin provisioning failed: ${message}`);
  process.exitCode = 1;
});
