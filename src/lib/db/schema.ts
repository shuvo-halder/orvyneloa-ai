import { relations, sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  check,
  customType,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { user } from "./auth-schema";

/**
 * Application schema (docs/DATABASE.md).
 *
 * Foundation tables (MN-P01-007) plus auth-dependent tables added in
 * Phase 02 against the generated Better Auth schema (MN-P02-001),
 * whose `user.id` is a UUID.
 */

export const providerAdapterKindEnum = pgEnum("provider_adapter_kind", [
  "mock",
  "openai_compatible",
]);

export const pricingStatusEnum = pgEnum("pricing_status", [
  "verified_free",
  "verified_paid",
  "unknown",
]);

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

export const aiProviders = pgTable("ai_providers", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  displayName: text("display_name").notNull(),
  adapterKind: providerAdapterKindEnum("adapter_kind").notNull(),
  isEnabled: boolean("is_enabled").notNull().default(false),
  requiresConsent: boolean("requires_consent").notNull().default(true),
  capabilities: jsonb("capabilities").$type<Record<string, unknown>>().notNull().default({}),
  notes: text("notes"),
  ...timestamps,
});

export const aiModels = pgTable(
  "ai_models",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    providerId: uuid("provider_id")
      .notNull()
      .references(() => aiProviders.id, { onDelete: "cascade" }),
    modelKey: text("model_key").notNull(),
    displayName: text("display_name").notNull(),
    contextWindow: integer("context_window").notNull(),
    maxOutputTokens: integer("max_output_tokens"),
    capabilities: jsonb("capabilities").$type<string[]>().notNull().default([]),
    isEnabled: boolean("is_enabled").notNull().default(false),
    freeEligible: boolean("free_eligible").notNull().default(false),
    pricingStatus: pricingStatusEnum("pricing_status").notNull().default("unknown"),
    inputPricePerMillion: numeric("input_price_per_million", {
      precision: 20,
      scale: 8,
    }),
    outputPricePerMillion: numeric("output_price_per_million", {
      precision: 20,
      scale: 8,
    }),
    currency: text("currency"),
    pricingSourceUrl: text("pricing_source_url"),
    pricingVerifiedAt: timestamp("pricing_verified_at", { withTimezone: true }),
    pricingNotes: text("pricing_notes"),
    ...timestamps,
  },
  (table) => [
    unique("ai_models_provider_model_unique").on(table.providerId, table.modelKey),
    check("ai_models_context_window_positive", sql`${table.contextWindow} > 0`),
    check(
      "ai_models_max_output_positive",
      sql`${table.maxOutputTokens} is null or ${table.maxOutputTokens} > 0`,
    ),
  ],
);

export const rateLimits = pgTable(
  "rate_limits",
  {
    key: text("key").primaryKey(),
    windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
    count: integer("count").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [index("rate_limits_expires_at_idx").on(table.expiresAt)],
);

/**
 * Provider API keys added in the admin panel (2026-12-24).
 * AES-256-GCM ciphertext only; the master key lives in the server
 * environment (PROVIDER_CREDENTIALS_MASTER_KEY), never in the DB.
 * `keyLast4` is the only key-derived value ever shown in the UI.
 */
export const providerCredentials = pgTable("provider_credentials", {
  providerId: uuid("provider_id")
    .primaryKey()
    .references(() => aiProviders.id, { onDelete: "cascade" }),
  ciphertext: text("ciphertext").notNull(),
  iv: text("iv").notNull(),
  authTag: text("auth_tag").notNull(),
  keyLast4: text("key_last4").notNull(),
  createdByUserId: uuid("created_by_user_id").references(() => user.id, {
    onDelete: "set null",
  }),
  ...timestamps,
});

/** Admin actions audit trail (never contains key material). */
export const adminAuditLogs = pgTable(
  "admin_audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").references(() => user.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    providerSlug: text("provider_slug"),
    detail: text("detail"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("admin_audit_logs_created_idx").on(table.createdAt)],
);

export const aiProvidersRelations = relations(aiProviders, ({ many }) => ({
  models: many(aiModels),
}));

export const aiModelsRelations = relations(aiModels, ({ one }) => ({
  provider: one(aiProviders, {
    fields: [aiModels.providerId],
    references: [aiProviders.id],
  }),
}));

/**
 * Conversations (MN-P02-006). `activeLeafMessageId` is added with the
 * messages table in MN-P02-007 to avoid a forward FK reference.
 */
export const conversations = pgTable(
  "conversations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    selectedModelId: uuid("selected_model_id").references(() => aiModels.id, {
      onDelete: "set null",
    }),
    systemPrompt: text("system_prompt"),
    activeLeafMessageId: uuid("active_leaf_message_id").references((): AnyPgColumn => messages.id, {
      onDelete: "set null",
    }),
    isPinned: boolean("is_pinned").notNull().default(false),
    pinnedAt: timestamp("pinned_at", { withTimezone: true }),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    lastMessageAt: timestamp("last_message_at", { withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    index("conversations_user_archived_updated_idx").on(
      table.userId,
      table.archivedAt,
      table.updatedAt,
    ),
    index("conversations_user_pinned_idx").on(table.userId, table.isPinned, table.updatedAt),
    index("conversations_selected_model_idx").on(table.selectedModelId),
  ],
);

export const conversationsRelations = relations(conversations, ({ one }) => ({
  owner: one(user, {
    fields: [conversations.userId],
    references: [user.id],
  }),
  selectedModel: one(aiModels, {
    fields: [conversations.selectedModelId],
    references: [aiModels.id],
  }),
}));

export const messageRoleEnum = pgEnum("message_role", ["user", "assistant", "system"]);

export const messageStatusEnum = pgEnum("message_status", [
  "pending",
  "streaming",
  "completed",
  "interrupted",
  "failed",
  "cancelled",
]);

const tsvector = customType<{ data: string }>({ dataType: () => "tsvector" });

/**
 * Messages (MN-P02-007): self-referencing tree for branching (ADR-006),
 * explicit lifecycle status, provider/model attribution snapshots,
 * idempotency, and a generated full-text search vector (`simple`
 * configuration for mixed Bengali/English/code content, ADR-012).
 */
export const messages = pgTable(
  "messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    parentMessageId: uuid("parent_message_id").references((): AnyPgColumn => messages.id, {
      onDelete: "cascade",
    }),
    role: messageRoleEnum("role").notNull(),
    content: text("content").notNull().default(""),
    status: messageStatusEnum("status").notNull().default("pending"),
    providerId: uuid("provider_id").references(() => aiProviders.id, {
      onDelete: "set null",
    }),
    modelId: uuid("model_id").references(() => aiModels.id, { onDelete: "set null" }),
    providerSlug: text("provider_slug"),
    modelKey: text("model_key"),
    inputTokensReported: integer("input_tokens_reported"),
    outputTokensReported: integer("output_tokens_reported"),
    inputTokensEstimated: integer("input_tokens_estimated"),
    outputTokensEstimated: integer("output_tokens_estimated"),
    idempotencyKey: text("idempotency_key"),
    errorCategory: text("error_category"),
    errorMessage: text("error_message"),
    searchVector: tsvector("search_vector").generatedAlwaysAs(
      sql`to_tsvector('simple', coalesce(content, ''))`,
    ),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    index("messages_conversation_created_idx").on(table.conversationId, table.createdAt, table.id),
    index("messages_parent_idx").on(table.parentMessageId),
    uniqueIndex("messages_conversation_idempotency_unique")
      .on(table.conversationId, table.idempotencyKey)
      .where(sql`${table.idempotencyKey} is not null`),
    index("messages_active_status_idx")
      .on(table.status)
      .where(sql`${table.status} in ('pending', 'streaming')`),
    // Issue #50: DB-level single-active-stream invariant — at most
    // one pending/streaming assistant per conversation, enforced
    // atomically instead of check-then-act in the orchestrator.
    uniqueIndex("messages_one_active_assistant_per_conversation")
      .on(table.conversationId)
      .where(sql`${table.role} = 'assistant' and ${table.status} in ('pending', 'streaming')`),
    index("messages_search_vector_gin_idx").using("gin", table.searchVector),
    check(
      "messages_user_content_nonempty",
      sql`${table.role} <> 'user' or length(btrim(${table.content})) > 0`,
    ),
    check(
      "messages_not_own_parent",
      sql`${table.parentMessageId} is null or ${table.parentMessageId} <> ${table.id}`,
    ),
    check(
      "messages_token_counts_nonnegative",
      sql`${table.inputTokensReported} is null or ${table.inputTokensReported} >= 0`,
    ),
  ],
);

export const themeEnum = pgEnum("theme", ["system", "light", "dark"]);

/** Optional summaries of older active-branch segments (MN-P05-003). */
export const conversationSummaries = pgTable(
  "conversation_summaries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    coversFromMessageId: uuid("covers_from_message_id").references(() => messages.id, {
      onDelete: "set null",
    }),
    coversToMessageId: uuid("covers_to_message_id").references(() => messages.id, {
      onDelete: "set null",
    }),
    content: text("content").notNull(),
    tokenCountEstimated: integer("token_count_estimated"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("conversation_summaries_conversation_created_idx").on(
      table.conversationId,
      table.createdAt,
    ),
  ],
);

export const usageStatusEnum = pgEnum("usage_status", [
  "success",
  "cancelled",
  "interrupted",
  "failed",
]);

/** Per-user settings (MN-P04-004 schema; UI lands in Phase 06). */
export const userSettings = pgTable("user_settings", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  defaultProviderId: uuid("default_provider_id").references(() => aiProviders.id, {
    onDelete: "set null",
  }),
  defaultModelId: uuid("default_model_id").references(() => aiModels.id, {
    onDelete: "set null",
  }),
  systemPrompt: text("system_prompt"),
  contextTokenLimit: integer("context_token_limit"),
  maxOutputTokens: integer("max_output_tokens"),
  theme: themeEnum("theme").notNull().default("system"),
  freeOnly: boolean("free_only").notNull().default(true),
  fallbackEnabled: boolean("fallback_enabled").notNull().default(false),
  summarizationEnabled: boolean("summarization_enabled").notNull().default(false),
  fallbackConsentedAt: timestamp("fallback_consented_at", { withTimezone: true }),
  /** Audit timestamp: when free-only was disabled with confirmation (issue #39). */
  freeOnlyDisabledConfirmedAt: timestamp("free_only_disabled_confirmed_at", {
    withTimezone: true,
  }),
  ...timestamps,
});

/** Explicit per-provider consent to transmit conversation context. */
export const providerConsents = pgTable(
  "provider_consents",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    providerId: uuid("provider_id")
      .notNull()
      .references(() => aiProviders.id, { onDelete: "cascade" }),
    consentedAt: timestamp("consented_at", { withTimezone: true }).notNull().defaultNow(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (table) => [unique("provider_consents_user_provider_unique").on(table.userId, table.providerId)],
);

/** Request-level usage evidence (MN-P04-009 logging writes here). */
export const usageLogs = pgTable(
  "usage_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    conversationId: uuid("conversation_id").references(() => conversations.id, {
      onDelete: "set null",
    }),
    messageId: uuid("message_id").references(() => messages.id, { onDelete: "set null" }),
    requestId: uuid("request_id").notNull(),
    providerId: uuid("provider_id").references(() => aiProviders.id, {
      onDelete: "set null",
    }),
    modelId: uuid("model_id").references(() => aiModels.id, { onDelete: "set null" }),
    providerSlug: text("provider_slug"),
    modelKey: text("model_key"),
    status: usageStatusEnum("status").notNull(),
    errorCategory: text("error_category"),
    inputTokensReported: integer("input_tokens_reported"),
    outputTokensReported: integer("output_tokens_reported"),
    inputTokensEstimated: integer("input_tokens_estimated"),
    outputTokensEstimated: integer("output_tokens_estimated"),
    latencyMs: integer("latency_ms"),
    quotaMetadata: jsonb("quota_metadata").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("usage_logs_user_created_idx").on(table.userId, table.createdAt),
    index("usage_logs_provider_model_created_idx").on(
      table.providerSlug,
      table.modelKey,
      table.createdAt,
    ),
  ],
);

export const messagesRelations = relations(messages, ({ one, many }) => ({
  conversation: one(conversations, {
    fields: [messages.conversationId],
    references: [conversations.id],
  }),
  parent: one(messages, {
    fields: [messages.parentMessageId],
    references: [messages.id],
    relationName: "message_parent",
  }),
  children: many(messages, { relationName: "message_parent" }),
  provider: one(aiProviders, {
    fields: [messages.providerId],
    references: [aiProviders.id],
  }),
  model: one(aiModels, {
    fields: [messages.modelId],
    references: [aiModels.id],
  }),
}));
