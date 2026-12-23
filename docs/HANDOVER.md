# Orvyneloa — Handover

- **Last updated:** 2026-12-23 (High issue batch #49–#53; see SESSION_LOG tail — older state text below is partly stale, tracked as issue #48)
- **Version:** `0.1.0-alpha`
- **Current phase:** Phase 06 — Settings and Usage (code-first, ADR-021)
- **Active task:** none — MN-P06-001…006 REVIEW, MN-P02-008/009 BLOCKED
- **Last completed task:** `MN-P01-006` DONE; MN-P06-006 code-complete in REVIEW
- **Git branch/worktree:** Feature branch `feat/phase-06-settings-usage` (owner merges later), per-task commits; `master` contains merged Phases 00-03 + Orvyneloa README (`7656e04`, pushed); phase-04/05 branches pushed. Untracked `docs/gpt-plan.md` is not agent-created - do not touch it.
- **Next task:** Phase 07 (`MN-P07-001`) on new branch `feat/phase-07-production`, or unblock DB verification when PostgreSQL/Docker is available.

## 1. Project Summary

Orvyneloa is a self-hosted, single-user, multi-model AI chat application. It uses a lightweight modular monolith architecture:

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
- Phase 02 code-first (ADR-021, all REVIEW pending live DB): Better Auth config + CLI-generated schema/migration (`drizzle/0001_auth.sql`), idempotent admin provisioning, login/logout UI + `/api/auth/[...all]`, server guards + Next 16 proxy, origin validation, PostgreSQL-backed rate limiting (login hook), `conversations`/`messages` schemas + migrations (`0002`/`0003`), repositories, and conversation/message APIs. Unit tests 38/38 at that checkpoint, lint/typecheck/build pass, E2E 2/2 (redirect + login render).
- Phase 03 code-first (ADR-021, all REVIEW pending live DB/authenticated browser): responsive workspace shell + sidebar (grouping/search/management), composer/message list with states, safe Markdown/Shiki rendering, theme/shortcuts/a11y, and a localStorage mock persistence path (ADR-019) with simulated streaming. Unit tests 55/55 at that checkpoint, E2E 3/3, build passes.
- Phase 04 code-first (ADR-021, all REVIEW pending live DB): provider adapter contract, deterministic mock provider, Vercel AI SDK OpenAI-compatible adapter (disabled/unconfigured), registry + fail-closed eligibility, context builder, streaming runner (idle timeout/cancel), SSE `/api/chat` orchestrator with lifecycle/idempotency/partial checkpoints/pre-stream-only fallback, model selector + consent/settings APIs + providers page, usage logging + `/api/usage`. Unit tests 94/94, E2E 3/3, build passes; integration skipped (no DB).
- Phase 05 code-first (ADR-021, all REVIEW pending live DB/authenticated browser): hardened context budgeting (contiguous suffix + limit clamping), truncation notice + manual reset, opt-in local extractive summarization (migration 0005), branching API/UI (active leaf, sibling switcher), edit/regenerate flows (new branches, idempotent), Markdown/JSON export, retry policy + recovery-on-read. Unit tests 122/122, E2E 3/3, build passes; integration skipped (no DB).
- Phase 06 code-first (ADR-021, all REVIEW pending live DB): full settings persistence/API/UI (general, providers+consent, models+pricing verification, prompt/limits, usage overview, data export/deletion). Unit tests 135/135, E2E 3/3, build passes; integration skipped (no DB).
- Not implemented: production deployment (Phase 07), release (Phase 08). No external provider is configured. Live DB migration, compose startup, integration, restart-persistence, and authenticated visual checks are NOT verified (MN-P01-007/008, MN-P02-008/009 BLOCKED).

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

Phase 00 is approved and complete. Phase 01 is complete except live DB/Docker verification. Phases 02-06 are code-complete in REVIEW:

- `MN-P00-001`…`MN-P00-018`: DONE (approval recorded 2026-12-09).
- `MN-P01-001`…`MN-P01-006`: DONE. `MN-P01-007`, `MN-P01-008`: BLOCKED (Docker/PostgreSQL unavailable; ADR-021).
- `MN-P02-001`…`MN-P02-007`, `MN-P03-001`…`MN-P03-008`, `MN-P04-001`…`MN-P04-009`: REVIEW (implemented and unit/build/E2E-verified; live DB/authenticated-browser behavior pending).
- `MN-P02-008`, `MN-P02-009`: BLOCKED (integration/restart verification needs a database).

## 4. Exact Remaining Work

1. Phase 07 (`MN-P07-001` onward, branch `feat/phase-07-production`) may proceed code-first under ADR-021 for buildable artifacts; its live gates (Docker/Nginx/backup/restore) additionally need Docker/PostgreSQL.
2. When a database is available (Docker/PostgreSQL 16+): `docker compose config` → `docker compose up` → `pnpm db:migrate` (0000–0004) → `pnpm admin:provision` → `pnpm test:integration` → restart-persistence + authenticated visual checks. Record results; move REVIEW tasks → DONE and unblock MN-P01-007/008, MN-P02-008/009 only with live evidence.
3. Owner merges feature branches into `master` (Phases 02+03 already merged via PR #1/#2; Phase 04/05 branches pushed at phase completion).

Do not fabricate migration/compose/integration results. Do not touch the untracked `docs/gpt-plan.md`.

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

Phase 01 checks (2026-12-09/10 session, historical):

- `pnpm build` — passed (Next.js 16.5.1); production smoke HTTP 200 with Orvyneloa content.
- `pnpm lint` / `pnpm typecheck` / `pnpm format:check` — exit 0.
- `pnpm test` — 11/11 unit tests passed.
- `pnpm test:e2e` — 1/1 Chromium smoke passed.
- `drizzle-kit generate` + `drizzle-kit check` — passed; migration file generated.
- `docker compose config`, live `pnpm db:migrate`, deployment — NOT run (Docker/PostgreSQL unavailable; owner chose to skip the embedded-PostgreSQL workaround).

Phase 02 checks (2026-12-10 session, code-first per ADR-021):

- Better Auth CLI `generate` (drizzle/postgresql, UUID ids) — produced `src/lib/db/auth-schema.ts`; `drizzle-kit generate` ×3 (`0001_auth`, `0002_conversations`, `0003_messages`) + `check` passed. No migration was applied (no database).
- `pnpm lint` / `pnpm typecheck` / `pnpm format:check` — exit 0.
- `pnpm test` — 38/38 unit tests passed (auth config, provisioning validation, guards/origin, rate limiting, schemas, repositories' pure logic, env).
- `pnpm test:e2e` — 2/2 passed (unauthenticated redirect, login render).
- `pnpm test:integration` — 1 skipped (no database; a skip is not a pass).
- `pnpm build` — passed; routes include `/api/auth/[...all]`, `/api/conversations`, `/api/conversations/[id]`, `/api/conversations/[id]/messages`, `/login`, proxy. Build warns about missing base URL/default secret without env (production env validation required).
- Provisioning script executed with a short password — exit 1 with policy message, password not printed. Actual admin creation pending DB.

## 8. Known Errors and Blockers

- MN-P01-007/008 and MN-P02-008/009 BLOCKED: Docker/Compose and `psql` unavailable; live migration/compose/integration/restart unverified (KI-002/KI-003, ADR-021).
- Global `corepack enable` fails EPERM here; pnpm 12.28.0 runs via its `pnpm.mjs` entrypoint locally. Stock Corepack 0.34.2 cannot shim pnpm 12 — use current Corepack on fresh machines (KI-001 updated).
- TypeScript side-by-side: `tsc` is TS 7.0.2 (`@typescript/native`), ESLint uses aliased TS 6; pnpm reports 2 peer warnings (expected per Next 16 docs) while lint/typecheck/build pass.
- Phase 01 committed as `e5d7e5d` and pushed to `origin/master`; Phase 02 committed on `feat/phase-02-auth-persistence` (`1a0cfa3`, pushed); Phase 03 commits land on `feat/phase-03-chat-workspace` after each task (owner workflow).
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

- Git initialized: **Yes** (by owner; branches `master` + feature branches, remote `origin`).
- `master`: `e5d7e5d` (`feat: phase 01 foundation scaffold (MN-P01)`), pushed to `origin/master`.
- `feat/phase-02-auth-persistence`: `1a0cfa3`, pushed.
- Active branch: `feat/phase-04-ai-gateway` (branched from `master` @ `7656e04`) - per-task commits; owner merges later. See `git log` on this branch for exact Phase 04 commits.
- Worktree: Untracked `docs/gpt-plan.md` is not agent-created — preserve it and keep it out of commits.
- Push only when the owner asks (phase-complete push is the current instruction).

## 11. Current Task Status

No task is IN_PROGRESS. MN-P02-001…007, MN-P03-001…008 and MN-P04-001…009 are REVIEW (code-complete, live DB verification pending), including all of Phase 05 and Phase 06. MN-P01-007/008 and MN-P02-008/009 are BLOCKED.

Acceptance criteria to unblock:

1. Docker (or PostgreSQL 16+) available.
2. `docker compose config` validates; stack starts; db healthy.
3. `pnpm db:migrate` applies migrations 0000-0006 to a clean database.
4. `pnpm admin:provision` creates the administrator; `pnpm test:integration` and restart-persistence checks pass.
5. Actual results recorded in TASKS/TESTING/SESSION_LOG.

## 12. Recommended Next Task

**Phase 07 - Production Readiness (`MN-P07-001`: security review and fixes), code-first under ADR-021 on new branch `feat/phase-07-production`**, or unblock the DB verification tasks above when a database is available.

Before writing Next.js code, read the relevant guide in the installed `node_modules/next/dist/docs/` (Next.js 16.5.1 breaking changes; `next dev` also maintains the agent-rules blocks in `AGENTS.md`).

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
- [ ] Docker/PostgreSQL verification (MN-P01-007/008, MN-P02-008/009).
- [x] Phase 01 Git commit (`e5d7e5d`, pushed).
- [x] Phase 02 Git commit (`1a0cfa3` on feature branch, pushed).
- [ ] Phase 03 Git commits pushed at phase completion (owner merges later).

## 14. Continuation Rule

A new agent must be able to continue from this repository without the previous chat. Read `AGENTS.md`, then this file, `PROGRESS.md`, and `TASKS.md`. Do not rely on hidden reasoning or conversation history. Preserve existing files and do not fabricate verification.
