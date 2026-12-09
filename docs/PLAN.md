# ModelNest — Implementation Plan

- Status: Phase 00 baseline; Phase 00 documentation complete, approval pending
- Version: `0.1.0-alpha`
- Last updated: 2026-12-09
- Authoritative task status: `TASKS.md`
- Current snapshot: `PROGRESS.md`

## 1. Delivery Strategy

Build ModelNest incrementally as a lightweight modular monolith:

- Documentation first.
- One small verifiable task at a time.
- Mock provider before external providers.
- Persistence before advanced chat features.
- Security and recovery tests before release.
- No production deployment without explicit approval.

Each phase has an acceptance gate. A later phase must not start merely because time is available; its dependencies and gate must be satisfied.

## 2. Phase Overview

| Phase | Name | Outcome | Gate |
|---|---|---|---|
| 00 | Planning and Documentation | Complete, consistent project contract | User review and approval |
| 01 | Project Foundation | Runnable Next.js + PostgreSQL + tooling foundation | Install, start, DB connect, checks pass |
| 02 | Authentication and Persistence | Private owner access and durable conversations/messages | Only owner can access and persist data |
| 03 | Chat Workspace | Responsive chat UI with mock persistence | UI works with mock path and persists |
| 04 | AI Gateway and Streaming | Provider-independent streaming gateway | End-to-end streaming with mock; external independent |
| 05 | Context and Advanced Chat | Context budgeting, branches, edit/regenerate/export | Continuity survives refresh/model change/restart |
| 06 | Settings and Usage | Settings, provider/model management, usage, privacy controls | Persisted settings and honest usage evidence |
| 07 | Production Readiness | Hardened deployment and release tests | Release checks pass in suitable environment |
| 08 | Release | Versioned release and final handover | All release tasks done/accepted |

## 3. Phase 00 — Planning and Documentation

Status: **Complete, awaiting review** (`MN-P00-018` is `REVIEW`).

Deliverables:

- Product requirements.
- Architecture.
- Database design.
- API/SSE contracts.
- UI/UX requirements.
- Security and privacy model.
- Provider verification policy.
- Testing strategy.
- Deployment plan.
- Roadmap and task inventory.
- Decisions, progress, handover, known issues, session log.
- `AGENTS.md`, `README.md`, `CHANGELOG.md`, `.env.example`.

Acceptance gate:

- All required documentation exists.
- Internal consistency validated.
- No application feature implemented.
- All unimplemented tasks remain pending.
- User reviews and approves Phase 00.

Do not start Phase 01 before approval.

## 4. Phase 01 — Project Foundation

Tasks: `MN-P01-001` to `MN-P01-008`.

Scope:

- Initialize Git only with authorization.
- Scaffold Next.js App Router with pnpm.
- Configure strict TypeScript.
- Configure linting and formatting.
- Configure Tailwind CSS and shadcn/ui.
- Define design tokens.
- Validate environment variables with Zod.
- Add Vitest and Playwright harnesses.
- Configure PostgreSQL and Drizzle.
- Create initial safe migrations.
- Create Docker development Compose.
- Add health check foundation.

Acceptance gate:

- Dependencies install from lockfile.
- Application starts.
- Environment validation works.
- Database connection succeeds.
- Initial migrations apply to a clean database.
- Lint, typecheck, unit smoke, and build commands are documented and pass in the recorded environment.
- `docker compose config` validates where Docker is available.
- Actual results recorded.

Risks:

- Local Docker is missing.
- pnpm is not activated.
- Framework/SDK versions may have breaking changes; verify official documentation and pin.

## 5. Phase 02 — Authentication and Persistence

Tasks: `MN-P02-001` to `MN-P02-009`.

Scope:

- Better Auth integration and generated schema.
- Administrator provisioning script.
- Login/logout UI.
- Session and authorization guards.
- Origin/CSRF protection.
- PostgreSQL-backed rate limits.
- Conversation repositories and CRUD API.
- Message persistence foundation.
- Ownership tests.
- Persistence across restart.

Acceptance gate:

- Public registration is unavailable.
- Only the administrator can authenticate.
- Unauthorized/cross-owner access is rejected.
- Conversations and messages persist.
- Login rate limiting works.
- Sessions expire and logout revokes.
- Integration tests pass.

## 6. Phase 03 — Chat Workspace

Tasks: `MN-P03-001` to `MN-P03-008`.

Scope:

- Responsive app shell.
- Sidebar, grouping, search.
- Conversation rename/pin/archive/delete.
- Composer, message list, state handling.
- Markdown and Shiki.
- Theme switching.
- Keyboard and mobile accessibility.
- Development-only mock chat persistence path.
- E2E workspace tests.

Acceptance gate:

- UI works with the mock path.
- Conversations and messages persist.
- Search and management actions work.
- Mobile and keyboard checks pass.
- Markdown/code renders safely.
- No external provider is required.

Note: Phase 03 may use a minimal mock persistence path. Phase 04 replaces/hardens it with the full gateway and stream lifecycle.

## 7. Phase 04 — AI Gateway and Streaming

Tasks: `MN-P04-001` to `MN-P04-009`.

Scope:

- Provider adapter interface.
- Deterministic mock provider.
- OpenAI-compatible adapter.
- Provider/model registry and capability metadata.
- Fail-closed free-only eligibility.
- Pricing freshness.
- SSE streaming endpoint.
- Message lifecycle and idempotency.
- Cancellation, timeout, error normalization.
- Model selector, consent, fallback policy.
- Usage logging.

Acceptance gate:

- Streaming works end-to-end with mock.
- Cancellation and interruption are persisted correctly.
- Duplicate submissions do not call provider twice.
- Unknown/paid/stale models are rejected in free-only mode.
- Actual provider/model is recorded.
- External providers remain disabled unless independently verified and enabled.
- Gateway unit/integration tests pass.

## 8. Phase 05 — Context and Advanced Chat

Tasks: `MN-P05-001` to `MN-P05-008`.

Scope:

- Token estimation and context budget.
- Output reservation and safety margin.
- Truncation notices and reset.
- Optional summaries.
- Message branching.
- Edit and regenerate.
- Markdown/JSON export.
- Interrupted-stream recovery and safe retry.

Acceptance gate:

- Context uses the active branch only.
- Persistent history remains complete.
- Branching preserves old paths.
- Edit/regenerate works safely.
- Export works.
- Interrupted messages recover correctly.
- Tests pass.

## 9. Phase 06 — Settings and Usage

Tasks: `MN-P06-001` to `MN-P06-006`.

Scope:

- Settings persistence and UI.
- Provider management and consent.
- Model management and verification metadata.
- System prompt/context/output controls.
- Usage overview.
- Quota error handling.
- Privacy, export, deletion.

Acceptance gate:

- Settings persist.
- Only supported model parameters are exposed.
- Usage distinguishes reported vs estimated tokens.
- No fabricated quota values.
- Data deletion/export enforce ownership and confirmation.
- Tests pass.

## 10. Phase 07 — Production Readiness

Tasks: `MN-P07-001` to `MN-P07-009`.

Scope:

- Final security review.
- Integration test completion.
- Release E2E suite.
- Multi-stage production Dockerfile.
- Production Compose with app/db/Nginx.
- HTTPS and SSE configuration.
- Backups and tested restore.
- Health, rollback, resource measurement.
- Dependency audit.
- Release checks.

Acceptance gate:

- Lint, typecheck, unit, integration, E2E, build pass.
- Security scenarios pass.
- Compose config validates.
- Production-like HTTPS/SSE test passes.
- Backup restore succeeds in isolation.
- PostgreSQL not publicly exposed.
- Non-root runtime verified.
- Resource use measured.
- Documentation matches implementation.

## 11. Phase 08 — Release

Tasks: `MN-P08-001` to `MN-P08-005`.

Scope:

- Task/status audit.
- Documentation consistency.
- CHANGELOG, README, deployment finalization.
- Release candidate validation.
- Final handover and version approval.

Acceptance gate:

- All tasks are `DONE`, `REVIEW-with-accepted-evidence`, or explicitly `DEFERRED`.
- No release-blocking issue remains.
- Documentation consistent.
- Versioned release artifact prepared.
- No live VPS deployment without approval.

## 12. Critical Path

```mermaid
flowchart LR
    P00[Phase 00 Docs] --> P01[Foundation]
    P01 --> P02[Auth + Persistence]
    P02 --> P03[Chat Workspace]
    P03 --> P04[AI Gateway + Streaming]
    P04 --> P05[Context + Advanced]
    P05 --> P06[Settings + Usage]
    P06 --> P07[Production Readiness]
    P07 --> P08[Release]
```

Critical dependencies:

- Database schema before persistence.
- Auth before protected conversation APIs.
- Conversation/message persistence before streaming.
- Gateway before real model routing.
- Context/branching before advanced chat completeness.
- Security/backup before release.
- User approval before Phase 01 and before live deployment.

## 13. Milestones

| Milestone | Evidence |
|---|---|
| M0 Planning approved | Phase 00 review |
| M1 Foundation runnable | Dev server + DB + checks |
| M2 Private persistence | Auth/ownership tests |
| M3 Usable chat UI | Mock chat UI E2E |
| M4 Streaming gateway | Mock SSE + cancellation tests |
| M5 Advanced chat complete | Branch/edit/export/recovery tests |
| M6 Settings/usage complete | Persistence/usage tests |
| M7 Release-ready | Full test/security/deployment evidence |
| M8 Versioned release | Final handover and approval |

## 14. Risk Register

| Risk | Impact | Likelihood | Mitigation |
|---|---|---|---|
| Free-tier pricing changes | Unexpected charges | High | Fail-closed eligibility, freshness dates, external disabled by default, user disclosure |
| Provider APIs/SDKs change | Integration breakage | Medium | Pin versions, official docs, adapter isolation |
| Better Auth schema/version mismatch | Auth failure | Medium | Use generated schema, verify docs, integration tests |
| SSE buffering/timeouts | Broken streaming | Medium | Nginx config, direct tests, heartbeat |
| Local Docker absent | Verification blocked | High currently | Install before Phase 01/07 gates |
| VPS memory pressure | Instability | Medium | Resource limits, measure, conservative PostgreSQL tuning |
| Message tree complexity | UI/query bugs | Medium | Integration tests, active-branch invariants |
| Context truncation surprises | Reduced answer quality | Medium | Conservative budget, visible notices, provider usage |
| Token estimate inaccuracy | Budget errors | Medium | Safety margin, reported usage authoritative, possible tokenizer ADR |
| Secret leakage | Critical | Low/Medium | Env-only secrets, redaction, no client exposure, audits |
| XSS through Markdown | Critical | Low | No raw HTML, sanitization, CSP, tests |
| SSRF | High | Low | Fixed endpoints, allowlist, no user URLs |
| Backup failure | Data loss | Medium | Verified backups, restore tests, alerts |
| Destructive migration | Data loss | Low | Expand/contract, backups, approval |
| Scope creep | Schedule/complexity | Medium | Deferred list, task gates |
| Documentation drift | Handover failure | Medium | Same-change documentation updates, consistency review |
| User model switching | Lost context | High | AGENTS/HANDOVER/TASKS discipline |
| No Git history | Weak recovery/review | Medium currently | Authorized Git initialization in Phase 01 |
| Provider quota exhaustion | Failed requests | Medium | Respect limits, clear errors, no bypass |
| Prompt injection | Misleading output | Medium | No tools, safe rendering, user awareness |

## 15. Assumptions

- Single owner and one administrator.
- English documentation/UI; Bengali owner communication.
- PostgreSQL and Node.js LTS.
- External providers optional.
- Mock provider sufficient for deterministic tests.
- 30-day pricing freshness.
- No Git init/commit without authorization.
- No live deployment without approval.

## 16. Change Control

- Changes to requirements update `PRD.md`.
- Changes to sequencing update this plan.
- Every task change updates `TASKS.md`.
- Architectural changes require an ADR in `DECISIONS.md`.
- Status changes update `PROGRESS.md` and `HANDOVER.md`.
- Verification changes update `TESTING.md`.
- Provider facts update `PROVIDERS.md`.
- Security decisions update `SECURITY.md`.

## 17. Next Action

Complete `MN-P00-018`: user reviews this Phase 00 documentation set. If approved, proceed to `MN-P01-001`.

No Phase 01 implementation is authorized by this document alone.
