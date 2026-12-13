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
    <WorkspaceShell activeConversationId={conversationId} headerTitle="ModelNest chat">
      <ChatWorkspace conversationId={conversationId} />
    </WorkspaceShell>
  );
}
