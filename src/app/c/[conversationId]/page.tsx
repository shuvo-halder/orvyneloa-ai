import { ChatWorkspace } from "@/components/chat/chat-workspace";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { requireSessionUser } from "@/lib/auth/guards";

export default async function ChatPage({
  params,
}: {
  params: Promise<{ conversationId: string }>;
}) {
  // Server-side authoritative check (ADR-008, issue #13); the proxy
  // cookie check is only an optimistic redirect.
  await requireSessionUser();
  const { conversationId } = await params;

  return (
    <WorkspaceShell activeConversationId={conversationId} headerTitle="Orvyneloa chat">
      {/* Issue #53: key forces a fresh workspace per conversation —
          no state/stream leak when navigating /c/A -> /c/B. */}
      <ChatWorkspace key={conversationId} conversationId={conversationId} />
    </WorkspaceShell>
  );
}
