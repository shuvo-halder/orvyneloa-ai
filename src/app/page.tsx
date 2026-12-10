import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { requireSessionUser } from "@/lib/auth/guards";

export default async function HomePage() {
  await requireSessionUser();

  return (
    <WorkspaceShell>
      <div className="mx-auto flex h-full w-full max-w-3xl flex-col items-start justify-center gap-3 px-4 py-8">
        <h2 className="text-2xl font-semibold tracking-tight">
          All your AI models. One workspace.
        </h2>
        <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
          Select a conversation from the sidebar, or start a new chat. This Phase 03 preview uses
          clearly labeled mock data stored in your browser.
        </p>
      </div>
    </WorkspaceShell>
  );
}
