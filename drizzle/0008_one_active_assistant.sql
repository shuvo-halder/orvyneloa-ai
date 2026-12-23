-- Issue #50: reconcile pre-existing duplicate active assistants
-- (keep the newest per conversation) so index creation cannot fail
-- on databases that already hit the concurrent-turn race.
UPDATE "messages" AS m
SET "status" = 'interrupted', "error_category" = 'stream_interrupted', "updated_at" = now()
WHERE m."role" = 'assistant'
  AND m."status" IN ('pending', 'streaming')
  AND EXISTS (
    SELECT 1 FROM "messages" AS newer
    WHERE newer."conversation_id" = m."conversation_id"
      AND newer."role" = 'assistant'
      AND newer."status" IN ('pending', 'streaming')
      AND (newer."created_at", newer."id") > (m."created_at", m."id")
  );
--> statement-breakpoint
CREATE UNIQUE INDEX "messages_one_active_assistant_per_conversation" ON "messages" USING btree ("conversation_id") WHERE "messages"."role" = 'assistant' and "messages"."status" in ('pending', 'streaming');