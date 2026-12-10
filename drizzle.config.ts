import { defineConfig } from "drizzle-kit";

/**
 * Drizzle Kit configuration.
 *
 * Migrations are generated into ./drizzle and applied with
 * `pnpm db:migrate`. Never use `drizzle-kit push` against production
 * (see docs/DATABASE.md and docs/DEPLOYMENT.md).
 */
export default defineConfig({
  dialect: "postgresql",
  schema: ["./src/lib/db/schema.ts", "./src/lib/db/auth-schema.ts"],
  out: "./drizzle",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "",
  },
});
