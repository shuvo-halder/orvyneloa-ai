# AGENTS.md — Orvyneloa Persistent Agent Instructions

Orvyneloa is a self-hosted, single-user, multi-model AI chat application. It is a lightweight modular monolith built with Next.js, TypeScript, PostgreSQL, Drizzle ORM, Better Auth, Tailwind CSS, shadcn/ui, and the Vercel AI SDK. It uses external cloud AI APIs only; it does not run local inference.

This file is the concise operating contract for every AI coding agent. Detailed requirements live in `docs/`; do not duplicate them here.

## Current Repository State

- Version: `0.1.0-alpha`
- Phase: Phase 06 — Settings and Usage (code-first per ADR-021; MN-P06-001…006 REVIEW). MN-P05-001…008 REVIEW, MN-P04-001…009 REVIEW, MN-P03-001…008 REVIEW, MN-P02-001…007 REVIEW, MN-P02-008/009 BLOCKED; MN-P01-001…006 DONE, MN-P01-007/008 BLOCKED.
- Application implementation: foundation + Phase 02 auth/persistence + Phase 03 chat workspace UI + Phase 04 AI gateway + Phase 05 context/advanced chat (budgeting/truncation notices/reset, opt-in local summarization, branching/edit/regenerate, Markdown/JSON export, retry policy/recovery-on-read) + Phase 06 settings/usage (full settings persistence/API/UI, provider/model management with consent and pricing verification, prompt/limit controls, usage overview, data export/deletion). Builds and unit/E2E tests pass without a DB; no live DB verification yet (owner's low-end PC has no Docker/PostgreSQL; ADR-021). The project was renamed from the original codename to Orvyneloa everywhere (public name, code, docs, Docker/env, UI strings, storage keys) in issue #34; historical session-log entries retain the old name.
- Phase 00: approved by the owner on 2026-12-09 (`MN-P00-018` DONE).
- Git: `master` contains merged Phases 00–03 + Orvyneloa README (`7656e04`, pushed); active branch `feat/phase-06-settings-usage` with per-task commits. Do not push or merge without owner instruction (phase-complete push is the current instruction).
- Read `node_modules/next/dist/docs/` before writing Next.js code; this Next.js version (16.5.1) has breaking changes from older versions.

Authoritative live state is in `docs/PROGRESS.md` and `docs/HANDOVER.md`.

## Mandatory Session Startup Procedure

1. Read this file.
2. Read `docs/HANDOVER.md`.
3. Read `docs/PROGRESS.md`.
4. Read `docs/TASKS.md`.
5. Read the relevant requirements in `docs/PRD.md` and decisions in `docs/DECISIONS.md`.
6. Inspect Git status and recent commits, if Git exists.
7. Inspect the source files related to the active task.
8. Compare recorded progress with the actual working tree.
9. Identify the next eligible unfinished task.
10. Present a concise execution plan before modifying files.

Never assume the working tree is clean. Preserve user changes. Never recreate completed work merely because a new agent started.

## Architecture Constraints

- Keep the **lightweight modular monolith** architecture.
- Next.js App Router serves both UI and protected API route handlers.
- PostgreSQL is the only stateful application datastore for the MVP.
- Do not add Redis, Kubernetes, a vector database, or unnecessary microservices.
- Do not require Ollama, local LLM inference, a GPU, or model weights.
- Provider credentials remain server-side environment variables for the MVP.
- Browser clients must never call AI providers directly.
- All protected pages and APIs require server-side authentication and resource ownership checks.
- Persist every conversation and message in PostgreSQL.
- Treat the database as the source of truth; provider responses are untrusted external data.
- Use version-controlled Drizzle migrations. Never use destructive schema synchronization in production.
- Pin dependency versions through `pnpm-lock.yaml`.
- Verify official SDK and framework documentation before relying on a function or option.

## Coding Conventions

- TypeScript strict mode; no implicit `any`.
- Validate all external input with Zod at server boundaries.
- Use small, named modules with clear responsibility boundaries.
- Keep AI provider adapters independent of React and core conversation services.
- Use server components by default; add client components only when interaction requires them.
- All state-changing handlers verify authentication, authorization, origin, input size, and input validity.
- Never log secrets, API keys, cookies, full prompts, or full provider responses.
- Use UTC timestamps in storage and render them in the user's locale.
- Prefer accessible, semantic HTML and visible keyboard focus states.
- Do not render raw HTML from model output.

## Important Directories

Planned structure:

```text
src/app/                    Next.js routes and pages
src/components/chat/        Chat workspace components
src/components/sidebar/     Conversation navigation
src/components/settings/    Settings and management UI
src/components/ui/          shadcn/ui primitives
src/lib/ai/providers/       Provider adapters
src/lib/ai/router/          Model eligibility and routing
src/lib/ai/context/         Context budgeting
src/lib/ai/streaming/       Stream normalization and persistence
src/lib/auth/               Better Auth integration and guards
src/lib/db/                 Drizzle schema, repositories, migrations support
src/lib/security/           Rate limiting, redaction, headers, origin checks
src/lib/validation/         Zod schemas
src/types/                  Shared application types
drizzle/                    SQL migrations and metadata
tests/unit/                 Vitest unit tests
tests/integration/          Database and API integration tests
tests/e2e/                  Playwright tests
scripts/                    Provisioning, backup, restore, operational scripts
nginx/                      Reverse proxy configuration
docs/                       Authoritative project documentation
```

## Commands

Commands below are planned and become authoritative only after Phase 01 adds them to `package.json`.

```bash
corepack enable
corepack prepare pnpm@<pinned-version> --activate
pnpm install
pnpm lint
pnpm typecheck
pnpm test
pnpm test:e2e
pnpm build
docker compose config
```

Do not claim a command exists or passed unless it was actually executed.

## Testing Requirements

- Use the mock provider for deterministic automated tests.
- Unit tests cover validation, eligibility, context budgeting, lifecycle transitions, idempotency, and sanitization.
- Integration tests cover authentication, ownership, persistence, migrations, cancellation, and recovery.
- Playwright covers login, chat streaming, persistence after reload/restart, search, export, settings, and mobile layouts.
- External provider tests are opt-in only and must not create unexpected charges.
- Never weaken a test to make a failing implementation pass.
- Record skipped or unavailable verification honestly.

## Security Restrictions

- Never expose provider keys, session tokens, password hashes, or database credentials to client bundles, logs, screenshots, docs, or Git.
- Do not implement public registration or multi-tenant access.
- Do not add a provider endpoint that is user-controlled without an SSRF review.
- Do not bypass provider eligibility, rate limits, safety systems, or billing controls.
- Free-only mode is the default and fails closed.
- Unknown pricing means ineligible.
- Never silently route to a paid model or silently downgrade capabilities.
- Do not automatically restart a partially streamed response through another provider.
- Do not perform destructive database, backup, or production operations without explicit approval.
- Do not describe Orvyneloa as offline or fully private: selected context is sent to external providers when configured.

## Documentation Update Requirements

Update affected documentation in the same change as code:

- Requirements: `docs/PRD.md`
- Architecture: `docs/ARCHITECTURE.md`
- Schema: `docs/DATABASE.md`
- API: `docs/API.md`
- Roadmap: `docs/PLAN.md`
- Task status and evidence: `docs/TASKS.md`
- Snapshot: `docs/PROGRESS.md`
- Continuation contract: `docs/HANDOVER.md`
- Decisions: `docs/DECISIONS.md`
- Verification evidence: `docs/TESTING.md`
- Security: `docs/SECURITY.md`
- Deployment: `docs/DEPLOYMENT.md`
- Provider facts: `docs/PROVIDERS.md`
- UI rules: `docs/UI_UX.md`
- Issues: `docs/KNOWN_ISSUES.md`
- Chronology: append to `docs/SESSION_LOG.md`

Never rewrite historical session entries. If documentation and code disagree, investigate and record the discrepancy.

## Task Execution Contract

Execute one small, independently verifiable task at a time.

1. Read the task and acceptance criteria.
2. Confirm dependencies.
3. Mark the task `IN_PROGRESS` in `docs/TASKS.md`.
4. Implement the smallest complete solution.
5. Add or update tests.
6. Run the relevant verification commands.
7. Inspect the diff.
8. Record actual results and evidence.
9. Update task status.
10. Update affected docs, `PROGRESS.md`, `HANDOVER.md`, and the session log.

Allowed statuses: `TODO`, `READY`, `IN_PROGRESS`, `BLOCKED`, `REVIEW`, `DONE`, `DEFERRED`.

Never mark a task `DONE` without verified acceptance criteria. If blocked, record the exact blocker and attempted solutions.

## Definition of Done

A task is done only when:

- Acceptance criteria are satisfied.
- Implementation exists.
- Applicable tests pass.
- Security implications are reviewed.
- No release-blocking related error remains.
- Documentation matches implementation.
- Verification evidence is recorded.
- `TASKS.md`, `PROGRESS.md`, and `HANDOVER.md` are updated.

Unverified work remains `REVIEW` or `BLOCKED`.

## Model Switching and Handover Protocol

Before ending a session or changing models:

1. Update `docs/TASKS.md`.
2. Update `docs/PROGRESS.md`.
3. Update `docs/HANDOVER.md`.
4. Append a session entry.
5. Record actual test results and uncommitted changes.
6. Record blockers and known errors.
7. Identify the exact next task ID and its acceptance criteria.

The next agent must not need this chat transcript or hidden reasoning. Documentation must be sufficient for continuation.

## Git Rules

- Use small commits with prefixes such as `feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `chore:`, `security:`.
- Include task IDs when practical.
- Do not force push, destructively reset, or overwrite user work.
- Do not initialize Git, commit, or push without user authorization.
- The repository is currently not a Git repository.
- Owner workflow (2026-12-10): develop on a dedicated feature branch per phase (currently `feat/phase-06-settings-usage`, branched from `feat/phase-05-context-advanced`); commit after each completed task/step on that branch; push when the phase is complete (owner instruction); the owner merges later.

## Out of Scope for the MVP

SaaS billing, public registration, multi-tenant workspaces, local LLM hosting, autonomous tools, RAG/vector search, voice, image generation, browsing, plugins, and complex workflow automation. Record future ideas as `DEFERRED`; do not implement them without explicit approval.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
