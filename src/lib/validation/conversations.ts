import { z } from "zod";

const uuidSchema = z.uuid();

export const listConversationsQuerySchema = z.object({
  q: z.string().trim().max(200).optional(),
  archived: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),
  cursor: z.string().max(512).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const createConversationSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  modelId: uuidSchema.nullable().optional(),
  systemPrompt: z.string().max(8000).nullable().optional(),
});

export const updateConversationSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    selectedModelId: uuidSchema.nullable().optional(),
    systemPrompt: z.string().max(8000).nullable().optional(),
    isPinned: z.boolean().optional(),
    archived: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field must be provided.",
  });

export const conversationIdSchema = uuidSchema;

export type ListConversationsQuery = z.infer<typeof listConversationsQuerySchema>;
export type CreateConversationInput = z.infer<typeof createConversationSchema>;
export type UpdateConversationInput = z.infer<typeof updateConversationSchema>;
