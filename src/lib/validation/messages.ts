import { z } from "zod";

export const createUserMessageSchema = z.object({
  content: z.string().trim().min(1).max(32_000),
  parentMessageId: z.uuid().nullable().optional(),
  idempotencyKey: z.string().trim().min(8).max(128).optional(),
});

export const listMessagesQuerySchema = z.object({
  leafId: z.uuid().optional(),
  branch: z.enum(["active", "all"]).default("active"),
});

export type CreateUserMessageInput = z.infer<typeof createUserMessageSchema>;
export type ListMessagesQuery = z.infer<typeof listMessagesQuerySchema>;
