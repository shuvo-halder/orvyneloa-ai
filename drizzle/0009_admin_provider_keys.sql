CREATE TABLE "admin_audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"action" text NOT NULL,
	"provider_slug" text,
	"detail" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "provider_credentials" (
	"provider_id" uuid PRIMARY KEY NOT NULL,
	"ciphertext" text NOT NULL,
	"iv" text NOT NULL,
	"auth_tag" text NOT NULL,
	"key_last4" text NOT NULL,
	"created_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "admin_audit_logs" ADD CONSTRAINT "admin_audit_logs_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "provider_credentials" ADD CONSTRAINT "provider_credentials_provider_id_ai_providers_id_fk" FOREIGN KEY ("provider_id") REFERENCES "public"."ai_providers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "provider_credentials" ADD CONSTRAINT "provider_credentials_created_by_user_id_user_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "admin_audit_logs_created_idx" ON "admin_audit_logs" USING btree ("created_at");--> statement-breakpoint
-- Admin provider-key panel (2026-12-24): the legacy single-slot
-- provider slug becomes "gemini"; seed Groq + OpenRouter providers
-- and verified-free models. Idempotent inserts; existing rows win.
DO $$
DECLARE
  legacy_id uuid;
  gemini_id uuid;
BEGIN
  SELECT id INTO legacy_id FROM ai_providers WHERE slug = 'openai-compatible';
  SELECT id INTO gemini_id FROM ai_providers WHERE slug = 'gemini';
  IF legacy_id IS NOT NULL AND gemini_id IS NULL THEN
    UPDATE ai_providers SET slug = 'gemini', display_name = 'Google Gemini' WHERE id = legacy_id;
    UPDATE messages SET provider_slug = 'gemini' WHERE provider_slug = 'openai-compatible';
    UPDATE usage_logs SET provider_slug = 'gemini' WHERE provider_slug = 'openai-compatible';
  ELSIF legacy_id IS NOT NULL AND gemini_id IS NOT NULL THEN
    -- Merge legacy into gemini: move models/consents/settings, drop dupes.
    DELETE FROM ai_models m USING ai_models g
      WHERE m.provider_id = legacy_id AND g.provider_id = gemini_id AND g.model_key = m.model_key;
    UPDATE ai_models SET provider_id = gemini_id WHERE provider_id = legacy_id;
    DELETE FROM provider_consents c USING provider_consents g
      WHERE c.provider_id = legacy_id AND g.provider_id = gemini_id AND g.user_id = c.user_id;
    UPDATE provider_consents SET provider_id = gemini_id WHERE provider_id = legacy_id;
    UPDATE user_settings SET default_provider_id = gemini_id WHERE default_provider_id = legacy_id;
    UPDATE messages SET provider_id = gemini_id, provider_slug = 'gemini' WHERE provider_id = legacy_id;
    UPDATE usage_logs SET provider_id = gemini_id, provider_slug = 'gemini' WHERE provider_id = legacy_id;
    DELETE FROM ai_providers WHERE id = legacy_id;
  END IF;
END $$;
--> statement-breakpoint
INSERT INTO ai_providers (slug, display_name, adapter_kind, is_enabled, requires_consent, capabilities)
VALUES
  ('mock', 'Mock Provider', 'mock', true, false, '{}'::jsonb),
  ('gemini', 'Google Gemini', 'openai_compatible', true, true, '{}'::jsonb),
  ('groq', 'Groq', 'openai_compatible', false, true, '{}'::jsonb),
  ('openrouter', 'OpenRouter', 'openai_compatible', false, true, '{}'::jsonb)
ON CONFLICT (slug) DO NOTHING;
--> statement-breakpoint
INSERT INTO ai_models (provider_id, model_key, display_name, context_window, max_output_tokens, capabilities, is_enabled, free_eligible, pricing_status, input_price_per_million, output_price_per_million, currency, pricing_source_url, pricing_verified_at, pricing_notes)
SELECT p.id, v.model_key, v.display_name, v.context_window, v.max_output_tokens, '["streaming","text"]'::jsonb, true, true, 'verified_free', 0, 0, 'USD', v.source_url, v.verified_at, v.notes
FROM (VALUES
  ('mock', 'mock-fast', 'Mock Fast', 32000, 2048, NULL, '2026-12-10T00:00:00Z'::timestamptz, 'Local mock; no network.'),
  ('mock', 'mock-deep', 'Mock Deep', 64000, 4096, NULL, '2026-12-10T00:00:00Z'::timestamptz, 'Local mock; no network.'),
  ('gemini', 'gemini-3.5-flash-lite', 'Gemini 3.5 Flash-Lite', 1000000, 65536, 'https://ai.google.dev/gemini-api/docs/pricing', '2026-12-23T00:00:00Z'::timestamptz, 'Free tier 0/0; re-verify by 2027-01-22. Free-tier prompts may improve Google products.'),
  ('groq', 'openai/gpt-oss-120b', 'GPT-OSS 120B (Groq)', 131072, 65536, 'https://console.groq.com/docs/rate-limits', '2026-12-24T00:00:00Z'::timestamptz, 'Free plan quota (10 RPM / 100 RPD / 8K TPM / 200K TPD at verification); list price nonzero on paid plans — use a no-card free account. Re-verify by 2027-01-23.'),
  ('groq', 'openai/gpt-oss-20b', 'GPT-OSS 20B (Groq)', 131072, 65536, 'https://console.groq.com/docs/rate-limits', '2026-12-24T00:00:00Z'::timestamptz, 'Free plan quota; list price nonzero on paid plans — use a no-card free account. Re-verify by 2027-01-23.'),
  ('openrouter', 'google/gemma-4-31b-it:free', 'Gemma 4 31B (free, OpenRouter)', 262144, 32768, 'https://openrouter.ai/api/v1/models', '2026-12-24T00:00:00Z'::timestamptz, ':free variant priced 0/0 in OpenRouter models API; 20 RPM / 50 RPD without purchased credits. Re-verify by 2027-01-23.')
) AS v(slug, model_key, display_name, context_window, max_output_tokens, source_url, verified_at, notes)
JOIN ai_providers p ON p.slug = v.slug
ON CONFLICT (provider_id, model_key) DO NOTHING;
