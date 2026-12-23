# Orvyneloa — Known Issues

- Last updated: 2026-12-23 (issue #48 refresh)
- Status values: `OPEN`, `INVESTIGATING`, `FIXED`, `ACCEPTED_RISK`, `DEFERRED`, `CLOSED`

Application code for Phases 01–06 is on `master` (227 unit tests). Remaining items below are environmental gates, accepted risks, or production-batch work (GitHub #40–#47). Fixed pre-implementation items are marked FIXED with dates; their original text is retained as history.

---

## KI-001 — pnpm Is Not Activated Locally

- **Severity:** Medium
- **Status:** OPEN (workaround verified) — global `corepack enable` fails with EPERM in this environment and stock Corepack 0.34.2 cannot shim pnpm 12; pnpm 12.28.0 was executed via its direct `pnpm.mjs` entrypoint. The pinned `packageManager` field remains authoritative for fresh machines with a current Corepack.
- **Related task:** MN-P01-001
- **Description:** The local environment has Node.js and Corepack, but the `pnpm` command is unavailable.
- **Reproduction:**
  1. Open a shell in the repository.
  2. Run `pnpm --version`.
- **Expected:** A pinned pnpm version prints.
- **Actual:** PowerShell reports that `pnpm` is not recognized.
- **Impact:** Dependency installation and package scripts cannot run until activated.
- **Proposed fix:** In Phase 01, run `corepack enable`, pin pnpm in `package.json`, activate it with Corepack, and record the version and command output.

---

## KI-002 — Docker and Docker Compose Are Not Installed Locally

- **Severity:** High for Phase 01/07 verification
- **Status:** FIXED for the gate (2026-12-23): PostgreSQL 16.16 + Docker on the VPS ran migrations/compose/live stack; dev VM still has no Docker, so the production image build itself is unverified
- **Related task:** MN-P01-008, MN-P07-005
- **Description:** Docker CLI and Compose are unavailable in the local environment.
- **Reproduction:**
  1. Run `docker --version`.
  2. Run `docker compose version`.
- **Expected:** Docker Engine/Desktop and Compose versions print.
- **Actual:** Both commands are not recognized.
- **Impact:** Container builds, PostgreSQL container verification, `docker compose config`, and deployment tests cannot be executed locally.
- **Proposed fix:** Install a supported Docker environment or run verification on an authorized Linux development host. Do not claim container verification before it is actually executed.

---

## KI-003 — PostgreSQL Client Tools Are Not Installed

- **Severity:** Low
- **Status:** OPEN
- **Related task:** MN-P01-007, MN-P07-007
- **Description:** `psql` is not available locally.
- **Reproduction:** Run `Get-Command psql`.
- **Expected:** Path to `psql` is returned.
- **Actual:** Command returns no result.
- **Impact:** Direct local database inspection and some backup/restore checks may require Docker or installation.
- **Proposed fix:** Use the database container’s `psql` for verification or install PostgreSQL client tools. Record the chosen path.

---

## KI-004 — No External AI Provider Has Been Verified

- **Severity:** High for external provider functionality
- **Status:** OPEN — adapter integrated (Phase 04) but disabled/unverified; needs owner provider keys + verification checklist
- **Related task:** MN-P00-010, MN-P04-003, MN-P06-002
- **Description:** No external provider access, pricing, eligibility, privacy policy, quota, or model availability has been verified. The OpenAI-compatible provider is disabled by design.
- **Reproduction:** Inspect `docs/PROVIDERS.md` and `.env.example`.
- **Expected:** Only providers with source/date evidence and explicit consent are enabled.
- **Actual:** Mock provider is planned; no external provider is enabled or verified.
- **Impact:** External chat cannot function until the owner completes verification and configuration.
- **Proposed fix:** Follow the verification checklist in `PROVIDERS.md`, record real evidence, configure server-only credentials, and enable consent explicitly.

---

## KI-005 — Application-Side Free-Only Filtering Cannot Guarantee Zero Charges

- **Severity:** High (residual risk)
- **Status:** ACCEPTED_RISK
- **Related task:** MN-P04-005, MN-P07-001
- **Description:** Orvyneloa can reject unknown or paid models and require fresh verification, but provider billing, free-tier changes, taxes, overages, and account behavior remain outside application control.
- **Reproduction:** Not applicable until integration. This is a structural limitation.
- **Expected:** The application communicates limits clearly and fails closed.
- **Actual:** No runtime guarantee exists; no external provider is enabled.
- **Impact:** Owner may still incur provider charges despite application filtering.
- **Proposed fix:** Keep free-only default, enforce pricing freshness, disclose the limitation prominently, use provider billing controls, and never claim guaranteed zero cost.

---

## KI-006 — Better Auth Schema and ID Type Must Be Confirmed

- **Severity:** Medium
- **Status:** FIXED (Phase 02) — Better Auth CLI-generated Drizzle schema committed (`src/lib/db/auth-schema.ts`, migration `0001_auth`, UUID ids); live-DB application still pending gate #40.
- **Related task:** MN-P02-001
- **Description:** The database plan references Better Auth-generated tables but the pinned version’s exact schema and ID type have not been inspected.
- **Reproduction:** Not applicable before dependency installation.
- **Expected:** Official generated Drizzle schema is used and committed as a migration.
- **Actual:** Phase 00 planning documents make this dependency explicit; no guessed DDL is used.
- **Impact:** User foreign-key types and migration details may change during Phase 02.
- **Proposed fix:** Install the pinned Better Auth version, run its official schema generator, review the generated schema, and update `DATABASE.md` and ADR-007 if needed.

---

## KI-007 — Phase 00 Approval Is Pending

- **Severity:** Low (process)
- **Status:** FIXED (2026-12-09) — Phase 00 approved by owner (`MN-P00-018` DONE).
- **Related task:** MN-P00-018
- **Description:** Documentation has been created but not yet reviewed/approved by the owner.
- **Reproduction:** Inspect `docs/TASKS.md` task `MN-P00-018`.
- **Expected:** Owner reviews and approves or requests revisions.
- **Actual:** Status is `REVIEW`.
- **Impact:** Phase 01 must not start until approval.
- **Proposed fix:** Review the documentation set, resolve requested changes, and mark the gate approved.

---

## KI-008 — Docker/Nginx Streaming Behavior Is Unverified

- **Severity:** Medium
- **Status:** FIXED for the live edge (2026-12-23): SSE verified unbuffered through Caddy (flush_interval -1) on ai.omeluvo.online; repo Nginx config (proxy_buffering off) authored but not the live edge
- **Related task:** MN-P07-006
- **Description:** SSE through Nginx and any existing VPS reverse proxy has not been tested because no application or deployment exists.
- **Reproduction:** Not applicable yet.
- **Expected:** SSE events arrive incrementally with buffering disabled and appropriate timeouts.
- **Actual:** Only planned configuration exists.
- **Impact:** Streaming may appear delayed or buffered in production if misconfigured.
- **Proposed fix:** Implement and test direct SSE, then through Nginx and the actual proxy path before release.

---

## KI-009 — Resource Usage on the Target VPS Is Unmeasured

- **Severity:** Medium
- **Status:** FIXED (2026-12-23): measured on the 3.6GB VPS — app ~60MiB, db ~67MiB RAM at idle/health; standalone RSS ~118MB locally; limits set 768m/512m
- **Related task:** MN-P07-008
- **Description:** The 2–4 GB RAM target is a planning assumption, not a measurement.
- **Reproduction:** Not applicable yet.
- **Expected:** Measured memory/CPU under representative load.
- **Actual:** No application or deployment exists.
- **Impact:** Resource limits may need adjustment.
- **Proposed fix:** Measure in Phase 07 and document actual values; do not present estimates as verified.

---

## KI-010 — Token Estimator Accuracy Is Approximate

- **Severity:** Medium
- **Status:** OPEN (accepted approximation) — estimator implemented Phase 05 and hardened for non-ASCII/Bengali in issue #57; it remains approximate vs provider tokenizers, with conservative budgeting + truncation notices.
- **Related task:** MN-P05-001
- **Description:** The planned conservative token estimator will not match every provider tokenizer.
- **Reproduction:** Not applicable until implementation.
- **Expected:** Conservative budgeting with visible truncation notices and provider usage as authoritative.
- **Actual:** No estimator implemented.
- **Impact:** Some requests may be truncated earlier than necessary or still hit provider limits.
- **Proposed fix:** Implement a safety margin, test boundaries, record provider-reported usage, and consider a provider-specific tokenizer through a new ADR if needed.

---

## KI-011 — Repository Is Not Under Version Control

- **Severity:** Medium
- **Status:** FIXED (2026-12-10) — repository under version control; `master` now holds Phases 00–06 + issue-fix Batches 1–3 (PR #83/#84/#85).
- **Related task:** MN-P01-001, ADR-018
- **Description:** The workspace is not a Git repository.
- **Reproduction:** Run `git status`.
- **Expected:** A Git repository with reviewable history after authorization.
- **Actual:** Git reports that the directory is not a repository.
- **Impact:** No commit-based recovery, diff review, or change attribution.
- **Proposed fix:** Obtain owner authorization, initialize Git, add `.gitignore`, and create the first reviewed commit. Do not do this without approval.

---

## KI-012 — No Application Tests or Build Have Been Executed

- **Severity:** Medium (expected at Phase 00)
- **Status:** FIXED — unit/lint/typecheck/build executed repeatedly; latest recorded 227/227 unit tests + build pass (2026-12-23, Batch 3). Live DB/integration/authenticated E2E execution remains gated (#40/#33).
- **Related task:** MN-P00-018, all implementation tasks
- **Description:** There is no application code, package manifest, or test harness.
- **Reproduction:** Run `pnpm test` or `pnpm build`.
- **Expected:** Not expected until Phase 01+.
- **Actual:** No commands exist.
- **Impact:** No runtime verification claims can be made.
- **Proposed fix:** Complete Phase 01 and subsequent test tasks; record actual evidence. Do not describe planned tests as passed.
