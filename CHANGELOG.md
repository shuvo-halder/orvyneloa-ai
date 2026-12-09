# Changelog

All notable changes to ModelNest are documented here. The format follows a human-readable version-based history. Dates use UTC.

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

- Phase 01 — Project Foundation, pending Phase 00 approval.
