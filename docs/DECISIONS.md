# ModelNest — Architecture Decision Records

- Last updated: 2026-12-09
- Status values: `proposed`, `accepted`, `superseded`, `rejected`

Accepted decisions must not be silently replaced. A new ADR must reference and supersede the old one.

---

## ADR-001 — Lightweight Modular Monolith

- Date: 2026-12-09
- Status: Accepted
- Decision ID: ADR-001

### Context

ModelNest is a single-user application deployed on a small VPS. It needs a polished UI, protected APIs, persistent chat, streaming, and multiple provider adapters without unnecessary operational overhead.

### Options Considered

1. Separate frontend/backend services.
2. Microservices for chat, auth, and providers.
3. Next.js modular monolith.
4. Fully serverless architecture.

### Decision

Use a Next.js App Router modular monolith with PostgreSQL. Keep provider, auth, database, security, validation, and UI modules logically separated.

### Reason

Minimizes deployment and maintenance complexity, supports server-side security, and is sufficient for a single-user workload. Module boundaries preserve future extraction options.

### Consequences

- One runtime to operate and monitor.
- Requires discipline to keep modules decoupled.
- Horizontal scaling is not a design goal.
- No separate job queue or service mesh.

---

## ADR-002 — PostgreSQL-Only State and Database-Backed Rate Limiting

- Date: 2026-12-09
- Status: Accepted
- Decision ID: ADR-002

### Context

The MVP must not require Redis, Kubernetes, or a vector database. It needs durable sessions, usage, rate limits, and chat data.

### Options Considered

1. Redis for sessions/rate limiting.
2. PostgreSQL for all state.
3. In-memory-only rate limiting.
4. External managed rate-limit service.

### Decision

Use PostgreSQL for application state, Better Auth sessions, usage logs, and rate-limit buckets. Do not add Redis for the MVP.

### Reason

One stateful service is easier to back up, secure, and deploy on a small VPS. A single user does not require high-throughput distributed counters.

### Consequences

- Rate-limit checks add database writes.
- Expired rate-limit rows need cleanup.
- Future scaling may require a dedicated limiter.
- Backup/restore covers all application state.

---

## ADR-003 — Provider-Independent Gateway with Server-Side Credentials

- Date: 2026-12-09
- Status: Accepted
- Decision ID: ADR-003

### Context

ModelNest must support multiple external providers and never expose credentials to the browser or core domain.

### Options Considered

1. Call providers directly from React.
2. One provider-specific implementation spread through the app.
3. Provider-independent adapter gateway.
4. A separate AI microservice.

### Decision

Implement an internal provider adapter contract and registry. The browser communicates only with ModelNest APIs. Credentials remain in server environment variables for the MVP.

### Reason

Separates provider quirks from conversation logic, improves testability, and enforces a single security boundary.

### Consequences

- Adapter abstraction must be maintained.
- Provider-specific capabilities must be normalized.
- External providers can be disabled independently.
- Runtime credential editing is deferred.

---

## ADR-004 — Fail-Closed Free-Only Default with 30-Day Pricing Freshness

- Date: 2026-12-09
- Status: Accepted
- Decision ID: ADR-004

### Context

Free-tier terms can change. Unknown or paid pricing must never be selected automatically. The owner wants to avoid unexpected charges.

### Options Considered

1. Trust provider free-tier labels without dates.
2. Application-only allowlist without pricing metadata.
3. Fail-closed free-only policy with verification dates.
4. Disable external providers permanently.

### Decision

Default to free-only mode. Unknown pricing is ineligible. Verified-free models require zero/zero relevant prices, a source, and a timestamp. Pricing becomes stale after 30 days by default. Auto mode never selects paid models. External providers remain disabled until verified.

### Reason

Fail-closed behavior is safer than optimistic trust. Verification dates make staleness visible. The policy is application-enforceable and testable.

### Consequences

- Owners must periodically re-verify providers.
- Some models may be unavailable due to missing metadata.
- Application filtering still cannot guarantee zero provider charges.
- 30 days may be revised through a new ADR.

---

## ADR-005 — SSE Streaming with Explicit Lifecycle and Idempotency

- Date: 2026-12-09
- Status: Accepted
- Decision ID: ADR-005

### Context

Chat responses must stream durably and recover from disconnects. Duplicate submissions must not call providers twice.

### Options Considered

1. Polling.
2. WebSockets.
3. Server-Sent Events over HTTP.
4. Non-streaming JSON responses.

### Decision

Use HTTP SSE with normalized events and an explicit message lifecycle. Persist user and assistant messages before/at stream start, checkpoint partial content, and finalize with a terminal state. Require idempotency keys for chat.

### Reason

SSE is simple, proxy-compatible, and sufficient for server-to-client streaming. It avoids WebSocket infrastructure. Explicit lifecycle and idempotency preserve integrity.

### Consequences

- Nginx buffering must be disabled.
- Cancellation propagation must be tested.
- Partial persistence interval adds writes.
- No bidirectional streaming requirement in MVP.

---

## ADR-006 — Message Tree with Active Leaf Branching

- Date: 2026-12-09
- Status: Accepted
- Decision ID: ADR-006

### Context

Editing user messages and regenerating responses must preserve prior versions rather than overwriting history.

### Options Considered

1. Overwrite messages in place.
2. Store versions in a JSON blob.
3. Message tree with `parent_message_id` and `active_leaf_message_id`.

### Decision

Use a self-referencing message tree. Each edit/regenerate creates a new branch. The conversation stores an active leaf; UI/render/context use the path from root to that leaf. Full history remains stored.

### Reason

Preserves history, supports branching, and keeps context construction deterministic.

### Consequences

- Path queries and branch navigation add complexity.
- Active leaf must belong to the conversation.
- Export must distinguish active branch (Markdown) from full tree (JSON).
- Deletion behavior must be tested.

---

## ADR-007 — Better Auth Schema Is Generated, Not Hand-Written

- Date: 2026-12-09
- Status: Accepted
- Decision ID: ADR-007

### Context

Better Auth requires specific tables and columns. Guessing its schema risks security and compatibility failures.

### Options Considered

1. Hand-write auth tables.
2. Build custom authentication.
3. Use Better Auth’s generated schema for the pinned version.
4. Use a third-party auth SaaS.

### Decision

Use the Better Auth CLI/schema generator for the pinned version and commit the resulting migration. Application tables reference the generated user ID type. Do not hand-invent password/session DDL.

### Reason

Reduces compatibility risk and follows the selected stack. Keeps password/session handling within the maintained library.

### Consequences

- Better Auth version upgrades require schema review.
- ID type may be `text` rather than native `uuid`.
- Exact table names must be confirmed in Phase 02.
- Auth schema changes need migration tests.

---

## ADR-008 — Server-Side Authorization Is Authoritative

- Date: 2026-12-09
- Status: Accepted
- Decision ID: ADR-008

### Context

Next.js middleware can be bypassed or misconfigured and is not sufficient as an authorization boundary for data access.

### Options Considered

1. Middleware-only protection.
2. Client-side route guards.
3. Server-side checks in every page, action, and route handler.
4. Database row-level security only.

### Decision

Authorize in every server component, server action, and route handler. Middleware may redirect for UX but is not authoritative. Scope every query by owner.

### Reason

Defense at the data access boundary is required for private conversations.

### Consequences

- Some repeated checks are intentional.
- Tests must cover direct API access and tampered IDs.
- RLS may be considered later as defense-in-depth, not a replacement.

---

## ADR-009 — Safe Markdown: No Raw HTML, No Remote Images by Default

- Date: 2026-12-09
- Status: Accepted
- Decision ID: ADR-009

### Context

Model output is untrusted and may contain XSS or tracking payloads.

### Options Considered

1. Render raw HTML for flexibility.
2. Use a permissive Markdown renderer.
3. Sanitized Markdown without raw HTML and without remote images.
4. Plain text only.

### Decision

Render Markdown without raw HTML, sanitize links, disallow dangerous URL schemes, and do not render remote images from model output by default. Use Shiki safely for code highlighting.

### Reason

Preserves useful formatting while reducing script injection and tracking risk.

### Consequences

- Some model-authored HTML will display as text.
- Images in responses are not shown by default.
- CSP and sanitization tests are required.

---

## ADR-010 — Fixed Server-Side Provider Endpoints

- Date: 2026-12-09
- Status: Accepted
- Decision ID: ADR-010

### Context

User-controlled provider URLs create SSRF risk. The MVP does not need arbitrary runtime endpoints.

### Options Considered

1. Any URL entered in settings.
2. Client-supplied provider URL.
3. Fixed server-side endpoint plus allowlist.
4. Proxy all traffic through a separate service.

### Decision

Use fixed server-side provider endpoints from environment configuration, HTTPS only, with an explicit host allowlist. Do not expose arbitrary endpoint editing in the MVP.

### Reason

Eliminates a major SSRF path and keeps configuration reviewable.

### Consequences

- Changing providers requires environment configuration and restart.
- Runtime credential/endpoint management is deferred.
- DNS-rebinding risk remains a consideration if dynamic resolution is ever introduced.

---

## ADR-011 — Docker Compose with Optional Nginx, No Public Database Port

- Date: 2026-12-09
- Status: Accepted
- Decision ID: ADR-011

### Context

The target is a small Linux VPS that may already have a reverse proxy.

### Options Considered

1. Bare-metal Node and PostgreSQL.
2. Kubernetes.
3. Docker Compose with app/db and optional Nginx.
4. Managed cloud services.

### Decision

Use Docker Compose with `modelnest-app`, `modelnest-db`, and `modelnest-nginx` when a dedicated proxy is required. PostgreSQL stays on a private network with no published port. Integrate with an existing proxy instead of disrupting it.

### Reason

Reproducible deployment, low operational overhead, and compatibility with small VPS environments.

### Consequences

- Backup/restore and migration commands must work in containers.
- Nginx SSE configuration is required.
- The owner must manage Docker and TLS.
- Resource limits need verification.

---

## ADR-012 — PostgreSQL Full-Text Search, No Vector Database

- Date: 2026-12-09
- Status: Accepted
- Decision ID: ADR-012

### Context

The MVP needs conversation search but not semantic retrieval, RAG, or embeddings.

### Options Considered

1. Vector database and embeddings.
2. External search service.
3. PostgreSQL full-text search with `simple` configuration.
4. In-memory search.

### Decision

Use PostgreSQL full-text search and ownership-scoped queries. Use the `simple` configuration for mixed Bengali/English/code content. No vector database in the MVP.

### Reason

Avoids extra services and keeps search durable. `simple` avoids inappropriate stemming for multilingual content.

### Consequences

- Semantic search is not available.
- Short/partial title queries may need a bounded `ILIKE` fallback.
- Search quality is adequate but not equivalent to embeddings.
- RAG remains deferred.

---

## ADR-013 — Conservative Token Estimation Before Exact Tokenizer

- Date: 2026-12-09
- Status: Accepted
- Decision ID: ADR-013

### Context

Context budgeting needs token awareness. Exact tokenizers vary by provider and may add dependency/complexity.

### Options Considered

1. Send messages until provider rejects them.
2. Approximate by characters with a conservative margin.
3. Add provider-specific tokenizers.
4. Implement exact tokenization for all providers.

### Decision

Use a conservative provider-independent token estimator in the MVP, reserve output tokens and a safety margin, and record provider-reported usage separately. Consider exact tokenization later via ADR.

### Reason

Protects limits without coupling to one provider or adding heavy runtime dependencies.

### Consequences

- May truncate more than necessary.
- Estimates must be labeled as estimates.
- Provider usage remains authoritative.
- Boundary tests are required.

---

## ADR-014 — Export Semantics

- Date: 2026-12-09
- Status: Accepted
- Decision ID: ADR-014

### Context

Conversations can have multiple branches after editing/regeneration.

### Options Considered

1. Export only the database’s first branch.
2. Export only active branch in all formats.
3. Markdown active branch plus JSON complete tree.
4. Export raw database dump.

### Decision

Markdown export represents the active branch readably. JSON export includes conversation metadata and the complete message tree with attribution/status. Never include secrets.

### Reason

Balances human readability with data portability and preservation of branch history.

### Consequences

- JSON schema must be stable enough to document.
- Export tests must cover branches and attribution.
- Large conversations may need streaming download later.

---

## ADR-015 — No AI-Generated Conversation Titles in MVP

- Date: 2026-12-09
- Status: Accepted
- Decision ID: ADR-015

### Context

Automatic title generation would consume provider tokens and could create unexpected cost or privacy transmission.

### Options Considered

1. Generate titles with the selected model.
2. Use the first user message locally.
3. Require manual titles.

### Decision

Derive a deterministic title locally from the first user message, with manual rename. Do not call a model solely to generate a title.

### Reason

Avoids hidden cost/context transmission and keeps behavior predictable.

### Consequences

- Titles may be less polished.
- Manual rename remains available.
- Future AI title generation would require opt-in and cost policy.

---

## ADR-016 — English UI and Documentation, Bengali Owner Communication

- Date: 2026-12-09
- Status: Accepted
- Decision ID: ADR-016

### Context

The product requirements specify English documentation and Bengali communication with English technical terminology. UI language was unspecified.

### Options Considered

1. Bengali UI.
2. English UI.
3. Full internationalization from day one.

### Decision

Use English UI copy and English repository documentation for the MVP. Communicate with the owner in Bengali with English technical terms. Defer full internationalization.

### Reason

Reduces UI/i18n complexity and keeps technical documentation portable across coding agents.

### Consequences

- Bengali UI requires future i18n work.
- Mixed-script content rendering must still be tested.
- Documentation remains accessible to future agents.

---

## ADR-017 — Retain Content-Free Usage Metadata After Conversation Deletion

- Date: 2026-12-09
- Status: Accepted
- Decision ID: ADR-017

### Context

Usage logs are valuable for budget awareness, but conversation deletion may be expected to remove all related data.

### Options Considered

1. Cascade-delete usage logs with conversations.
2. Set conversation/message references to null and retain aggregate metadata.
3. Never delete anything.

### Decision

When a conversation is deleted, usage logs retain content-free aggregate metadata (provider/model slugs, token counts, latency, status, timestamp) while conversation/message references become null. Full user-data deletion removes all owner data. This is documented in the UI privacy section.

### Reason

Preserves honest usage history without retaining message content through the usage table.

### Consequences

- Usage counts may include deleted conversations.
- Settings/data deletion must explain the distinction.
- Integration tests verify nulling and full deletion.
- If the owner prefers cascade, a new ADR can supersede this.

---

## ADR-018 — Git Initialization and Commits Require Authorization

- Date: 2026-12-09
- Status: Accepted
- Decision ID: ADR-018

### Context

The workspace was initially empty and not a Git repository. The master instructions prohibit unauthorized commits/pushes.

### Options Considered

1. Initialize and commit automatically.
2. Never use Git.
3. Initialize/commit only with owner authorization.

### Decision

Do not initialize Git or create commits without explicit owner authorization. Documentation describes the intended Git workflow. Phase 01 may initialize Git if authorized.

### Reason

Respects ownership and avoids surprising repository changes.

### Consequences

- No commit hash exists at Phase 00.
- Handover relies on filesystem state.
- Phase 01 task may be partially blocked until authorization.

---

## ADR-019 — Development-Only Mock Persistence Path in Phase 03

- Date: 2026-12-09
- Status: Accepted
- Decision ID: ADR-019

### Context

Phase 03 acceptance requires the chat interface to work with mock persistence before the full AI gateway exists in Phase 04.

### Options Considered

1. Block all chat UI work until Phase 04.
2. Build the full gateway early.
3. Use a minimal development-only mock path, then replace/harden it.

### Decision

Phase 03 may implement a minimal deterministic mock persistence path behind the future provider boundary. Phase 04 must replace or harden it with the full gateway, streaming lifecycle, eligibility, and tests.

### Reason

Maintains phase acceptance without prematurely implementing the entire gateway.

### Consequences

- Temporary code must be explicitly labeled.
- Phase 03 tests must use mock data.
- Phase 04 must remove duplicate logic and document migration.
- No external provider can be used in Phase 03.

---

## ADR-020 — External Providers Disabled Until Explicit Verification

- Date: 2026-12-09
- Status: Accepted
- Decision ID: ADR-020

### Context

Free-tier eligibility and pricing are dynamic and provider-specific. The initial workspace has no verified credentials or terms.

### Options Considered

1. Seed popular free models as enabled.
2. Assume a provider is free until billed.
3. Disable external providers until verified.

### Decision

Ship with external providers disabled and no unverified model enabled. Recording a provider requires source/date evidence, privacy review, and explicit consent.

### Reason

Avoids fabricated eligibility and unexpected context transmission or charges.

### Consequences

- Initial app functionality depends on the mock provider.
- The owner must perform verification before external use.
- PROVIDERS.md must be updated with real evidence.
- Auto mode has no external candidates until verification.

---

## ADR-021 — Defer Live Database Verification; Phase 02 Code-First

- Date: 2026-12-10
- Status: Accepted
- Decision ID: ADR-021

### Context

The development PC is low-end. The owner explicitly declined to install Docker or PostgreSQL now and instructed that Phase 02 may begin without running live migrations. MN-P01-007 and MN-P01-008 are therefore BLOCKED on environment, not on implementation quality: Drizzle config/schema/migration generation and `drizzle-kit check` pass, but clean-database application and `docker compose config` have not been executed.

### Options Considered

1. Stop and wait for Docker/PostgreSQL installation before any Phase 02 work.
2. Block Phase 02 indefinitely on the Phase 01 gate.
3. Proceed code-first in Phase 02, keep live-verification tasks BLOCKED, and verify migrations/compose later on a suitable environment (owner PC upgrade, VPS, or CI).

### Decision

Proceed with Phase 02 implementation without live database verification. Keep MN-P01-007/008 BLOCKED, mark DB-dependent Phase 02 verification honestly as pending, and verify all migrations against a clean PostgreSQL database before any deployment or release claim.

### Reason

The application code, schemas, and migrations can be generated and compile/unit-tested without a local database. Blocking all development on a low-end PC would stall the project without improving correctness, provided no verification result is fabricated.

### Consequences

- Phase 02 tasks requiring a live database cannot be marked DONE; they remain REVIEW/BLOCKED for their verification criteria.
- Integration/E2E persistence tests are deferred until a database is available.
- A clean-database migration run is a hard gate before Phase 07/08 release.
- When a database becomes available, run `docker compose up` (or provision PostgreSQL 16+), `pnpm db:migrate`, and record actual results before closing MN-P01-007/008.

