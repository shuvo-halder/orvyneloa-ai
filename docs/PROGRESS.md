# Orvyneloa — Project Progress

- **Current version:** `0.1.0-alpha` (no license selected)
- **Last updated:** 2026-12-24 (multi-provider admin API-key panel, migration 0009)
- **Current phase:** Phases 01–06 + Phase 07 production code complete; live-DB gate passed; deployed to https://ai.omeluvo.online (mock-only). Phase 08 formal release/tag pending owner approval.
- **Last merged work:** Issue-fix Batch 3, Low #66–#82, PR #85, merge `0ebeed3` (2026-12-23). Batch 1 High #49–#53 = PR #83; Batch 2 Medium #54–#65 = PR #84.
- **Deployment:** LIVE 2026-12-23 at https://ai.omeluvo.online (VPS 40.121.6.90, Caddy + Let's Encrypt, app+Postgres containers, migrations 0000–0008, admin provisioned). Zone (zone.omeluvo.online) verified still 200.
- **External providers:** Gemini/Groq/OpenRouter seeded verified-free (2026-12-23/24); keys via admin panel /admin/providers (AES-256-GCM at rest, write-only). Mock fallback remains.

## Implemented (on `master`)

- Phase 00: documentation baseline, approved 2026-12-09 (`MN-P00-018` DONE).
- Phase 01: Next.js 16.5.1 + React 19 foundation, strict TypeScript, Tailwind 4 + shadcn/ui, Zod env validation, Vitest/Playwright harnesses, Drizzle config. MN-P01-001…006 DONE; MN-P01-007/008 BLOCKED (live DB/Docker).
- Phase 02: Better Auth (CLI-generated schema), admin provisioning, guards/proxy/origin checks, DB-backed rate limiting, conversation/message persistence APIs. MN-P02-001…007 REVIEW; MN-P02-008/009 BLOCKED.
- Phase 03: chat workspace UI (sidebar, composer, message list, safe Markdown/Shiki, themes/shortcuts), localStorage mock path. MN-P03-001…008 REVIEW.
- Phase 04: AI gateway — provider contract, deterministic mock provider, Vercel AI SDK OpenAI-compatible adapter (disabled), fail-closed free-only eligibility, context builder, SSE streaming orchestrator, usage logging. MN-P04-001…009 REVIEW.
- Phase 05: context budgeting/truncation/reset, opt-in local summarization, branching/edit/regenerate, Markdown/JSON export, retry/recovery. MN-P05-001…008 REVIEW.
- Phase 06: settings persistence/API/UI, provider/model management with consent + pricing verification, usage overview, data export/deletion. MN-P06-001…006 REVIEW.
- Migrations: `drizzle/0000`–`0009` (`0009_admin_provider_keys.sql`: provider_credentials, admin_audit_logs, legacy slug rename, provider/model seed).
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
| Playwright E2E | **8/8 pass live** against PostgreSQL 16 (4 unauthenticated + 4 authenticated: login, mock streaming, persistence reload, edit/regenerate, export, settings) — issue #33 executed 2026-12-23 |
| Integration tests | **12/12 pass live** on PostgreSQL 16.16 (ownership, 0008 index conflict, transaction rollback, rate limit, free-only, settings consent, admin provision, restart persistence) |
| Database migrations | **0000–0008 applied to clean PostgreSQL 16.16** locally and on the VPS (9 rows in drizzle.__drizzle_migrations) |
| Docker Compose | Production Dockerfile + `docker-compose.prod.yml` + Nginx config in repo; VPS stack (prebuilt standalone bundle in node:24-alpine + postgres:16-alpine, disk-constrained) `docker compose config` valid, containers healthy. Image build on a Docker host not yet run (no Docker in dev VM; VPS /var 81% full) |
| Deployment | **Live https://ai.omeluvo.online** — LE cert (expires 2027-03-23), login + mock SSE chat + restart persistence verified, zone.omeluvo.online still 200; app ~60 MiB RAM, db ~67 MiB |

## Blocked / Open Gates

- Live-DB gate (#40) PASSED 2026-12-23: clean PostgreSQL 16.16,
  migrations 0000–0008, admin provision, integration 12/12,
  authenticated E2E 8/8, backup/restore into isolated DB, restart
  persistence — locally and again on the VPS. MN-P01-007/008 and
  MN-P02-008/009 are unblocked by this evidence.
- Remaining unverified: production Docker image *build* (Dockerfile
  authored; no Docker in dev VM and VPS disk too tight to build
  on-box — the deployed artifact is the same standalone bundle the
  Dockerfile runner stage copies). Nginx config authored but the
  live edge is Caddy (existing Omeluvo proxy); SSE verified
  unbuffered through Caddy.

## Remaining Work

- Phase 08 formal release: version bump/tag/GitHub Release only with
  owner approval (deploy already live as 0.1.0-alpha, mock-only).
- External provider verification/enablement (KI-004) — owner decision
  + keys via secure channel; free-only charge risk accepted (KI-005).
- Off-VPS backup copy + scheduled backups; change admin password
  after first login; Caddyfile site block lives in Omeluvo deploy dir
  (backed up as Caddyfile.bak-20261223) — an Omeluvo redeploy that
  overwrites that file would drop the ai.omeluvo.online site.
- VPS disk: /var 81% used (1.6G free) after deploy — monitor.

## Open Risks

1. No external provider verified; free-only filtering cannot guarantee zero provider charges (accepted risk, KI-005). Mock-only until owner enables one.
2. Production image build unverified on a Docker host (standalone bundle deployed instead, disk-constrained VPS).
3. VPS /var disk 81% used; Omeluvo + Orvyneloa share the box (3.6 GB RAM; Orvyneloa app ~60 MiB + db ~67 MiB measured).

Detailed issues: `docs/KNOWN_ISSUES.md`. Chronology: `docs/SESSION_LOG.md`.
