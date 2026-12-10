# ModelNest — Handover

- **Last updated:** 2026-12-10 05:58 UTC
- **Version:** `0.1.0-alpha`
- **Current phase:** Phase 01 — Project Foundation
- **Active task:** none — unblock MN-P01-007/008 (Docker/PostgreSQL), then Phase 02
- **Last completed task:** `MN-P01-006` — Playwright End-to-End Harness
- **Git branch/worktree:** Branch `master`, last verified commit `f018875`; working tree has uncommitted Phase 01 changes (plus an untracked `docs/gpt-plan.md` not created by this agent — do not touch it).
- **Next task:** Unblock `MN-P01-007`/`MN-P01-008` by providing Docker/PostgreSQL and running migration + compose verification.

## 1. Project Summary

ModelNest is a self-hosted, single-user, multi-model AI chat application. It uses a lightweight modular monolith architecture:

- Next.js App Router + TypeScript strict mode.
- PostgreSQL + Drizzle ORM.
- Better Auth.
- Tailwind CSS + shadcn/ui.
- Vercel AI SDK.
- SSE streaming.
- Docker Compose on a small Linux VPS.
- External cloud AI providers only; no local inference.

The product defaults to a fail-closed free-only policy, persists complete chat history, and keeps provider credentials server-side.

## 2. Current Implementation State

### Implemented

- Phase 00 documentation set (approved 2026-12-09).
- Phase 01 foundation scaffold (no product features):
  - Next.js 16.5.1 + React 19.3.1 App Router in `src/app/`; pinned pnpm 12.28.0 (`packageManager` + `pnpm-lock.yaml`); `pnpm build` passes; production smoke HTTP 200.
  - Strict TypeScript; ESLint flat config; Prettier; Tailwind CSS 4.3.5 + shadcn/ui conventions + design tokens; minimal `Button` primitive rendered on the home page.
  - Zod server env validation in `src/lib/validation/env.ts`.
  - Vitest: 11 unit tests pass. Playwright Chromium: 1 smoke E2E passes.
  - Drizzle ORM/Kit config, lazy pg client, foundation schema (`ai_providers`, `ai_models`, `rate_limits`), generated migration `drizzle/0000_foundation.sql`; `drizzle-kit check` passes.
  - Development `docker-compose.yml` + `.dockerignore` (unvalidated: Docker unavailable).
- Not implemented: authentication, conversations/messages, chat UI, AI gateway, settings, deployment (Phases 02–08). Live DB migration and compose startup are NOT verified (MN-P01-007/008 BLOCKED).

### Documentation Created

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

## 3. Current Phase and Gate

Phase 00 is approved and complete. Phase 01 is partially complete:

- `MN-P00-001`…`MN-P00-018`: DONE (approval recorded 2026-12-09).
- `MN-P01-001`…`MN-P01-006`: DONE.
- `MN-P01-007`, `MN-P01-008`: BLOCKED (Docker/PostgreSQL unavailable; owner chose to skip the temporary embedded-PostgreSQL workaround).

## 4. Exact Remaining Work

1. Provide Docker Engine/Desktop (or PostgreSQL 16+) in the development environment.
2. Run `docker compose config` and `docker compose up`; verify db health + app start.
3. Run `pnpm db:migrate` against the clean database; verify tables exist.
4. Record actual results; mark MN-P01-007/008 DONE with evidence.
5. Optionally authorize a Git commit for Phase 01.
6. Begin `MN-P02-001` (Better Auth generated schema) only after the Phase 01 gate is satisfied or explicitly waived by the owner.

Do not fabricate migration/compose results. Do not touch the untracked `docs/gpt-plan.md`.

## 5. Relevant Files

### Start Here

- `AGENTS.md`
- `docs/HANDOVER.md`
- `docs/PROGRESS.md`
- `docs/TASKS.md`

### Requirements and Design

- `docs/PRD.md`
- `docs/ARCHITECTURE.md`
- `docs/DATABASE.md`
- `docs/API.md`
- `docs/UI_UX.md`
- `docs/SECURITY.md`
- `docs/PROVIDERS.md`

### Planning and Evidence

- `docs/PLAN.md`
- `docs/DECISIONS.md`
- `docs/TESTING.md`
- `docs/DEPLOYMENT.md`
- `docs/KNOWN_ISSUES.md`
- `docs/SESSION_LOG.md`

## 6. Important Architectural Decisions

- ADR-001: Lightweight modular monolith.
- ADR-002: PostgreSQL-only state, database-backed rate limiting.
- ADR-003: Provider-independent gateway; server-side credentials.
- ADR-004: Fail-closed free-only default; 30-day pricing freshness.
- ADR-005: SSE streaming with lifecycle and idempotency.
- ADR-006: Message tree with active leaf.
- ADR-007: Better Auth schema generated, not hand-written.
- ADR-008: Server-side authorization is authoritative.
- ADR-009: Safe Markdown; no raw HTML or remote images by default.
- ADR-010: Fixed server-side provider endpoints.
- ADR-011: Docker Compose with optional Nginx; no public DB port.
- ADR-012: PostgreSQL full-text search; no vector DB.
- ADR-013: Conservative token estimation first.
- ADR-014: Markdown active branch; JSON complete tree.
- ADR-015: No AI-generated conversation titles.
- ADR-016: English UI/docs; Bengali owner communication.
- ADR-017: Retain content-free usage metadata after conversation deletion.
- ADR-018: Git initialization/commits require authorization.
- ADR-019: Development-only mock persistence path in Phase 03.
- ADR-020: External providers disabled until verified.

Full detail: `docs/DECISIONS.md`.

## 7. Last Executed Verification and Actual Results

Environment checks:

- `Get-ChildItem -Force`: initially empty working directory.
- `git rev-parse --is-inside-work-tree`: failed; not a Git repository.
- `node --version`: `v24.11.1`.
- `corepack --version`: `0.34.2`.
- `npx --version`: `11.6.2`.
- `pnpm --version`: command not found.
- `docker --version`: command not found.
- `docker compose version`: command not found.
- `psql`: command not found.
- OS: Windows NT `10.0.19045`.

Documentation checks (Phase 00):

- Required files created: 20/20 present, 0 empty.
- Relative Markdown links: 19 files scanned, 0 broken links.
- Task inventory: 96 tracked tasks total (80 active + 16 deferred).
- No fabricated success claims.

Phase 01 checks (2026-12-09/10 session):

- `pnpm build` — passed (Next.js 16.5.1); production smoke HTTP 200 with ModelNest content.
- `pnpm lint` / `pnpm typecheck` / `pnpm format:check` — exit 0.
- `pnpm test` — 11/11 unit tests passed.
- `pnpm test:e2e` — 1/1 Chromium smoke passed.
- `drizzle-kit generate` + `drizzle-kit check` — passed; migration file generated.
- `docker compose config`, live `pnpm db:migrate`, deployment — NOT run (Docker/PostgreSQL unavailable; owner chose to skip the embedded-PostgreSQL workaround).

## 8. Known Errors and Blockers

- MN-P01-007/008 BLOCKED: Docker/Compose and `psql` unavailable; live migration/compose unverified (KI-002/KI-003).
- Global `corepack enable` fails EPERM here; pnpm 12.28.0 runs via its `pnpm.mjs` entrypoint locally. Stock Corepack 0.34.2 cannot shim pnpm 12 — use current Corepack on fresh machines (KI-001 updated).
- TypeScript side-by-side: `tsc` is TS 7.0.2 (`@typescript/native`), ESLint uses aliased TS 6; pnpm reports 2 peer warnings (expected per Next 16 docs) while lint/typecheck/build pass.
- Phase 01 changes uncommitted; no commit/push authorized yet.
- No external provider verified; external providers disabled.
- Free-only application filtering cannot guarantee zero provider charges.
- Untracked `docs/gpt-plan.md` exists in the working tree and was not created by the Phase 01 agent — preserve it.

See `docs/KNOWN_ISSUES.md` for severity, reproduction, and proposed fixes.

## 9. Environment Requirements (No Secrets)

- Node.js LTS.
- Corepack + pinned pnpm.
- Docker Engine and Docker Compose for container checks.
- PostgreSQL 16+ for non-Docker local development.
- Git only with owner authorization.
- Environment values from `.env.example`; real secrets remain local and are never documented.

Current local environment is Windows 10. Target deployment is Linux VPS.

## 10. Git and Worktree Status

- Git initialized: **Yes** (by owner; branch `master`, remote `origin`).
- Last verified commit: `f018875` (`feat: project stracture`).
- Worktree: Phase 01 changes uncommitted (modified `AGENTS.md`, `docs/TASKS.md`, etc.; many new scaffold files). Untracked `docs/gpt-plan.md` is not agent-created — preserve it.
- Do not commit, push, force push, or reset without owner authorization. Suggested commit message for Phase 01 foundation: `feat: phase 01 foundation scaffold (MN-P01)` — only when authorized.

## 11. Current Task Status

No task is IN_PROGRESS. MN-P01-007 and MN-P01-008 are BLOCKED.

Acceptance criteria to unblock:

1. Docker (or PostgreSQL 16+) available.
2. `docker compose config` validates; stack starts; db healthy.
3. `pnpm db:migrate` applies `drizzle/0000_foundation.sql` to a clean database.
4. Actual results recorded in TASKS/TESTING/SESSION_LOG.

## 12. Recommended Next Task

**Unblock MN-P01-007/008, then `MN-P02-001` — Integrate Better Auth Schema and Migration.**

MN-P02-001 acceptance criteria:

- Configure pinned Better Auth and commit its official generated Drizzle schema/migration.
- User ID/FK types documented; migration applies to a clean database; no guessed auth DDL (ADR-007).

Before starting Phase 02, read the installed Next.js 16 docs in `node_modules/next/dist/docs/` for any framework APIs used.

## 13. Handover Checklist

- [x] Project purpose documented.
- [x] Current state documented.
- [x] Active task and exact remaining work documented.
- [x] Relevant files linked.
- [x] Decisions recorded.
- [x] Actual verification results recorded.
- [x] Known issues and blockers recorded.
- [x] Environment requirements documented without secrets.
- [x] Git status recorded.
- [x] Next task and acceptance criteria documented.
- [x] Phase 00 owner approval.
- [x] Next agent confirms working tree before changes.
- [ ] Docker/PostgreSQL verification (MN-P01-007/008).
- [ ] Phase 01 Git commit (requires authorization).

## 14. Continuation Rule

A new agent must be able to continue from this repository without the previous chat. Read `AGENTS.md`, then this file, `PROGRESS.md`, and `TASKS.md`. Do not rely on hidden reasoning or conversation history. Preserve existing files and do not fabricate verification.
