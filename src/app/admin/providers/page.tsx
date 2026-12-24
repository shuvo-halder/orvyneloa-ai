import Link from "next/link";

import { ProviderKeysPanel } from "@/components/admin/provider-keys-panel";
import { requireAdminUser } from "@/lib/auth/guards";

/**
 * Admin panel: provider API keys (2026-12-24). Server-side admin
 * guard — anonymous redirects to /login, non-admin gets 404.
 */
export default async function AdminProvidersPage() {
  await requireAdminUser();
  return (
    <div>
      <div className="mx-auto w-full max-w-3xl px-4 pt-6">
        <Link href="/" className="text-sm text-primary underline-offset-4 hover:underline">
          ← Back to chat
        </Link>
      </div>
      <ProviderKeysPanel />
    </div>
  );
}
