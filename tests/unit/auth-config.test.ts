import { afterAll, describe, expect, it } from "vitest";

describe("betterAuth configuration (MN-P02-001)", () => {
  afterAll(async () => {
    const { closeDb } = await import("@/lib/db/client");
    await closeDb();
  });

  it("disables public sign-up and uses UUID ids", async () => {
    process.env.DATABASE_URL ??= "postgresql://user:pass@localhost:5432/orvyneloa";
    process.env.BETTER_AUTH_SECRET ??= "test-only-secret-value-for-unit-tests-0000";
    // Deterministic env for the issue #22 wiring assertions.
    process.env.SESSION_TTL_DAYS = "7";
    delete process.env.SESSION_COOKIE_SECURE;

    const { auth } = await import("@/lib/auth/auth");

    expect(auth.options.emailAndPassword?.enabled).toBe(true);
    expect(auth.options.emailAndPassword?.disableSignUp).toBe(true);
    expect(auth.options.advanced?.database?.generateId).toBe("uuid");
    // Issue #22: SESSION_TTL_DAYS drives session expiry; secure
    // cookies are off outside production unless explicitly enabled.
    expect(auth.options.session?.expiresIn).toBe(7 * 60 * 60 * 24);
    expect(auth.options.advanced?.useSecureCookies).toBe(false);
    // Importing better-auth is slow on low-end machines (especially
    // under parallel workers); keep the assertion identical and only
    // widen the timeout.
  }, 60_000);
});
