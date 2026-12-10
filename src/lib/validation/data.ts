import { z } from "zod";

export const DELETE_CONFIRMATION_PHRASE = "DELETE";

export const deleteDataSchema = z.object({
  confirmation: z.literal(DELETE_CONFIRMATION_PHRASE),
});

export type DeleteDataInput = z.infer<typeof deleteDataSchema>;

/** Typed confirmation must match exactly (pure + unit-tested). */
export function isDeleteConfirmation(value: string): boolean {
  return value === DELETE_CONFIRMATION_PHRASE;
}
