# Changelog

All notable changes to Orvyneloa are documented here. The format follows a human-readable version-based history. Dates use UTC.

## [0.1.0-alpha] — 2026-12-09

### Added

- Phase 00 planning and documentation set.
- Product requirements, scope, user stories, and acceptance criteria in `docs/PRD.md`.
- Architecture baseline with modular monolith, provider gateway, streaming lifecycle, and deployment boundaries in `docs/ARCHITECTURE.md`.
- Planned PostgreSQL schema, relationships, indexes, migrations, and data lifecycle in `docs/DATABASE.md`.
- API and SSE streaming contracts in `docs/API.md`.
- UI/UX design system and interaction rules in `docs/UI_UX.md`.
- Threat model, security controls, and residual risks in `docs/SECURITY.md`.
- Provider verification policy and initial provider state in `docs/PROVIDERS.md`.
- Testing strategy and Phase 00 verification evidence in `docs/TESTING.md`.
- Deployment, backup, restore, rollback, and HTTPS planning in `docs/DEPLOYMENT.md`.
- Phase roadmap, task inventory, progress snapshot, and handover contract.
- Architecture decision records in `docs/DECISIONS.md`.
- Persistent instructions for AI coding agents in `AGENTS.md`.
- Environment variable template in `.env.example`.

### Changed

- None.

### Fixed

- None.

### Security

- Established fail-closed free-only policy as the default.
- Documented that application-side filtering cannot guarantee zero provider charges.
- Established that external providers remain disabled until verified.

### Known Limitations

- No application code exists yet.
- No application tests, build, database migration, or deployment have been executed.
- External provider pricing and eligibility have not been verified.
- Local environment lacks pnpm activation, Docker, and PostgreSQL client tooling.

## [Unreleased]

### Added

- Production batch (2026-12-23): live-DB gate passed on PostgreSQL 16 (migrations 0000–0008 clean, integration 12/12, authenticated E2E 8/8, backup/restore verified), production Dockerfile + compose + Nginx HTTPS/SSE config, security headers, dependency audit clean, and deployment live at https://ai.omeluvo.online (mock provider only, Caddy Let's Encrypt, coexists with Omeluvo Zone).

- Phase 01 foundation scaffold: Next.js 16.5.1 App Router application, strict TypeScript, ESLint/Prettier, Tailwind CSS 4.3.5 with shadcn/ui conventions and design tokens, Zod server environment validation, Vitest unit harness (11 tests), Playwright Chromium harness (1 smoke test), Drizzle ORM/Kit configuration with foundation schema and generated migration, and a development Docker Compose file. Live database migration and Docker validation remain blocked (MN-P01-007/008) because Docker/PostgreSQL are unavailable in the current environment.
- Phase 02 code-first (ADR-021): Better Auth configuration with CLI-generated schema, idempotent administrator provisioning, login/logout UI and auth routes, server guards/proxy/origin validation, PostgreSQL-backed rate limiting, conversation/message schemas, repositories and APIs, plus an integration test harness. Live database verification remains pending (MN-P02-001…007 REVIEW; MN-P02-008/009 BLOCKED).
- Phase 03 chat workspace (branch `feat/phase-03-chat-workspace`): responsive app shell, sidebar with grouping/search/management, composer and message list with streaming states, safe Markdown/Shiki rendering, themes/keyboard shortcuts, and a localStorage mock persistence path (ADR-019) pending the Phase 04 gateway. MN-P03-001…008 in REVIEW (live DB verification pending).
- Phase 04 AI gateway (branch `feat/phase-04-ai-gateway`): provider adapter contract, deterministic mock provider, Vercel AI SDK OpenAI-compatible adapter (disabled until a provider is verified), provider/model registry, fail-closed free-only eligibility, context builder, streaming runner with cancellation/idle timeouts, SSE `/api/chat` orchestrator with lifecycle/idempotency/partial checkpoints, model selector with consent APIs and settings page, and usage logging via `/api/usage`. MN-P04-001…009 in REVIEW (live DB/provider verification pending).
- Phase 05 context and advanced chat (branch `feat/phase-05-context-advanced`): hardened context budgeting (contiguous suffix selection, limit clamping), truncation notices and manual context reset, opt-in local extractive summarization (migration `0005`), message branching API/UI with sibling navigation, edit/regenerate flows as new branches, Markdown/JSON conversation export, and a safe retry policy with recovery-on-read. MN-P05-001…008 in REVIEW (live DB verification pending).
- Phase 06 settings and usage (branch `feat/phase-06-settings-usage`): full settings persistence/API/UI with fail-closed defaults and confirmed free-only disabling, provider management with consent-gated enabling, model management with pricing-verification rules (source + date required; stale/unknown never free), system-prompt and context/output controls, a bounded usage overview with reported-vs-estimated separation (no invented quotas), and full data export plus typed-confirmation deletion. MN-P06-001…006 in REVIEW (live DB verification pending).

### Changed

- Phase 00 documentation approved by the owner (MN-P00-018 DONE).

### Fixed

- Issue-fix Batch 1 (High #49–#53, PR #83): SSRF DNS check, one-active-stream DB index (migration `0008`), finalize/usage cleanup, providers settings confirmations, stream abort on conversation change.
- Issue-fix Batch 2 (Medium #54–#65, PR #84) and Batch 3 (Low #66–#82, PR #85): settings/transaction/estimator/export/security/UI fixes; 227 unit tests.
- Docs/test batch (#48): status snapshots (README, AGENTS, PROGRESS, HANDOVER, KNOWN_ISSUES, TASKS) refreshed to current truth.

### Known Limitations

- MN-P01-007/008 blocked: no clean-database migration or `docker compose config` verification yet (gate issue #40). No deployment; no external provider verified; no license selected.


### Security review follow-up (2026-12-23)
Independent read-only review (issue #41 follow-up) found no critical
flaw; medium/low items fixed: provisioning refuses a second admin
account, unused Better Auth endpoints disabled (incl. the
/verify-password oracle; change-password kept for rotation),
production env fail-closed on https BETTER_AUTH_URL/APP_URL/
TRUSTED_ORIGINS + session TTL capped at 30 days, .dockerignore
secrets hardening, SSRF port pinning + cross-host redirect refusal,
consent gate cannot be loosened by DB row, regex-strict isZeroPrice,
health success-cache (2s), backup/restore passwords out of argv.

### Added (2026-12-24)

- Multi-provider admin API-key panel (`/admin/providers`): Google
  Gemini, Groq, and OpenRouter with fixed endpoints, AES-256-GCM
  encrypted write-only keys (masked last-4), consent-gated enabling,
  Test connection, audit log, migration `0009` (legacy
  `openai-compatible` slug renamed to `gemini`; verified-free models
  seeded). Cerebras dropped (card trial only, fails free-only).
