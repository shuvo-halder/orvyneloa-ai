import { z } from "zod";

export const DELETE_CONFIRMATION_PHRASE = "DELETE";

export const deleteDataSchema = z.object({
  confirmation: z.literal(DELETE_CONFIRMATION_PHRASE),
  /** Current password, re-verified server-side before deletion (issue #14). */
  password: z.string().min(1).max(128),
});

export type DeleteDataInput = z.infer<typeof deleteDataSchema>;

/** Typed confirmation must match exactly (pure + unit-tested). */
export function isDeleteConfirmation(value: string): boolean {
  return value === DELETE_CONFIRMATION_PHRASE;
}
