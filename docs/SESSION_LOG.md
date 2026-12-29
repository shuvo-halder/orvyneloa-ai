# ModelNest — Development Session Log

This file is append-only. Never rewrite historical results. Add a new entry for each development session or significant handover.

---

## Session 2026-12-09 — Phase 00 Initialization

- **Date/time:** 2026-12-09 11:52 UTC (17:52 Asia/Dhaka)
- **Agent/model:** OpenCode coding agent; model identity not required for project continuation
- **Version:** `0.1.0-alpha`
- **Phase:** Phase 00 — Planning and Documentation
- **Objectives:**
  - Inspect the empty workspace and environment.
  - Create the complete Phase 00 documentation set.
  - Establish architecture, database, API, security, testing, and deployment baselines.
  - Create authoritative tasks, progress, and handover documentation.
  - Do not implement application features.
- **Task IDs:**
  - `MN-P00-001` through `MN-P00-018`

### Repository/Environment Inspection

- Working directory: `C:\Users\PC\Desktop\Orvynelo`
- Initial contents: empty.
- Git: not a repository.
- Node.js: `v24.11.1`.
- Corepack: `0.34.2`.
- npx: `11.6.2`.
- pnpm: not available.
- Docker/Compose: not installed.
- `psql`: not installed.
- OS: Windows 10 `10.0.19045`.

### Work Performed

- Created `AGENTS.md`.
- Created `README.md`.
- Created `CHANGELOG.md`.
- Created `.env.example`.
- Created `docs/PRD.md`.
- Created `docs/ARCHITECTURE.md`.
- Created `docs/DATABASE.md`.
- Created `docs/API.md`.
- Created `docs/PLAN.md`.
- Created `docs/TASKS.md`.
- Created `docs/PROGRESS.md`.
- Created `docs/HANDOVER.md`.
- Created `docs/DECISIONS.md`.
- Created `docs/TESTING.md`.
- Created `docs/SECURITY.md`.
- Created `docs/DEPLOYMENT.md`.
- Created `docs/KNOWN_ISSUES.md`.
- Created `docs/PROVIDERS.md`.
- Created `docs/UI_UX.md`.
- Created this session log.

### Decisions Made

- Accepted ADR-001 through ADR-020 in `docs/DECISIONS.md`.
- External providers remain disabled until verified.
- Mock provider is the only planned initial inference path.
- Phase 00 documentation does not authorize Phase 01.
- No Git initialization or commit without owner authorization.
- No live deployment or VPS changes.

### Verification Executed

- Directory and environment inspection commands (results above).
- Documentation presence and consistency validation: **executed after file creation**.
- No application tests, build, migrations, container checks, or deployment checks were run because no application exists.

### Post-Creation Validation Results

Executed 2026-12-09 at approximately 12:07 UTC:

- Required file presence check: 20 required files, 0 missing, 0 empty.
- Relative Markdown link scan: 19 Markdown files, 0 broken links.
- Task inventory parse: 80 tasks; initial scan found 15 DONE, 2 IN_PROGRESS, 1 REVIEW, 62 TODO.
- `MN-P00-016` and `MN-P00-017` were then marked DONE after their files and evidence were verified.
- Final task state: 17 DONE, 0 IN_PROGRESS, 1 REVIEW (`MN-P00-018`), 62 TODO.
- `AGENTS.md`, `TASKS.md`, `PROGRESS.md`, and `HANDOVER.md` were cross-checked for phase, active task, and next action.
- No application build/test/deployment was claimed.

Limitations:

- No Markdown linter was available or run.
- No Git diff/commit validation was possible because the workspace is not a Git repository.

### Deferred Backlog Addition (Same Session)

After the initial consistency scan, 16 future-scope tasks (`MN-PF-001` through `MN-PF-016`) were added to `docs/TASKS.md` as required by the out-of-scope policy.

- Final tracked task count: 96.
- Active MVP tasks: 80 (17 DONE, 1 REVIEW, 62 TODO).
- Deferred backlog: 16 (`DEFERRED`), excluded from active completion.
- A final re-validation was run after this addition; results are recorded in `docs/TESTING.md`.
- No deferred feature was implemented.

Final re-validation highlights:

- Required files: 20/20 present; 0 empty.
- Markdown: 19 files scanned; 0 broken relative links.
- Task inventory: 96 headings, 96 unique IDs, 0 missing required fields.
- Status totals: 17 DONE, 1 REVIEW, 62 TODO, 16 DEFERRED.
- No likely secret patterns found by the validation scan.


### Results

- Phase 00 documentation set created.
- Phase 00 approval task `MN-P00-018` remains `REVIEW`.
- Implementation progress remains at foundation tasks `TODO`.
- No secrets were intentionally added; `.env.example` contains placeholders.
- No application claims were made.

### Remaining Work

- Owner review of Phase 00 documentation.
- Resolve any requested documentation changes.
- Approve Phase 00 gate.
- Then begin `MN-P01-001` only if authorized.

### Commit Reference

- None. The workspace is not a Git repository; no commit was created.

### Handover

- Continue from `docs/HANDOVER.md`.
- Next task: `MN-P00-018` (review), not Phase 01 implementation.

---

## Session 2026-12-09→10 — Phase 00 Approval and Phase 01 Foundation

- **Date/time:** 2026-12-09 17:52 Asia/Dhaka → 2026-12-10 05:58 UTC (session spanned midnight; timestamps recorded as executed)
- **Agent/model:** OpenCode coding agent using Muse Ember 1.1 Free
- **Version:** `0.1.0-alpha`
- **Phase:** Phase 01 — Project Foundation
- **Objectives:**
  - Record owner approval of Phase 00 (`MN-P00-018` → DONE) and begin Phase 01.
  - Implement, test, and document one task at a time under the AGENTS.md task execution protocol.
- **Task IDs:** `MN-P00-018` (DONE), `MN-P01-001`…`MN-P01-006` (DONE), `MN-P01-007`/`MN-P01-008` (BLOCKED)

### Startup Findings

- Read `AGENTS.md`, `HANDOVER.md`, `PROGRESS.md`, `TASKS.md`, and `DECISIONS.md` before changes.
- Working tree was on Git branch `master` at commit `f018875` (clean at session start; repository created by the owner after Phase 00).
- Installed Next.js 16.5.1 docs were read from `node_modules/next/dist/docs/` after scaffold (including the ESLint/TypeScript-7 side-by-side guidance); `next dev` auto-appended agent-rule blocks to `AGENTS.md`, retained intentionally.

### Work Performed (per task)

- MN-P01-001: pinned pnpm 12.28.0 + Next.js 16.5.1/React 19.3.1 scaffold (`package.json`, `pnpm-lock.yaml`, `src/app/`, `tsconfig.json`, `next.config.ts`, `.gitignore`).
- MN-P01-002: strict TS checks, ESLint 10 flat config, Prettier; TS side-by-side aliases.
- MN-P01-003: Tailwind 4.3.5 PostCSS, shadcn/ui conventions, design tokens, `Button` primitive.
- MN-P01-004: Zod server env validation with fail-closed production rules.
- MN-P01-005: Vitest 5.1.2 harness; 9 initial unit tests.
- MN-P01-006: Playwright 1.65.2 Chromium harness; 1 smoke E2E.
- MN-P01-007: Drizzle/pg config, lazy client, foundation schema, generated migration, db-client tests (now 11 total).
- MN-P01-008: development `docker-compose.yml`, `.dockerignore`, `.gitignore` completion.

### Decisions Made

- Use exact registry versions verified at execution time (Next 16.5.1, React 19.3.1, TS 7.0.2 side-by-side with TS 6 for ESLint, Tailwind 4.3.5, ESLint 10.16.0, Vitest 5.1.2, Playwright 1.65.2, drizzle-orm 0.45.4, drizzle-kit 0.31.11, pg 8.23.1, zod 4.6.7). Pinning is via the committed lockfile plus exact `packageManager`.
- Manual shadcn/ui setup following its `components.json` convention instead of running the interactive CLI over existing files.
- Foundation schema contains only auth-independent tables; auth-dependent tables wait for MN-P02-001 (ADR-007).
- Owner interrupted a temporary embedded-PostgreSQL verification attempt (outside the repo, in Temp) and explicitly chose **skip live DB check**. Respecting that decision, MN-P01-007/008 are BLOCKED rather than DONE.

### Tests Executed (actual results)

- `pnpm build` — passed at MN-P01-001/002/003 checkpoints; production smoke HTTP 200.
- `pnpm lint`, `pnpm typecheck`, `pnpm format:check` — exit 0 at final checkpoint.
- `pnpm test` — 11/11 passed.
- `pnpm test:e2e` — 1/1 passed (Chromium; slow first dev compile).
- Env fixture checks — 8/8 expected outcomes.
- `drizzle-kit generate`/`check` — passed.
- `pnpm db:migrate` on a clean DB and `docker compose config` — **NOT RUN (BLOCKED: Docker/PostgreSQL unavailable)**.

### Remaining Work

- Unblock MN-P01-007/008 when Docker or PostgreSQL 16+ is available: `docker compose config`, stack startup, `pnpm db:migrate`, record evidence, mark DONE.
- Then MN-P02-001 (Better Auth generated schema).
- Phase 01 changes are uncommitted; commit only with owner authorization. Suggested message: `feat: phase 01 foundation scaffold (MN-P01)`.
- Preserve the untracked `docs/gpt-plan.md` (not created by this agent).

### Commit Reference

- Baseline commit `f018875` (`feat: project stracture`) predates this session. No new commit was created.

---

## Session 2026-12-10 — Phase 02 Code-First (ADR-021)

- **Date/time:** 2026-12-10 ≈06:10–07:05 UTC
- **Agent/model:** OpenCode coding agent using Muse Ember 1.1 Free
- **Version:** `0.1.0-alpha`
- **Phase:** Phase 02 — Authentication and Persistence
- **Objectives:**
  - Owner approved proceeding without live DB migration: the PC is low-end and Docker/PostgreSQL will not be installed now ("migration chara phase 2 suru kore dite paro").
  - Implement MN-P02-001…007 code-first; keep DB-dependent verification honestly pending.
- **Task IDs:** `MN-P02-001`…`MN-P02-007` (REVIEW), `MN-P02-008`/`MN-P02-009` (BLOCKED)

### Owner Decision Recorded

- New ADR-021 (Accepted): defer live database verification; Phase 02 code-first; clean-database migration remains a hard gate before deployment/release. MN-P01-007/008 stay BLOCKED.

### Work Performed (per task)

- MN-P02-001: better-auth + @better-auth/drizzle-adapter 1.7.30; official CLI-generated `src/lib/db/auth-schema.ts` (UUID ids via `generateId: "uuid"`, `disableSignUp: true`, `nextCookies()` last); migration `0001_auth.sql`.
- MN-P02-002: `src/lib/auth/provision.ts` + `scripts/provision-admin.ts` (`pnpm admin:provision`, tsx); idempotent, transactional, Better Auth scrypt hashing, no secret logging.
- MN-P02-003: `/api/auth/[...all]` via `toNextJsHandler`, auth client, accessible `/login` form (generic errors, no registration), sign-out button.
- MN-P02-004: server guards (`getSessionUser`/`requireSessionUser`, existence-hiding ownership), origin validation module, home page server guard, Next 16 `src/proxy.ts` cookie-only optimistic redirect.
- MN-P02-005: PostgreSQL fixed-window rate limiting (hashed keys, Drizzle upsert store, cleanup), login hook on `/sign-in/email` (fail-closed).
- MN-P02-006: `conversations` schema/migration `0002`, owner-scoped repository, Zod schemas, shared API helpers, CRUD routes with origin + rate-limit enforcement.
- MN-P02-007: `messages` schema/migration `0003` (tree, lifecycle, idempotency, generated tsvector/GIN, active-leaf FK), message repository (ownership, parent invariants, path walking, lifecycle transitions), full-text conversation search including message content, `GET .../messages` route.
- MN-P02-008: integration harness (`vitest.integration.config.mts`, `pnpm test:integration`) — correctly skips without a database.
- MN-P02-009: BLOCKED (restart persistence needs a live DB).

### Tests Executed (actual results)

- `pnpm lint` / `pnpm typecheck` / `pnpm format:check` — exit 0 (after fixing `Headers|undefined`, Drizzle `or()` narrowing, circular `AnyPgColumn` typing, generated-column API, and one incorrect test expectation; no assertions weakened).
- `pnpm test` — 38/38 unit tests passed.
- `pnpm test:e2e` — 2/2 passed (unauthenticated redirect; login render).
- `pnpm test:integration` — 1 skipped (no database configured; not counted as a pass).
- `pnpm build` — passed (auth/conversations/messages routes + proxy). Build warns on missing base URL/default secret without env.
- Provisioning script with short password — exit 1, policy message, password not printed.
- Migrations 0001–0003 generated and `drizzle-kit check` passes; **none applied to a database**.

### Remaining Work

- When PostgreSQL/Docker is available: compose config/up → migrate 0000–0003 → provision admin → integration + restart checks → move MN-P02-001…007 REVIEW→DONE and unblock MN-P01-007/008, MN-P02-008/009 with live evidence.
- Phase 03 may proceed code-first under ADR-021.
- Phase 02 changes are uncommitted. Suggested message: `feat: phase 02 auth and persistence (MN-P02, code-first per ADR-021)`. Phase 01 commit `e5d7e5d` is still unpushed.
- Preserve untracked `docs/gpt-plan.md`.

### Commit Reference

- `e5d7e5d` (`feat: phase 01 foundation scaffold (MN-P01)`) was created in the previous session at the owner's request and is the current HEAD. No Phase 02 commit yet.

---

## Session 2026-12-10 — Phase 02 Branch Push and Phase 03 Chat Workspace

- **Date/time:** 2026-12-10 ≈07:05–07:55 UTC
- **Agent/model:** OpenCode coding agent using Muse Ember 1.1 Free
- **Phase:** Phase 03 — Chat Workspace (branch `feat/phase-03-chat-workspace`)
- **Task IDs:** `MN-P03-001`…`MN-P03-008` (all REVIEW, code-first per ADR-021)

### Git Workflow (owner instruction)

- Owner asked to commit on a new branch and merge later, committing after each step, then push.
- `feat/phase-02-auth-persistence` @ `1a0cfa3` pushed; `master` @ `e5d7e5d` pushed (both at owner request).
- New branch `feat/phase-03-chat-workspace` created from the Phase 02 branch; per-task commits: `a29e300` (001/002), `52b5fd4` (003), `3e96c24` (004), `e947800` (005), `4dc69f8` (006), `4c80992` (007), plus this gate commit. Pushed at phase completion. `docs/gpt-plan.md` remains untracked and out of every commit.

### Work Performed

- MN-P03-001/002: responsive `WorkspaceShell` (desktop collapse, mobile drawer, header with mock model selector/theme/sign-out), sidebar with Pinned/date grouping, search, archived filter, loading/empty states; ThemeProvider (external-store pattern).
- MN-P03-003: sidebar management menu (rename inline, pin/unpin, archive/unarchive, delete with confirmation, Escape close).
- MN-P03-004: composer (auto-resize, Enter/Shift+Enter, stop), message list (loading/empty/error/cancelled/interrupted states, copy, autoscroll + scroll-to-bottom), mock streaming wiring.
- MN-P03-005: safe Markdown (URL allowlist, no raw HTML, no remote images) + Shiki highlighting with copy buttons; SSR safety tests.
- MN-P03-006: shortcuts (Ctrl/Cmd+K focus search — duplicate-ID bug fixed; Ctrl/Cmd+Shift+O new chat suppressed while typing; Escape closes drawer), drawer auto-focus, theme persistence.
- MN-P03-007: localStorage mock persistence path (ADR-019) with simulated reload round-trip test; clearly labeled mock everywhere.
- MN-P03-008: gate — full checks below; docs updated.

### Tests Executed (actual results)

- `pnpm lint` / `typecheck` / `format:check` — exit 0 (fixes during tasks: `.tsx` extension for JSX store, react-hooks setState-in-effect refactored to external stores, duplicate search IDs, ternary syntax, one aria warning, one wrong test expectation corrected earlier in Phase 02).
- `pnpm test` — 55/55 unit tests passed.
- `pnpm test:integration` — 1 skipped (no DB; not a pass).
- `pnpm test:e2e` — 3/3 passed (unauthenticated `/` and `/c/[id]` redirect to login; login render).
- `pnpm build` — passed.
- Authenticated visual/responsive/keyboard checks — NOT RUN (need database-backed session, ADR-021).

### Remaining Work

- Phase 04 (`MN-P04-001…`) on new branch `feat/phase-04-ai-gateway`: replace the mock path with the provider gateway + SSE streaming (ADR-019).
- Live DB verification backlog unchanged: MN-P01-007/008, MN-P02-008/009 BLOCKED; MN-P02/MN-P03 REVIEW tasks await clean-database + authenticated-browser evidence.
- Owner merges feature branches into `master` later.

---

## Session 2026-12-10 — Orvyneloa README on Master and Phase 04 AI Gateway

- **Date/time:** 2026-12-10 ≈08:00–09:12 UTC
- **Agent/model:** OpenCode coding agent using Muse Ember 1.1 Free
- **Phases:** README rename (master) + Phase 04 — AI Gateway and Streaming (branch `feat/phase-04-ai-gateway`)
- **Task IDs:** `MN-P04-001`…`MN-P04-009` (all REVIEW, code-first per ADR-021)

### GitHub / README (master)

- GitHub repo inspected via API (no `gh` CLI locally): public `shuvo-halder/orvyneloa-ai`, description already names **Orvyneloa**, homepage `orvyneloa.omeluvo.online`, default branch `master`.
- Owner had merged PR #1 (Phase 02) and PR #2 (Phase 03) into remote `master`; local push was rejected (non-fast-forward), so remote was fetched and merged cleanly (`1570bf8`), README rewritten as Orvyneloa with accurate merged status, committed `84096d0` + `7656e04`, pushed. Internal codename ModelNest remains in code/docs pending a full-rename decision (recorded in AGENTS.md).

### Phase 04 Work Performed (per task, per-task commits)

- MN-P04-001 (`2163a95`): provider adapter contract + normalized events/errors/usage types.
- MN-P04-002 (`191ce15` + docs `ae20073`): deterministic mock provider (chunks, injected failures, cancellation).
- MN-P04-004 (`0f7307a`): registry (mock enabled, external disabled/no models) + `user_settings`/`provider_consents`/`usage_logs` schema, migration `0004_phase04_core`.
- MN-P04-005 (`687c137`): fail-closed eligibility (30-day pricing freshness) + auto selection.
- MN-P04-003 (`e582419`): OpenAI-compatible adapter on Vercel AI SDK 7.1.3 (allowlist validation, safe error normalization; mock-fetch tests only).
- MN-P04-006 (`5883218`): context builder/token estimator, streaming runner, SSE `/api/chat` orchestrator (lifecycle, idempotency, checkpoints, attribution, usage rows).
- MN-P04-007 (`d0e5940` docs): cancellation/idle-timeout/stale reconciliation/pre-stream-only fallback evidence.
- MN-P04-008 (`e711b5f`): `/api/models`, `/api/providers`, consent endpoints, `/api/settings`, model selector, providers settings page, real SSE chat path for DB conversations (mock-* IDs keep preview).
- MN-P04-009: `GET /api/usage` + gate (this entry's commit).

### Tests Executed (actual results)

- Lint/typecheck/format:check exit 0 at gate (CRLF churn normalized; fetch-effect lint resolved with justified disables; auth-config test timeout widened 30s→60s — passes alone in 17s, timed out once under parallel contention; assertions unchanged).
- `pnpm test` — 94/94 passed. `pnpm test:integration` — 1 skipped (no DB). `pnpm test:e2e` — 3/3 passed. `pnpm build` — passed.
- No external provider contacted; no migration applied to any database.

### Remaining Work

- Phase 05 (`MN-P05-001…`) on `feat/phase-05-context-advanced`.
- Live DB verification backlog unchanged (MN-P01-007/008, MN-P02-008/009 BLOCKED; all Phase 02–04 REVIEW tasks await clean-database + authenticated evidence).
- Owner merges `feat/phase-04-ai-gateway` into `master` later. Preserve untracked `docs/gpt-plan.md`.

---

## Session 2026-12-10 — Phase 05 Context and Advanced Chat

- **Date/time:** 2026-12-10 ≈09:12–09:58 UTC
- **Agent/model:** OpenCode coding agent using Muse Ember 1.1 Free
- **Phase:** Phase 05 — Context and Advanced Chat (branch `feat/phase-05-context-advanced`)
- **Task IDs:** `MN-P05-001`…`MN-P05-008` (all REVIEW, code-first per ADR-021)

### Work Performed (per task, per-task commits)

- MN-P05-001 (`d1a223a`): contiguous-suffix context selection, `resolveContextLimits` clamping, boundary/determinism tests.
- MN-P05-002 (`231061f`): `context.truncated` SSE event + banner, `POST .../context/reset` (active leaf only, history preserved).
- MN-P05-003 (`5147b33`): opt-in local extractive summarization (default off, zero provider cost), `conversation_summaries` + `summarizationEnabled` migration `0005`, summaries endpoint, builder/orchestrator integration, settings toggle + UI button.
- MN-P05-004 (`19b5e79`): branching helpers/API (`POST .../branches`, active-leaf in messages responses) + sibling switcher UI for mock and real workspaces.
- MN-P05-005 (`d7aea13`): orchestrator existing-user mode, shared SSE helper, `POST /api/messages/[id]/edit` and `/regenerate` (append-only branches, idempotent), Edit/Regenerate UI with inline editor.
- MN-P05-006 (`765a7ae`): Markdown (active branch) / JSON (complete tree) export service + ownership-enforced route + download UI.
- MN-P05-007 (`cf358fe`): pure retry policy, Retry labeling for failed/interrupted replies, stale-stream reconciliation on messages GET.
- MN-P05-008 (gate commit): full-suite run + docs.

### Tests Executed (actual results)

- `pnpm format:check` pass (after LF normalization; no content churn), `pnpm lint` 0, `pnpm typecheck` 0.
- `pnpm test` — 122/122 passed. `pnpm test:integration` — 1 skipped (no DB). `pnpm build` — passed (all Phase 05 routes). `pnpm test:e2e` — 3/3 passed.
- Live DB continuity (refresh/restart/model-change) and authenticated branching/edit/export — NOT RUN (ADR-021); tasks remain REVIEW.

### Remaining Work

- Phase 06 (`MN-P06-001…`) on `feat/phase-06-settings-usage`.
- Live DB verification backlog unchanged (MN-P01-007/008, MN-P02-008/009 BLOCKED).
- Owner merges `feat/phase-05-context-advanced` into `master` later. Preserve untracked `docs/gpt-plan.md`.

---

## Session 2026-12-10 — Phase 06 Settings and Usage

- **Date/time:** 2026-12-10 ≈09:58–11:10 UTC
- **Agent/model:** OpenCode coding agent using Muse Ember 1.1 Free
- **Phase:** Phase 06 — Settings and Usage (branch `feat/phase-06-settings-usage`)
- **Task IDs:** `MN-P06-001`…`MN-P06-006` (all REVIEW, code-first per ADR-021)

### Work Performed (per task, per-task commits)

- MN-P06-001 (`1d7b406`): settings repository + strict Zod schema (fail-closed defaults, confirmation to disable free-only), expanded settings API with FK checks, settings nav layout, general settings page.
- MN-P06-002 (`469cec7`): providers API verification fields + consent-gated metadata PATCH; providers page enable/disable. Fixed Phase 04 consent query scoping to the current user.
- MN-P06-003 (`45f3948`): pricing badge helper, strict model PATCH (https source + timestamp required for verified-free), models page, capabilities column typed `string[]` (migration `0006`).
- MN-P06-004 (`ced9f04`): system prompt + context/output limit controls with confirmed reset on the general page.
- MN-P06-005 (`ae11138`): bounded/filterable usage API (30d default, 90d cap) + usage overview page (reported vs estimated separate; quota only when actually reported).
- MN-P06-006 (`ddc0bc7` + gate): full data export (whitelisted JSON) and typed-confirmation deletion (strict rate limit, cascade semantics, ADR-017), data settings page.

### Tests Executed (actual results)

- Gate: format:check pass (LF normalization; no content churn), lint 0, typecheck 0 (a variable-shadowing bug in data export was caught by tsc and fixed), unit tests 135/135, integration 1 skipped (no DB), build pass, E2E 3/3.
- No deletion/export was executed against any database; no external provider contacted.

### Remaining Work

- Phase 07 (`MN-P07-001…`) on `feat/phase-07-production` — its live gates need Docker/PostgreSQL.
- Live DB verification backlog unchanged (MN-P01-007/008, MN-P02-008/009 BLOCKED; Phases 02–06 REVIEW).
- Owner merges `feat/phase-06-settings-usage` into `master` later. Preserve untracked `docs/gpt-plan.md`.

---

## Session 2026-12-20 — Post-Review Issue Fixes #6–#39 + Full Rename (#34)

- **Date/time:** 2026-12-20 UTC
- **Agent/model:** OpenCode coding agent using Muse Ember 1.1 Free
- **Work:** All 34 review-audit GitHub issues (#6–#39) addressed on
  per-issue fix branches, each merged fast-forward into `master`
  and pushed after lint/typecheck/build/test verification:
  #6 active-leaf (`9d640dd`), P1 batch #7/#8/#9/#10/#11/#36
  (`fix/p1-issues`), #12 login rate limiting (`bdaa91b`), #25 atomic
  transitions (`02605c6`), #16 sidebar API (`15b6d89`), #13 page
  guards (`df4623c`), #17 temp-ID remap (`7f80e8b`), #14 delete
  re-auth (`1cac88c`), #18 branch tip (`16517a0`), #19 shared SSE
  reader (`40d0fd1`), #15 origin/media-type (`6ae2611`), #20 finish
  reasons (`3b336bb`), #23 rate-limit cleanup (`9efffcc`), #21 usage
  SQL aggregation (`b1e142e`), #24 protocol-relative URLs
  (`7528ed8`), #22 env/settings wiring (`50478cd`), #35 `/api/health`
  (`643e12a`), #37 chat rate limit in SSE helper (`6247724`), #27
  runner iterator cleanup (`84af9af`), #28 regenerate/policy
  (`e6bbb2b`), #29 stuck streaming (`b3655fd`), #32 provider fetch
  SSRF guard (`1b26635`), #31 export rate-limit/streaming
  (`5af1490`), #26 mock pricing (`12117a5`), #30 settings UX
  (`46192fb`), #39 fallback consent + audit (`3636035`), #38 a11y
  bundle (`2494769`), #33 partial E2E session-guard spec
  (`6d1d603`; DB-backed remainder stays open as MN-P07-003), and
  #34 full rename ModelNest → Orvyneloa (owner-approved option a;
  this commit). Historical entries above intentionally retain the
  old codename.

### Tests Executed (actual results, latest gates)

- `pnpm lint` exit 0; `pnpm typecheck` exit 0.
- `pnpm test` — 209/209 passed. `pnpm test:integration` — skipped
  without a database (ADR-021). `pnpm build` — passed.
  `pnpm test:e2e` — 4/4 passed (incl. the new session-guard spec).
- Migration `0007` (free-only audit column) generated but NOT
  executed anywhere (no database on the dev machine); compose
  config/startup likewise not executed (no Docker, KI-002).

### Remaining Work

- Issue #33 remainder: DB-backed authenticated E2E = MN-P07-003
  (Phase 07) once a test database exists.
- Phase 07 production readiness (`MN-P07-001…`) — live gates need
  Docker/PostgreSQL.
- Untracked user files `docs/gpt-plan.md` and `docs/sdfghjk.txt`
  preserved uncommitted throughout.







## 2026-12-23 — High-severity issue batch #49–#53

Branch `fix-high-issues-49-53` from master `4e18b87`, one commit per
issue (owner approved fixing open issues step by step, Batch 1 =
High severity only):

- #49 (`85d3dac`): production provider fetch now DNS-checks
  allowlisted hostnames via `dns.lookup` (all addresses must be
  public, fail closed); bracketed IPv6 literals normalized before
  the IP check. Residual TTL-0 rebinding TOCTOU documented in
  `docs/SECURITY.md` §13 (address pinning not implemented).
- #50 (`4d7f30c`): partial unique index
  `messages_one_active_assistant_per_conversation` (migration
  `0008`, with pre-cleanup of duplicate active assistants) enforces
  one pending/streaming assistant per conversation; violations map
  to 409 `STREAM_ACTIVE` and the losing turn restores the active
  leaf. Branch switch + context reset refused (409) mid-stream.
- #51 (`b35cbee`): everything after assistant creation runs inside
  the cleanup try; generic errors finalize `failed` + usage log
  instead of rethrowing; finalize failures no longer skip usage;
  stale `pending` reconciles to `failed` (streaming → `interrupted`);
  invalid provider config maps to `PROVIDER_CONFIG_INVALID` 422.
- #52 (`9b52ac1`, `c1b867a`): Providers settings page sends
  `confirmFreeOnlyDisable`/`confirmFallbackConsent` via the shared
  `routingSettingsPatch` helper, confirms fallback enabling,
  surfaces server error messages, and guards overlapping saves.
- #53 (`f8e9dfb`): chat workspace keyed by conversationId (page +
  component), real stream aborted on unmount/conversation change,
  mock cleanup clears streaming state.

### Tests Executed (actual results)

- Baseline before changes: `pnpm test` 209/209 passed.
- After: `pnpm test` 216/216 passed (36 files; +7 new tests),
  `pnpm typecheck` exit 0, `pnpm lint` exit 0, `pnpm build` passed,
  `pnpm db:check` passed. pnpm 12.28.0 run via `npx pnpm@12.28.0`
  (no corepack in this VM); deps installed with `--frozen-lockfile`.
- NOT verified: live PostgreSQL migration `0008` execution,
  concurrent-turn behavior against a real DB, authenticated browser
  flows — no Docker/PostgreSQL in this VM (same ADR-021 limitation).
  Migration + index are generated and journal-checked only.

### Remaining Work

- Next batch: Medium issues #54–#65, then Low #66–#82, docs/test
  #48/#33, production P0 #40–#47 last.
- Live DB/Docker verification gate (#40) still open.

## 2026-12-23 — Medium issue batch #54–#65 (branch fix-medium-issues-54-65)

### Fixed

- #54 settings consent/audit timestamps persisted in upsertSettings
  (buildSettingsSet + test).
- #55 message insert / finalize / terminal transition + leaf
  advancement in one transaction, conversation row locked
  (SELECT ... FOR UPDATE), leaf update conditional on locked leaf.
- #56 edit route: reconcile + active-stream + eligibility preflight
  before persisting the edited branch; creation moved into
  chatSseResponse preflight (after chat rate-limit consumption).
- #57 script-aware token estimator: non-ASCII codepoints count ~1
  token each (CJK/Bengali no longer under-budgeted ~3x).
- #58 exports keyset-page messages (conversation JSON + account
  export per-conversation) and summaries inside the streams;
  Markdown active branch paged via CTE LIMIT/OFFSET + count.
- #59 request bodies stream-read with a hard byte cap (413 as soon
  as exceeded) instead of buffering the whole body.
- #60 sign-out/delete dispatch a same-tab event resetting the
  mounted mock-store singleton (no resurrection after re-login).
- #61 context-truncation notice renders above the toolbar with a
  Dismiss button; Export/Summarize stay reachable.
- #62 composer disabled + send guarded until initial load settles.
- #63 newly created API conversation prepended to sidebar lists
  immediately (button and Ctrl+Shift+O, via broadcast event).
- #64 getMessagePath is a single recursive CTE (one query).
- #65 header theme toggle checks PATCH response.ok, rolls back on
  failure, sequences rapid clicks; in-memory theme fallback when
  localStorage writes throw.

### Verification

- Baseline: 216/216 unit tests. After batch: see PR description for
  final counts (unit tests, typecheck, lint, build).
- NOT verified: live PostgreSQL behavior (transactions, CTE,
  keyset paging) and authenticated browser flows — no
  Docker/PostgreSQL in this VM (ADR-021 limitation, gate #40).

### Remaining Work

- Next batch: Low issues #66–#82, then docs/test #48/#33,
  production P0 #40–#47 last.

## 2026-12-23 — Low issue batch #66–#82 (branch fix-low-issues-66-82)

- #66 empty failed/cancelled assistants excluded from provider
  history (`toProviderHistory`); partial replies kept.
- #67 idempotent retry reports the latest assistant reply
  (fallback sibling), not the failed first attempt.
- #68 messages GET leafId scoped to the URL conversation (404
  on cross-conversation leaf).
- #69 deterministic ORDER BY (provider slug, modelKey) for
  auto-mode/fallback candidates.
- #70 models API uses env-aware effective freeOnly; mock pricing
  badge perpetual like eligibility.
- #71 Authorization/cookie/api-key headers stripped on
  cross-host provider redirects.
- #72 accumulated stream content capped (derived from
  maxOutputTokens, absolute ceiling); abort as interrupted.
- #73 messages GET rate-limited (generic API bucket);
  full-history reads capped at 2000 rows.
- #74 data-delete cookie clearing uses shouldUseSecureCookies().
- #75 SSE usage event always emitted with orchestrator estimates
  for no-report providers.
- #76 sidebar menu trigger counts as inside for outside-click.
- #77 completion announcement fires once; prevIdsRef removed.
- #78 SSE consumer flushes trailing unterminated event at EOF.
- #79 model selector disabled placeholder for unknown stored
  selection.
- #80 Shiki highlighting debounced (250ms), stale html cleared.
- #81 opening a long conversation scrolls to latest message.
- #82 Ctrl+Shift+O works while typing (+ aria-keyshortcuts);
  single Sidebar instance (desktop md+ only, drawer on mobile).

### Verification

- Baseline: 222/222 unit tests. After batch: 227/227 unit tests,
  typecheck, lint and production build pass.
- NOT verified: live PostgreSQL behavior and authenticated
  browser flows (UI fixes #76/#77/#79–#82 are code-reviewed +
  build-verified only) — no Docker/PostgreSQL/browser auth in
  this VM (ADR-021 limitation, gate #40).

### Remaining Work

- Next batch: docs/test #48/#33, then production P0 #40–#47.

## 2026-12-23 — Docs/test batch: stale status snapshots (#48)

Refreshed README, AGENTS.md current-state, docs/PROGRESS.md (rewritten
snapshot), docs/HANDOVER.md (header, phase/gate, remaining work,
verification, blockers, git/task status, next task), docs/KNOWN_ISSUES.md
(KI-006/007/012 FIXED, KI-010/KI-011 updated, KI-002/KI-004 gate notes),
docs/TASKS.md (header + footer count 20 TODO → 14 TODO) and CHANGELOG
Unreleased. Current truth recorded: Phases 01–06 code on master in
REVIEW, Batches 1–3 merged (PR #83/#84/#85, merge 0ebeed3), 227 unit
tests, migrations through 0008, remaining production #40–#47, live
DB/Docker verification pending (ADR-021, gate #40), no deployment, no
license, no external provider verified. Historical entries untouched.

## 2026-12-23 — Docs/test batch: authenticated E2E gated specs (#33)

Added `tests/e2e/authenticated-flow.spec.ts` (login, new chat, mock
streaming, persistence reload, edit/regenerate branching, Markdown
export download, settings pages), gated on E2E_ADMIN_EMAIL/
E2E_ADMIN_PASSWORD so it skips cleanly without a test DB; run
instructions + evidence in docs/TESTING.md section 19. Verified in
this VM: unit 227/227, typecheck/lint/build pass, Playwright Chromium
installed, E2E 4 passed + 4 gated-skipped. Authenticated execution
against a live DB NOT run (gate #40); issue #33 remains open for that
execution. Next: production P0 #40-#47 (owner inputs: VPS, domain/DNS,
provider keys).

## 2026-12-23 — Production batch + deploy (#33, #40–#47)

Local gate first (owner: local Postgres, deploy after; then owner
updated: deploy to ai.omeluvo.online on VPS 40.121.6.90 with SSL).
PostgreSQL 16.16 in the dev VM (apt; embedded PG19 used first, then
re-done clean on 16 to match the production image): migrations
0000–0008 on a clean DB, admin provision, integration suite expanded
to 12 tests (ownership, 0008 partial-index conflict, transaction
rollback, rate-limit enforcement, free-only fail-closed, settings
consent persistence, admin idempotency, restart persistence) — 12/12
pass. Authenticated E2E executed live: 8/8 pass after fixing three
real bugs it found (New-chat during sidebar loading created a mock
conversation; temp-id remap closure read the reassigned assistantId
so the reply path went empty; initial-load race could overwrite the
sent turn) plus dev-CSP unsafe-eval. Backup/restore scripts verified
(90KB dump, isolated restore 20 conversations/42 messages, production
overwrite guard refuses). Security: app-level headers (CSP/HSTS/
frame-ancestors), .gitignore .env uncommented, dependency audit
1 moderate dev-only esbuild (GHSA-67mh-4wv8-2f99) fixed via pnpm
override — audit clean (prod + all). Production Dockerfile
(multi-stage, standalone, non-root), docker-compose.prod.yml
(private DB, healthchecks, limits, log rotation), nginx HTTPS/SSE
config, dependency-free migrate/provision scripts (pg + node:crypto
only; scrypt params match Better Auth, login verified). Standalone
RSS ~118MB locally; unit 227/227, typecheck/lint/build pass.

Deploy: DNS ai.omeluvo.online already pointed at 40.121.6.90; host
key fingerprint matched. VPS /var 78% full (1.9G free) so the
prebuilt standalone bundle (65MB, 16MB tar) was transferred to
/opt/orvyneloa and run in node:24-alpine + postgres:16-alpine
(private internal network; app joined omeluvo-zone_proxy for Caddy).
Migrations + admin (samshuvo00@gmail.com) provisioned on VPS;
ADMIN_* removed from .env after. Caddyfile backed up
(Caddyfile.bak-20261223), ai.omeluvo.online site added (SSE
flush_interval -1, no encode on /api/*), validated + reloaded with
zone.omeluvo.online staying 200. Let's Encrypt cert issued
(expires 2027-03-23). Live verified: /login 200, /api/health ok,
admin login, mock SSE chat (message.created/delta/usage/done),
container restart persistence, app ~60MiB / db ~67MiB RAM,
/var 81% after deploy. Mock provider only; no external keys.

## 2026-12-23 — Gemini free-tier provider preparation

Owner chose Google Gemini (free tier) as the first real provider.
Fixed stale home-page text ("Phase 03 preview... mock data stored in
your browser" -> DB-synced wording) and made auto mode prefer an
eligible external model over the mock (mock stays fallback; unit test
added). docs/PROVIDERS.md: Gemini verification record added
(gemini-3.5-flash-lite, verified_free 0/0, source + 2026-12-23 date,
free-tier privacy catch, 30-day re-verification due 2027-01-22).
VPS DB seeded (mock provider/models preserved + Google Gemini
provider/model + owner consent); env base URL/allowlist set with
OPENAI_COMPATIBLE_ENABLED=false until the owner enters an AI Studio
key via a temporary one-time secure form. No external request made yet.


## 2026-12-24 — Multi-provider admin API-key panel

Owner asked for an admin panel to add API keys himself. Built:
Gemini/Groq/OpenRouter fixed-endpoint catalog (SSRF protections
unchanged), `provider_credentials` AES-256-GCM at rest (master key
`PROVIDER_CREDENTIALS_MASTER_KEY` in server env only; losing it =
re-enter keys), write-only masked keys, admin-only `/admin/providers`
UI + `/api/admin/providers*` (origin check, rate limits, audit log),
consent recorded on save/enable, Test connection via secure fetch,
chat gateway resolves key by slug (legacy env slot = Gemini
fallback), auto/fallback/selector skip key-less external models.
Migration `0009`: credential/audit tables, legacy slug rename/merge,
provider + verified-free model seed (Gemini 3.5 Flash-Lite
2026-12-23; Groq gpt-oss-120b/20b and OpenRouter
google/gemma-4-31b-it:free verified 2026-12-24, re-verify by
2027-01-23). Cerebras dropped (card trial only).

## 2026-12-24 — Admin panel key-save fix (consent + AQ. keys)

Owner pasted a real Gemini `AQ.` auth key in the admin panel and got
"Invalid API key submission." Root cause was NOT key format (shape
check already accepted AQ./AIza/gsk_/sk-or-): Gemini consent was
already on record, so the panel checkbox rendered checked+disabled
but the UI sent `consent: false`, and the API required literal
`true`. Fixed both sides: UI sends recorded consent; API accepts
existing recorded consent or a fresh tick, with distinct error
messages (key format vs consent). Pasted keys are normalized
(trim/surrounding quotes) server-side. Gemini requests now send the
key via `x-goog-api-key` (placeholder Bearer) because `AQ.` auth
keys can be rejected as Bearer-only on the OpenAI-compatible
endpoint; Groq/OpenRouter stay Bearer. Tests: 239/239 unit
(+3: provider key shapes incl. synthetic 53-char AQ., paste
normalization, auth headers), typecheck/lint/build pass.

## 2026-12-24 — Gemini Bearer auth fix (reverts PR #91 header)

Owner saved a rotated Gemini key; Test connection said "The provider
returned an error." and chat failed. App log: POST
/v1beta/openai/chat/completions -> 400 "Please pass a valid API key"
(INVALID_ARGUMENT). Root cause: PR #91's placeholder
`Authorization: Bearer not-used` + `x-goog-api-key` — Google's
OpenAI-compatibility layer treats the Bearer value as the credential
and ignores x-goog-api-key there. Verified with synthetic keys from
the VPS: Bearer <AQ. fake> -> 400 "Invalid Auth key." (auth parsed),
placeholder + x-goog -> 400 "Please pass a valid API key" (exact live
error). Fix: standard Bearer <key> for every provider incl. Gemini
AQ. keys (documented OpenAI-compat auth). Test connection now shows
sanitized HTTP status + provider error code (e.g. "HTTP 400,
INVALID_ARGUMENT"); upstream body/message never forwarded. Gemini
400 bad-key messages map to authentication_failed. Also suppressed
the AI SDK default onError console logging, which printed the full
error object incl. requestBodyValues (prompts) and responseBody.

## 2026-12-29 — Free models only, always on

Branch `fix/free-models-only` makes free-only non-configurable:
eligibility ignores any saved `freeOnly=false`, settings validation
rejects disabling it, and the general/provider settings pages show
"Free-only is always on" instead of a toggle. Merged current master
(admin control room, PR #94) into the branch and aligned `/admin`
the same way; effective settings now always report `freeOnly: true`
(legacy saved false and env default ignored), with a unit test.
Paid, unknown-price, and stale-verification models stay closed; a
saved provider key only unlocks that provider's verified free models.

## 2026-12-29 — Tighter layout (ported from ui/tighter-layout)

Branch `ui/tighter-layout` (27e0a9a) is based on the unrelated Grok
export on `main`, so its five-file layout tightening was ported to the
master Next.js components instead of merging the Grok tree: `/admin`
uses the width (max-w-6xl, two columns on lg, provider keys full
width), composer drops the permanent hint line (disabled reason still
shows), sidebar/message list/empty state/header spacing tightened,
desktop sidebar 72 -> 64. No auth, API, or provider code touched.
