import { describe, expect, it } from "vitest";

import {
  DELETE_CONFIRMATION_PHRASE,
  deleteDataSchema,
  isDeleteConfirmation,
} from "@/lib/validation/data";

describe("delete confirmation (MN-P06-006)", () => {
  it("requires the exact phrase", () => {
    expect(isDeleteConfirmation("DELETE")).toBe(true);
    expect(isDeleteConfirmation("delete")).toBe(false);
    expect(isDeleteConfirmation(" DELETE ")).toBe(false);
    expect(isDeleteConfirmation("DELET")).toBe(false);
    expect(isDeleteConfirmation("")).toBe(false);
  });

  it("schema accepts only the exact phrase", () => {
    expect(deleteDataSchema.parse({ confirmation: DELETE_CONFIRMATION_PHRASE })).toBeTruthy();
    expect(() => deleteDataSchema.parse({ confirmation: "yes" })).toThrow();
    expect(() => deleteDataSchema.parse({})).toThrow();
  });
});
