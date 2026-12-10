CREATE TYPE "public"."message_role" AS ENUM('user', 'assistant', 'system');--> statement-breakpoint
CREATE TYPE "public"."message_status" AS ENUM('pending', 'streaming', 'completed', 'interrupted', 'failed', 'cancelled');--> statement-breakpoint
CREATE TABLE "messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"conversation_id" uuid NOT NULL,
	"parent_message_id" uuid,
	"role" "message_role" NOT NULL,
	"content" text DEFAULT '' NOT NULL,
	"status" "message_status" DEFAULT 'pending' NOT NULL,
	"provider_id" uuid,
	"model_id" uuid,
	"provider_slug" text,
	"model_key" text,
	"input_tokens_reported" integer,
	"output_tokens_reported" integer,
	"input_tokens_estimated" integer,
	"output_tokens_estimated" integer,
	"idempotency_key" text,
	"error_category" text,
	"error_message" text,
	"search_vector" "tsvector" GENERATED ALWAYS AS (to_tsvector('simple', coalesce(content, ''))) STORED,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "messages_user_content_nonempty" CHECK ("messages"."role" <> 'user' or length(btrim("messages"."content")) > 0),
	CONSTRAINT "messages_not_own_parent" CHECK ("messages"."parent_message_id" is null or "messages"."parent_message_id" <> "messages"."id"),
	CONSTRAINT "messages_token_counts_nonnegative" CHECK ("messages"."input_tokens_reported" is null or "messages"."input_tokens_reported" >= 0)
);
--> statement-breakpoint
ALTER TABLE "conversations" ADD COLUMN "active_leaf_message_id" uuid;--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_parent_message_id_messages_id_fk" FOREIGN KEY ("parent_message_id") REFERENCES "public"."messages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_provider_id_ai_providers_id_fk" FOREIGN KEY ("provider_id") REFERENCES "public"."ai_providers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_model_id_ai_models_id_fk" FOREIGN KEY ("model_id") REFERENCES "public"."ai_models"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "messages_conversation_created_idx" ON "messages" USING btree ("conversation_id","created_at","id");--> statement-breakpoint
CREATE INDEX "messages_parent_idx" ON "messages" USING btree ("parent_message_id");--> statement-breakpoint
CREATE UNIQUE INDEX "messages_conversation_idempotency_unique" ON "messages" USING btree ("conversation_id","idempotency_key") WHERE "messages"."idempotency_key" is not null;--> statement-breakpoint
CREATE INDEX "messages_active_status_idx" ON "messages" USING btree ("status") WHERE "messages"."status" in ('pending', 'streaming');--> statement-breakpoint
CREATE INDEX "messages_search_vector_gin_idx" ON "messages" USING gin ("search_vector");--> statement-breakpoint
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_active_leaf_message_id_messages_id_fk" FOREIGN KEY ("active_leaf_message_id") REFERENCES "public"."messages"("id") ON DELETE set null ON UPDATE no action;