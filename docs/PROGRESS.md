# Orvyneloa — Project Progress

- **Current version:** `0.1.0-alpha` (no license selected)
- **Last updated:** 2026-12-23 (docs/test batch, issue #48)
- **Current phase:** Phases 01–06 code-complete on `master` in REVIEW (code-first, ADR-021). Phase 07 (production) and Phase 08 (release) not started.
- **Last merged work:** Issue-fix Batch 3, Low #66–#82, PR #85, merge `0ebeed3` (2026-12-23). Batch 1 High #49–#53 = PR #83; Batch 2 Medium #54–#65 = PR #84.
- **Deployment:** none performed. Homepage `orvyneloa.omeluvo.online` is listed in README but is not verified live.
- **External providers:** adapter integrated (Phase 04) but no provider verified or enabled; mock provider only.

## Implemented (on `master`)

- Phase 00: documentation baseline, approved 2026-12-09 (`MN-P00-018` DONE).
- Phase 01: Next.js 16.5.1 + React 19 foundation, strict TypeScript, Tailwind 4 + shadcn/ui, Zod env validation, Vitest/Playwright harnesses, Drizzle config. MN-P01-001…006 DONE; MN-P01-007/008 BLOCKED (live DB/Docker).
- Phase 02: Better Auth (CLI-generated schema), admin provisioning, guards/proxy/origin checks, DB-backed rate limiting, conversation/message persistence APIs. MN-P02-001…007 REVIEW; MN-P02-008/009 BLOCKED.
- Phase 03: chat workspace UI (sidebar, composer, message list, safe Markdown/Shiki, themes/shortcuts), localStorage mock path. MN-P03-001…008 REVIEW.
- Phase 04: AI gateway — provider contract, deterministic mock provider, Vercel AI SDK OpenAI-compatible adapter (disabled), fail-closed free-only eligibility, context builder, SSE streaming orchestrator, usage logging. MN-P04-001…009 REVIEW.
- Phase 05: context budgeting/truncation/reset, opt-in local summarization, branching/edit/regenerate, Markdown/JSON export, retry/recovery. MN-P05-001…008 REVIEW.
- Phase 06: settings persistence/API/UI, provider/model management with consent + pricing verification, usage overview, data export/deletion. MN-P06-001…006 REVIEW.
- Migrations: `drizzle/0000`–`0008` (`0008_one_active_assistant.sql` from issue #50).
- Rename ModelNest → Orvyneloa completed everywhere (issue #34); historical SESSION_LOG entries retain the old name.

REVIEW means code-complete and unit/build-verified without a database; live DB and authenticated-browser behavior are not yet verified (ADR-021). Do not move REVIEW tasks to DONE without live evidence.

## Task Status (derived from `docs/TASKS.md`, 2026-12-23)

| Status | Count |
|---|---:|
| DONE | 24 |
| REVIEW | 38 |
| IN_PROGRESS | 0 |
| TODO | 14 (Phase 07: 9, Phase 08: 5) |
| BLOCKED | 4 |
| READY | 0 |
| DEFERRED | 16 |
| **Active tasks** | **80** |
| **Total tracked** | **96** |

## Test and Verification Results (latest recorded)

| Check | Result |
|---|---|
| Unit tests | Pass — 227/227 (Vitest, after Batch 3, 2026-12-23) |
| Lint / typecheck | Pass — exit 0 (Batch 3) |
| Build | Pass — `pnpm build` (Next.js 16.5.1, Batch 3) |
| Playwright E2E | Unauthenticated specs pass (4 specs: root redirect, login render, chat-route guard ×2). Authenticated specs are gated on a test database (issue #33) and skip cleanly without one — see `docs/TESTING.md` |
| Integration tests | Harness ready; skipped without DB — live run pending (gate #40) |
| Database migrations | Generated through `0008`; applying to a clean DB NOT verified (BLOCKED) |
| Docker Compose | Development compose exists; `docker compose config`/startup NOT verified (BLOCKED). No production Dockerfile/compose yet (#43) |
| Deployment | Not performed |

## Blocked / Open Gates

- `MN-P01-007` — clean-database migration run: BLOCKED, needs Docker or PostgreSQL 16+ (GitHub gate issue #40).
- `MN-P01-008` — compose validation/startup: BLOCKED, same gate.
- `MN-P02-008` — live auth/ownership integration tests: BLOCKED, same gate.
- `MN-P02-009` — restart-persistence verification: BLOCKED, same gate.
- Per ADR-021 the owner waived the live-DB gate during code-first development. A clean-database migration run remains mandatory before any deployment/release claim.

## Remaining Work

Production batch only (GitHub issues #40–#47), not started:

- #40 live DB/Docker verification gate (migrations 0000–0008, compose, integration, restart persistence)
- #41 security review gate (MN-P07-001)
- #42 DB/API integration test suite (MN-P07-002)
- #43 production Dockerfile + production compose (MN-P07-004/005)
- #44 Nginx, HTTPS, unbuffered SSE (MN-P07-006)
- #45 backup/restore scripts + isolated restore test (MN-P07-007)
- #46 health checks, rollback, measured resource use (MN-P07-008)
- #47 dependency audit, readiness gate, release validation (MN-P07-009 + Phase 08)
- #33 authenticated E2E execution — specs added in the docs/test batch; execution waits on gate #40.

Owner inputs needed for the production batch: target VPS (host/access), domain + DNS for HTTPS, and any external provider API keys to verify/enable (otherwise mock-only).

## Open Risks

1. No live DB/Docker verification yet — schema, migrations (incl. `0008` partial unique index), integration and restart behavior are unverified against real PostgreSQL.
2. No external provider verified; free-only filtering cannot guarantee zero provider charges (accepted risk, KI-005).
3. Authenticated browser flows are code-reviewed + unit/build-verified only until gate #40 + issue #33 execution.
4. Resource use on the 2–4 GB VPS target is unmeasured (KI-009, issue #46).

Detailed issues: `docs/KNOWN_ISSUES.md`. Chronology: `docs/SESSION_LOG.md`.
