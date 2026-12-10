import { afterAll, describe, expect, it } from "vitest";

describe("betterAuth configuration (MN-P02-001)", () => {
  afterAll(async () => {
    const { closeDb } = await import("@/lib/db/client");
    await closeDb();
  });

  it("disables public sign-up and uses UUID ids", async () => {
    process.env.DATABASE_URL ??= "postgresql://user:pass@localhost:5432/modelnest";
    process.env.BETTER_AUTH_SECRET ??= "test-only-secret-value-for-unit-tests-0000";

    const { auth } = await import("@/lib/auth/auth");

    expect(auth.options.emailAndPassword?.enabled).toBe(true);
    expect(auth.options.emailAndPassword?.disableSignUp).toBe(true);
    expect(auth.options.advanced?.database?.generateId).toBe("uuid");
    // Importing better-auth is slow on low-end machines (especially
    // under parallel workers); keep the assertion identical and only
    // widen the timeout.
  }, 60_000);
});
