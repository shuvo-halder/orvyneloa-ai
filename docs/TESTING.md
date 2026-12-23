# Orvyneloa — Testing Strategy and Evidence

- Status: Phase 00 baseline
- Last updated: 2026-12-09
- Related: `AGENTS.md`, `PLAN.md`, `TASKS.md`, `SECURITY.md`, `DEPLOYMENT.md`

## 1. Testing Principles

- Verify behavior, not assumptions.
- Use the deterministic mock provider for automated tests.
- Never call paid or rate-limited external APIs by default.
- Isolate test databases.
- Record actual commands and outcomes.
- Never weaken a test to make an implementation pass.
- Record skipped, unavailable, or failed verification honestly.
- Tests are part of the Definition of Done.

## 2. Planned Commands

These commands are not yet available because Phase 01 has not been implemented. They will be added to `package.json` and become authoritative only after actual execution.

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm test:e2e
pnpm build
docker compose config
```

Additional planned commands:

```bash
pnpm db:generate
pnpm db:migrate
pnpm test:integration
pnpm test:e2e:install
```

Do not claim any of the above has passed until evidence is recorded here.

## 3. Test Layers

### Unit Tests (Vitest)

Coverage targets:

- Zod request schemas.
- Model eligibility and free-only policy.
- Pricing freshness and unknown-cost rejection.
- Capability matching.
- Context budgeting and truncation decisions.
- Message lifecycle transitions.
- Idempotency key rules.
- Error normalization.
- Markdown/link sanitization helpers.
- Secret redaction.
- Rate-limit bucket logic.
- Export serializers.
- Token estimation boundaries.

Unit tests must not require network access.

### Integration Tests (Vitest + PostgreSQL)

Coverage targets:

- Better Auth schema and password flow.
- Session creation/expiry/logout.
- Conversation ownership and CRUD.
- Message persistence and branch ordering.
- Idempotency uniqueness.
- Foreign keys and deletion behavior.
- Full-text search with Bengali, English, and code content.
- Stream lifecycle persistence.
- Cancellation and interruption recovery.
- Migration from a clean database.
- Backup/restore at script level where feasible.
- Rate limiting against a real database.
- Settings persistence.
- Usage log correctness.

Use a dedicated test database. Never point tests at production. Clean up test data deterministically.

### End-to-End Tests (Playwright)

Coverage targets:

- Login and logout.
- Unauthorized redirect/rejection.
- New conversation and streamed mock response.
- Reload persistence.
- Application restart persistence (where test infrastructure supports it).
- Stop/cancel behavior.
- Regenerate and edit branch behavior.
- Conversation rename, pin, archive, delete.
- Search.
- Export.
- Theme switching.
- Model selector eligibility.
- Settings persistence.
- Provider consent flow.
- Usage evidence display.
- Mobile layout and sidebar drawer.
- Keyboard navigation and focus.
- Markdown/XSS attempt rendering safely.

### External Provider Tests (Opt-in)

- Disabled by default.
- Require explicit environment opt-in.
- Use the smallest possible request.
- Must not run against paid models in normal CI.
- Must record provider/model, date, observed usage, and cost evidence.
- Must be skipped if credentials or eligibility are unavailable.
- A skipped external test is not a pass.

## 4. Test Data and Isolation

- Unit tests use in-memory fixtures.
- Integration tests use a dedicated PostgreSQL database.
- E2E tests use a dedicated database and deterministic mock provider.
- No production data in tests.
- No real secrets in fixtures.
- Generated IDs are unique per test run.
- Test cleanup must not delete unrelated data.
- Tests should be repeatable and order-independent.

## 5. Required Test Scenarios

### Authentication and Authorization

- Unauthenticated page access.
- Unauthenticated API access.
- Invalid login.
- Login rate limit.
- Session expiry.
- Logout invalidation.
- Cross-owner conversation read/update/delete.
- Cross-owner message edit/regenerate/export.
- Public registration route unavailable.
- Origin/CSRF rejection.

### Persistence

- User message saved before inference.
- Assistant message exists while streaming.
- Partial content persisted.
- Completed response finalized.
- Incomplete response never marked completed.
- Refresh persistence.
- Application/container restart persistence.
- Conversation deletion behavior.
- Branch preservation after edit/regeneration.
- Idempotent duplicate submission.
- Stale streaming reconciliation.

### AI Gateway and Streaming

- Mock streaming end-to-end.
- Stop/cancel.
- Client disconnect.
- Provider timeout.
- Provider authentication failure.
- Provider rate limit.
- Provider quota error.
- Provider unavailable.
- Content policy rejection.
- Invalid model selection.
- Missing consent.
- Disabled provider.
- No eligible free model.
- Unknown pricing.
- Stale pricing.
- Paid model rejection in free-only mode.
- Auto mode capability matching.
- Fallback disabled by default.
- No fallback after partial stream.
- Actual provider/model recorded.
- Estimated vs reported usage.

### Context

- System prompt included and bounded.
- Output reservation honored.
- Active branch only.
- Unrelated conversation excluded.
- Truncation notice.
- Manual context reset.
- Summaries do not alter persistent history.
- Context window boundary cases.

### Security

- Markdown raw HTML not executed.
- `javascript:` link blocked.
- Code fence XSS attempt safe.
- SQL injection attempts through search/filters.
- Oversized body rejected.
- SSRF endpoint configuration rejected.
- Secret redaction in logs.
- CSP/headers in production-like run.
- Session cookie flags.
- No secrets in client bundle.

### Data Controls

- Markdown export.
- JSON export full tree.
- Export ownership.
- Data deletion confirmation and scope.
- Backup and restore into an isolated database.

## 6. Accessibility and Responsive Checks

- Keyboard-only navigation through login, chat, sidebar, dialogs, settings.
- Visible focus states.
- Dialog focus trap and restoration.
- Mobile drawer behavior.
- Screen-reader labels for icon buttons and status.
- Contrast checks in light/dark themes.
- Reduced motion.
- Widths: 360, 390, 768, 1024, 1440px.

Automated accessibility tooling may be added if it does not complicate the stack; manual checks remain required.

## 7. Deployment Verification

- `docker compose config` validates.
- Containers start with health checks.
- Database remains unexposed.
- App runs as non-root.
- Migrations run from a clean database.
- SSE works through Nginx with buffering disabled.
- HTTPS works with valid certificates in the target environment.
- Backup and restore succeed.
- Log rotation and restart policies are configured.
- Resource use is measured on the target or representative environment.
- Rollback procedure is tested with application image versioning and forward-compatible migrations.

## 8. Phase 00 Verification Evidence

Executed in this documentation phase:

| Check | Command | Actual result |
|---|---|---|
| Working directory inspection | `Get-ChildItem -Force` | Empty before documentation creation |
| Git status | `git rev-parse --is-inside-work-tree` | Failed: not a Git repository |
| Node version | `node --version` | `v24.11.1` |
| Corepack version | `corepack --version` | `0.34.2` |
| npx version | `npx --version` | `11.6.2` |
| pnpm availability | `pnpm --version` | Command not found |
| Docker availability | `docker --version` | Command not found |
| Docker Compose availability | `docker compose version` | Command not found |
| psql availability | `Get-Command psql` | Command not found |
| OS | `[System.Environment]::OSVersion.VersionString` | Microsoft Windows NT 10.0.19045.0 |

Documentation validation is recorded in Section 9 after creation.

No application build, unit test, integration test, E2E test, database migration, or deployment has been run because no application exists.

## 9. Documentation Validation Evidence

Executed on 2026-12-09 after all Phase 00 files were created, then re-executed after the deferred backlog was added.

### Required File Presence

Command: PowerShell `Test-Path`/`Get-Item` over the 20 required files.

Actual result:

- Required files: 20
- Missing: 0
- Empty: 0

### Relative Link Validation

Command: PowerShell regex scan of all Markdown links, excluding `http:`, `https:`, `mailto:`, and anchor-only links.

Actual result:

- Markdown files scanned: 19
- Broken relative links: 0

### Task Inventory Parse

Command: PowerShell regex over `docs/TASKS.md` status lines.

Initial scan result (before deferred backlog and final two Phase 00 status updates):

- Active tasks: 80
- DONE: 15
- IN_PROGRESS: 2 (the final two documentation/validation tasks being completed)
- REVIEW: 1
- TODO: 62

After validation, `MN-P00-016` and `MN-P00-017` were updated to DONE. Sixteen future-scope tasks (`MN-PF-001`–`MN-PF-016`) were then added as `DEFERRED` per the out-of-scope policy. Final tracked summary:

- DONE: 17
- IN_PROGRESS: 0
- REVIEW: 1 (`MN-P00-018`)
- TODO: 62
- DEFERRED: 16
- Active MVP tasks: 80
- Total tracked tasks: 96

### Task Structure Validation

Command: PowerShell regex over task headings and required field labels.

Actual result:

- Task headings: 96
- Unique task IDs: 96
- Tasks missing one or more required fields (`Phase`, `Priority`, `Depends on`, `Status`, `Description`, `Acceptance criteria`, `Verification evidence`, `Related files`): 0

### Consistency Review

Manual review confirmed:

- `AGENTS.md`, `TASKS.md`, `PROGRESS.md`, and `HANDOVER.md` agree on Phase 00, active task `MN-P00-018`, and the prohibition on starting Phase 01.
- `PROGRESS.md` and `TASKS.md` agree on 17 DONE / 1 REVIEW / 62 TODO active tasks plus 16 deferred tasks.
- Documentation does not claim an application exists.
- No application test, build, migration, or deployment result is fabricated.
- `.env.example` contains placeholders only; no real provider keys or auth secrets were added.

### Limitations

- No Markdown linter was available or run.
- No application test suite exists.
- No database, container, or deployment check was possible.
- The repository is not under Git, so no diff/commit validation was performed.


## 10. Reporting Rules

For every test run record:

- Date and time.
- Command.
- Environment.
- Pass/fail/skipped counts.
- Relevant failure output.
- Related task IDs.
- Whether follow-up fixes are required.

Do not write “all tests pass” without command evidence. Do not convert skipped external tests into passes.

## 11. Release Test Gate

Phase 07/08 cannot be marked complete until:

- Lint, typecheck, unit, integration, E2E, and build pass.
- Security scenarios pass.
- Backup/restore succeeds.
- `docker compose config` validates.
- Production-like HTTPS/SSE test succeeds.
- Known failures are documented and accepted or fixed.
- Test evidence is present in this file and `PROGRESS.md`.

## 12. Phase 01 Execution Evidence (2026-12-09 → 2026-12-10)

Environment: Windows 10 (10.0.19045), Node v24.11.1, pnpm 12.28.0 (via direct `pnpm.mjs`; global Corepack enable fails EPERM, stock Corepack 0.34.2 cannot shim pnpm 12). Docker/Compose and `psql` unavailable throughout.

| Command / check | Task(s) | Actual result |
|---|---|---|
| `pnpm add next@16.5.1 react@19.3.1 react-dom@19.3.1`, types + TS 7.0.2 | MN-P01-001 | Installed; lockfile written |
| `pnpm build` | MN-P01-001/002/003 | Passed (Next.js 16.5.1 Turbopack; 3 static pages) |
| Production server smoke (`pnpm start --port 3100`) | MN-P01-001 | HTTP 200, content contains "Orvyneloa" |
| Dev server first-request probe | MN-P01-001 | Server Ready in 8.8s; first request timed out at 20s during initial compile (honest partial result) |
| `pnpm lint` | MN-P01-002/003/004/005/006/007 | Exit 0 (flat config: core-web-vitals + typescript + prettier) |
| `pnpm typecheck` (`tsc --noEmit`, TS 7.0.2) | MN-P01-002+ | Exit 0 |
| `pnpm format:check` | MN-P01-002+ | Exit 0 |
| Env fixture checks (Node type-stripping, 8 cases) | MN-P01-004 | 8/8 expected pass/throw outcomes |
| `pnpm test` (Vitest 5.1.2) | MN-P01-005/007 | 11/11 tests passed (env 7, utils 2, db-client 2) |
| `pnpm exec playwright install chromium` + `pnpm test:e2e` | MN-P01-006 | Chromium downloaded; 1/1 passed (slow first dev compile) |
| `pnpm exec drizzle-kit generate --name foundation` | MN-P01-007 | Generated `drizzle/0000_foundation.sql` (3 tables) |
| `pnpm exec drizzle-kit check` | MN-P01-007 | "Everything's fine", exit 0 |
| `pnpm db:migrate` on clean DB | MN-P01-007 | **NOT RUN — BLOCKED** (no Docker/PostgreSQL; embedded-PG attempt in Temp interrupted by owner, then owner chose to skip) |
| `docker compose config` | MN-P01-008 | **NOT RUN — BLOCKED** (Docker unavailable) |
| Integration tests / deployment | — | Not run (Phase 02+/07) |

Known tooling notes:

- pnpm 12 ignores build scripts by default; `pnpm approve-builds --all` recorded `allowBuilds: esbuild` in `pnpm-workspace.yaml`.
- TypeScript side-by-side per Next.js 16 docs: `typescript` aliased to `@typescript/typescript6@6.0.2` for ESLint; `@typescript/native` aliased to `typescript@7.0.2` so `tsc` is 7.0.2. pnpm reports 2 peer-dependency warnings for this combination; lint/typecheck/build pass.
- `next dev` automatically appended agent-rules blocks to `AGENTS.md`; retained intentionally.
- Untracked `docs/gpt-plan.md` in the working tree was not created by this agent and was preserved untouched.

## 13. Phase 02 Execution Evidence (2026-12-10, code-first per ADR-021)

Owner decision (2026-12-10): the development PC is low-end; Docker/PostgreSQL will not be installed now. Phase 02 proceeded without live migrations. No result below claims a live database was used.

| Command / check | Task(s) | Actual result |
|---|---|---|
| `pnpm dlx auth@1.7.30 generate --adapter drizzle --dialect postgresql` | MN-P02-001 | Generated `src/lib/db/auth-schema.ts` (user/session/account/verification, UUID ids) |
| `drizzle-kit generate` ×3 + `check` | MN-P02-001/006/007 | `0001_auth.sql`, `0002_conversations.sql`, `0003_messages.sql` generated; check passes. **Not applied to any database.** |
| Provisioning script with short password | MN-P02-002 | Exit 1, policy message, password not printed |
| `pnpm lint` / `typecheck` / `format:check` | MN-P02-001…007 | Exit 0 (after fixing TS `Headers|undefined`, Drizzle `or()` narrowing, `AnyPgColumn` circular refs, and one wrong test expectation) |
| `pnpm test` (Vitest unit) | MN-P02-001…007 | **38/38 passed** (9 files) |
| `pnpm test:e2e` (Playwright) | MN-P02-003/004 | **2/2 passed** (unauthenticated `/` → `/login`; login form render) |
| `pnpm test:integration` | MN-P02-008 | **1 skipped** (no DB configured) — exit 0 reflects the skip, not a pass |
| `pnpm build` | MN-P02-003…007 | Passed; routes include auth + conversations + messages APIs and proxy; warns on missing base URL/secret in build env |
| Live sign-in/out, provisioning create, cross-owner API, restart persistence | MN-P02-003/004/006/008/009 | **NOT RUN — BLOCKED** (no database; ADR-021) |

Release implication: migrations 0000–0003 must be applied to a clean PostgreSQL database and the integration scenarios in §5 executed before Phase 02 can be marked DONE or any deployment/release claim is made (Phase 07/08 gate).

## 14. Phase 03 Execution Evidence (2026-12-10, code-first per ADR-021)

Branch `feat/phase-03-chat-workspace` (from `feat/phase-02-auth-persistence`); per-task commits `a29e300`, `52b5fd4`, `3e96c24`, `e947800`, `4dc69f8`, `4c80992`, plus the gate commit.

| Command / check | Task(s) | Actual result |
|---|---|---|
| `pnpm format/lint/typecheck` | MN-P03-001…008 | Exit 0 (fixed along the way: JSX file extension, react-hooks setState-in-effect via external stores, duplicate search IDs, ternary syntax, aria warning) |
| `pnpm test` (Vitest unit) | MN-P03-001…007 | **55/55 passed** (grouping/search, mock CRUD + reload round-trip, composer keydown, mock chunking, Markdown XSS/link/image/code safety) |
| `pnpm test:integration` | MN-P02-008 | 1 skipped (no DB) |
| `pnpm build` | MN-P03-001…008 | Passed; routes include `/c/[conversationId]`, `/login`, auth/conversations/messages APIs, proxy |
| `pnpm test:e2e` (Playwright) | MN-P03-008 | **3/3 passed** (unauth `/` → login, unauth `/c/[id]` → login, login render) |
| Authenticated visual/responsive/keyboard checks | MN-P03-001…008 | **NOT RUN** — requires database-backed session (ADR-021); tasks in REVIEW |

## 15. Phase 04 Execution Evidence (2026-12-10, code-first per ADR-021)

Branch `feat/phase-04-ai-gateway` from `master` @ `7656e04`; per-task commits `2163a95`, `191ce15`+`ae20073`, `0f7307a`, `687c137`, `e582419`, `5883218`, `d0e5940`, `e711b5f`, plus usage/gate commits.

| Command / check | Task(s) | Actual result |
|---|---|---|
| Adapter contract + `providerError` unit tests | MN-P04-001 | Pass (part of 94-test suite) |
| Mock provider tests (determinism, usage, injected error, abort) | MN-P04-002 | 5/5 targeted pass |
| OpenAI-compatible tests (config validation, mock-fetch SSE, 401 no-leak) | MN-P04-003 | 5/5 targeted pass; no network/external provider contacted |
| Registry + eligibility tests | MN-P04-004/005 | 4/4 + 9/9 targeted pass; `drizzle-kit generate` (0004) + `check` pass |
| Context builder + streaming runner tests | MN-P04-006/007 | Pass (budget truncation, cancel mid-stream, idle timeout interrupted, pre-stream failed) |
| SSE parser + selection tests | MN-P04-008 | 5/5 targeted pass |
| `pnpm format:check` | Gate | Pass after LF normalization (CRLF checkout churn only; `git diff` shows no content change from it) |
| `pnpm lint` / `pnpm typecheck` | Gate | Exit 0 (fetch-effect lint resolved with justified disables) |
| `pnpm test` | Gate | **94/94 passed** (one parallel run: auth-config import timed out at 30s under worker contention; passes alone in 17s; timeout widened to 60s, assertions unchanged) |
| `pnpm test:integration` | Gate | 1 skipped (no DB) |
| `pnpm build` | Gate | Passed; routes include `/api/chat`, `/api/models`, `/api/providers`, `/api/providers/[id]/consent`, `/api/settings`, `/api/usage` |
| `pnpm test:e2e` | Gate | **3/3 passed** |
| Live provider/DB-backed streaming, usage rows | MN-P04-006/009 | **NOT RUN** — no database/external provider configured (ADR-020/021); tasks in REVIEW |

## 16. Phase 05 Execution Evidence (2026-12-10, code-first per ADR-021)

Branch `feat/phase-05-context-advanced` from `feat/phase-04-ai-gateway` @ `42a33fc`; per-task commits `d1a223a`, `231061f`, `5147b33`, `19b5e79`, `d7aea13`, `765a7ae`, `cf358fe`, plus gate commits.

| Command / check | Task(s) | Actual result |
|---|---|---|
| Context builder/limits tests | MN-P05-001 | Pass (clamping, reservation, contiguous suffix, determinism) |
| Truncation notice tests | MN-P05-002 | Pass (null/singular/plural formatting) |
| Summarizer + builder-summary tests | MN-P05-003 | Pass (disabled default, empty, labeled digest, cap, fit/no-fit); migration `0005` generated, `drizzle-kit check` pass |
| Branching tests | MN-P05-004 | Pass (path walk, cycle guard, siblings, mock leaf) |
| Export tests | MN-P05-006 | Pass (slug safety, active-only Markdown, complete-tree JSON whitelist, status markers) |
| Retry policy tests | MN-P05-007 | Pass (auto/manual rules incl. quota exclusion) |
| `pnpm format:check` | Gate | Pass after LF normalization (CRLF churn only) |
| `pnpm lint` / `pnpm typecheck` | Gate | Exit 0 |
| `pnpm test` | Gate | **122/122 passed** |
| `pnpm test:integration` | Gate | 1 skipped (no DB) |
| `pnpm build` | Gate | Passed; routes include branches/context-reset/export/summaries/edit/regenerate |
| `pnpm test:e2e` | Gate | **3/3 passed** |
| Live DB continuity (refresh/restart/model-change), authenticated branching/edit/export | MN-P05-001…008 | **NOT RUN** — requires database/session (ADR-021); tasks in REVIEW |

## 17. Phase 06 Execution Evidence (2026-12-10, code-first per ADR-021)

Branch `feat/phase-06-settings-usage` from `feat/phase-05-context-advanced` @ `d468073`; per-task commits `1d7b406`, `469cec7`, `45f3948`, `ced9f04`, `ae11138`, `ddc0bc7`, plus gate commits.

| Command / check | Task(s) | Actual result |
|---|---|---|
| Settings schema/defaults tests | MN-P06-001 | Pass (strict keys, bounds, free-only confirmation rule, fail-closed defaults) |
| Provider validation tests | MN-P06-002 | Pass (metadata-only accepted; endpoint/credential fields rejected) |
| Pricing badge + model schema tests | MN-P06-003 | Pass (verified/stale/unknown/paid; https-only source) |
| Capabilities column migration `0006` | MN-P06-003 | Generated (default `'[]'::jsonb` only) + `drizzle-kit check` pass |
| Data confirmation tests | MN-P06-006 | Pass (exact `DELETE` phrase only) |
| `pnpm format:check` | Gate | Pass after LF normalization |
| `pnpm lint` / `pnpm typecheck` | Gate | Exit 0 (fetch-effect lint resolved with justified disables; variable-shadowing bug in data export found by tsc and fixed) |
| `pnpm test` | Gate | **135/135 passed** |
| `pnpm test:integration` | Gate | 1 skipped (no DB) |
| `pnpm build` | Gate | Passed; routes include settings (general/models/providers/usage/data) and data export/delete APIs |
| `pnpm test:e2e` | Gate | **3/3 passed** |
| Live settings persistence, consent toggles, export/delete execution | MN-P06-001…006 | **NOT RUN** — requires database/session (ADR-021); no deletion executed; tasks in REVIEW |

## 18. Post-Phase-06 Review Fixes — E2E Evidence (2026-12-20)

GitHub issue #33 (authenticated E2E gap) investigated on branch
`test/issue-33-authenticated-e2e`. Finding (honest): a fully
authenticated browser flow **cannot run on this machine** — the
chat/settings routes are behind the server-side DB-validated
session check (issue #13, `requireSessionUser` with
`disableCookieCache`), there is no PostgreSQL/Docker available
(ADR-021), and the client-only mock workspace is therefore
unreachable in a browser without a real session. No fake auth was
added. What was added and verified:

| Spec | Covers | Result |
|---|---|---|
| `tests/e2e/authenticated.spec.ts` | `/c/mock-welcome` requires a session → `/login` (server-side guard boundary) | Pass |
| Existing 3 specs | Unauthenticated redirects + login render | Pass |

A forged-session-cookie variant was implemented, run twice, and
removed: under `next dev` the server redirect aborts the original
navigation (`ERR_ABORTED`) before Playwright observes it — a
harness/timing artifact on this machine, not a product signal; the
removal reason is documented in the spec header.

| Command | Result |
|---|---|
| `pnpm lint` | Exit 0 |
| `pnpm test:e2e` | **4/4 passed** (2026-12-20) |
| Authenticated flows (new-chat/streaming/edit/branching/export) | **NOT RUN** — requires test database (MN-P07-003); tracked by issue #33 remainder, not claimed fixed here |






## 19. Authenticated E2E — Gated Specs (2026-12-23, issue #33)

`tests/e2e/authenticated-flow.spec.ts` adds the authenticated flows
issue #33 asked for, gated on a real test database (no fake auth):

| Spec | Covers |
|---|---|
| sign-in, new chat, mock streaming, persistence across reload | login → New chat → deterministic mock reply → reload keeps history |
| edit creates a branch and regenerate adds a sibling | edit/resend branch + regenerate sibling navigation |
| export markdown downloads the conversation | Export Markdown download (`.md`) |
| settings pages render for the signed-in admin | `/settings/general`, `/settings/providers`, `/settings/usage` |

Gate: without `E2E_ADMIN_EMAIL` / `E2E_ADMIN_PASSWORD` every
authenticated test skips cleanly with a stated reason (a skip is not
a pass). The existing unauthenticated specs (root redirect, login
render, chat-route session guard) always run.

### Run against a test database (once gate #40 provides one)

```bash
# 1. PostgreSQL 16+ test DB, then migrate + provision admin
DATABASE_URL=postgres://... pnpm db:migrate        # migrations 0000-0008
DATABASE_URL=postgres://... ADMIN_EMAIL=e2e@example.com \
  ADMIN_PASSWORD='<strong test-only password>' pnpm admin:provision
# 2. Run E2E with the same DB + provisioned credentials
DATABASE_URL=postgres://... BETTER_AUTH_SECRET='<test secret>' \
  E2E_ADMIN_EMAIL=e2e@example.com E2E_ADMIN_PASSWORD='<same password>' \
  pnpm test:e2e
```

Use a throwaway test database and test-only credentials; never run
these specs against production data.

### Actual results (2026-12-23, this VM, no database)

| Command | Result |
|---|---|
| `pnpm test` | **227/227 passed** |
| `pnpm typecheck` / `pnpm lint` | Exit 0 |
| `pnpm build` | Passed |
| `pnpm test:e2e` (Chromium installed via `playwright install chromium`) | **4 passed, 4 skipped** — unauthenticated specs pass; authenticated specs skipped by gate (no `E2E_ADMIN_*`, no DB) |
| Authenticated flows vs live DB | **NOT RUN** — waits on gate #40; issue #33 stays open until executed |


### Executed live — 2026-12-23 (gate #40 passed)

Against clean PostgreSQL 16.16: migrations 0000–0008, admin
provisioned, integration **12/12** (`tests/integration/`, incl. new
`production-gate.integration.test.ts`), authenticated E2E **8/8**
(login, mock streaming, persistence reload, edit/regenerate,
export, settings). Live E2E found and fixed: New-chat mock fallback
during sidebar loading, temp-id remap closure bug (reply invisible),
initial-load overwrite race, dev CSP blocking React eval.
Backup/restore verified into an isolated database; production
overwrite guard verified refusing. Post-deploy smoke on
https://ai.omeluvo.online: login, mock SSE chat, restart
persistence, zone.omeluvo.online unaffected.
