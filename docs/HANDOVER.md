# ModelNest — Handover

- **Last updated:** 2026-12-09 12:07 UTC
- **Version:** `0.1.0-alpha`
- **Current phase:** Phase 00 — Planning and Documentation
- **Active task:** `MN-P00-018` — Phase 00 Review and Approval Gate (`REVIEW`)
- **Last completed task:** `MN-P00-017` — Cross-Document Consistency Review
- **Git branch/worktree:** Not a Git repository. No branch, commit, or worktree exists.
- **Next task:** `MN-P00-018` review only. Do not start Phase 01 until approval.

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

- Phase 00 documentation set only.
- No application source code.
- No package manifest or lockfile.
- No database schema or migrations.
- No tests, build, containers, or deployment.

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

Phase 00 is complete except owner review/approval.

- `MN-P00-001` through `MN-P00-017`: documentation/validation work.
- `MN-P00-018`: `REVIEW`.
- Phase 01: not started.
- No Phase 00 approval is assumed.

## 4. Exact Remaining Work

1. Owner reviews the entire Phase 00 documentation set.
2. Owner requests revisions if needed.
3. Revise documentation and re-run consistency validation if changes are made.
4. Explicitly approve Phase 00 (`MN-P00-018`).
5. Optionally authorize Git initialization and commit.
6. Begin `MN-P01-001` only after approval.

Do not implement application features before approval.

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

Documentation checks:

- Required files created: 20/20 present, 0 empty.
- Relative Markdown links: 19 files scanned, 0 broken links.
- Task inventory: 96 tracked tasks total (80 active + 16 deferred); active state 17 DONE, 1 REVIEW, 62 TODO.
- No application tests/build/migrations/deployment run.
- No fabricated success claims.

## 8. Known Errors and Blockers

- Phase 00 approval pending (`MN-P00-018`).
- pnpm not activated.
- Docker/Compose not installed.
- `psql` not installed.
- Workspace is not a Git repository; no commit history.
- No external provider verified; external providers disabled.
- Free-only application filtering cannot guarantee zero provider charges.
- No application exists, so application tests/build are unavailable.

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

- Git initialized: **No**.
- Branch: **None**.
- Commit: **None**.
- Worktree: not applicable.
- Authorized first commit: **Not created**.
- Do not run `git init`, commit, push, force push, or reset without owner authorization.

## 11. Current Task Status

`MN-P00-018` is `REVIEW`.

Acceptance criteria:

1. Owner reviews the Phase 00 documentation.
2. Any requested revisions are completed and validated.
3. Owner explicitly approves Phase 00.
4. Phase 01 is not started before approval.

## 12. Recommended Next Task

**Review and approve Phase 00.**

If approved, the next implementation task is:

**`MN-P01-001` — Scaffold Next.js Application with Pinned pnpm**

Its acceptance criteria:

- Activate pinned pnpm via Corepack.
- Scaffold Next.js App Router with strict TypeScript.
- Create `package.json` and lockfile.
- Establish base package scripts.
- Start the application.
- Initialize Git only if separately authorized.
- Record actual command results.

Before starting it, read `docs/PLAN.md` Phase 01 and relevant decisions.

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
- [ ] Phase 00 owner approval.
- [ ] Next agent confirms working tree before changes.

## 14. Continuation Rule

A new agent must be able to continue from this repository without the previous chat. Read `AGENTS.md`, then this file, `PROGRESS.md`, and `TASKS.md`. Do not rely on hidden reasoning or conversation history. Preserve existing files and do not fabricate verification.
