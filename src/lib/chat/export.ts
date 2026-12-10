/**
 * Conversation export formatting (MN-P05-006, ADR-014).
 * Pure functions with whitelisted fields only — no secrets, no
 * idempotency keys, no search vectors, no raw error messages.
 * Markdown = active branch (readable). JSON = complete message tree.
 */

export interface ExportConversation {
  id: string;
  title: string;
  selectedModelId: string | null;
  systemPrompt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ExportMessage {
  id: string;
  parentId: string | null;
  role: string;
  content: string;
  status: string;
  providerSlug: string | null;
  modelKey: string | null;
  errorCategory: string | null;
  createdAt: string;
}

export function slugifyTitle(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return slug || "conversation";
}

export function exportFilename(
  conversation: Pick<ExportConversation, "id" | "title">,
  format: "md" | "json",
): string {
  return `orvyneloa-${slugifyTitle(conversation.title)}-${conversation.id.slice(0, 8)}.${format}`;
}

function roleHeading(message: ExportMessage): string {
  if (message.role === "user") return "User";
  if (message.role === "assistant") {
    const attribution = [message.providerSlug, message.modelKey].filter(Boolean).join(" · ");
    return attribution ? `Assistant (${attribution})` : "Assistant";
  }
  return "System";
}

export function conversationToMarkdown(
  conversation: ExportConversation,
  activePath: readonly ExportMessage[],
  exportedAt: string,
): string {
  const lines: string[] = [
    `# ${conversation.title.replace(/\s+/g, " ").trim() || "Untitled conversation"}`,
    "",
    `- Conversation ID: ${conversation.id}`,
    `- Exported: ${exportedAt}`,
    `- Active branch messages: ${activePath.length}`,
  ];

  if (conversation.systemPrompt?.trim()) {
    lines.push("", "## Conversation system prompt", "", conversation.systemPrompt.trim());
  }

  lines.push("", "---", "");

  for (const message of activePath) {
    lines.push(`## ${roleHeading(message)}`, "");
    lines.push(message.content || "_(empty)_");
    if (message.status !== "completed") {
      lines.push("", `_(status: ${message.status})_`);
    }
    lines.push("");
  }

  return `${lines.join("\n").trimEnd()}\n`;
}

export function conversationToJson(
  conversation: ExportConversation,
  allMessages: readonly ExportMessage[],
  exportedAt: string,
): string {
  return JSON.stringify(
    {
      format: "orvyneloa.conversation",
      version: 1,
      exportedAt,
      conversation: {
        id: conversation.id,
        title: conversation.title,
        selectedModelId: conversation.selectedModelId,
        systemPrompt: conversation.systemPrompt,
        createdAt: conversation.createdAt,
        updatedAt: conversation.updatedAt,
      },
      messages: allMessages.map((m) => ({
        id: m.id,
        parentId: m.parentId,
        role: m.role,
        content: m.content,
        status: m.status,
        providerSlug: m.providerSlug,
        modelKey: m.modelKey,
        errorCategory: m.errorCategory,
        createdAt: m.createdAt,
      })),
    },
    null,
    2,
  );
}
