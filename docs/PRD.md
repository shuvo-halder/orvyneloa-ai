# ModelNest — Product Requirements Document

- Document status: Phase 00 baseline
- Version: `0.1.0-alpha`
- Last updated: 2026-12-09
- Owner: single personal user / project owner
- Documentation language: English
- User communication language: Bengali with English technical terminology

## 1. Product Summary

ModelNest is a self-hosted, single-user, multi-model AI chat application. It provides a unified conversational workspace for authorized external cloud AI providers while keeping conversations, settings, model metadata, and usage evidence in the user's own PostgreSQL database.

The application runs on a small Linux VPS. It does not host or execute AI models and does not require a GPU. The coding agent used to build ModelNest is not a runtime inference provider.

Tagline: **All your AI models. One workspace.**

## 2. Goals

1. Provide a professional, responsive ChatGPT-style chat workspace.
2. Support multiple external AI providers through a provider-independent gateway.
3. Persist all chat history and relevant metadata in PostgreSQL.
4. Enforce a fail-closed free-only policy by default.
5. Keep deployment lightweight and maintainable on a 2–4 GB Linux VPS.
6. Make the project safe to continue with a different AI coding agent.
7. Never expose provider credentials, private data, or database access unnecessarily.

## 3. Non-Goals and Out of Scope

The following are outside the MVP:

- SaaS billing and subscriptions.
- Public user registration.
- Multi-tenant workspaces.
- Local LLM hosting, Ollama, model weights, or GPU inference.
- Autonomous tool execution or agents.
- RAG, embeddings, vector databases, or semantic search.
- Voice chat, image generation, or web browsing.
- Plugin or extension marketplace.
- Complex workflow automation.
- Public API or third-party integrations.
- Automatic purchase of provider credits or billing enablement.

These may be recorded as `DEFERRED` tasks but must not be implemented without explicit approval.

## 4. Primary User and Persona

**The Owner** is a single technical user who:

- Self-hosts the application on a personal VPS.
- Holds authorized API access to external AI providers.
- Wants one interface for multiple models.
- Wants durable chat history under their control.
- Wants to avoid unexpected charges and paid-model routing.
- Uses desktop and mobile browsers.
- May communicate in Bengali and work with English technical content.

There are no public users, invitations, teams, or administrative roles beyond the owner.

## 5. Product Principles

- Simplicity over feature breadth.
- Secure by default, fail closed on ambiguity.
- Persistent history independent of model context.
- Explicit model and provider attribution.
- No hidden costs, hidden fallbacks, or fabricated usage data.
- Accessible and responsive before decorative.
- Reversible decisions documented; irreversible operations require approval.
- Honest documentation of limitations.

## 6. Functional Requirements

### 6.1 Authentication and Access

- **FR-AUTH-01:** The system shall support one private administrator account and no public registration.
- **FR-AUTH-02:** Passwords shall be hashed using Better Auth-supported secure password hashing. Plaintext passwords shall never be stored or logged.
- **FR-AUTH-03:** Sessions shall be server-managed, securely stored, expirable, and revocable through logout.
- **FR-AUTH-04:** Login and protected API endpoints shall be rate limited.
- **FR-AUTH-05:** Every protected page and API shall verify authentication server-side. Middleware alone is not sufficient authorization.
- **FR-AUTH-06:** Administrator provisioning shall use a dedicated server-side script with idempotency and safe handling of one-time credentials.
- **FR-AUTH-07:** State-changing requests shall verify request origin and session context, in addition to framework CSRF protections where applicable.

### 6.2 Chat Workspace

- **FR-CHAT-01:** The UI shall provide a collapsible conversation sidebar, New Chat action, conversation search, and grouped conversation list.
- **FR-CHAT-02:** Users shall be able to rename, pin, archive, and delete conversations.
- **FR-CHAT-03:** Users shall be able to select an authorized model manually.
- **FR-CHAT-04:** Responses shall stream progressively to the client.
- **FR-CHAT-05:** Users shall be able to stop generation.
- **FR-CHAT-06:** Users shall be able to regenerate an assistant response and edit a previous user message.
- **FR-CHAT-07:** Assistant responses shall render Markdown safely with syntax-highlighted code and a copy-code action.
- **FR-CHAT-08:** The workspace shall support light, dark, and system themes.
- **FR-CHAT-09:** The workspace shall provide empty, loading, streaming, error, interrupted, and cancelled states.
- **FR-CHAT-10:** The layout shall be usable on mobile and desktop, with keyboard-accessible controls.
- **FR-CHAT-11:** Conversation titles shall default to a deterministic local derivation, not a paid AI title-generation call.
- **FR-CHAT-12:** Message history shall survive refresh, logout, application restart, container restart, and deployment update.

### 6.3 Persistence and Message Lifecycle

- **FR-MSG-01:** User messages shall be persisted before inference starts.
- **FR-MSG-02:** An assistant message record shall be created before streaming begins.
- **FR-MSG-03:** Message status shall use explicit lifecycle states: `pending`, `streaming`, `completed`, `interrupted`, `failed`, `cancelled`.
- **FR-MSG-04:** Partial content shall be persisted at controlled intervals and finalized atomically.
- **FR-MSG-05:** An incomplete response shall never be marked `completed`.
- **FR-MSG-06:** Duplicate submissions shall be prevented by idempotency keys.
- **FR-MSG-07:** Message threading shall support branches created by editing and regeneration while preserving original history.
- **FR-MSG-08:** Every assistant message shall record the actual provider and model used.
- **FR-MSG-09:** Conversations and messages shall enforce user ownership and chronological ordering.
- **FR-MSG-10:** Full-text conversation search shall be available.
- **FR-MSG-11:** Chat export shall be available in Markdown and JSON.

### 6.4 AI Provider Gateway

- **FR-AI-01:** The system shall define a provider-independent adapter interface.
- **FR-AI-02:** A deterministic mock provider shall be available for development and tests.
- **FR-AI-03:** An OpenAI-compatible adapter shall support authorized external providers.
- **FR-AI-04:** Provider credentials shall remain server-side and never appear in client bundles or API responses.
- **FR-AI-05:** Streaming chunks, usage data, finish reasons, cancellations, and errors shall be normalized.
- **FR-AI-06:** Requests shall support timeout, cancellation, and safe pre-stream retry rules.
- **FR-AI-07:** Provider endpoints shall be fixed server-side allowlisted HTTPS endpoints for the MVP.
- **FR-AI-08:** External providers shall be disabled by default until access, eligibility, pricing, privacy, and model availability are verified.
- **FR-AI-09:** Provider-specific features or parameters shall only be exposed when the selected provider/model supports them.

### 6.5 Model Selection and Routing

- **FR-MODEL-01:** Manual mode shall use the model selected for the conversation until changed.
- **FR-MODEL-02:** Auto mode shall select only from enabled, consented, capability-compatible, and verified-free models.
- **FR-MODEL-03:** Auto mode shall never silently select a paid model, silently exceed context capability, or bypass quotas.
- **FR-MODEL-04:** Fallback shall be disabled by default and require explicit user consent before context is sent to another provider.
- **FR-MODEL-05:** A partially streamed response shall not be restarted through another provider.
- **FR-MODEL-06:** The actual provider and model used shall be recorded for every assistant response.

### 6.6 Free-Only Budget Protection

- **FR-FREE-01:** `FREE_ONLY` shall be the default policy.
- **FR-FREE-02:** Models with unknown or nonzero relevant pricing shall be ineligible in free-only mode.
- **FR-FREE-03:** Pricing metadata shall include a verification source and date.
- **FR-FREE-04:** Pricing verification shall expire after 30 days by default; stale models shall be disabled for free-only routing.
- **FR-FREE-05:** Provider-side usage limits and rate limits shall be respected.
- **FR-FREE-06:** When no eligible model exists, the system shall fail with a clear error rather than route to an ineligible model.
- **FR-FREE-07:** The system shall never automatically purchase credits or enable provider billing.
- **FR-FREE-08:** Documentation and UI shall state that application-side filtering cannot guarantee zero external charges.

### 6.7 Context Management

- **FR-CTX-01:** Persistent conversation storage shall be separate from model context construction.
- **FR-CTX-02:** Context shall be built only from the active message branch of the current conversation.
- **FR-CTX-03:** System prompt, output-token reservation, safety margin, and model context limits shall be included in budgeting.
- **FR-CTX-04:** Recent messages shall be selected newest-first within budget, preserving full database history.
- **FR-CTX-05:** Optional summaries may represent older segments but are not a replacement for stored history.
- **FR-CTX-06:** If summarization is unavailable, safe truncation shall be used with a visible notice.
- **FR-CTX-07:** The user shall be able to reset context and configure limits within safe bounds.
- **FR-CTX-08:** Unrelated conversations shall never be sent to a provider.

### 6.8 Settings and Usage

- **FR-SET-01:** Settings shall include default provider/model, system prompt, context limits, maximum output tokens, theme, free-only mode, fallback preferences, and data controls.
- **FR-SET-02:** Provider and model management shall expose availability, verification state, and consent.
- **FR-SET-03:** Usage shall track request count, provider/model, reported input/output tokens, estimated tokens when reported values are unavailable, latency, status, and error category.
- **FR-SET-04:** Estimated values shall be clearly distinguished from provider-reported values.
- **FR-SET-05:** Quota information shall only be shown when supported by reliable provider evidence.
- **FR-SET-06:** Data export and deletion shall be available with explicit confirmation.
- **FR-SET-07:** Settings changes shall persist in PostgreSQL.

### 6.9 Security and Privacy

- **FR-SEC-01:** All protected resources shall validate session and ownership server-side.
- **FR-SEC-02:** Inputs shall be validated with Zod; request sizes shall be bounded.
- **FR-SEC-03:** Markdown shall be rendered without raw HTML and with safe link handling.
- **FR-SEC-04:** SQL access shall use parameterized Drizzle queries.
- **FR-SEC-05:** Provider endpoints shall be allowlisted to prevent SSRF.
- **FR-SEC-06:** Secrets shall be redacted from logs and never committed.
- **FR-SEC-07:** Security headers and HTTPS shall be enforced in production.
- **FR-SEC-08:** PostgreSQL shall not expose a public port.
- **FR-SEC-09:** The UI shall disclose that conversation context is sent to external providers.
- **FR-SEC-10:** Security limitations and residual risks shall be documented in `SECURITY.md`.

## 7. Non-Functional Requirements

- **NFR-01 Performance:** Chat shell should load promptly on a small VPS; streamed tokens should render incrementally.
- **NFR-02 Resource use:** Target 2–4 GB RAM without local inference; application and database should be resource-conscious. This is a planning assumption until verified.
- **NFR-03 Reliability:** Persisted history must survive browser refresh, logout, application restart, container restart, and deployment update.
- **NFR-04 Maintainability:** Clear module boundaries, small tasks, documented decisions, and reproducible commands.
- **NFR-05 Security:** Security-by-default controls documented in `SECURITY.md`.
- **NFR-06 Accessibility:** Keyboard navigation, visible focus states, semantic controls, and accessible contrast.
- **NFR-07 Responsiveness:** Functional at mobile, tablet, and desktop widths.
- **NFR-08 Observability:** Request IDs, usage metadata, error categories, and health checks without logging sensitive content.
- **NFR-09 Portability:** Docker Compose deployment on Linux; no VPS-specific application assumptions.
- **NFR-10 Testability:** Deterministic mock provider and isolated test database.
- **NFR-11 Privacy:** Minimal logging and explicit disclosure of external transmission.
- **NFR-12 Documentation:** Repository documentation is sufficient for handover without conversation history.

## 8. Key User Stories and Acceptance Criteria

### US-01 Login

As the owner, I can log in privately and reach the workspace.

Acceptance:
- Unauthenticated requests to protected pages/APIs are rejected or redirected safely.
- Invalid credentials return a generic error.
- Repeated failures are rate limited.
- Public registration routes are unavailable.
- Logout invalidates the session.

### US-02 Persistent Chat

As the owner, I can send a message, receive a streamed response, reload, and still see the full conversation.

Acceptance:
- User and assistant messages persist in PostgreSQL.
- Partial streamed content is recoverable.
- Refresh and application restart do not lose completed messages.
- The actual provider/model is displayed or attributable.

### US-03 Model Selection

As the owner, I can choose an eligible model and see it remain associated with the conversation.

Acceptance:
- Only enabled, authorized models are selectable.
- Ineligible models show a clear reason.
- Auto mode never selects unknown-priced or paid models.
- Provider/model attribution is stored per response.

### US-04 Stop and Recover

As the owner, I can stop generation without corrupting history.

Acceptance:
- Stop aborts the provider request.
- Assistant status becomes `cancelled`, not `completed`.
- Partial content remains available.
- Reload does not leave a permanent `streaming` state; stale streams become `interrupted`.

### US-05 Edit and Regenerate

As the owner, I can edit a prior user message or regenerate an answer while preserving the old branch.

Acceptance:
- A new branch is created.
- The old branch remains in the database.
- The active branch renders consistently.
- The full conversation can be exported.

### US-06 Search and Manage Conversations

As the owner, I can find and organize conversations.

Acceptance:
- Search matches conversation titles and message content.
- Conversations can be renamed, pinned, archived, and deleted.
- Date grouping is correct.
- Deletion requires confirmation and enforces ownership.

### US-07 Export

As the owner, I can export a conversation.

Acceptance:
- Markdown export represents the active branch readably.
- JSON export includes conversation metadata and complete message tree.
- Export does not include secrets.

### US-08 Settings and Usage

As the owner, I can control defaults and inspect usage evidence.

Acceptance:
- Settings persist.
- Reported and estimated tokens are distinct.
- No quota values are fabricated.
- Free-only mode is visible and defaults on.

### US-09 Provider Verification

As the owner, I can enable only providers and models that have been explicitly verified.

Acceptance:
- External providers are disabled initially.
- Pricing verification source and date are recorded.
- Stale or unknown pricing is ineligible in free-only mode.
- Provider consent is required before context is transmitted.

## 9. Data and Privacy Requirements

- Conversation content, messages, settings, provider/model metadata, and usage logs are stored in PostgreSQL.
- Provider API keys are stored only in server environment variables during the MVP.
- Selected context is transmitted to the active external provider.
- No claim of offline operation or full privacy when external inference is enabled.
- Backups contain private data and must be stored securely.
- Logs must not contain full prompts, responses, secrets, or cookies by default.
- Data deletion must remove applicable application records according to the documented lifecycle.

## 10. Release Acceptance Criteria

The MVP is release-ready only when:

- All Phase 07 and Phase 08 release tasks are `DONE` or explicitly accepted.
- Authentication and ownership tests pass.
- Streaming, cancellation, interruption, and persistence tests pass.
- Free-only eligibility tests pass.
- Markdown/XSS, CSRF/origin, SSRF configuration, and rate-limit tests pass.
- Database migrations run from a clean database and a documented restore succeeds.
- Production Docker Compose configuration validates.
- Nginx HTTPS and SSE behavior are documented and tested in a suitable environment.
- Documentation is consistent with implementation.
- No unresolved release-blocking issue remains.
- No live VPS is modified without explicit approval.

## 11. Assumptions

- Single owner, one administrator account.
- English documentation and English UI copy by default; Bengali is used for owner communication.
- PostgreSQL 16+ and Node.js LTS for the target.
- Target VPS has approximately 2–4 GB RAM; exact resource use is verified in Phase 07.
- External providers are optional and disabled until verified.
- Mock provider is sufficient for deterministic automated testing.
- 30-day pricing freshness is an initial policy and may be revised by a documented decision.
- No Git repository initialization or commit occurs without owner authorization.
