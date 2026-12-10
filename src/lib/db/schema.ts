import { relations, sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * Foundation schema (MN-P01-007).
 *
 * Only auth-independent tables from docs/DATABASE.md are declared here so
 * the initial migration can be generated before Better Auth's generated
 * user schema is known (MN-P02-001). Conversations, messages, settings,
 * consents, usage logs, and summaries — which reference the auth user —
 * are added in Phase 02 with the generated auth schema.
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
    capabilities: jsonb("capabilities").$type<Record<string, unknown>>().notNull().default({}),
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

export const aiProvidersRelations = relations(aiProviders, ({ many }) => ({
  models: many(aiModels),
}));

export const aiModelsRelations = relations(aiModels, ({ one }) => ({
  provider: one(aiProviders, {
    fields: [aiModels.providerId],
    references: [aiProviders.id],
  }),
}));
