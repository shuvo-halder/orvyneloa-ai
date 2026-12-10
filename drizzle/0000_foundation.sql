CREATE TYPE "public"."pricing_status" AS ENUM('verified_free', 'verified_paid', 'unknown');--> statement-breakpoint
CREATE TYPE "public"."provider_adapter_kind" AS ENUM('mock', 'openai_compatible');--> statement-breakpoint
CREATE TABLE "ai_models" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"provider_id" uuid NOT NULL,
	"model_key" text NOT NULL,
	"display_name" text NOT NULL,
	"context_window" integer NOT NULL,
	"max_output_tokens" integer,
	"capabilities" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"is_enabled" boolean DEFAULT false NOT NULL,
	"free_eligible" boolean DEFAULT false NOT NULL,
	"pricing_status" "pricing_status" DEFAULT 'unknown' NOT NULL,
	"input_price_per_million" numeric(20, 8),
	"output_price_per_million" numeric(20, 8),
	"currency" text,
	"pricing_source_url" text,
	"pricing_verified_at" timestamp with time zone,
	"pricing_notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ai_models_provider_model_unique" UNIQUE("provider_id","model_key"),
	CONSTRAINT "ai_models_context_window_positive" CHECK ("ai_models"."context_window" > 0),
	CONSTRAINT "ai_models_max_output_positive" CHECK ("ai_models"."max_output_tokens" is null or "ai_models"."max_output_tokens" > 0)
);
--> statement-breakpoint
CREATE TABLE "ai_providers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"display_name" text NOT NULL,
	"adapter_kind" "provider_adapter_kind" NOT NULL,
	"is_enabled" boolean DEFAULT false NOT NULL,
	"requires_consent" boolean DEFAULT true NOT NULL,
	"capabilities" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ai_providers_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "rate_limits" (
	"key" text PRIMARY KEY NOT NULL,
	"window_start" timestamp with time zone NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ai_models" ADD CONSTRAINT "ai_models_provider_id_ai_providers_id_fk" FOREIGN KEY ("provider_id") REFERENCES "public"."ai_providers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "rate_limits_expires_at_idx" ON "rate_limits" USING btree ("expires_at");