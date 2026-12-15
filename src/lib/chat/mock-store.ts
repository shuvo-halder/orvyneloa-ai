export interface MockMessage {
  id: string;
  parentId: string | null;
  role: "user" | "assistant" | "system";
  content: string;
  status: "pending" | "streaming" | "completed" | "interrupted" | "failed" | "cancelled";
  providerSlug: string | null;
  modelKey: string | null;
  createdAt: number;
}

export interface MockConversation {
  id: string;
  title: string;
  selectedModelId: string | null;
  systemPrompt: string | null;
  activeLeafId?: string | null;
  isPinned: boolean;
  archivedAt: number | null;
  createdAt: number;
  updatedAt: number;
  lastMessageAt: number | null;
  messages: MockMessage[];
}

export interface MockState {
  version: 1;
  conversations: MockConversation[];
}

export const MOCK_STORAGE_KEY = "modelnest.mock.v1";

export const MOCK_MODELS = [
  {
    id: "mock-fast",
    providerSlug: "mock",
    modelKey: "mock-fast",
    label: "Mock Fast (free · verified)",
  },
  {
    id: "mock-deep",
    providerSlug: "mock",
    modelKey: "mock-deep",
    label: "Mock Deep (free · verified)",
  },
] as const;

function daysAgo(now: number, days: number): number {
  return now - days * 24 * 60 * 60 * 1000;
}

export function createSeedState(now: number = Date.now()): MockState {
  const welcomeId = "mock-welcome";
  const codeId = "mock-code";

  return {
    version: 1,
    conversations: [
      {
        id: welcomeId,
        title: "Welcome to ModelNest",
        selectedModelId: "mock-fast",
        systemPrompt: null,
        activeLeafId: `${welcomeId}-m2`,
        isPinned: true,
        archivedAt: null,
        createdAt: daysAgo(now, 2),
        updatedAt: daysAgo(now, 2),
        lastMessageAt: daysAgo(now, 2),
        messages: [
          {
            id: `${welcomeId}-m1`,
            parentId: null,
            role: "user",
            content: "What can ModelNest do?",
            status: "completed",
            providerSlug: null,
            modelKey: null,
            createdAt: daysAgo(now, 2),
          },
          {
            id: `${welcomeId}-m2`,
            parentId: `${welcomeId}-m1`,
            role: "assistant",
            content:
              "This is **mock data** for development preview. In the full version your conversations are stored in your own PostgreSQL database and responses stream from the provider you select.",
            status: "completed",
            providerSlug: "mock",
            modelKey: "mock-fast",
            createdAt: daysAgo(now, 2) + 1000,
          },
        ],
      },
      {
        id: codeId,
        title: "Example code block",
        selectedModelId: "mock-deep",
        systemPrompt: null,
        activeLeafId: `${codeId}-m2`,
        isPinned: false,
        archivedAt: null,
        createdAt: daysAgo(now, 9),
        updatedAt: daysAgo(now, 9),
        lastMessageAt: daysAgo(now, 9),
        messages: [
          {
            id: `${codeId}-m1`,
            parentId: null,
            role: "user",
            content: "Show me a tiny TypeScript example.",
            status: "completed",
            providerSlug: null,
            modelKey: null,
            createdAt: daysAgo(now, 9),
          },
          {
            id: `${codeId}-m2`,
            parentId: `${codeId}-m1`,
            role: "assistant",
            content: '```ts\nconst greeting: string = "hello";\nconsole.log(greeting);\n```',
            status: "completed",
            providerSlug: "mock",
            modelKey: "mock-deep",
            createdAt: daysAgo(now, 9) + 1000,
          },
        ],
      },
    ],
  };
}

export function parseMockState(raw: string | null): MockState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as MockState;
    if (parsed?.version !== 1 || !Array.isArray(parsed.conversations)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function serializeMockState(state: MockState): string {
  return JSON.stringify(state);
}

export function deriveTitleFromMessage(content: string): string {
  const singleLine = content.trim().replace(/\s+/g, " ");
  if (!singleLine) return "New chat";
  return singleLine.length > 60 ? `${singleLine.slice(0, 60).trimEnd()}…` : singleLine;
}

export function createMockConversation(
  state: MockState,
  input: { title?: string; modelId?: string | null } = {},
  now: number = Date.now(),
): { state: MockState; conversation: MockConversation } {
  const conversation: MockConversation = {
    id: `mock-${crypto.randomUUID()}`,
    title: input.title?.trim() ? input.title.trim() : "New chat",
    selectedModelId: input.modelId ?? "mock-fast",
    systemPrompt: null,
    activeLeafId: null,
    isPinned: false,
    archivedAt: null,
    createdAt: now,
    updatedAt: now,
    lastMessageAt: null,
    messages: [],
  };

  return {
    state: { ...state, conversations: [conversation, ...state.conversations] },
    conversation,
  };
}

function mapConversation(
  state: MockState,
  id: string,
  update: (conversation: MockConversation) => MockConversation,
): MockState {
  return {
    ...state,
    conversations: state.conversations.map((conversation) =>
      conversation.id === id ? update(conversation) : conversation,
    ),
  };
}

export function renameMockConversation(state: MockState, id: string, title: string): MockState {
  return mapConversation(state, id, (conversation) => ({
    ...conversation,
    title,
    updatedAt: Date.now(),
  }));
}

export function setMockConversationPinned(
  state: MockState,
  id: string,
  isPinned: boolean,
): MockState {
  return mapConversation(state, id, (conversation) => ({
    ...conversation,
    isPinned,
    updatedAt: Date.now(),
  }));
}

export function setMockConversationArchived(
  state: MockState,
  id: string,
  archived: boolean,
): MockState {
  const now = Date.now();
  return mapConversation(state, id, (conversation) => ({
    ...conversation,
    archivedAt: archived ? now : null,
    updatedAt: now,
  }));
}

export function deleteMockConversation(state: MockState, id: string): MockState {
  return {
    ...state,
    conversations: state.conversations.filter((conversation) => conversation.id !== id),
  };
}

export function appendMockMessage(
  state: MockState,
  conversationId: string,
  message: Omit<MockMessage, "id" | "createdAt"> & { id?: string },
): { state: MockState; message: MockMessage } {
  const full: MockMessage = {
    ...message,
    id: message.id ?? `m-${crypto.randomUUID()}`,
    createdAt: Date.now(),
  };

  const next = mapConversation(state, conversationId, (conversation) => ({
    ...conversation,
    title:
      conversation.messages.length === 0 && full.role === "user"
        ? deriveTitleFromMessage(full.content)
        : conversation.title,
    activeLeafId: full.id,
    messages: [...conversation.messages, full],
    updatedAt: full.createdAt,
    lastMessageAt: full.createdAt,
  }));

  return { state: next, message: full };
}

/**
 * Mark any persisted `streaming` messages in one conversation as
 * `interrupted` (issue #29). A streaming status found on mount can
 * only be stale — the interval that fed it died with the previous
 * mount/session — so it must never stay "Generating…" forever or
 * become the next message's parent.
 */
export function reconcileMockStreamingMessages(
  state: MockState,
  conversationId: string,
): MockState {
  return mapConversation(state, conversationId, (conversation) => {
    if (!conversation.messages.some((m) => m.status === "streaming")) return conversation;
    return {
      ...conversation,
      messages: conversation.messages.map((m) =>
        m.status === "streaming" ? { ...m, status: "interrupted" as const } : m,
      ),
      updatedAt: Date.now(),
    };
  });
}

export function updateMockMessage(
  state: MockState,
  conversationId: string,
  messageId: string,
  patch: Partial<MockMessage>,
): MockState {
  return mapConversation(state, conversationId, (conversation) => ({
    ...conversation,
    messages: conversation.messages.map((message) =>
      message.id === messageId ? { ...message, ...patch } : message,
    ),
    updatedAt: Date.now(),
  }));
}

export function setMockActiveLeaf(
  state: MockState,
  conversationId: string,
  leafId: string | null,
): MockState {
  return mapConversation(state, conversationId, (conversation) => ({
    ...conversation,
    activeLeafId: leafId,
    updatedAt: Date.now(),
  }));
}
