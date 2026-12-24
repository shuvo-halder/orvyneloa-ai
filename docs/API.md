# Orvyneloa — API Specification

- Status: Phase 00 baseline
- Last updated: 2026-12-09
- Base path: `/api`
- Related: `DATABASE.md`, `ARCHITECTURE.md`, `SECURITY.md`, `UI_UX.md`

## 1. General Rules

- All API routes use the Node.js runtime.
- All protected routes require a valid Better Auth session.
- Every resource operation validates ownership server-side.
- JSON request bodies are validated with Zod.
- Request body size is bounded at both Nginx and application layers.
- State-changing requests validate origin and session context.
- Responses never include provider API keys, password hashes, session tokens, or raw upstream error bodies.
- All timestamps are ISO 8601 UTC.
- IDs are UUID strings unless noted.
- Errors use the stable envelope below.
- Implemented routes and schemas must be updated in this document before or with the code change.

## 2. Headers and Correlation

Request headers:

| Header | Required | Purpose |
|---|---|---|
| `Cookie` | Protected routes | Better Auth session cookie |
| `Origin` | State-changing requests | CSRF/origin validation |
| `Content-Type` | JSON/SSE requests | `application/json` |
| `Idempotency-Key` | Chat request | Safe duplicate suppression; UUID or opaque bounded token |
| `X-Request-Id` | Optional | Client correlation; server validates format or generates one |

Response headers:

| Header | Purpose |
|---|---|
| `X-Request-Id` | Correlation ID |
| `Cache-Control: no-store` | Private API responses |
| `Content-Type` | `application/json` or `text/event-stream` |
| `X-Content-Type-Options: nosniff` | MIME safety |

## 3. Error Contract

```json
{
  "error": {
    "code": "MODEL_NOT_ELIGIBLE",
    "message": "No eligible free model is available for this request.",
    "requestId": "uuid",
    "details": {}
  }
}
```

Rules:

- `message` is safe to display and does not contain secrets or upstream payloads.
- `details` is optional and contains only non-sensitive structured context.
- Validation failures use a stable code and field paths.
- No stack traces in production responses.

Planned error codes:

| Code | HTTP | Meaning |
|---|---|---|
| `UNAUTHENTICATED` | 401 | Missing/invalid session |
| `FORBIDDEN` | 403 | Authenticated but not permitted |
| `NOT_FOUND` | 404 | Resource absent or not owned |
| `VALIDATION_ERROR` | 400 | Invalid request body/query |
| `ORIGIN_REJECTED` | 403 | Origin/CSRF validation failed |
| `PAYLOAD_TOO_LARGE` | 413 | Request exceeds limit |
| `RATE_LIMITED` | 429 | Rate limit exceeded |
| `CONFLICT` | 409 | Idempotency or state conflict |
| `NO_ELIGIBLE_MODEL` | 422 | No model satisfies policy |
| `MODEL_NOT_ELIGIBLE` | 422 | Explicitly selected model is ineligible |
| `PROVIDER_DISABLED` | 422 | Provider disabled or unconsented |
| `PROVIDER_AUTH_FAILED` | 502 | Provider rejected credentials; safe message only |
| `PROVIDER_RATE_LIMITED` | 429/503 | Provider-side limit reached |
| `PROVIDER_QUOTA_EXHAUSTED` | 429/503 | Provider reports quota exhaustion |
| `PROVIDER_TIMEOUT` | 504 | Provider timeout |
| `PROVIDER_UNAVAILABLE` | 503 | Network/upstream failure |
| `PROVIDER_CONTENT_POLICY` | 422 | Provider safety/policy rejection |
| `STREAM_INTERRUPTED` | 409/500 | Stream ended without valid completion |
| `CANCELLED` | 499/200 event | Client-side cancellation represented in stream |
| `DATABASE_ERROR` | 500 | Persistence failure; safe message |
| `INTERNAL_ERROR` | 500 | Unclassified safe failure |

Exact HTTP status mapping for mid-stream errors is finalized in Phase 04; once SSE headers are sent, terminal state is conveyed through an error event rather than a new HTTP status.

## 4. Authentication Routes

### `GET|POST /api/auth/[...all]`

Delegated to Better Auth.

Requirements:

- Public registration is disabled; do not expose a sign-up route or UI.
- Login rate limiting is applied before credential verification.
- Sessions use secure, HttpOnly, SameSite cookies.
- Logout invalidates the session.
- Authentication responses must not leak whether an email exists.
- Production requires HTTPS.

## 5. Conversation Routes

### `GET /api/conversations`

List owner conversations.

Query parameters:

| Parameter | Type | Notes |
|---|---|---|
| `q` | string, ≤ 200 chars | Optional title/content search |
| `archived` | boolean | Default false |
| `cursor` | string | Opaque pagination cursor |
| `limit` | integer 1–50 | Default 20 |

Response:

```json
{
  "items": [
    {
      "id": "uuid",
      "title": "string",
      "selectedModelId": "uuid|null",
      "isPinned": false,
      "archivedAt": null,
      "lastMessageAt": "2026-12-09T11:00:00.000Z",
      "updatedAt": "2026-12-09T11:00:00.000Z"
    }
  ],
  "nextCursor": "opaque|null"
}
```

### `POST /api/conversations`

Create a conversation.

Body:

```json
{
  "title": "optional string",
  "modelId": "optional uuid",
  "systemPrompt": "optional string"
}
```

Rules:

- Default title derived locally from the first user message or “New chat”.
- Explicit model must be eligible and authorized.
- Owner is derived from the session, never from client input.

Response: `201` with the created conversation.

### `GET /api/conversations/{id}`

Return conversation metadata, selected model, and active branch path.

Response includes:

- Conversation fields.
- Ordered active branch messages.
- Whether context truncation would occur.
- Provider/model display metadata.

Ownership failure returns `404` rather than revealing existence.

### `PATCH /api/conversations/{id}`

Allowed fields:

- `title`
- `selectedModelId`
- `systemPrompt`
- `isPinned`
- `archived`

All fields optional, but at least one required. Model change must pass eligibility policy. Updating a conversation does not rewrite past attribution.

### `DELETE /api/conversations/{id}`

Deletes the owned conversation and its messages according to the documented lifecycle. Requires explicit confirmation from the UI. Returns `204` on success.

### `GET /api/conversations/{id}/messages`

Return messages, optionally filtered by branch or leaf.

Query parameters:

- `leafId` optional UUID.
- `cursor`/`limit` for large histories if needed.

The complete persisted history remains available even when context is truncated.

### `GET /api/conversations/{id}/export?format=markdown|json`

- `markdown`: exports the active branch as a readable transcript with metadata.
- `json`: exports conversation metadata and the complete message tree.
- No secrets or provider credentials.
- Response uses a safe `Content-Disposition` filename.

## 6. Chat Streaming

### `POST /api/chat`

Primary chat endpoint. Starts one user-message + assistant-response turn.

Headers:

- `Idempotency-Key` required.
- `Accept: text/event-stream` preferred.

Body:

```json
{
  "conversationId": "uuid",
  "content": "user message",
  "mode": "manual",
  "modelId": "uuid|null",
  "clientRequestId": "uuid"
}
```

Rules:

- `mode` is `manual` or `auto`.
- In manual mode, `modelId` is required unless the conversation already has a valid selected model.
- In auto mode, the server selects an eligible model; client-provided model IDs must not bypass policy.
- Throwing/duplicate idempotency keys must not trigger a second provider call.
- The user message is persisted first.
- The assistant message is created before provider invocation.
- Provider errors are normalized.
- No paid/unknown-cost model is selected in free-only mode.
- No automatic fallback after partial streaming.

Response: `200 text/event-stream`.

SSE frame format:

```text
event: message.created
data: {"conversationId":"uuid","userMessageId":"uuid","assistantMessageId":"uuid"}

event: assistant.started
data: {"assistantMessageId":"uuid","provider":"slug","model":"key"}

event: delta
data: {"assistantMessageId":"uuid","text":"partial text"}

event: usage
data: {"assistantMessageId":"uuid","inputTokensReported":null,"outputTokensReported":null,"inputTokensEstimated":120,"outputTokensEstimated":45}

event: completed
data: {"assistantMessageId":"uuid","status":"completed"}
```

Terminal events:

- `completed`
- `cancelled`
- `error`

`error` event data:

```json
{
  "assistantMessageId": "uuid",
  "code": "PROVIDER_TIMEOUT",
  "message": "The provider did not respond in time.",
  "requestId": "uuid",
  "retryable": true
}
```

The UI must not treat a connection close without a terminal event as success. On reconnect/load, persisted status is authoritative.

### Cancellation

- Closing/aborting the browser fetch propagates cancellation to the provider.
- Server finalizes the assistant message as `cancelled` and preserves partial content.
- An optional idempotent cancel endpoint may be added if Phase 04 proves request-abort propagation unreliable through the deployment proxy.
- Cancellation is not a provider retry trigger.

## 7. Edit and Regenerate

### `POST /api/messages/{id}/edit`

Create a new branch from an edited user message.

Body:

```json
{
  "content": "new user message content",
  "clientRequestId": "uuid"
}
```

Behavior:

- Validate ownership and that the target is a user message in the active branch.
- Create a new user message with the target's parent as parent.
- Preserve the original message and descendant branch.
- Optionally start a new assistant stream only after the branch is durably created.
- Return `409` for duplicate client request IDs.

### `POST /api/messages/{id}/regenerate`

Regenerate an assistant response.

Behavior:

- Validate ownership and message role/state.
- Create a new assistant branch under the preceding user message.
- Preserve the prior assistant response.
- Use the current conversation model or an explicitly eligible model.
- Stream using the same SSE contract.
- Never mutate the original response content.

## 8. Model and Provider Routes

### `GET /api/models`

Return models visible to the owner with:

- Provider slug/display name.
- Model key/display name.
- Capabilities.
- Context window and max output.
- Enabled/eligible state.
- Eligibility reason when ineligible.
- Pricing verification status and timestamp.
- Whether consent is required/recorded.

Never return credentials, internal endpoint URLs, or full capability data that the UI does not need.

### `GET /api/providers`

Return provider status:

- Slug/display name.
- Adapter kind.
- Enabled.
- Consent state.
- Configured/verified status.
- Safe notes.
- Last verification date where applicable.

### `POST /api/providers/{id}/consent`

Record explicit consent to send context to an external provider. Body may include a policy version. Returns the consent state.

### `DELETE /api/providers/{id}/consent`

Revoke future consent. Historical messages retain attributed provider/model metadata.

### `PATCH /api/providers/{id}`

Admin-only metadata update for enable/disable and safe display notes. Credentials and arbitrary endpoints cannot be edited here.

### `PATCH /api/models/{id}`

Admin-only enable/disable and metadata update. Free eligibility and pricing verification changes require structured verification fields and are audited. No client may mark an unknown-priced model as free without source and verification timestamp.

## 9. Settings Routes

### `GET /api/settings`

Return owner settings:

- Default provider/model.
- System prompt.
- Context token limit.
- Max output tokens.
- Theme.
- Free-only mode.
- Fallback enabled/consent state.
- Privacy/data-control status.

### `PATCH /api/settings`

Validate and update settings.

Rules:

- `freeOnly` defaults true.
- Disabling free-only mode requires explicit confirmation metadata at the UI boundary and is recorded.
- Fallback cannot be enabled without consent.
- Context/output limits must be safe and compatible with the current model.
- Theme values are `system`, `light`, `dark`.
- Response returns the persisted settings, not merely the request.

## 10. Usage Routes

### `GET /api/usage`

Query parameters:

- `from`, `to` ISO timestamps; bounded range.
- `providerId`, `modelId` optional.
- `status` optional.

Response aggregates/recent records:

- Request count.
- Reported input/output token totals.
- Estimated input/output token totals, clearly separated.
- Provider/model grouping.
- Latency statistics.
- Error-category counts.
- Quota metadata only when reported by provider.

No quota balance is inferred.

## 11. Data Controls

### `GET /api/data/export`

Exports all owner data permitted by the product, using a safe machine-readable format. May be implemented as a streaming download in Phase 06.

### `POST /api/data/delete`

Deletes owner data only after explicit typed confirmation and server-side revalidation. This is a high-risk operation and must be tested in an isolated environment. It must not delete unrelated system-wide provider/model catalog metadata unless explicitly documented.

## 12. Health

### `GET /api/health`

Unauthenticated, minimal response:

```json
{
  "status": "ok",
  "database": "ok",
  "version": "0.1.0-alpha"
}
```

Rules:

- Must not expose secrets, environment values, schema details, or stack traces.
- Database check has a short timeout.
- Used by Docker/Nginx health checks.
- Returns non-2xx if the database is unavailable.

## 13. Rate Limits

| Endpoint group | Initial policy |
|---|---|
| Login | 10 attempts / 5 minutes per hashed IP/account bucket |
| Chat | 20 requests / minute per user |
| General mutating API | Bounded per-user limit defined in Phase 02 |
| Export/data deletion | Stricter per-user limit |

Exact limits are configuration values and are verified in tests. Provider-side limits remain authoritative and may be stricter.

## 14. Idempotency and Concurrency

- Chat requires an idempotency key.
- Unique database constraint prevents duplicate user-message creation.
- Repeating a request returns the existing turn state or a safe conflict.
- Only one active stream per conversation should be allowed by service policy; a second concurrent stream returns `409`.
- Stale streaming messages are reconciled to `interrupted`.
- No server restart may convert an incomplete message to `completed`.

## 15. API Versioning

Internal API routes are versionless for the MVP. Breaking changes require:

- A documented decision.
- Updated UI and tests.
- Updated `API.md`.
- A migration/backward-compatibility plan where persisted clients may exist.

No public API compatibility promise is made for the MVP.


## Admin provider keys (2026-12-24)

Admin-only (`ADMIN_EMAIL` account; non-admin 404, anonymous 401).
Mutations require trusted origin and are rate-limited
(key mutations 10/10min, test 5/min). Keys are write-only: responses
carry masked last-4 only.

- `GET /api/admin/providers` — per-provider status (enabled, consented,
  hasKey, keyMasked, keyAddedAt, keySource).
- `PUT /api/admin/providers/{slug}/key` — body `{apiKey, consent:true}`;
  encrypts + stores key, records consent, enables provider.
- `DELETE /api/admin/providers/{slug}/key` — deletes stored key.
- `PATCH /api/admin/providers/{slug}` — `{isEnabled, consent?}`;
  enabling requires a saved key and consent.
- `POST /api/admin/providers/{slug}/test` — smallest authenticated
  request to the provider; `{ok, status, message}` only.

Slugs: `gemini`, `groq`, `openrouter` (legacy `openai-compatible`
maps to `gemini`).
