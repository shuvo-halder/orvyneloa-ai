# Orvyneloa — Project Progress

- **Current version:** `0.1.0-alpha`
- **Current phase:** Phase 06 - Settings and Usage (code-first, ADR-021)
- **Last updated:** 2026-12-10 11:10 UTC
- **Last verified Git commit:** Branch `feat/phase-03-chat-workspace` (from `feat/phase-02-auth-persistence` @ `1a0cfa3`, pushed); per-task Phase 03 commits on that branch — see `git log`
- **Current active task:** none — MN-P03-001…008 REVIEW, MN-P02-008/009 BLOCKED
- **Last completed task:** `MN-P01-006` DONE; MN-P03-008 code-complete in REVIEW

## Verified Completed Work

- Repository and environment audited:
  - Empty starting workspace.
  - Not a Git repository.
  - Node.js `v24.11.1`, Corepack `0.34.2`, npx `11.6.2`.
  - pnpm, Docker/Compose, and `psql` unavailable.
- Phase 00 documentation baseline created:
  - `AGENTS.md`
  - `README.md`
  - `CHANGELOG.md`
  - `.env.example`
  - `docs/PRD.md`
  - `docs/ARCHITECTURE.md`
  - `docs/DATABASE.md`
  - `docs/API.md`
  - `docs/PLAN.md`
  - `docs/TASKS.md`
  - `docs/PROGRESS.md`
  - `docs/HANDOVER.md`
  - `docs/DECISIONS.md`
  - `docs/TESTING.md`
  - `docs/SECURITY.md`
  - `docs/DEPLOYMENT.md`
  - `docs/KNOWN_ISSUES.md`
  - `docs/PROVIDERS.md`
  - `docs/UI_UX.md`
  - `docs/SESSION_LOG.md`
- Phase 00 task inventory created with 80 active tasks plus a 16-task deferred backlog.
- Phase 00 approved by the owner on 2026-12-09 (`MN-P00-018` DONE).
- Phase 01 foundation implemented (no product features yet):
  - Next.js 16.5.1 App Router + React 19.3.1 scaffold with pinned pnpm 12.28.0 (`packageManager` + lockfile); production build passes; production server smoke returned HTTP 200.
  - Strict TypeScript (tsc 7.0.2 via `@typescript/native`; ESLint uses aliased TS 6), ESLint flat config, Prettier — lint/typecheck/format pass.
  - Tailwind CSS 4.3.5 + shadcn/ui conventions (`components.json`, `cn()`, `Button`) with light/dark design tokens from `UI_UX.md`; compiled CSS verified.
  - Zod server env validation (`src/lib/validation/env.ts`) with fail-closed production rules; fixture checks passed.
  - Vitest 5.1.2 unit harness: 11 tests pass. Playwright 1.65.2 Chromium harness: 1 smoke E2E passes.
  - Drizzle ORM 0.45.4 / Kit 0.31.11 / pg config, lazy client + readiness probe, foundation schema (`ai_providers`, `ai_models`, `rate_limits`) and generated migration `drizzle/0000_foundation.sql`; `drizzle-kit check` passes.
  - Development `docker-compose.yml` and `.dockerignore` created (unvalidated — Docker unavailable).
- No product features (auth, chat, providers) implemented yet.
- No secrets intentionally added.

## Task Status (Derived from `docs/TASKS.md`)

| Status | Count |
|---|---:|
| DONE | 24 |
| REVIEW | 38 |
| IN_PROGRESS | 0 |
| TODO | 14 |
| BLOCKED | 4 |
| READY | 0 |
| DEFERRED | 16 |
| **Active tasks** | **80** |
| **Total tracked** | **96** |

Derived active MVP task completion: **24 / 80 = 30.0%** (18 Phase 00 + MN-P01-001…006), plus 38 tasks in REVIEW (MN-P02-001…007, MN-P03-001…008, MN-P04-001…009, MN-P05-001…008). The 16 deferred tasks are outside the MVP and excluded from completion. Phases 02-05 are implemented and unit/build/E2E-verified without a database (135 unit tests, 3 E2E, build pass); live database and authenticated-browser behavior remain unverified. MN-P01-007/008 and MN-P02-008/009 are BLOCKED pending Docker/PostgreSQL availability (ADR-021).

## Pending Features

Phase 02-06 code are implemented in REVIEW (live DB verification pending). Remaining product work:
- Phase 07 production readiness.
- Phase 08 release.

Phase 01 foundation is implemented except live PostgreSQL/Docker verification.

## Blocked Tasks

- `MN-P01-007` — BLOCKED: Drizzle config/schema/migration generation done and `drizzle-kit check` passes, but applying migrations to a clean database and live connection test require Docker or PostgreSQL 16+, which are unavailable locally. An embedded-PostgreSQL verification attempt (outside the repo, in Temp) was interrupted by the owner, who then chose to skip live DB verification.
- `MN-P01-008` — BLOCKED: development `docker-compose.yml` created but `docker compose config`/startup unverified because Docker is not installed.
- `MN-P02-008` — BLOCKED: integration harness exists and correctly skips without a database (1 skipped); live auth/ownership API tests pending DB.
- `MN-P02-009` — BLOCKED: restart-persistence verification pending DB.
- Per ADR-021 the owner waived the live-DB gate for now (low-end PC, no Docker/PostgreSQL install) and instructed Phase 02 to proceed code-first. A clean-database migration run remains mandatory before any deployment/release claim.

## Test and Verification Results

| Check | Result |
|---|---|
| Environment inspection | Executed; results recorded |
| Application unit tests | Pass - 135/135 (`pnpm test`, Vitest) |
| Application integration tests | Harness ready; 1 skipped without DB (`pnpm test:integration`) — live run pending |
| Playwright E2E | Pass — 3/3 (unauthenticated `/` and `/c/[id]` → login; login render) |
| Lint / typecheck / format | Pass — exit 0 each |
| Build | Pass — `pnpm build` (Next.js 16.5.1); production smoke HTTP 200 |
| Database migrations | Generated + `drizzle-kit check` pass; applying to a clean DB NOT verified (BLOCKED) |
| Docker Compose config | Not verified — Docker unavailable (BLOCKED) |
| Documentation presence/consistency | 20/20 required files present, 0 empty, 19 Markdown files scanned, 0 broken relative links, 96 tracked tasks (80 active + 16 deferred) parsed consistently |
| Deployment | Not performed |

## Build Status

`pnpm build` passes on Next.js 16.5.1 (Turbopack) including `/api/chat`, `/api/models`, `/api/providers`, `/api/settings`, `/api/usage` routes.

## Deployment Status

- Not deployed.
- No VPS inspected or modified.
- No Docker image built.
- No backup/restore executed.
- Deployment remains a Phase 07 activity after approval.

## Open Risks and Blockers

1. Docker/Compose and `psql` are unavailable locally — MN-P01-007/008 BLOCKED (no live DB migration or compose validation).
2. Global `corepack enable` fails with EPERM in this environment; pnpm 12.28.0 was run via its verified `pnpm.mjs` entrypoint locally. The pinned `packageManager` field is authoritative for fresh machines.
3. The stock Corepack 0.34.2 cannot shim pnpm 12 (`pnpm.cjs` path); use a current Corepack or the direct entrypoint.
4. Per-task commits land on `feat/phase-04-ai-gateway`; owner merges later. `master` contains merged Phases 01–03 plus the Orvyneloa README.
5. No external provider has been verified; external providers are disabled by design.
6. Application-side free-only filtering cannot guarantee zero provider charges.
7. No integration tests, live migrations, or deployment have been executed (foundation unit/E2E/build have passed).

Detailed issues: `docs/KNOWN_ISSUES.md`.

## Overall Completion

- Phase 00 documentation: complete and approved.
- Phase 01 foundation: MN-P01-001…006 DONE; MN-P01-007/008 BLOCKED (environment).
- Phase 02 (auth/persistence), Phase 03 (chat workspace), Phase 04 (AI gateway), Phase 05 (context/advanced chat) and Phase 06 (settings/usage) code: implemented in REVIEW (live DB verification pending, ADR-021). Phases 07–08: not started.
- Derived task completion: 24/80 active tasks DONE (30.0%), plus 38 in REVIEW.
- No completion percentage is claimed for unbuilt features.

## Next Recommended Task

**Phase 07 - Production Readiness (`MN-P07-001`)** proceeds code-first under ADR-021 on a new branch `feat/phase-07-production`, building on Phases 00-06. Whenever a database becomes available, also unblock `MN-P01-007`/`MN-P01-008`/`MN-P02-008`/`MN-P02-009`:

1. `docker compose config`
2. `docker compose up` (db healthy, app starts)
3. `pnpm db:migrate` against the clean database (migrations 0000-0006)
4. `pnpm admin:provision`, then `pnpm test:integration`
5. Record actual results; move REVIEW tasks → DONE only with live evidence.

Do not claim release readiness until the clean-database migration gate passes.


## 2026-12-23 — High-severity issue batch #49–#53

Fixed on branch `fix-high-issues-49-53` (one commit per issue): SSRF DNS check + bracketed IPv6 (#49), DB one-active-assistant unique index migration `0008` + mid-stream branch/reset guard (#50), finalize/usage on all post-creation error paths + stale-pending reconciliation (#51), providers settings confirmations (#52), stream abort + workspace keying (#53). Unit tests 216/216, typecheck/lint/build pass. Live DB migration execution NOT verified (no Docker/PostgreSQL in the fixing VM). Next: Medium batch #54–#65.
