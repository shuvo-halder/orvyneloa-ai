import { z } from "zod";

export const chatRequestSchema = z.object({
  conversationId: z.uuid(),
  content: z.string().trim().min(1).max(32_000),
  mode: z.enum(["manual", "auto"]).default("manual"),
  modelId: z.uuid().nullable().optional(),
  providerSlug: z.string().trim().min(1).max(100).optional(),
  modelKey: z.string().trim().min(1).max(200).optional(),
});

export type ChatRequestInput = z.infer<typeof chatRequestSchema>;

export const IDEMPOTENCY_KEY_MIN = 8;
export const IDEMPOTENCY_KEY_MAX = 128;
