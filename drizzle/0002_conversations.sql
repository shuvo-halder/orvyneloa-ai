CREATE TABLE "conversations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"title" text NOT NULL,
	"selected_model_id" uuid,
	"system_prompt" text,
	"is_pinned" boolean DEFAULT false NOT NULL,
	"pinned_at" timestamp with time zone,
	"archived_at" timestamp with time zone,
	"last_message_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_selected_model_id_ai_models_id_fk" FOREIGN KEY ("selected_model_id") REFERENCES "public"."ai_models"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "conversations_user_archived_updated_idx" ON "conversations" USING btree ("user_id","archived_at","updated_at");--> statement-breakpoint
CREATE INDEX "conversations_user_pinned_idx" ON "conversations" USING btree ("user_id","is_pinned","updated_at");--> statement-breakpoint
CREATE INDEX "conversations_selected_model_idx" ON "conversations" USING btree ("selected_model_id");