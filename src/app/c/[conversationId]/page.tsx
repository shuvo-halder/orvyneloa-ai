import { ChatWorkspace } from "@/components/chat/chat-workspace";
import { WorkspaceShell } from "@/components/layout/workspace-shell";

export default async function ChatPage({
  params,
}: {
  params: Promise<{ conversationId: string }>;
}) {
  const { conversationId } = await params;

  return (
    <WorkspaceShell activeConversationId={conversationId} headerTitle="ModelNest chat">
      <ChatWorkspace conversationId={conversationId} />
    </WorkspaceShell>
  );
}
