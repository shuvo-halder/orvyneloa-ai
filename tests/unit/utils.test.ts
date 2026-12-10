import { describe, expect, it } from "vitest";

import { cn } from "@/lib/utils";

describe("cn", () => {
  it("merges conditional classes and resolves tailwind conflicts", () => {
    const result = cn("px-2 text-sm", false && "hidden", "px-4");

    expect(result).toContain("px-4");
    expect(result).toContain("text-sm");
    expect(result).not.toContain("px-2");
    expect(result).not.toContain("hidden");
  });

  it("returns an empty string for no inputs", () => {
    expect(cn()).toBe("");
  });
});
