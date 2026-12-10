import { SignOutButton } from "@/components/auth/sign-out-button";
import { requireSessionUser } from "@/lib/auth/guards";
import { Button } from "@/components/ui/button";

export default async function HomePage() {
  // Server-side authoritative check (ADR-008); the proxy cookie check
  // in src/proxy.ts is only an optimistic redirect.
  await requireSessionUser();
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col items-start justify-center gap-4 px-6">
      <h1 className="text-3xl font-semibold tracking-tight">ModelNest</h1>
      <p className="text-muted-foreground">All your AI models. One workspace.</p>
      <p className="text-sm text-muted-foreground">
        Phase 01 foundation scaffold. Chat features are not implemented yet.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Button disabled aria-disabled="true">
          New chat (coming in Phase 03)
        </Button>
        <SignOutButton />
      </div>
    </main>
  );
}
