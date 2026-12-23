# Orvyneloa — Authoritative Task Inventory

- Version: `0.1.0-alpha`
- Last updated: 2026-12-23 (status counts re-derived; Phases 02–06 code on `master` in REVIEW, issue-fix Batches 1–3 merged PR #83/#84/#85; remaining production work tracked as GitHub issues #40–#47)
- Phase: 06 code-complete (REVIEW); Phase 07/08 not started
- Status summary: **24 DONE, 0 IN_PROGRESS, 38 REVIEW, 14 TODO, 4 BLOCKED, 16 DEFERRED**
- Active task inventory: **80**
- Deferred backlog: **16**
- Total tracked tasks: **96**

Allowed statuses: `TODO`, `READY`, `IN_PROGRESS`, `BLOCKED`, `REVIEW`, `DONE`, `DEFERRED`.

Rules:

- This file is authoritative for individual task status.
- Do not mark a task `DONE` without verified acceptance criteria and recorded evidence.
- Verification evidence must describe what was actually executed.
- Unimplemented tasks remain pending.
- A task may be split, but IDs remain stable and changes are documented.
- Phase gates cannot be skipped.
- `PROGRESS.md`, `HANDOVER.md`, and the session log must be updated with status changes.

---

# Phase 00 — Planning and Documentation

## MN-P00-001 — Repository and Environment Audit

- **Phase:** 00
- **Priority:** P0
- **Depends on:** none
- **Status:** DONE
- **Description:** Inspect the workspace, Git state, and available local tooling without modifying existing work.
- **Acceptance criteria:** Directory contents, Git status, Node/Corepack/npx/pnpm/Docker/psql availability, and OS are recorded honestly.
- **Verification evidence:** Directory contained 0 entries; not a Git repository; Node `v24.11.1`; Corepack `0.34.2`; npx `11.6.2`; pnpm/Docker/Compose/psql unavailable; Windows 10 `10.0.19045`.
- **Related files:** `docs/TESTING.md`, `docs/SESSION_LOG.md`

## MN-P00-002 — Create AGENTS.md

- **Phase:** 00
- **Priority:** P0
- **Depends on:** MN-P00-001
- **Status:** DONE
- **Description:** Create concise persistent instructions for all future AI coding agents.
- **Acceptance criteria:** Includes startup procedure, constraints, commands, testing, security, documentation, Definition of Done, Git rules, and handover protocol; links to detailed docs.
- **Verification evidence:** `AGENTS.md` created and cross-checked against Phase 00 documentation.
- **Related files:** `AGENTS.md`

## MN-P00-003 — Create Root Documentation and Environment Template

- **Phase:** 00
- **Priority:** P0
- **Depends on:** MN-P00-002
- **Status:** DONE
- **Description:** Create README, CHANGELOG, and safe `.env.example` placeholders.
- **Acceptance criteria:** Project status is honest; commands are marked planned; all required env variables are documented with placeholders; no real secrets.
- **Verification evidence:** Files created; environment template inspected for real credentials; none present.
- **Related files:** `README.md`, `CHANGELOG.md`, `.env.example`

## MN-P00-004 — Create Product Requirements

- **Phase:** 00
- **Priority:** P0
- **Depends on:** MN-P00-002
- **Status:** DONE
- **Description:** Define goals, scope, users, requirements, user stories, acceptance criteria, and out-of-scope features.
- **Acceptance criteria:** Requirements cover authentication, chat, providers, free-only policy, persistence, context, streaming, settings, usage, security, and release gates.
- **Verification evidence:** `docs/PRD.md` created and reviewed for scope consistency.
- **Related files:** `docs/PRD.md`

## MN-P00-005 — Create Architecture Baseline

- **Phase:** 00
- **Priority:** P0
- **Depends on:** MN-P00-004
- **Status:** DONE
- **Description:** Define modular monolith architecture, module boundaries, data flow, streaming, provider gateway, and deployment.
- **Acceptance criteria:** Components, trust boundaries, chat sequence, failure behavior, and deployment architecture are documented with Mermaid diagrams.
- **Verification evidence:** `docs/ARCHITECTURE.md` created and aligned with PRD/API/security.
- **Related files:** `docs/ARCHITECTURE.md`

## MN-P00-006 — Create Database Design

- **Phase:** 00
- **Priority:** P0
- **Depends on:** MN-P00-005
- **Status:** DONE
- **Description:** Define tables, relationships, constraints, indexes, migrations, and data lifecycle.
- **Acceptance criteria:** Auth, conversations, messages, providers, models, settings, usage, summaries, consents, and rate limits are covered; deletion behavior is explicit; production migration safety is documented.
- **Verification evidence:** `docs/DATABASE.md` created and checked against architecture/API.
- **Related files:** `docs/DATABASE.md`

## MN-P00-007 — Create API Contract

- **Phase:** 00
- **Priority:** P0
- **Depends on:** MN-P00-005, MN-P00-006
- **Status:** DONE
- **Description:** Define protected APIs, request/response contracts, error envelope, SSE events, idempotency, and rate limits.
- **Acceptance criteria:** Auth, conversations, chat, edit/regenerate, providers/models, settings, usage, export/delete, and health are specified.
- **Verification evidence:** `docs/API.md` created and aligned with database/security design.
- **Related files:** `docs/API.md`

## MN-P00-008 — Create UI/UX Design System

- **Phase:** 00
- **Priority:** P0
- **Depends on:** MN-P00-004
- **Status:** DONE
- **Description:** Define visual direction, routes, layout, tokens, components, states, keyboard behavior, and accessibility.
- **Acceptance criteria:** Includes light/dark themes, responsive behavior, chat-first layout, model/free-only disclosure, and accessibility requirements.
- **Verification evidence:** `docs/UI_UX.md` created.
- **Related files:** `docs/UI_UX.md`

## MN-P00-009 — Create Security and Privacy Model

- **Phase:** 00
- **Priority:** P0
- **Depends on:** MN-P00-004, MN-P00-005, MN-P00-006
- **Status:** DONE
- **Description:** Document threat model, trust boundaries, controls, residual risks, and privacy limitations.
- **Acceptance criteria:** Covers auth, ownership, CSRF, XSS, SSRF, credentials, logging, rate limits, billing limits, backups, and secrets.
- **Verification evidence:** `docs/SECURITY.md` created and cross-checked with provider/API docs.
- **Related files:** `docs/SECURITY.md`

## MN-P00-010 — Create Provider Verification Policy

- **Phase:** 00
- **Priority:** P0
- **Depends on:** MN-P00-004, MN-P00-009
- **Status:** DONE
- **Description:** Document provider eligibility, pricing verification, configuration, limits, consent, and current state.
- **Acceptance criteria:** External providers disabled; no invented free models; mock is design-only at Phase 00; verification checklist is complete.
- **Verification evidence:** `docs/PROVIDERS.md` created; no external claims or credentials added.
- **Related files:** `docs/PROVIDERS.md`

## MN-P00-011 — Create Testing Strategy

- **Phase:** 00
- **Priority:** P0
- **Depends on:** MN-P00-004 through MN-P00-010
- **Status:** DONE
- **Description:** Define test layers, scenarios, commands, isolation, evidence rules, and release gates.
- **Acceptance criteria:** Covers auth, persistence, streaming, security, context, responsive, migrations, backup/restore, and external-test opt-in.
- **Verification evidence:** `docs/TESTING.md` created with actual Phase 00 environment evidence and no fabricated application results.
- **Related files:** `docs/TESTING.md`

## MN-P00-012 — Create Deployment Plan

- **Phase:** 00
- **Priority:** P0
- **Depends on:** MN-P00-005, MN-P00-009
- **Status:** DONE
- **Description:** Document local dev, Docker Compose, Nginx/HTTPS, migrations, backups, restore, rollback, and troubleshooting.
- **Acceptance criteria:** PostgreSQL is non-public; non-root app; health checks; SSE requirements; no claim that deployment occurred.
- **Verification evidence:** `docs/DEPLOYMENT.md` created with explicit “not implemented/deployed” status.
- **Related files:** `docs/DEPLOYMENT.md`

## MN-P00-013 — Create Phase Roadmap

- **Phase:** 00
- **Priority:** P0
- **Depends on:** MN-P00-004
- **Status:** DONE
- **Description:** Define phases, dependencies, milestones, risks, and acceptance gates.
- **Acceptance criteria:** Phase 00 approval gate and Phase 01–08 sequencing are explicit and consistent with TASKS.
- **Verification evidence:** `docs/PLAN.md` created.
- **Related files:** `docs/PLAN.md`

## MN-P00-014 — Create Authoritative Task Inventory

- **Phase:** 00
- **Priority:** P0
- **Depends on:** MN-P00-013
- **Status:** DONE
- **Description:** Create 80 stable task IDs with phase, priority, dependencies, description, status, acceptance criteria, evidence, and related files.
- **Acceptance criteria:** Every task has all required fields; statuses reflect actual evidence; unimplemented work is TODO; Phase 00 approval remains REVIEW.
- **Verification evidence:** This file created; task fields and statuses reviewed for completeness.
- **Related files:** `docs/TASKS.md`

## MN-P00-015 — Create Architecture Decision Records

- **Phase:** 00
- **Priority:** P0
- **Depends on:** MN-P00-004 through MN-P00-013
- **Status:** DONE
- **Description:** Record accepted decisions for architecture, auth, free-only policy, streaming, branching, security, deployment, and process.
- **Acceptance criteria:** Each ADR has ID, date, context, options, decision, reason, consequences, and status.
- **Verification evidence:** ADR-001 through ADR-020 recorded as accepted.
- **Related files:** `docs/DECISIONS.md`

## MN-P00-016 — Create Progress, Handover, Session Log, and Known Issues

- **Phase:** 00
- **Priority:** P0
- **Depends on:** MN-P00-014
- **Status:** DONE
- **Description:** Create persistent current-state and continuation documentation with honest evidence.
- **Acceptance criteria:** PROGRESS/HANDOVER agree on phase, tasks, tests, blockers, Git state, and next action; session log is append-only; known issues are specific.
- **Verification evidence:** `PROGRESS.md`, `HANDOVER.md`, `SESSION_LOG.md`, and `KNOWN_ISSUES.md` created; phase/task/next-action statements cross-checked during `MN-P00-017`.
- **Related files:** `docs/PROGRESS.md`, `docs/HANDOVER.md`, `docs/SESSION_LOG.md`, `docs/KNOWN_ISSUES.md`

## MN-P00-017 — Cross-Document Consistency Review

- **Phase:** 00
- **Priority:** P0
- **Depends on:** MN-P00-002 through MN-P00-016
- **Status:** DONE
- **Description:** Validate required files, links, status counts, phase/next-task agreement, and absence of secret values.
- **Acceptance criteria:** All required Phase 00 files exist and are non-empty; mandatory links resolve; AGENTS/TASKS/PROGRESS/HANDOVER agree; no fabricated test claims or secrets.
- **Verification evidence:** PowerShell validation executed 2026-12-09: 20/20 required files present, 0 empty, 19 Markdown files scanned, 0 broken relative links, 80 active tasks parsed as 15 DONE + 2 IN_PROGRESS + 1 REVIEW + 62 TODO at scan time; statuses were then finalized to 17 DONE + 1 REVIEW + 62 TODO. A 16-task deferred backlog was then added, bringing total tracked tasks to 96. Final re-validation passed. Details in `docs/TESTING.md`.
- **Related files:** all Phase 00 documentation

## MN-P00-018 — Phase 00 Review and Approval Gate

- **Phase:** 00
- **Priority:** P0
- **Depends on:** MN-P00-017
- **Status:** DONE
- **Description:** Owner reviews the Phase 00 documentation and approves or requests revisions.
- **Acceptance criteria:** Owner explicitly approves the documentation baseline; any requested revisions are completed and validated; Phase 01 is not started before approval.
- **Verification evidence:** Owner explicitly approved Phase 00 on 2026-12-09 and instructed Phase 01 to begin. Phase 01 implementation started only after that approval.
- **Related files:** all Phase 00 documentation

---

# Phase 01 — Project Foundation

## MN-P01-001 — Scaffold Next.js Application with Pinned pnpm

- **Phase:** 01
- **Priority:** P0
- **Depends on:** MN-P00-018
- **Status:** DONE
- **Description:** Activate pinned pnpm through Corepack, scaffold Next.js App Router with TypeScript, and establish the base package scripts. Initialize Git only if separately authorized.
- **Acceptance criteria:** `package.json`, lockfile, Next.js app, and pnpm version are pinned and recorded; app starts; Git state is honestly reported.
- **Verification evidence:** pnpm 12.28.0 pinned via `packageManager` and lockfile (Corepack 0.34.2 cannot shim pnpm 12, so the verified pnpm.mjs entrypoint was used locally; fresh machines with current Corepack use the pinned field). Next.js 16.5.1 + React 19.3.1 installed. `pnpm build` passed (Next.js 16.5.1 Turbopack, TypeScript finished, 3 static pages). Production server smoke: HTTP 200 containing "Orvyneloa". Dev server became Ready; first request timed out during initial compile within the 20s test window, recorded honestly — production start then passed. Git already existed (`master`, commit `f018875`, clean) and was not modified or committed to.
- **Related files:** `package.json`, `pnpm-lock.yaml`, `src/app/`, `AGENTS.md`

## MN-P01-002 — Configure Strict TypeScript, Lint, and Formatting

- **Phase:** 01
- **Priority:** P0
- **Depends on:** MN-P01-001
- **Status:** DONE
- **Description:** Enable strict TypeScript and configure ESLint/Prettier-compatible project formatting.
- **Acceptance criteria:** Strict mode is active; no implicit any; lint and format commands exist and pass on scaffold.
- **Verification evidence:** `tsconfig.json` has `strict: true`. ESLint 10.16.0 flat config (`eslint.config.mjs`) uses `eslint-config-next/core-web-vitals` + `eslint-config-next/typescript` + `eslint-config-prettier/flat` per the installed Next.js 16 docs. TypeScript side-by-side per Next docs: `typescript` aliased to `@typescript/typescript6@6.0.2` (resolved 6.0.3) for ESLint, `@typescript/native` aliased to `typescript@7.0.2` so `tsc` reports 7.0.2. Prettier 3.10.2 with `.prettierrc.json`. Actual runs: `pnpm lint` exit 0, `pnpm typecheck` exit 0, `pnpm format:check` exit 0, `pnpm build` passed again after the alias change. Initial format failure (missing `tests/` glob) was fixed by scoping format scripts to existing paths; tests glob is added in MN-P01-005. pnpm reported 2 peer-dependency warnings for the TS7/ESLint combination, as anticipated by the Next docs; lint/typecheck/build still pass.
- **Related files:** `tsconfig.json`, ESLint/format configuration, `package.json`

## MN-P01-003 — Configure Tailwind CSS, shadcn/ui, and Design Tokens

- **Phase:** 01
- **Priority:** P0
- **Depends on:** MN-P01-001
- **Status:** DONE
- **Description:** Install and configure Tailwind and shadcn/ui, then encode design tokens from `UI_UX.md`.
- **Acceptance criteria:** Base styles compile; light/dark tokens exist; a minimal component renders; no brand copying.
- **Verification evidence:** Tailwind CSS 4.3.5 via PostCSS (`postcss.config.mjs`, `@import "tailwindcss"` per official Tailwind v4 docs). shadcn/ui configured manually per its `components.json` convention (`style: new-york`, `rsc: true`, lucide icons, `@/` aliases) with `cn()` util (`src/lib/utils.ts`) and a `Button` primitive (`src/components/ui/button.tsx`, Radix Slot + cva). Design tokens from `UI_UX.md` encoded in `src/app/globals.css` for `:root` (off-white `#f7f7f4`, indigo `#4f46e5`) and `.dark` (graphite `#0b0d10`, primary `#818cf8`), with `@custom-variant dark`, `@theme inline` mapping, visible focus ring, and reduced-motion handling. Home page renders the Button with token classes. Actual runs: `pnpm format`, `pnpm lint` exit 0, `pnpm typecheck` exit 0, `pnpm build` passed; compiled CSS in `.next/static/chunks` contains `--background`, `--primary`, `#f7f7f4`, `.bg-background`, and `.text-muted-foreground`.
- **Related files:** Tailwind/shadcn config, `src/app/globals.css`, `src/components/ui/`

## MN-P01-004 — Configure Environment Validation

- **Phase:** 01
- **Priority:** P0
- **Depends on:** MN-P01-001
- **Status:** DONE
- **Description:** Validate required server environment variables with Zod and fail safely on insecure production settings.
- **Acceptance criteria:** Missing/placeholder secrets fail in production; public variables contain no secrets; `.env.example` matches schema.
- **Verification evidence:** Added `src/lib/validation/env.ts` (Zod 4.6.7) with `parseServerEnv` (pure, testable) and cached `getServerEnv` (server-only; no `NEXT_PUBLIC_` variables). Production rules: `BETTER_AUTH_SECRET` required ≥32 chars, `DATABASE_URL` required and postgres-scheme, secure cookie required, https `BETTER_AUTH_URL`, and any value containing a placeholder marker (`replace-with`, `example.com`, `changeme`, `placeholder`) rejected. External provider enabled without https base URL/key/allowlist fails. Defaults preserve fail-closed policy (`FREE_ONLY_DEFAULT=true`, external disabled, fallback disabled, mock enabled). Error messages include only paths/messages, never raw values. Executed fixture checks via Node type-stripping: development defaults PASS, valid production PASS, missing-secret/placeholder/insecure-cookie/incomplete-provider/bad-DB-URL correctly threw, external-disabled/free-only defaults PASS (8/8). Also `pnpm lint`, `pnpm typecheck`, `pnpm format:check` exit 0. Schema variable names were aligned with every key in `.env.example` (including `APP_NAME`).
- **Related files:** `src/lib/validation/env.ts`, `.env.example`

## MN-P01-005 — Configure Vitest Unit Testing

- **Phase:** 01
- **Priority:** P0
- **Depends on:** MN-P01-001, MN-P01-002
- **Status:** DONE
- **Description:** Add Vitest configuration and at least one meaningful smoke test.
- **Acceptance criteria:** `pnpm test` runs; test results are real; no network required.
- **Verification evidence:** Vitest 5.1.2 installed; `vitest.config.mts` (node environment, `@` alias to `src`, includes `tests/unit/**`). Meaningful tests added: `tests/unit/env.test.ts` (7 tests covering safe defaults, valid production, missing/placeholder secret, insecure cookie, incomplete external provider, non-postgres URL, and no secret leakage in errors) and `tests/unit/utils.test.ts` (2 tests for `cn`). Actual run: `pnpm test` → Test Files 2 passed, Tests 9 passed, no network. `pnpm lint` and `pnpm typecheck` also exit 0 after fixing an initial unused-variable warning. Format scripts were extended to include `tests/**`, fulfilling the deferred glob from MN-P01-002.
- **Related files:** Vitest config, `tests/unit/`, `package.json`

## MN-P01-006 — Configure Playwright End-to-End Harness

- **Phase:** 01
- **Priority:** P0
- **Depends on:** MN-P01-001, MN-P01-005
- **Status:** DONE
- **Description:** Configure Playwright with a reproducible base URL and test environment.
- **Acceptance criteria:** Harness installs/runs a smoke test; failures are not suppressed; CI/browser setup documented.
- **Verification evidence:** `@playwright/test` 1.65.2 installed; Chromium browser downloaded via `pnpm exec playwright install chromium` (also exposed as `pnpm test:e2e:install`). `playwright.config.ts` uses base URL `http://localhost:3100`, a `webServer` running `pnpm dev --port 3100`, CI-strict settings (`forbidOnly`, retries, github reporter), and a single Desktop Chrome/Chromium project for the foundation stage. Smoke test `tests/e2e/home.spec.ts` asserts the Orvyneloa heading, tagline, and disabled New-chat button. Actual run: `pnpm test:e2e` → 1 passed (slow, ~2.4m wall clock due to first dev-compile; test itself 19.6s). Unit tests (9), lint, and typecheck also pass. Failures are not suppressed in configuration.
- **Related files:** Playwright config, `tests/e2e/`, `package.json`

## MN-P01-007 — Configure PostgreSQL, Drizzle, and Initial Migrations

- **Phase:** 01
- **Priority:** P0
- **Depends on:** MN-P01-001, MN-P01-004
- **Status:** BLOCKED
- **Description:** Establish PostgreSQL connection, Drizzle configuration, migration workflow, and initial schema baseline.
- **Acceptance criteria:** Clean database receives migrations; no production `push`; connection works in the verified environment.
- **Verification evidence:** Implemented: `drizzle-orm` 0.45.4 + `pg` 8.23.1 + `drizzle-kit` 0.31.11; `drizzle.config.ts`; lazy server-side pool/client with a non-throwing readiness probe (`src/lib/db/client.ts`, unreachable-DB unit tests pass); auth-independent foundation schema (`ai_providers`, `ai_models`, `rate_limits`) in `src/lib/db/schema.ts`; migration `drizzle/0000_foundation.sql` generated successfully and `drizzle-kit check` reports "Everything's fine"; scripts `db:generate`/`db:migrate`/`db:check` added. pnpm 12 required approving esbuild build scripts (`allowBuilds` in `pnpm-workspace.yaml`). NOT verified: applying migrations to a clean database and a live connection — Docker and `psql` are unavailable locally (KI-002/KI-003), and a temporary embedded-PostgreSQL verification attempt outside the repository was interrupted by the owner, after which the owner explicitly chose to skip live DB verification. To unblock: install Docker (or PostgreSQL 16+), run `pnpm db:migrate` against a clean database, and record the result.
- **Related files:** `src/lib/db/`, `drizzle.config.*`, `drizzle/`, `package.json`

## MN-P01-008 — Docker Development Compose and Foundation Gate

- **Phase:** 01
- **Priority:** P0
- **Depends on:** MN-P01-002 through MN-P01-007
- **Status:** BLOCKED
- **Description:** Create development Docker Compose for app/PostgreSQL, add `.gitignore`/`.dockerignore`, and run foundation checks.
- **Acceptance criteria:** `docker compose config` validates; app/database start where Docker exists; all foundation checks are recorded; unavailable checks are stated honestly.
- **Verification evidence:** Implemented: development `docker-compose.yml` (`orvyneloa-db` PostgreSQL 16-alpine with named volume, healthcheck, localhost-only `127.0.0.1:5433` port, private network; `orvyneloa-app` Node 24-alpine dev server), `.dockerignore`, and `.gitignore` completed (including `*.tsbuildinfo`/`next-env.d.ts`). Production Dockerfile remains MN-P07-004 by design. NOT verified: `docker compose config` and container startup — Docker/Compose are not installed in this environment (`docker --version` → command not found, KI-002). Foundation checks that could run locally all pass: lint 0, typecheck 0, unit tests 11/11, format check 0, build previously passed, `drizzle-kit check` 0. To unblock: install Docker, run `docker compose config` and `docker compose up`, and record the result.
- **Related files:** `docker-compose.yml`, `Dockerfile`, `.dockerignore`, `.gitignore`

---

# Phase 02 — Authentication and Persistence

## MN-P02-001 — Integrate Better Auth Schema and Migration

- **Phase:** 02
- **Priority:** P0
- **Depends on:** MN-P01-008
- **Status:** REVIEW
- **Description:** Configure pinned Better Auth and commit its official generated Drizzle schema/migration.
- **Acceptance criteria:** Auth tables match the pinned version; user ID/FK types are documented; migration applies to a clean database; no guessed auth DDL.
- **Verification evidence:** better-auth + @better-auth/drizzle-adapter 1.7.30 (official docs verified 2026-12-10). `src/lib/auth/auth.ts` uses the Drizzle adapter (`provider: "pg"`), `disableSignUp: true`, and `generateId: "uuid"` (confirmed in installed runtime `sign-up.mjs`). Schema was produced by the official CLI (`auth@1.7.30 generate --adapter drizzle --dialect postgresql`), not hand-written: `src/lib/db/auth-schema.ts` defines `user`/`session`/`account`/`verification` with UUID primary keys, unique email/token, indexes, and cascade FKs. `drizzle-kit generate --name auth` created `drizzle/0001_auth.sql`; `drizzle-kit check` passes. Unit test asserts sign-up disabled + UUID generation config; lint/typecheck/build/12 unit tests pass. REMAINING for DONE: applying the migration to a clean database — waived for now by owner decision ADR-021 (no Docker/PostgreSQL on low-end PC); verify when a database is available.
- **Related files:** `src/lib/auth/`, auth schema, `drizzle/`, `docs/DATABASE.md`, ADR-007

## MN-P02-002 — Create Administrator Provisioning Script

- **Phase:** 02
- **Priority:** P0
- **Depends on:** MN-P02-001
- **Status:** REVIEW
- **Description:** Add an idempotent server-side script to provision the single administrator with safe secret handling.
- **Acceptance criteria:** No public registration; password hashing delegated to Better Auth; secrets not logged; refuses unsafe duplicate production provisioning; docs updated.
- **Verification evidence:** `src/lib/auth/provision.ts` + `scripts/provision-admin.ts` (`pnpm admin:provision`, tsx 4.23.15). Because sign-up is disabled, provisioning writes the generated `user` + `credential` account rows directly (accountId = user id per Better Auth convention) inside a transaction, hashing with Better Auth's `hashPassword` (scrypt). Idempotent: existing user+credential returns `already-exists` unchanged; user without credential throws for manual review instead of silently resetting a password. Input validation (name, email format, ≥12-char password; errors never echo secrets) is unit-tested (4 tests). Executed the script with a short password: exit 1 with the policy message and no password printed. Actual administrator creation against a database is pending DB availability (ADR-021).
- **Related files:** `scripts/`, auth module, `.env.example`, `README.md`

## MN-P02-003 — Implement Login/Logout UI and Auth Routes

- **Phase:** 02
- **Priority:** P0
- **Depends on:** MN-P02-001, MN-P02-002
- **Status:** REVIEW
- **Description:** Build private login/logout flows and Better Auth route integration.
- **Acceptance criteria:** Owner can log in/out; generic errors; public signup unavailable; secure cookies in production.
- **Verification evidence:** Implemented per official Better Auth Next.js docs (verified 2026-12-10): catch-all route `src/app/api/auth/[...all]/route.ts` via `toNextJsHandler(auth)`; `nextCookies()` plugin last in auth config; browser client `src/lib/auth-client.ts`; accessible login page/form (`/login`, generic "Invalid email or password." error, no registration link, disabled-state handling); sign-out button on the home page. Actual runs: lint/typecheck exit 0, unit tests 16/16, `pnpm build` passed (routes `/`, `/login`, `/api/auth/[...all]`; Better Auth warns about missing base URL/default secret in the build environment, which production env validation must catch), Playwright 2/2 passed including a new login-page render test. Actual sign-in/sign-out against a database and production cookie flags remain pending DB availability (ADR-021).
- **Related files:** `src/app/login/`, auth route handler, auth UI components

## MN-P02-004 — Implement Server Guards, Ownership Checks, and Origin Validation

- **Phase:** 02
- **Priority:** P0
- **Depends on:** MN-P02-003
- **Status:** REVIEW
- **Description:** Add server-side session helpers, ownership helpers, and origin/CSRF checks for custom mutations.
- **Acceptance criteria:** Every protected page/API verifies authorization server-side; middleware is UX-only; cross-owner access denied; tests added.
- **Verification evidence:** Implemented per Better Auth Next.js 16 docs: `src/lib/auth/guards.ts` (`getSessionUser`/`requireSessionUser` via `auth.api.getSession`, existence-hiding `assertResourceOwner` throwing generic `ResourceNotFoundError`); `src/lib/security/origin.ts` (trusted-origin parsing/assertion, existence-safe errors); home page now calls `requireSessionUser()` server-side; `src/proxy.ts` is a cookie-presence optimistic redirect only (matcher `/`, `/c/*`, `/settings/*`), explicitly not authorization. CSRF for auth routes delegated to Better Auth `trustedOrigins`; custom mutations use the origin helper. Actual runs: lint/typecheck exit 0, unit tests 23/23 (ownership hiding, origin allowlist/app-origin/no-origin cases — one initially wrong test expectation was corrected, implementation unchanged), build passed (proxy recognized, `/` dynamic), Playwright 2/2 including unauthenticated `/` → `/login` redirect. Live cross-owner API denial needs a database (Phase 02-006 repositories + ADR-021).
- **Related files:** `src/lib/auth/`, `src/lib/security/`, protected routes

## MN-P02-005 — Implement PostgreSQL-Backed Rate Limiting

- **Phase:** 02
- **Priority:** P0
- **Depends on:** MN-P02-004
- **Status:** REVIEW
- **Description:** Add hashed login/API rate-limit buckets without Redis.
- **Acceptance criteria:** Login attempts limited; chat/general limits configurable; expiry cleanup; safe behavior tested.
- **Verification evidence:** Implemented `src/lib/security/rate-limit.ts` (fixed-window, epoch-aligned, SHA-256-hashed bucket keys, store interface + Drizzle upsert implementation against `rate_limits`, `cleanupExpiredRateLimits`, LOGIN 10/300s and CHAT 20/60s presets) and `src/lib/security/login-rate-limit.ts` wired into Better Auth `hooks.before` for `/sign-in/email` per official hooks docs (IP from trusted-proxy headers + normalized email; fail-closed on store failure; `APIError TOO_MANY_REQUESTS`). Unit tests with an in-memory store implementing the same semantics: window alignment, allow→block at limit, next-window reset, identifier separation/hashing — 5 tests. Actual runs: lint/typecheck exit 0 (after fixing a `Headers|undefined` type error), unit tests 28/28, build passed. Live login throttling against PostgreSQL pending DB availability (ADR-021).
- **Related files:** `src/lib/security/rate-limit.ts`, `rate_limits` schema

## MN-P02-006 — Implement Conversation Repositories and CRUD API

- **Phase:** 02
- **Priority:** P0
- **Depends on:** MN-P02-005
- **Status:** REVIEW
- **Description:** Add owner-scoped conversation repository and API for list/create/read/update/delete.
- **Acceptance criteria:** Ownership enforced; validation; pagination; pin/archive/title fields; integration tests.
- **Verification evidence:** Added `conversations` table (owner FK cascade to generated auth `user.id` UUID, selected-model FK set-null, pin/archive/last-message fields, 3 indexes) and migration `drizzle/0002_conversations.sql` (`drizzle-kit check` passes; live apply pending ADR-021). Repository `src/lib/db/repositories/conversations.ts` scopes every query by `userId`, uses escaped `ILIKE` title search (message-content search lands with MN-P02-007), offset cursor pagination, and model-existence checks. Zod schemas in `src/lib/validation/conversations.ts`; shared API helpers in `src/lib/api/http.ts` (stable error envelope, 401/404/403/400/429 mapping, 32KB body cap, origin assertion, per-user API rate limit). Routes: `GET/POST /api/conversations`, `GET/PATCH/DELETE /api/conversations/[id]` (404 for non-owned/invalid IDs). Actual runs: lint/typecheck exit 0, unit tests 33/33 (schema + serialization), build passed with both conversation routes dynamic. Live integration tests pending a database.
- **Related files:** `src/lib/db/`, `src/app/api/conversations/`, validation schemas

## MN-P02-007 — Implement Message Repository and Persistence Foundation

- **Phase:** 02
- **Priority:** P0
- **Depends on:** MN-P02-006
- **Status:** REVIEW
- **Description:** Implement message storage, ordering, parent relationships, and conversation linkage.
- **Acceptance criteria:** Messages persist chronologically; ownership via conversation; parent invariants tested; no streaming lifecycle yet beyond foundation.
- **Verification evidence:** Added `messages` table (MN-P02-007): conversation FK cascade, self-parent FK cascade, role/status enums, provider/model FKs set-null with slug/key snapshots, reported vs estimated token columns, partial unique idempotency index, generated `simple` tsvector + GIN index, active-status partial index, non-empty user-content and non-self-parent checks; added `conversations.active_leaf_message_id` FK set-null. Migration `drizzle/0003_messages.sql` generated; `drizzle-kit check` passes (live apply pending ADR-021). Repository `src/lib/db/repositories/messages.ts`: ownership asserted via the conversations table on every operation, parent-in-same-conversation invariants, chronological listing, active-path walking (`getMessagePath`/`getActiveBranchMessages`), assistant create/content/finalize primitives with enforced lifecycle transitions (terminal states cannot exit; incomplete can never finalize as completed — asserted in code). Conversation search now also matches message content via full-text SQL (parameter-bound). `GET /api/conversations/[id]/messages` serves active branch (default), `?branch=all`, or `?leafId=`. Actual runs: lint/typecheck exit 0 (after fixing circular-reference typing with `AnyPgColumn` and a Drizzle `or()` narrowing issue), unit tests 38/38 (transitions, schemas, serialization omits search vector/idempotency key), build passed with the messages route. Chronological/parent behavior against a live database is pending.
- **Related files:** message schema/repository, `src/app/api/conversations/`

## MN-P02-008 — Add Authentication, Authorization, and Ownership Test Suite

- **Phase:** 02
- **Priority:** P0
- **Depends on:** MN-P02-002 through MN-P02-007
- **Status:** BLOCKED
- **Description:** Test authentication and resource isolation at API/integration level.
- **Acceptance criteria:** Unauthorized, cross-owner, session expiry, logout, rate limit, and origin tests pass.
- **Verification evidence:** Unit-level coverage passes (38 tests): auth config (sign-up disabled, UUID), provisioning validation, guards (existence-hiding ownership), origin allowlist, rate-limit semantics, env/conversation/message schemas, DB-client unreachable handling. E2E passes for unauthenticated redirect and login rendering. Integration harness added (`vitest.integration.config.mts`, `pnpm test:integration`, `tests/integration/database.integration.test.ts`): without `TEST_DATABASE_URL`/`DATABASE_URL` it reports **1 skipped** (exit 0 is a skip, not a pass). Live unauthorized/cross-owner/session/rate-limit API tests require a database with migrations applied — unavailable per ADR-021. To unblock: provide PostgreSQL, run migrations 0000–0003, seed via provisioning, then execute and record the integration scenarios from docs/TESTING.md §5.
- **Related files:** `tests/integration/`, `tests/e2e/`

## MN-P02-009 — Verify Persistence Across Restart and Phase Gate

- **Phase:** 02
- **Priority:** P0
- **Depends on:** MN-P02-008
- **Status:** BLOCKED
- **Description:** Verify conversations/messages survive application/container restart and run Phase 02 gate checks.
- **Acceptance criteria:** Restart persistence evidenced; auth isolation evidenced; docs/progress/handover updated.
- **Verification evidence:** Not executed — requires a live PostgreSQL database and application/container restart (ADR-021). Code-level persistence primitives (repositories, migrations 0000–0003 generated, `drizzle-kit check` passing) are complete; restart evidence is pending DB availability. Phase 02 gate therefore remains open.
- **Related files:** test evidence, `docs/PROGRESS.md`, `docs/HANDOVER.md`

---

# Phase 03 — Chat Workspace

## MN-P03-001 — Build Responsive Application Shell

- **Phase:** 03
- **Priority:** P0
- **Depends on:** MN-P02-009
- **Status:** REVIEW
- **Description:** Implement the chat-first app shell, header, content area, and mobile/desktop layouts.
- **Acceptance criteria:** Responsive at target widths; accessible landmarks; no decorative dashboard clutter.
- **Verification evidence:** `WorkspaceShell` (`src/components/layout/workspace-shell.tsx`): desktop collapsible sidebar (w-72/w-16), mobile drawer with overlay + Escape close, header with mobile menu, collapse toggle, mock model selector, theme toggle, and sign-out; semantic landmarks (`header`, `main`, `nav`, `aside`), aria labels/expanded states. ThemeProvider (system/light/dark via external store; localStorage persistence) wired in the root layout. Routes: `/` (server-guarded) and `/c/[conversationId]` render inside the shell. Actual runs: format/lint/typecheck exit 0, unit tests pass, `pnpm build` passed (`/c/[conversationId]` dynamic, proxy recognized). Visual responsive verification at target widths requires an authenticated browser session (database unavailable, ADR-021) — pending.
- **Related files:** `src/app/`, `src/components/`, layout components

## MN-P03-002 — Build Sidebar, Grouping, and Search

- **Phase:** 03
- **Priority:** P0
- **Depends on:** MN-P03-001, MN-P02-006
- **Status:** REVIEW
- **Description:** Implement collapsible sidebar, date groups, pinned group, archived filter, and conversation search.
- **Acceptance criteria:** Search uses owned data; grouping correct; mobile drawer and keyboard support; empty/loading/error states.
- **Verification evidence:** `src/components/sidebar/sidebar.tsx` + pure `groupConversations` (`src/lib/chat/grouping.ts`): Pinned → Today → Yesterday → Previous 7/30 days → Older (+ Archived when toggled), case-insensitive title+message-content search over the Phase 03 mock store (owned-data API search already exists server-side from MN-P02-006; UI switches to it with the gateway in Phase 04), collapsed icon rail, mobile drawer, Ctrl/Cmd+K focuses search, loading and empty/no-match states. Unit tests cover grouping order, search, and archived filtering (`tests/unit/chat-store.test.ts`, included in the 44-test pass). Authenticated visual/E2E verification pending a database (ADR-021).
- **Related files:** `src/components/sidebar/`, search API integration

## MN-P03-003 — Implement Conversation Management UI

- **Phase:** 03
- **Priority:** P0
- **Depends on:** MN-P03-002, MN-P02-006
- **Status:** REVIEW
- **Description:** Add rename, pin/unpin, archive/unarchive, and delete actions with confirmation.
- **Acceptance criteria:** Actions persist; ownership enforced; accessible dialogs; destructive action confirmation.
- **Verification evidence:** Sidebar rows now have an actions menu (aria-haspopup/expanded, role=menu/menuitem, Escape closes): inline rename with auto-focus + blur/Enter commit, pin/unpin, archive/unarchive, and delete requiring explicit in-menu confirmation (deleting the active conversation navigates home). Actions persist through the Phase 03 mock store (localStorage); server-side ownership enforcement already exists in MN-P02-006 APIs and will be wired to this UI with the gateway. Store operations are unit-tested (rename/pin/archive/delete in `chat-store.test.ts`). Actual runs: lint (one aria warning found and fixed), typecheck, 44 unit tests, and build all pass. Authenticated browser verification pending a database (ADR-021).
- **Related files:** sidebar/conversation components, API clients

## MN-P03-004 — Implement Composer, Message List, and State Handling

- **Phase:** 03
- **Priority:** P0
- **Depends on:** MN-P03-003, MN-P02-007
- **Status:** REVIEW
- **Description:** Build multiline composer, message rendering shell, empty/loading/error/interrupted states, and scroll behavior.
- **Acceptance criteria:** Enter/Shift+Enter behavior; disabled reasons; stop control placeholder; accessible labels; mobile usability.
- **Verification evidence:** `Composer` (`src/components/chat/composer.tsx`): auto-resize textarea (max 200px), Enter sends / Shift+Enter newline via pure unit-tested `shouldSendMessageOnKeyDown`, send button disabled with reason text, stop button replaces send while streaming. `MessageList` (`src/components/chat/message-list.tsx`): loading skeletons, empty state, error banner with optional retry, cancelled/interrupted/failed notices, streaming indicator, copy-response button, near-bottom autoscroll + scroll-to-bottom control, aria-live region. `ChatWorkspace` wires send → mock streaming reply (interval chunks, stop finalizes as cancelled preserving partial content). Actual runs: lint (one unused eslint-disable directive found and removed), typecheck, 48 unit tests (incl. composer keydown + mock chunking), build all pass. Authenticated browser verification pending a database (ADR-021).
- **Related files:** `src/components/chat/`, composer components

## MN-P03-005 — Implement Safe Markdown and Shiki Code Blocks

- **Phase:** 03
- **Priority:** P0
- **Depends on:** MN-P03-004
- **Status:** REVIEW
- **Description:** Render Markdown without raw HTML, add Shiki highlighting and copy-code actions.
- **Acceptance criteria:** XSS attempts safe; dangerous links blocked; code copy works; mobile code scrolling; tests added.
- **Verification evidence:** `src/components/chat/markdown-message.tsx` (react-markdown 10.1.0 + remark-gfm 4.0.1 + shiki 4.6.1): raw HTML never rendered (no rehype-raw), custom `safeUrl` allowlist (http/https/mailto/tel/relative) drops `javascript:`/`data:` URLs, remote images return null (ADR-009), external links get `noopener noreferrer`, tables scroll horizontally, code blocks highlighted via Shiki `codeToHtml` (github-light/dark following the theme, plain fallback on failure) with language label + copy button. Wired as the assistant renderer in `ChatWorkspace`. SSR unit tests (`tests/unit/markdown.test.tsx`, 6 tests): bold/code rendering, `<script>` not emitted as an element, `javascript:` href blocked, safe https link attrs, no `<img>`, code-fence content escaped with Copy affordance. Actual runs: lint/typecheck exit 0, 54 unit tests pass, build passes. Browser clipboard/highlight visual check pending an authenticated session (ADR-021).
- **Related files:** Markdown/code components, sanitization utilities, tests

## MN-P03-006 — Implement Themes, Keyboard Shortcuts, and Accessibility

- **Phase:** 03
- **Priority:** P0
- **Depends on:** MN-P03-004
- **Status:** REVIEW
- **Description:** Add light/dark/system theme, focus states, keyboard shortcuts, reduced motion, and accessibility improvements.
- **Acceptance criteria:** Theme persists; focus visible; shortcuts do not fire while typing; accessible dialogs/menus.
- **Verification evidence:** ThemeProvider (system/light/dark, localStorage persistence, OS-change listener, external-store implementation) with header cycle toggle (Sun/Moon/Monitor + descriptive labels); visible `:focus-visible` rings and `prefers-reduced-motion` handling from MN-P01-003 globals. Keyboard: Ctrl/Cmd+K focuses the visible conversation search (duplicate-ID bug between desktop/mobile sidebars found and fixed via `searchInputId` + `data-conversation-search`), Ctrl/Cmd+Shift+O creates a new chat but is suppressed while typing in inputs/textareas/contentEditable, Escape closes the mobile drawer (which auto-focuses search on open). Actual runs: lint/typecheck exit 0, 54 unit tests pass, build passes. Full keyboard/screen-reader checks in an authenticated browser session remain pending a database (ADR-021).
- **Related files:** theme provider, chat shell, UI components

## MN-P03-007 — Implement Minimal Mock Chat Persistence Path

- **Phase:** 03
- **Priority:** P0
- **Depends on:** MN-P03-004, MN-P03-005, MN-P02-007
- **Status:** REVIEW
- **Description:** Create a development-only deterministic mock path that persists a user and assistant message so the UI works before the full gateway.
- **Acceptance criteria:** Clearly labeled mock data; no external provider; messages persist; temporary path is documented for replacement in Phase 04.
- **Verification evidence:** Phase 03 workspace runs entirely on the mock path (ADR-019): `useMockStore` (external-store over localStorage key `orvyneloa.mock.v1`, cross-tab `storage` sync) + deterministic seed conversations + `ChatWorkspace` send → chunked mock streaming (stop preserves partial content as `cancelled`). Mock labeling is visible in the sidebar footer, workspace banner, seed content, and this task record; no network/provider call is made. Persistence verified by pure round-trip tests including a simulated reload (serialize → parse restores both messages and parent linkage) in `tests/unit/chat-store.test.ts`; lint/typecheck exit 0 and 55 unit tests pass. Phase 04 must replace/harden this path with the server gateway + PostgreSQL (MN-P04-006) and remove the mock store from the chat route.
- **Related files:** mock chat route/service, chat components, ADR-019

## MN-P03-008 — Chat Workspace E2E and Phase Gate

- **Phase:** 03
- **Priority:** P0
- **Depends on:** MN-P03-001 through MN-P03-007
- **Status:** REVIEW
- **Description:** Run responsive, accessibility, search, persistence, and mock chat E2E tests; complete phase gate.
- **Acceptance criteria:** Workspace works at mobile/desktop widths; mock path persists; docs/progress/handover updated with actual evidence.
- **Verification evidence:** Gate executed code-first under ADR-021: `pnpm lint`/`typecheck`/`format:check` exit 0; unit tests 55/55 (incl. grouping/search, mock CRUD + reload round-trip, composer keydown, mock chunking, Markdown XSS/link/image/code safety); `pnpm test:integration` 1 skipped (no DB); `pnpm build` passed; Playwright 3/3 passed (unauthenticated `/` and `/c/[id]` redirect to login, login render). Responsive shell, drawer, menus, and states are implemented with aria labels/focus handling, but authenticated visual checks at 360/768/1440px and keyboard/screen-reader passes require a database-backed session and remain pending (ADR-021). Phase 03 tasks MN-P03-001…008 are REVIEW; the Phase 03 gate closes only with that live verification.
- **Related files:** `tests/e2e/`, `docs/TESTING.md`, `docs/PROGRESS.md`

---

# Phase 04 — AI Gateway and Streaming

## MN-P04-001 — Define Provider Adapter Interface and Normalized Events

- **Phase:** 04
- **Priority:** P0
- **Depends on:** MN-P03-008
- **Status:** REVIEW
- **Description:** Define provider-independent request, stream event, usage, finish, and error contracts.
- **Acceptance criteria:** No React/repository imports in adapters; types narrow; cancellation signal supported; documented.
- **Verification evidence:** `src/lib/ai/providers/types.ts` defines `ProviderAdapter.streamChat(request, signal): AsyncIterable<ProviderEvent>` with discriminated delta/usage/finish/error events, `NormalizedProviderError` codes (auth/rate-limit/quota/timeout/content-policy/invalid/unavailable/network/cancelled/unknown), reported-vs-estimated `ProviderUsage`, `ProviderChatRequest`, and registry metadata types (`ProviderDefinition`, `ModelDefinition`, `PricingStatus`). The module imports nothing (no React/Next/repository code). Unit tests cover the `providerError` helper; lint/typecheck exit 0 and full suite passes (57 tests). Live provider behavior is covered by MN-P04-002/003 tests.
- **Related files:** `src/lib/ai/providers/`, `src/types/`

## MN-P04-002 — Implement Deterministic Mock Provider

- **Phase:** 04
- **Priority:** P0
- **Depends on:** MN-P04-001
- **Status:** REVIEW
- **Description:** Implement mock streaming, usage, delay, cancellation, and failure modes.
- **Acceptance criteria:** Fully deterministic; no network; tests cover completion/error/cancel; mock data labeled.
- **Verification evidence:** `src/lib/ai/providers/mock.ts` (`MockProviderAdapter`, slug `mock`): deterministic reply from the last user message, fixed-size delta chunks with no timers/network/randomness, usage (synthetic reported counts via test hooks) then `finish/stop`; `mock.failAtChunk` injects a normalized error; aborted signal yields a single `cancelled` error. Tests (`tests/unit/mock-provider.test.ts`, 5 tests): determinism, delta reassembly, usage-before-finish, injected quota error without finish, pre-aborted cancellation, last-user-message selection. Lint/typecheck exit 0; targeted tests 5/5 pass. Delay injection intentionally omitted (no wall-clock dependence in tests).
- **Related files:** `src/lib/ai/providers/mock/`, tests

## MN-P04-003 — Implement OpenAI-Compatible Adapter

- **Phase:** 04
- **Priority:** P0
- **Depends on:** MN-P04-001
- **Status:** REVIEW
- **Description:** Implement an allowlisted HTTPS OpenAI-compatible adapter with normalized streaming/errors and server-only credentials.
- **Acceptance criteria:** Endpoint validation; no arbitrary URL; timeout/cancel; safe error mapping; tests use a local mock server only.
- **Verification evidence:** `src/lib/ai/providers/openai-compatible.ts` built on Vercel AI SDK 7.1.3 + `@ai-sdk/openai-compatible` 3.0.102 (installed types inspected: `createOpenAICompatible` settings incl. custom `fetch`, `fullStream` part shapes `text-delta.text`/`finish-step.usage`/`finish.finishReason`). Config validation requires HTTPS base URL, no embedded credentials/fragment, non-empty host allowlist containing the URL host, and a non-empty server-side key — no arbitrary/user URLs (ADR-010). `normalizeProviderSdkError` maps status/keywords to safe codes (auth, rate-limit vs quota, content-policy, invalid, timeout, unavailable, cancelled abort) without forwarding upstream messages. Tests use an injected mock `fetch` only (no network): config rejection cases, SSE deltas+usage+finish reassembly with Authorization assertion, and a 401 case proving the secret is not leaked. Lint/typecheck exit 0; targeted tests 5/5 pass. No external provider is configured or enabled (ADR-020).
- **Related files:** `src/lib/ai/providers/openai-compatible/`, env config, tests

## MN-P04-004 — Implement Provider and Model Registry

- **Phase:** 04
- **Priority:** P0
- **Depends on:** MN-P04-002
- **Status:** REVIEW
- **Description:** Seed and manage provider/model metadata, capabilities, context limits, enabled state, and verification data.
- **Acceptance criteria:** Mock models available; external disabled; registry matches schema; capability metadata validated.
- **Verification evidence:** `src/lib/ai/router/registry.ts`: `PROVIDERS` (mock enabled/no-consent; `openai-compatible` disabled/requires-consent) and `MODELS` (mock-fast 32k, mock-deep 64k, streaming+text, verified_free with zero prices and a verification timestamp); lookups by slug/id/key/provider and `validateModelDefinition` invariants (positive limits, known provider, verified-free requires zero prices + timestamp, freeEligible requires verified_free — fail-closed). Schema additions in `src/lib/db/schema.ts`: `user_settings`, `provider_consents`, `usage_logs` with FKs/indexes per docs/DATABASE.md; migration `drizzle/0004_phase04_core.sql` generated and `drizzle-kit check` passes (live apply pending ADR-021). Tests (`tests/unit/registry.test.ts`, 4 tests) cover shipped-state invariants and fail-open rejection; lint/typecheck exit 0, targeted tests pass.
- **Related files:** `src/lib/ai/router/`, `ai_providers`, `ai_models`, seeds

## MN-P04-005 — Implement Fail-Closed Free-Only Eligibility

- **Phase:** 04
- **Priority:** P0
- **Depends on:** MN-P04-004
- **Status:** REVIEW
- **Description:** Implement eligibility for enabled, consented, capability-matched, context-fit, verified-free, non-stale models.
- **Acceptance criteria:** Unknown/paid/stale/disabled/denied models ineligible; auto mode never selects paid; unit tests cover boundaries.
- **Verification evidence:** `src/lib/ai/router/eligibility.ts`: `evaluateEligibility` collects typed reason codes (provider/model disabled, consent required, missing capability, context too small, pricing unknown/paid/stale, not free-eligible) with a 30-day default pricing freshness window (ADR-004); `selectAutoModel` returns the first eligible candidate or null (never a paid model in free-only mode). Tests (`tests/unit/eligibility.test.ts`, 9 tests): shipped mocks eligible, unknown/paid rejected, stale rejected + fresh accepted at the boundary, nonzero-price rejection, consent/capability/context gates, disabled gates, paid allowed only with free-only off, auto-selection skipping paid and returning null when nothing is eligible. Lint/typecheck exit 0; targeted tests 9/9 pass.
- **Related files:** `src/lib/ai/router/`, tests, `docs/PROVIDERS.md`

## MN-P04-006 — Implement SSE Chat Orchestrator and Message Lifecycle

- **Phase:** 04
- **Priority:** P0
- **Depends on:** MN-P04-002, MN-P04-003, MN-P04-005
- **Status:** REVIEW
- **Description:** Implement `/api/chat` SSE, user/assistant persistence, idempotency, partial checkpoints, and terminal states.
- **Acceptance criteria:** Lifecycle correct; duplicate submission safe; no incomplete `completed`; provider/model recorded; integration tests.
- **Verification evidence:** `src/lib/ai/streaming/orchestrator.ts` + `src/app/api/chat/route.ts`: auth/origin/chat-rate-limit/idempotency-key validation, ownership preflight (404 JSON before SSE), user message persisted before inference, idempotency-key dedupe returning the existing turn without a second provider call, assistant record created pending→streaming before streaming, context built from the active branch only, partial content checkpointed (≥400 chars or ≥1s), terminal finalize via enforced lifecycle transitions (incomplete streams end interrupted/failed/cancelled, never completed), actual provider/model attribution stored on the message, and SSE events (`message.created`, `assistant.started`, `delta`, `usage`, `error`, `done`) with `X-Accel-Buffering: no`. Supporting modules: context builder + conservative estimator, streaming runner with idle-timeout/cancellation. Actual runs: lint/typecheck exit 0, build passed with `/api/chat` dynamic; unit tests for context/runner pass. Full suite: 88/89 in parallel — the auth-config import test timed out at 30s under worker contention on this low-end PC and passes alone and with a widened 60s timeout; no assertion was changed. End-to-end DB-backed chat flow pending a database (ADR-021).
- **Related files:** `src/lib/ai/streaming/`, `src/app/api/chat/`, tests

## MN-P04-007 — Implement Cancellation, Timeouts, and Interrupted Recovery

- **Phase:** 04
- **Priority:** P0
- **Depends on:** MN-P04-006
- **Status:** REVIEW
- **Description:** Add abort propagation, idle/request timeouts, stale-stream reconciliation, and safe retry policy.
- **Acceptance criteria:** Stop yields `cancelled`; disconnect does not become `completed`; stale streams become `interrupted`; no automatic midstream fallback.
- **Verification evidence:** Implemented with MN-P04-006 and covered by `tests/unit/streaming-runner.test.ts`: caller abort mid-stream → `cancelled` with partial content preserved; idle timeout (25ms test) → `interrupted` when deltas were emitted, `timeout` error code; pre-stream failure → `failed`; mid-stream failure → `interrupted` (never completed). Route links `request.signal` to the runner controller and aborts on client disconnect/cancel. Orchestrator fallback is pre-stream only (no delta emitted), retryable-only, excludes `rate_limited`/`quota_exhausted` (no quota circumvention), requires fallback enabled + consent + eligibility + a different provider. `reconcileStaleStreamingMessages` (messages repository) marks `streaming` rows older than 5 minutes as `interrupted` preserving partial content; the chat route runs it best-effort before each turn. Live disconnect/recovery behavior against a database remains pending (ADR-021).
- **Related files:** streaming module, chat route, recovery job/service, tests

## MN-P04-008 — Build Model Selector, Consent, and Fallback UI

- **Phase:** 04
- **Priority:** P0
- **Depends on:** MN-P04-005, MN-P04-006
- **Status:** REVIEW
- **Description:** Implement manual/auto selection, eligibility reasons, provider consent, free-only indicators, and fallback settings UI foundation.
- **Acceptance criteria:** Ineligible models disabled with reason; consent recorded; no silent fallback; provider identity visible.
- **Verification evidence:** New APIs: `GET /api/models` (registry catalog with server-evaluated eligibility reasons, consent state, freeOnly), `GET /api/providers`, `POST|DELETE /api/providers/[id]/consent` (slug-keyed; seeds the DB catalog row from the registry, upserts/revokes `provider_consents`), `GET/PATCH /api/settings` (freeOnly/fallbackEnabled upsert; full settings UI remains MN-P06-001). UI: `ModelSelector` in the shell header fetches the catalog (labels show provider + ineligibility reasons, ineligible options disabled, selection persisted to localStorage, mock fallback labeled when the API is unavailable); `/settings/providers` page lists providers with grant/revoke consent, a free-only toggle (confirmation before disabling), and a fallback toggle explaining pre-stream-only/no-quota-bypass rules. `ChatWorkspace` now uses the real SSE path for database conversations (optimistic temps reconciled by `message.created`, delta appends, stop aborts) while `mock-*` conversations keep the Phase 03 preview path. SSE/selection parsing is unit-tested (5 tests). Actual runs: lint/typecheck exit 0 (fetch-effect lint handled with justified disables after removing synchronous setState), 94 unit tests pass, build passes with all new routes. Browser verification against a live DB/auth session pending (ADR-021).
- **Related files:** `src/components/chat/`, settings components, provider APIs

## MN-P04-009 — Implement Usage Logging and Gateway Test Gate

- **Phase:** 04
- **Priority:** P0
- **Depends on:** MN-P04-006 through MN-P04-008
- **Status:** REVIEW
- **Description:** Record request usage evidence and run gateway/streaming test gate.
- **Acceptance criteria:** Reported vs estimated values distinct; latency/status/error/provider/model recorded; tests pass; Phase 04 docs updated.
- **Verification evidence:** Orchestrator inserts a `usage_logs` row per turn (MN-P04-006): provider/model slugs + catalog ids, request id, status (success/cancelled/interrupted/failed), error category, latency ms, and reported tokens only from provider usage events with estimated input/output stored in separate columns (never conflated); `summarizeUsage` aggregates counted/separate totals and `GET /api/usage` exposes summary + recent entries with reported/estimated distinct. Gateway gate executed 2026-12-10: format:check exit 0 (after CRLF→LF normalization; `git diff` shows no content churn from it), lint 0, typecheck 0, unit tests 94/94, integration 1 skipped (no DB), build passed (all Phase 04 routes present), Playwright 3/3 passed. One parallel full-suite run timed out the auth-config import test at 30s under worker contention on this low-end PC; it passes alone (17s) and its timeout was widened to 60s with assertions unchanged. Live DB-backed usage rows pending a database (ADR-021).
- **Related files:** `usage_logs`, gateway tests, `docs/TESTING.md`, `docs/PROGRESS.md`

---

# Phase 05 — Context and Advanced Chat

## MN-P05-001 — Implement Token Estimation and Context Budgeting

- **Phase:** 05
- **Priority:** P0
- **Depends on:** MN-P04-009
- **Status:** REVIEW
- **Description:** Build conservative token estimation, output reservation, system prompt budget, safety margin, and active-branch selection.
- **Acceptance criteria:** Never sends unrelated conversations; complete history preserved; boundary tests; truncation deterministic.
- **Verification evidence:** Hardened the Phase 04 context builder: selection is now a contiguous newest-first suffix (stops at the first message that does not fit instead of cherry-picking older smaller messages), system prompt is budgeted first with a hard error when it alone exceeds budget, and `resolveContextLimits` clamps user context/output settings to model limits while guaranteeing a positive input budget after output reservation + safety margin (throwing `ContextTooLargeError` otherwise). The orchestrator now resolves limits through this helper. Builder input is exactly one conversation's active branch (structural guarantee against cross-conversation leakage), and truncation never mutates stored history. Tests (`tests/unit/context-builder.test.ts`, 8 tests + existing runner/context tests): clamping, output reservation arithmetic, impossible-budget throw, contiguous-suffix selection, determinism, single-history construction, estimator monotonicity/overhead. Lint/typecheck exit 0; targeted tests 17/17 pass.
- **Related files:** `src/lib/ai/context/`, tests

## MN-P05-002 — Add Context Truncation Notice and Manual Reset

- **Phase:** 05
- **Priority:** P1
- **Depends on:** MN-P05-001
- **Status:** REVIEW
- **Description:** Inform the user when older context is omitted and provide manual context reset.
- **Acceptance criteria:** Notice is accurate; reset does not delete history; UI accessible; tests.
- **Verification evidence:** Orchestrator now emits a `context.truncated` SSE event (dropped count from the builder) before streaming; the real workspace shows an accessible (`role="note"`) banner formatted by the pure, unit-tested `formatContextNotice` helper (singular/plural, states history is preserved) with a Reset context button. Manual reset: `POST /api/conversations/[id]/context/reset` (auth + origin + API rate limit) sets `active_leaf_message_id = null` via `resetConversationContext` — stored messages are untouched and remain exportable via `branch=all`; UI confirms first, is disabled while streaming, and reloads the (now empty) active branch. Tests: context-notice unit tests (3) plus existing builder truncation tests pass; lint/typecheck exit 0. Browser verification against a live DB pending (ADR-021).
- **Related files:** context builder, chat UI, conversation settings

## MN-P05-003 — Implement Optional Summarization

- **Phase:** 05
- **Priority:** P2
- **Depends on:** MN-P05-002
- **Status:** REVIEW
- **Description:** Add optional summaries for older active-branch segments with explicit consent and attribution.
- **Acceptance criteria:** Summary cannot replace history; bounded cost/free policy respected; disabled by default if reliable implementation unavailable; tests.
- **Verification evidence:** Local extractive summarizer (`src/lib/ai/context/summarizer.ts`): disabled unless explicitly enabled, zero provider calls/cost, length-capped digest labeled as extractive. Schema: `conversation_summaries` table + `user_settings.summarization_enabled` (default false), migration `0005_summaries` generated (`drizzle-kit check` passes; live apply pending ADR-021). Repository enforces conversation ownership. Context builder accepts an optional summary only when it fits budget; orchestrator uses the latest stored summary only when the user enabled summarization, slicing covered messages for that request only — originals untouched. `POST /api/conversations/[id]/summaries` (auth/origin/rate-limited) refuses when disabled, summarizes all but the last 4 active-branch messages (or through a chosen message), and stores coverage ids + estimated tokens; settings page gained the opt-in toggle and the workspace a Summarize button. Tests (`tests/unit/summarizer.test.ts`, 5 tests): disabled-by-default, empty handling, digest content/estimate, length cap, builder fit/no-fit. Lint/typecheck exit 0.
- **Related files:** `conversation_summaries`, context module, tests

## MN-P05-004 — Implement Message Branching API and UI

- **Phase:** 05
- **Priority:** P0
- **Depends on:** MN-P04-009
- **Status:** REVIEW
- **Description:** Implement branch creation, active leaf updates, and branch navigation UI.
- **Acceptance criteria:** Old branches preserved; active path deterministic; parent/conversation invariants; export compatibility.
- **Verification evidence:** Pure path/sibling helpers (`src/lib/chat/branching.ts`: leaf→root walk with cycle/missing guards, sibling positions) shared by mock and API messages. Server: `setActiveLeafMessage` repository (ownership + same-conversation leaf invariants) and `POST /api/conversations/[id]/branches` returning the new active path; `GET .../messages` now also returns `activeLeafMessageId`. Mock store gained `activeLeafId` (seeded, updated on append, `setMockActiveLeaf`). UI: `MessageList` shows previous/next branch controls with position (`1/2`) for multi-response parents; real workspace loads `branch=all`, renders the active path, and persists switches via the branches endpoint (reverting on failure); mock workspace renders its active path with local switching. Tests (`tests/unit/branching.test.ts`, 4 tests): path walking, cycle guard, sibling positions, mock leaf updates. Lint/typecheck exit 0; targeted tests pass. Live branch switching against a DB pending (ADR-021).
- **Related files:** message repository/API, chat UI, tests

## MN-P05-005 — Implement Edit and Regenerate Flows

- **Phase:** 05
- **Priority:** P0
- **Depends on:** MN-P05-004
- **Status:** REVIEW
- **Description:** Add user-message editing and assistant regeneration as new branches with streaming.
- **Acceptance criteria:** Original immutable; new branch streams; ownership/idempotency; tests for edit/regenerate.
- **Verification evidence:** Orchestrator gained an internal existing-user mode (reply to a persisted user message; history = deterministic path to that message; assistant-row idempotency key dedupes regenerate retries). `POST /api/messages/[id]/edit` creates a sibling user message under the target's parent with key `edit:<clientRequestId>` (replaying the key reuses the same branch) and streams the reply; `POST /api/messages/[id]/regenerate` streams a sibling assistant reply under the same user message with key `regen:<clientRequestId>`. Originals are never mutated (append-only inserts). Shared SSE plumbing extracted to `chatSseResponse`. UI: Edit (inline editor, auto-focus, Save/Cancel) and Regenerate buttons in `MessageList`; mock workspace streams edit/regenerate replies incrementally, real workspace drains the SSE stream then reloads (server checkpoints persist throughout). Actual runs: lint/typecheck exit 0, 114 unit tests pass, build passes with both routes dynamic. Live DB-backed edit/regenerate verification pending (ADR-021).
- **Related files:** message APIs, chat orchestrator, chat UI, tests

## MN-P05-006 — Implement Markdown and JSON Export

- **Phase:** 05
- **Priority:** P0
- **Depends on:** MN-P05-004
- **Status:** REVIEW
- **Description:** Export active branch as Markdown and complete tree as JSON.
- **Acceptance criteria:** Ownership; safe filenames; no secrets; branch/attribution included; tests.
- **Verification evidence:** Pure export service (`src/lib/chat/export.ts`): Markdown renders only the active path with role/provider/model attribution and non-completed status markers; JSON (`orvyneloa.conversation` v1) contains the complete tree with whitelisted fields only (no idempotency keys, search vectors, error messages, or secrets). `GET /api/conversations/[id]/export?format=markdown|json` enforces session + ownership, validates format, and serves safe slugified attachment filenames (ADR-014). UI: real workspace gets Export Markdown/JSON download links; mock workspace exports Markdown client-side from its active path. Tests (`tests/unit/export.test.ts`, 4 tests): slug/filename safety, active-only Markdown, complete-tree JSON field whitelist, status markers. Lint/typecheck exit 0; targeted tests pass. Live download against a DB pending (ADR-021).
- **Related files:** export service/API, tests, ADR-014

## MN-P05-007 — Implement Interrupted-Stream Recovery and Safe Retry

- **Phase:** 05
- **Priority:** P0
- **Depends on:** MN-P04-007, MN-P05-005
- **Status:** REVIEW
- **Description:** Add recovery for stale streams and controlled retry/regeneration paths.
- **Acceptance criteria:** Stale state reconciled; partial content preserved; no duplicate provider calls; UI clearly distinguishes retry from completed.
- **Verification evidence:** Recovery already implemented in Phase 04 (`reconcileStaleStreamingMessages` preserves partial content and marks `interrupted`; runner cancel/timeout semantics) and now also runs on every `GET .../messages` read before serving the branch. Added pure `retry-policy` (`decideAutomaticRetry`: max one automatic attempt, pre-stream failures only, never for rate-limit/quota/auth/cancelled; `canManualRetry`: terminal non-completed only) with 4 unit tests, and the message list now labels failed/interrupted assistant actions "Retry" (aria-label "Retry response") vs "Regenerate" otherwise — retries always create new branches via MN-P05-005, so no duplicate provider call can occur for the same clientRequestId (edit/regenerate idempotency keys). Lint/typecheck exit 0; targeted tests pass. Live recovery against a database pending (ADR-021).
- **Related files:** recovery service, chat UI, tests

## MN-P05-008 — Context, Branching, and Recovery Phase Gate

- **Phase:** 05
- **Priority:** P0
- **Depends on:** MN-P05-001 through MN-P05-007
- **Status:** REVIEW
- **Description:** Run integration/E2E tests for continuity across refresh, model change, restart, branch/edit, and recovery.
- **Acceptance criteria:** All targeted tests pass; docs/progress/handover updated; no fabricated evidence.
- **Verification evidence:** Gate executed code-first under ADR-021 (2026-12-10): format:check pass (after LF normalization; no content churn), lint 0, typecheck 0, unit tests 122/122 (context budgeting/boundaries, truncation notice, summarizer, branching, export, retry policy, plus all prior suites), integration 1 skipped (no DB), build passed (all Phase 05 routes present), Playwright 3/3 passed. Continuity across refresh is unit-verified for the mock path (serialize/parse round-trip) and by construction for DB rows (active-leaf path queries); restart/model-change/authenticated-browser continuity requires a database and remains pending. Phase 05 tasks MN-P05-001…008 are REVIEW; the gate closes only with that live verification.
- **Related files:** test suites, `docs/TESTING.md`, `docs/PROGRESS.md`

---

# Phase 06 — Settings and Usage

## MN-P06-001 — Implement Settings Persistence, API, and UI

- **Phase:** 06
- **Priority:** P0
- **Depends on:** MN-P05-008
- **Status:** REVIEW
- **Description:** Build general settings page/API for defaults, theme, free-only, fallback, and data controls.
- **Acceptance criteria:** Settings persist; validation; free-only default; explicit confirmation for risky changes; tests.
- **Verification evidence:** Settings repository (`src/lib/db/repositories/settings.ts`: lazy upsert, fail-closed defaults freeOnly=true/fallback=false/summarization=false) + strict Zod schema (`src/lib/validation/settings.ts`: bounded limits, strict unknown-key rejection, pure `validateSettingsPatch` requiring explicit confirmation to disable free-only) + expanded `GET/PATCH /api/settings` (FK-existence checks for default provider/model, origin + rate limiting). `/settings/general` page (default model select from the eligibility-aware catalog, theme select synced to ThemeProvider, free-only/fallback/summarization toggles with confirm-before-disable, save/error states) under a new settings nav layout. Tests (`tests/unit/settings.test.ts`, 6 tests): schema strictness/bounds, confirmation rule, fail-closed defaults, usage-window bounds. Lint/typecheck/build pass (`/settings/general` route present). Persistence against a live DB pending (ADR-021).
- **Related files:** `src/app/settings/`, settings API, `user_settings`

## MN-P06-002 — Implement Provider Management and Consent UI

- **Phase:** 06
- **Priority:** P0
- **Depends on:** MN-P06-001
- **Status:** REVIEW
- **Description:** Build provider status, verification, enable/disable, and consent management.
- **Acceptance criteria:** External providers disabled by default; credentials never displayed; consent recorded/revoked; safe metadata edit.
- **Verification evidence:** `GET /api/providers` now reports per-provider enabled state (DB row wins over registry), notes, model count, and latest pricing-verification date, with consent correctly scoped to the current user (fixed a Phase 04 query that matched any user's consent). New `PATCH /api/providers/[id]` accepts strict metadata only (`isEnabled`, `displayName`, `notes` — endpoint/credential fields rejected by schema), seeds the catalog row from the registry when absent, and refuses to enable a consent-required provider without recorded consent (422). Providers page shows verification info and Enable/Disable + Grant/Revoke consent actions; no credential or endpoint is ever returned or editable. Tests (`tests/unit/providers-validation.test.ts`): metadata acceptance and endpoint/credential rejection. Lint/typecheck/build pass (provider PATCH route present). Live toggling against a DB pending (ADR-021).
- **Related files:** provider settings UI/API, `provider_consents`

## MN-P06-003 — Implement Model Management and Verification Metadata UI

- **Phase:** 06
- **Priority:** P0
- **Depends on:** MN-P06-002
- **Status:** REVIEW
- **Description:** Build model enable/disable, capability, context, and pricing verification display/edit rules.
- **Acceptance criteria:** Unknown/stale not free; source/date required; no arbitrary endpoint; tests.
- **Verification evidence:** `PATCH /api/models/[id]` (registry id or DB UUID; seeds catalog rows on first edit) with strict schema (no endpoint/credential fields, https-only source URL), merged-definition validation via registry invariants, and hard requirements when marking verified-free (zero prices + https source + verification timestamp, else 422). `GET /api/models` now exposes pricing fields. Pure `getPricingBadge` (verified-free/stale/unknown/paid) is unit-tested including the 30-day stale boundary. `/settings/models` page lists capabilities/context/pricing badges with source links, Enable/Disable, and a Mark-verified-free form (source required client- and server-side). Fixed the `ai_models.capabilities` TS type to `string[]` with migration `0006` (default `'[]'::jsonb` only). Lint/typecheck/build pass; pricing-badge/schema tests pass. Live catalog edits pending a DB (ADR-021).
- **Related files:** model settings UI/API, `ai_models`

## MN-P06-004 — Implement System Prompt, Context, and Output Controls

- **Phase:** 06
- **Priority:** P1
- **Depends on:** MN-P06-001
- **Status:** REVIEW
- **Description:** Add bounded system prompt, context limit, output limit, and reset controls.
- **Acceptance criteria:** Limits safe per model; unsupported parameters hidden; reset preserves history; tests.
- **Verification evidence:** General settings page gained a Prompt and limits section: system-prompt textarea (8000-char cap with counter, empty saves as null), context-token limit (256–1,000,000) and max-output (1–32,768) number inputs (empty = model default), Save limits, and a confirmed Reset that nulls all three user values without touching conversation history. Settings schema bounds are unit-tested (MN-P06-001) and the orchestrator clamps effective values to the selected model's hard limits via `resolveContextLimits` (MN-P05-001), reserving output + safety margin. Provider-specific parameters (e.g. temperature) are intentionally not exposed; the UI states this. Lint/typecheck/build pass. Live persistence pending a DB (ADR-021).
- **Related files:** settings UI/API, context config, tests

## MN-P06-005 — Implement Usage Overview and Quota Error Handling

- **Phase:** 06
- **Priority:** P0
- **Depends on:** MN-P04-009, MN-P06-001
- **Status:** REVIEW
- **Description:** Build usage overview with reported/estimated distinction, latency, errors, and provider quota evidence.
- **Acceptance criteria:** No invented quotas; distinct labels; bounded date range; tests.
- **Verification evidence:** `GET /api/usage` now parses a validated query (status/provider/limit), resolves a bounded window via `resolveUsageWindow` (default 30d, max 90d — unit-tested in MN-P06-001 suite), filters summary + recent queries in SQL, and returns window bounds. `/settings/usage` page offers 7/30/90-day range and status filters, a per-provider/model summary table with Reported vs Estimated columns always separate, failed counts, and recent rows showing status/error category/latency with quota shown only when `quotaMetadata` exists ("not reported" otherwise — nothing invented). Lint/typecheck/build pass (usage route present). Live rows pending a DB (ADR-021).
- **Related files:** usage page/API, `usage_logs`, tests

## MN-P06-006 — Implement Privacy Export/Deletion and Settings Phase Gate

- **Phase:** 06
- **Priority:** P0
- **Depends on:** MN-P06-001 through MN-P06-005
- **Status:** REVIEW
- **Description:** Add data export/deletion with explicit confirmation and run settings E2E/gate.
- **Acceptance criteria:** Ownership; typed confirmation for deletion; usage metadata behavior matches ADR-017; tests; docs updated.
- **Verification evidence:** `GET /api/data/export` returns one whitelisted JSON payload (account profile without password hashes/tokens, effective settings, all conversations with complete message trees via serializers that omit idempotency keys/search vectors/error messages, summaries, consents, last 500 usage rows) as a safe attachment. `POST /api/data/delete` requires a valid session, trusted origin, exact typed confirmation `DELETE` (Zod literal + pure helper), and a strict 3/hour deletion rate limit, then deletes the user row so FK cascades remove sessions/accounts/conversations/messages/settings/consents/summaries/usage (ADR-017 full-deletion semantics; catalog providers/models kept). `/settings/data` page provides the export download and typed-confirmation danger zone. Tests (`tests/unit/data-validation.test.ts`): exact-phrase rules and schema. Lint/typecheck/build pass. Actual export/delete against a database pending (ADR-021) — deliberately not exercised; no destructive operation was run.
- **Related files:** data settings UI/API, tests, ADR-017

---

# Phase 07 — Production Readiness

## MN-P07-001 — Complete Security Review and Fixes

- **Phase:** 07
- **Priority:** P0
- **Depends on:** MN-P06-006
- **Status:** TODO
- **Description:** Review auth, ownership, CSRF, XSS, SSRF, secrets, headers, rate limits, and billing policy; fix findings.
- **Acceptance criteria:** Release-blocking findings fixed or explicitly accepted; evidence recorded; no secret exposure.
- **Verification evidence:** None — not executed.
- **Related files:** `docs/SECURITY.md`, `docs/KNOWN_ISSUES.md`, security tests

## MN-P07-002 — Complete Integration Test Suite

- **Phase:** 07
- **Priority:** P0
- **Depends on:** MN-P07-001
- **Status:** TODO
- **Description:** Finish database/API integration tests including migrations, lifecycle, ownership, rate limits, and free-only enforcement.
- **Acceptance criteria:** Required scenarios pass; skipped tests documented; no weakened assertions.
- **Verification evidence:** None — not executed.
- **Related files:** `tests/integration/`, `docs/TESTING.md`

## MN-P07-003 — Complete Release E2E Suite

- **Phase:** 07
- **Priority:** P0
- **Depends on:** MN-P07-002
- **Status:** TODO
- **Description:** Finish Playwright coverage for login, chat, persistence, edit/regenerate, export, settings, and responsive behavior.
- **Acceptance criteria:** Release E2E suite passes against mock provider; artifacts/results recorded.
- **Verification evidence:** None — not executed.
- **Related files:** `tests/e2e/`, `docs/TESTING.md`

## MN-P07-004 — Build Production Dockerfile

- **Phase:** 07
- **Priority:** P0
- **Depends on:** MN-P07-001
- **Status:** TODO
- **Description:** Create a multi-stage, non-root production image with only required runtime assets.
- **Acceptance criteria:** Image builds; runs as non-root; no secrets in layers; health check; image size/resource measured.
- **Verification evidence:** None — not executed.
- **Related files:** `Dockerfile`, `.dockerignore`

## MN-P07-005 — Create Production Docker Compose Stack

- **Phase:** 07
- **Priority:** P0
- **Depends on:** MN-P07-004
- **Status:** TODO
- **Description:** Create app/database/optional Nginx Compose stack with private networks and persistent volume.
- **Acceptance criteria:** `docker compose config` validates; DB has no public port; health/restart/logging configured; no unrelated services touched.
- **Verification evidence:** None — not executed. Local Docker unavailable.
- **Related files:** `docker-compose.yml`, environment configuration

## MN-P07-006 — Configure Nginx, HTTPS, and SSE

- **Phase:** 07
- **Priority:** P0
- **Depends on:** MN-P07-005
- **Status:** TODO
- **Description:** Configure reverse proxy, TLS, security headers, request limits, and unbuffered SSE.
- **Acceptance criteria:** HTTPS works; HTTP redirects; SSE streams incrementally; headers verified; existing-proxy integration documented.
- **Verification evidence:** None — not executed.
- **Related files:** `nginx/`, `docs/DEPLOYMENT.md`

## MN-P07-007 — Implement and Test Backup/Restore

- **Phase:** 07
- **Priority:** P0
- **Depends on:** MN-P07-005
- **Status:** TODO
- **Description:** Create backup/restore scripts and verify restore into an isolated database.
- **Acceptance criteria:** Backup created; restore succeeds; app reads restored data; no production overwrite; evidence recorded.
- **Verification evidence:** None — not executed.
- **Related files:** `scripts/`, `docs/DEPLOYMENT.md`, `docs/TESTING.md`

## MN-P07-008 — Verify Health Checks, Rollback, and Resource Use

- **Phase:** 07
- **Priority:** P0
- **Depends on:** MN-P07-005, MN-P07-007
- **Status:** TODO
- **Description:** Validate health checks, application rollback, migration compatibility, and measured resource usage.
- **Acceptance criteria:** Health/rollback procedures tested; memory/CPU measured on representative environment; docs reflect actual values.
- **Verification evidence:** None — not executed.
- **Related files:** health route, Compose config, `docs/DEPLOYMENT.md`, `docs/PROGRESS.md`

## MN-P07-009 — Dependency Audit and Production Readiness Gate

- **Phase:** 07
- **Priority:** P0
- **Depends on:** MN-P07-001 through MN-P07-008
- **Status:** TODO
- **Description:** Audit dependencies, run all release checks, and close or accept remaining issues.
- **Acceptance criteria:** Lint/typecheck/unit/integration/E2E/build pass; compose config valid; security/backup checks pass; known issues recorded.
- **Verification evidence:** None — not executed.
- **Related files:** lockfile, audit output, `docs/TESTING.md`, `docs/PROGRESS.md`

---

# Phase 08 — Release

## MN-P08-001 — Audit Task Statuses and Release Scope

- **Phase:** 08
- **Priority:** P0
- **Depends on:** MN-P07-009
- **Status:** TODO
- **Description:** Review every task, evidence, dependency, deferred item, and release blocker.
- **Acceptance criteria:** No unverified task marked DONE; deferred scope explicit; release blockers identified.
- **Verification evidence:** None — not executed.
- **Related files:** `docs/TASKS.md`, `docs/PROGRESS.md`

## MN-P08-002 — Finalize Documentation Consistency

- **Phase:** 08
- **Priority:** P0
- **Depends on:** MN-P08-001
- **Status:** TODO
- **Description:** Align PRD, architecture, database, API, security, deployment, testing, and handover with implementation.
- **Acceptance criteria:** No contradictory claims; links valid; actual commands/results recorded; limitations accurate.
- **Verification evidence:** None — not executed.
- **Related files:** all documentation

## MN-P08-003 — Finalize CHANGELOG, README, and Deployment Guide

- **Phase:** 08
- **Priority:** P0
- **Depends on:** MN-P08-002
- **Status:** TODO
- **Description:** Update release notes, project overview, commands, and deployment procedures with verified information.
- **Acceptance criteria:** No planned command presented as available unless true; release notes accurate; deployment steps tested.
- **Verification evidence:** None — not executed.
- **Related files:** `CHANGELOG.md`, `README.md`, `docs/DEPLOYMENT.md`

## MN-P08-004 — Validate Release Candidate

- **Phase:** 08
- **Priority:** P0
- **Depends on:** MN-P08-003
- **Status:** TODO
- **Description:** Run final lint, typecheck, tests, build, compose, security, backup, and smoke checks on the release candidate.
- **Acceptance criteria:** All required checks pass; evidence recorded; no unresolved release blocker.
- **Verification evidence:** None — not executed.
- **Related files:** release evidence, `docs/TESTING.md`, `docs/PROGRESS.md`

## MN-P08-005 — Final Handover and Versioned Release Approval

- **Phase:** 08
- **Priority:** P0
- **Depends on:** MN-P08-004
- **Status:** TODO
- **Description:** Produce final handover, tag/version only with authorization, and obtain release approval.
- **Acceptance criteria:** Handover complete; version documented; Git tag/commit only if authorized; no live deployment without approval.
- **Verification evidence:** None — not executed.
- **Related files:** `docs/HANDOVER.md`, `docs/PROGRESS.md`, `CHANGELOG.md`, `AGENTS.md`

---

# Deferred Backlog — Future Scope

These tasks are explicitly outside the MVP. They are tracked so future agents do not accidentally implement them. They require a new product decision, security review, and explicit owner approval before moving to `READY`. They are excluded from active MVP completion calculations.

## MN-PF-001 — SaaS Billing and Subscriptions

- **Phase:** Deferred
- **Priority:** P3
- **Depends on:** New product decision and ADR
- **Status:** DEFERRED
- **Description:** Add subscriptions, plans, payment processing, and billing.
- **Acceptance criteria:** Not applicable until separately approved; no billing code may be added under the personal MVP.
- **Verification evidence:** None — deferred by `PRD.md`.
- **Related files:** `docs/PRD.md`, `docs/PLAN.md`

## MN-PF-002 — Public User Registration

- **Phase:** Deferred
- **Priority:** P3
- **Depends on:** New product decision and security architecture
- **Status:** DEFERRED
- **Description:** Allow public account creation.
- **Acceptance criteria:** Not applicable until approval; registration must remain disabled in the MVP.
- **Verification evidence:** None — deferred by `PRD.md` and `SECURITY.md`.
- **Related files:** `docs/PRD.md`, `docs/SECURITY.md`

## MN-PF-003 — Multi-Tenant Workspaces

- **Phase:** Deferred
- **Priority:** P3
- **Depends on:** New product decision and tenancy design
- **Status:** DEFERRED
- **Description:** Support teams, organizations, invitations, and tenant isolation.
- **Acceptance criteria:** Not applicable until approval; single-owner isolation remains the MVP model.
- **Verification evidence:** None — deferred by `PRD.md`.
- **Related files:** `docs/PRD.md`, `docs/DATABASE.md`

## MN-PF-004 — Local LLM Hosting or Ollama

- **Phase:** Deferred
- **Priority:** P3
- **Depends on:** New infrastructure decision
- **Status:** DEFERRED
- **Description:** Run local inference, model weights, or GPU workloads.
- **Acceptance criteria:** Not applicable until approval; Orvyneloa remains cloud-inference-only in the MVP.
- **Verification evidence:** None — deferred by `PRD.md`.
- **Related files:** `docs/PRD.md`, `docs/ARCHITECTURE.md`

## MN-PF-005 — Autonomous Tool Execution

- **Phase:** Deferred
- **Priority:** P3
- **Depends on:** New threat model and sandbox architecture
- **Status:** DEFERRED
- **Description:** Allow models to execute tools or actions autonomously.
- **Acceptance criteria:** Not applicable until approval; no tool execution exists in the MVP.
- **Verification evidence:** None — deferred by `PRD.md` and `SECURITY.md`.
- **Related files:** `docs/PRD.md`, `docs/SECURITY.md`

## MN-PF-006 — RAG, Embeddings, and Vector Search

- **Phase:** Deferred
- **Priority:** P3
- **Depends on:** New retrieval architecture and storage decision
- **Status:** DEFERRED
- **Description:** Add semantic retrieval, document ingestion, embeddings, and vector databases.
- **Acceptance criteria:** Not applicable until approval; MVP search remains PostgreSQL full-text search.
- **Verification evidence:** None — deferred by ADR-012.
- **Related files:** `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`

## MN-PF-007 — Voice Chat

- **Phase:** Deferred
- **Priority:** P3
- **Depends on:** New media/security design
- **Status:** DEFERRED
- **Description:** Add speech input/output.
- **Acceptance criteria:** Not applicable until approval; no voice features in the MVP.
- **Verification evidence:** None — deferred by `PRD.md`.
- **Related files:** `docs/PRD.md`

## MN-PF-008 — Image Generation

- **Phase:** Deferred
- **Priority:** P3
- **Depends on:** Provider/image safety design
- **Status:** DEFERRED
- **Description:** Generate or edit images through external providers.
- **Acceptance criteria:** Not applicable until approval; text chat only in the MVP.
- **Verification evidence:** None — deferred by `PRD.md`.
- **Related files:** `docs/PRD.md`

## MN-PF-009 — Web Browsing

- **Phase:** Deferred
- **Priority:** P3
- **Depends on:** SSRF and content-safety review
- **Status:** DEFERRED
- **Description:** Allow models or users to retrieve web content.
- **Acceptance criteria:** Not applicable until approval; no browsing in the MVP.
- **Verification evidence:** None — deferred by `PRD.md`.
- **Related files:** `docs/PRD.md`, `docs/SECURITY.md`

## MN-PF-010 — Plugin and Extension Marketplace

- **Phase:** Deferred
- **Priority:** P3
- **Depends on:** Sandbox/security architecture
- **Status:** DEFERRED
- **Description:** Support third-party plugins or extensions.
- **Acceptance criteria:** Not applicable until approval; no plugin system in the MVP.
- **Verification evidence:** None — deferred by `PRD.md`.
- **Related files:** `docs/PRD.md`, `docs/SECURITY.md`

## MN-PF-011 — Complex Workflow Automation

- **Phase:** Deferred
- **Priority:** P3
- **Depends on:** New orchestration design
- **Status:** DEFERRED
- **Description:** Add multi-step workflows, automation, and scheduling.
- **Acceptance criteria:** Not applicable until approval; no workflow engine in the MVP.
- **Verification evidence:** None — deferred by `PRD.md`.
- **Related files:** `docs/PRD.md`

## MN-PF-012 — Encrypted Runtime Credential Management

- **Phase:** Deferred
- **Priority:** P3
- **Depends on:** Security design and key-management ADR
- **Status:** DEFERRED
- **Description:** Allow provider credentials to be edited at runtime with authenticated encryption.
- **Acceptance criteria:** Not applicable until approval; MVP credentials remain server environment variables.
- **Verification evidence:** None — deferred by ADR-003.
- **Related files:** `docs/SECURITY.md`, `docs/DECISIONS.md`

## MN-PF-013 — Provider-Specific Exact Tokenizers

- **Phase:** Deferred
- **Priority:** P3
- **Depends on:** New dependency evaluation and ADR
- **Status:** DEFERRED
- **Description:** Replace or augment conservative estimation with exact provider tokenizers.
- **Acceptance criteria:** Not applicable until approval; current plan uses conservative estimation.
- **Verification evidence:** None — deferred by ADR-013.
- **Related files:** `docs/DECISIONS.md`, `docs/ARCHITECTURE.md`

## MN-PF-014 — Horizontal Scaling and Job Queue

- **Phase:** Deferred
- **Priority:** P3
- **Depends on:** New scaling architecture
- **Status:** DEFERRED
- **Description:** Add multiple app instances, queued work, and distributed coordination.
- **Acceptance criteria:** Not applicable until approval; deployment remains a single instance.
- **Verification evidence:** None — deferred by ADR-001/ADR-002.
- **Related files:** `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`

## MN-PF-015 — Public API or Third-Party Integrations

- **Phase:** Deferred
- **Priority:** P3
- **Depends on:** API versioning/security design
- **Status:** DEFERRED
- **Description:** Expose a public API or integrations for external clients.
- **Acceptance criteria:** Not applicable until approval; current APIs are private to the owner UI.
- **Verification evidence:** None — deferred by `PRD.md`.
- **Related files:** `docs/PRD.md`, `docs/API.md`

## MN-PF-016 — S3-Compatible Backup Storage

- **Phase:** Deferred
- **Priority:** P3
- **Depends on:** Deployment/storage decision
- **Status:** DEFERRED
- **Description:** Store encrypted backups in S3-compatible object storage.
- **Acceptance criteria:** Not applicable until approval; MVP uses local protected backups.
- **Verification evidence:** None — deferred by `docs/DEPLOYMENT.md`.
- **Related files:** `docs/DEPLOYMENT.md`, `docs/ARCHITECTURE.md`

---

## Status Summary

| Status | Count |
|---|---:|
| DONE | 24 |
| IN_PROGRESS | 0 |
| REVIEW | 38 |
| TODO | 14 |
| BLOCKED | 4 |
| READY | 0 |
| DEFERRED | 16 |
| **Active tasks** | **80** |
| **Total tracked** | **96** |

Active MVP completion is derived from the 80 Phase 00–08 tasks: 24 DONE (18 Phase 00 + MN-P01-001…006), 38 REVIEW (MN-P02-001…007, MN-P03-001…008, MN-P04-001…009, MN-P05-001…008 and MN-P06-001…006 code-complete, live DB/authenticated verification pending per ADR-021), 4 BLOCKED (MN-P01-007, MN-P01-008, MN-P02-008, MN-P02-009), 14 TODO (Phase 07: 9, Phase 08: 5). The 16 deferred tasks are excluded from MVP completion and must not be implemented without explicit approval.
