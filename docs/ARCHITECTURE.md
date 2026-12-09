# ModelNest — System Architecture

- Status: Phase 00 baseline
- Last updated: 2026-12-09
- Related: `PRD.md`, `DATABASE.md`, `API.md`, `SECURITY.md`, `DECISIONS.md`

## 1. Architectural Style

ModelNest uses a **lightweight modular monolith**:

- One deployable Next.js application serves the UI and protected API route handlers.
- PostgreSQL is the only required stateful service.
- No Redis, message broker, Kubernetes, vector database, or separate AI microservice.
- AI provider integration is isolated behind internal interfaces.
- Deployment consists of `modelnest-app`, `modelnest-db`, and optional `modelnest-nginx`.

This style minimizes operational complexity while preserving module boundaries that can be extracted later if justified.

## 2. System Context

```mermaid
flowchart LR
    Owner[Single Owner Browser]
    Nginx[Nginx HTTPS / Reverse Proxy]
    App[ModelNest Next.js App]
    DB[(PostgreSQL)]
    Mock[Mock Provider]
    External[Authorized External AI Provider]

    Owner -->|HTTPS| Nginx
    Nginx -->|HTTP private network| App
    App -->|SQL| DB
    App -->|Development and tests| Mock
    App -->|Allowlisted HTTPS only| External
```

Trust boundaries:

- Browser input is untrusted.
- Model output is untrusted.
- External provider responses are untrusted.
- Provider credentials are sensitive server-side assets.
- PostgreSQL is private and accessible only to the application and explicit operational tooling.
- Nginx is the only public HTTP entry point in the dedicated-proxy deployment.

## 3. Runtime Components

### 3.1 Web Application

Responsibilities:

- Render protected pages and accessible UI.
- Authenticate sessions server-side.
- Validate requests.
- Serve API route handlers.
- Stream provider output to the browser.
- Persist messages and usage metadata.
- Enforce provider/model eligibility.

Runtime: Node.js. Do not use the Edge runtime for routes requiring PostgreSQL, authentication, or Node cryptography.

### 3.2 Authentication Module

Responsibilities:

- Better Auth configuration.
- Database-backed users/sessions.
- Password hashing and verification.
- Login/logout.
- Session validation helpers.
- Administrator provisioning support.
- Rate-limit integration.

Middleware may provide optimistic redirects, but every protected page/server action/route handler must verify authorization itself.

### 3.3 Conversation Domain

Responsibilities:

- Conversation CRUD.
- Ownership validation.
- Pinning, archiving, title management.
- Active branch selection.
- Search.
- Export.
- Deletion.

Repositories are the only layer that directly issues database queries. UI components never query PostgreSQL directly.

### 3.4 Chat Orchestrator

The chat orchestrator coordinates one request:

1. Authenticate and validate.
2. Reserve idempotency.
3. Persist the user message.
4. Build context from the active branch.
5. Resolve provider and model eligibility.
6. Create the assistant message in `pending`.
7. Mark `streaming`.
8. Invoke the provider adapter.
9. Normalize and emit stream events.
10. Persist partial content at controlled intervals.
11. Finalize status and usage atomically.
12. Emit terminal event.

It must be safe under client disconnect, provider failure, and database failure.

### 3.5 AI Gateway

The gateway is provider-independent and consists of:

- Provider adapter interface.
- Mock adapter.
- OpenAI-compatible adapter.
- Provider registry.
- Model registry and capability metadata.
- Eligibility and free-only policy engine.
- Context builder.
- Stream normalizer.
- Error normalizer.
- Usage recorder.

Provider adapters must not import React, UI components, or database repositories. The gateway receives plain request objects and returns normalized stream events.

### 3.6 Data Layer

Responsibilities:

- Drizzle schema and repositories.
- Transaction boundaries.
- Migrations.
- Full-text search.
- Constraints and indexes.
- Data lifecycle.

All application tables use explicit foreign keys and ownership relationships. Production schema changes use generated, version-controlled migrations.

## 4. Module Boundaries

```text
src/app/                 Routing, pages, route handlers, server actions
src/components/          UI composition only
src/lib/auth/            Better Auth integration, session/ownership guards
src/lib/db/              Schema, connection, repositories
src/lib/ai/providers/    Adapters; no UI or repository imports
src/lib/ai/router/       Eligibility, model selection, free-only policy
src/lib/ai/context/      Context budgeting and summaries
src/lib/ai/streaming/    Lifecycle, SSE encoding, persistence coordination
src/lib/security/        Rate limits, origin checks, headers, redaction
src/lib/validation/      Zod contracts
src/types/               Shared domain types
```

Dependency direction:

```mermaid
flowchart TD
    UI[UI Components] --> Routes[App Routes / Server Actions]
    Routes --> Services[Domain Services]
    Services --> Repositories[Repositories]
    Repositories --> DB[(PostgreSQL)]
    Services --> Gateway[AI Gateway]
    Gateway --> Adapters[Provider Adapters]
    Adapters --> External[External APIs]
    Routes --> Auth[Auth + Security]
    Services --> Context[Context Builder]
```

Adapters must not depend on repositories. Repositories must not depend on React.

## 5. End-to-End Chat Data Flow

```mermaid
sequenceDiagram
    participant B as Browser
    participant R as Next.js Route
    participant A as Auth/Security
    participant O as Chat Orchestrator
    participant D as PostgreSQL
    participant G as AI Gateway
    participant P as Provider

    B->>R: POST /api/chat (Idempotency-Key, message, model)
    R->>A: Verify session, origin, size, rate limit
    A-->>R: Authorized user
    R->>O: Start chat request
    O->>D: Check idempotency + persist user message
    O->>D: Create assistant message (pending)
    O->>O: Build context from active branch
    O->>G: Resolve eligible provider/model
    G-->>O: Provider + model or safe error
    O->>D: Mark assistant streaming
    O->>P: Stream request
    P-->>O: Text deltas, usage, finish/error
    O->>D: Periodic partial persistence
    O->>B: SSE events
    O->>D: Finalize status, content, usage
    O->>B: Terminal SSE event
```

Rules:

- The user message is persisted before the provider call.
- The assistant record exists before content arrives.
- Do not report `completed` until terminal persistence succeeds.
- Client disconnect triggers cancellation, not automatic provider retry.
- A partial stream must not be silently restarted through another provider.
- Provider-reported usage is authoritative when present; estimates are labeled as estimates.

## 6. Streaming Architecture

Transport: HTTP `text/event-stream` over a Node.js route handler.

Normalized events:

- `message.created`
- `assistant.started`
- `delta`
- `usage`
- `completed`
- `cancelled`
- `error`

The server should send heartbeat/comment frames as needed to keep intermediary proxies from timing out. Nginx must disable response buffering for the chat route.

Failure handling:

| Failure | Behavior |
|---|---|
| Client aborts | Abort provider request; finalize as `cancelled`; persist partial content |
| Provider idle timeout | Abort; finalize as `interrupted` or `failed` based on evidence |
| Provider HTTP error before tokens | Normalize error; safe pre-stream retry/fallback only if policy permits |
| Provider error after tokens | Finalize as `interrupted` or `failed`; never restart automatically |
| Database write fails during stream | Best-effort abort; return safe error; reconcile on next load |
| Stale `streaming` record | Mark `interrupted` when detected after restart/load threshold |

Idempotency:

- A client request ID is stored with the user message.
- Unique constraint prevents duplicate user-message creation.
- Repeating the same request returns existing state or a safe conflict; it must not call the provider twice.

## 7. Context Construction

Persistent history is a message tree. Context is built from the active branch only:

1. Start at the conversation's active leaf.
2. Walk ancestors to the root.
3. Optionally replace old segments with a stored summary.
4. Reserve system-prompt and output-token space.
5. Add messages newest-first until the safe input budget is reached.
6. Convert selected messages to chronological provider format.

The complete original history is never modified by context truncation. If truncation occurs, the response/UI should indicate that older context was omitted.

Token accounting uses a conservative estimator in the MVP. Provider-reported usage is recorded separately. Exact tokenizer integration may be introduced later through a documented decision.

## 8. Provider Gateway

### Adapter Contract

Conceptual responsibilities:

```ts
interface ProviderAdapter {
  id: string
  streamChat(request: NormalizedChatRequest, signal: AbortSignal): AsyncIterable<ProviderEvent>
}
```

`ProviderEvent` covers text deltas, usage, finish reason, and normalized errors. The exact TypeScript shape is finalized in Phase 04 after official SDK documentation is checked.

### Mock Adapter

- Deterministic output for tests.
- Configurable delay, failure, cancellation, and usage metadata.
- Never makes network calls.
- Used for all default automated end-to-end tests.

### OpenAI-Compatible Adapter

- Fixed HTTPS base URL from server configuration.
- API key from server environment.
- No user-controlled endpoint URL.
- Normalized request/response mapping.
- Timeouts, cancellation, and error normalization.
- Capability and parameter filtering.

### Eligibility

A model is eligible only when all applicable conditions hold:

- Provider enabled.
- Model enabled.
- Provider consent recorded.
- Capability compatible with request.
- Context fit.
- In free-only mode: verified zero cost, fresh verification, known pricing.
- Provider-side quota/rate state does not prohibit the request.

No eligible model means a safe failure, never a paid fallback.

## 9. Authentication and Authorization

- Better Auth database sessions.
- Secure, HttpOnly, SameSite cookies.
- HTTPS in production.
- Public registration disabled at configuration and route level.
- Administrator provisioned by script.
- Server-side session lookup on every protected resource.
- Ownership checks on every conversation, message, export, and deletion operation.
- Middleware is UX-only, not the authorization boundary.
- Login and API rate limits stored in PostgreSQL.

## 10. Deployment Architecture

```mermaid
flowchart TB
    Internet[Internet] --> Nginx[modelnest-nginx]
    Nginx --> App[modelnest-app]
    App --> DB[(modelnest-db)]
    App --> Providers[Allowlisted External Providers]

    subgraph Edge Network
      Nginx
    end

    subgraph Private Network
      App
      DB
    end
```

Target:

- Multi-stage Docker build.
- Non-root application runtime.
- PostgreSQL persistent named volume.
- PostgreSQL no public port mapping.
- Private Docker network.
- Health checks and restart policies.
- Log rotation.
- Nginx SSE-safe proxy settings.
- Migration command separate from normal application startup.
- Backups outside the database volume.

If the VPS already has a reverse proxy, document integration without disrupting existing services. Do not modify unrelated VPS services.

## 11. Reliability and Recovery

- Database is the source of truth.
- Completed messages survive restarts.
- Partial messages persist and are marked `interrupted` when a stream is no longer active.
- Migrations are forward-only in production; use expand/contract for reversible deployments.
- Backups and restore tests are mandatory release evidence.
- Health checks cover app liveness and database readiness.
- No automatic destructive schema sync.

## 12. Observability

- Request IDs propagated through logs and error responses.
- Usage log records provider/model, tokens, latency, status, and error category.
- Logs must not contain secrets, cookies, full prompts, or full responses by default.
- Provider errors are normalized and safe to display.
- No fabricated quota or usage values.

## 13. Architectural Constraints and Trade-offs

- A modular monolith simplifies operations but requires disciplined module boundaries.
- PostgreSQL rate limiting avoids Redis but adds database writes; acceptable for a single user.
- Approximate token estimation avoids heavyweight tokenizer dependencies but requires a safety margin and may truncate earlier than necessary.
- SSE is simple and proxy-friendly but requires explicit cancellation and buffering configuration.
- Message trees support branching but add query and rendering complexity.
- Free-only filtering protects the application layer but cannot guarantee provider billing outcomes.
- A fixed provider endpoint allowlist reduces SSRF risk but limits runtime provider configuration.

## 14. Deferred Architectural Options

Recorded as future possibilities only:

- Exact provider tokenizer packages.
- Encrypted runtime credential storage.
- Summarization service with a dedicated model.
- Multi-provider health/latency scoring.
- Optional S3-compatible backup storage.
- Horizontal scaling and external job queue.

None are MVP requirements.
