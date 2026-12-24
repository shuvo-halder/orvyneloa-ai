# Orvyneloa — Database Design

- Status: Phase 00 baseline
- Last updated: 2026-12-09
- Database: PostgreSQL 16+
- ORM: Drizzle ORM
- Migration tool: drizzle-kit
- Related: `ARCHITECTURE.md`, `API.md`, `SECURITY.md`, `DECISIONS.md`

## 1. Design Principles

- PostgreSQL is the source of truth for conversations, messages, settings, provider/model metadata, and usage evidence.
- Authentication tables are generated from the pinned Better Auth schema; they are not hand-invented.
- Application entities use UUID primary keys.
- All timestamps are `timestamptz` in UTC.
- All conversation data has explicit user ownership.
- Foreign keys and deletion behavior are explicit.
- Schema changes use version-controlled migrations.
- Production never uses automatic destructive schema synchronization (`drizzle-kit push` is prohibited in production).
- Provider credentials are never stored in the database in the MVP.
- Estimated token values are distinct from provider-reported values.

## 2. Identifier and Naming Decisions

- Application entity IDs: PostgreSQL `uuid` with `default gen_random_uuid()`.
- Better Auth user/session/account identifiers follow the pinned Better Auth schema. Better Auth commonly uses `text` IDs; the generated DDL is authoritative. Application foreign keys to the user use the same type as the generated `user.id` (`text` if required).
- Physical table names are singular for Better Auth-generated tables where required, and plural for application tables.
- Enum names are stable PostgreSQL enums. Adding enum values requires a migration.
- `created_at` and `updated_at` use `timestamptz not null default now()`.
- Timestamps are never stored as local time.

> Exact physical Better Auth table/column names and ID types must be confirmed in Phase 02 against the pinned Better Auth version and its official Drizzle adapter documentation. If the pinned version supports native UUID user IDs without custom risk, the team may adopt UUID consistently through an ADR.

## 3. Entity Relationship Overview

```mermaid
erDiagram
    USER ||--o{ SESSION : has
    USER ||--o{ ACCOUNT : has
    USER ||--|| USER_SETTINGS : configures
    USER ||--o{ CONVERSATION : owns
    USER ||--o{ PROVIDER_CONSENT : grants
    USER ||--o{ USAGE_LOG : generates

    CONVERSATION ||--o{ MESSAGE : contains
    CONVERSATION ||--o{ CONVERSATION_SUMMARY : may_have
    CONVERSATION }o--o| AI_MODEL : selected_model

    AI_PROVIDER ||--o{ AI_MODEL : offers
    AI_PROVIDER ||--o{ PROVIDER_CONSENT : receives

    MESSAGE ||--o{ MESSAGE : parent_of
    MESSAGE ||--o{ USAGE_LOG : attributes
    AI_PROVIDER ||--o{ USAGE_LOG : used
    AI_MODEL ||--o{ USAGE_LOG : used
```

## 4. Authentication Tables

Better Auth owns the exact schema for its pinned version. The logical entities are:

### 4.1 `user`

- `id` — primary key; type follows Better Auth generated schema.
- `name` — display name.
- `email` — unique, normalized.
- `email_verified` — boolean.
- `image` — nullable.
- `created_at`, `updated_at` — timestamps.
- Additional Better Auth-required fields as generated.

Constraints:
- Unique email.
- Single administrator in application policy; no public registration.

### 4.2 `session`

- `id` — primary key.
- `user_id` — foreign key to `user`, cascade on user delete.
- `token` — session token as required by Better Auth; never exposed to clients outside the secure cookie mechanism.
- `expires_at` — session expiry.
- `ip_address`, `user_agent` — optional metadata, subject to privacy minimization.
- `created_at`, `updated_at`.

Indexes:
- `(user_id)`
- `(expires_at)` for cleanup.
- Required token uniqueness from Better Auth.

### 4.3 `account`

- Better Auth account record, including password credential hash.
- `user_id` foreign key.
- Unique provider/account identifiers as required.
- Password hashes are never logged or returned by application APIs.

### 4.4 `verification`

- Better Auth verification records.
- Expiry and identifier indexes as generated.

> Authentication DDL is produced by the Better Auth CLI/generator and committed as a migration. Do not copy a guessed schema from an unverified version.

## 5. Application Tables

### 5.1 `conversations`

Purpose: conversation metadata and ownership.

| Column | Type | Constraints / Notes |
|---|---|---|
| `id` | `uuid` | Primary key, default `gen_random_uuid()` |
| `user_id` | auth user ID type | `not null`, FK → `user.id`, `on delete cascade` |
| `title` | `text` | `not null`, trimmed, length limit enforced by validation |
| `selected_model_id` | `uuid` | Nullable, FK → `ai_models.id`, `on delete set null` |
| `system_prompt` | `text` | Nullable; conversation override |
| `active_leaf_message_id` | `uuid` | Nullable, FK → `messages.id`, `on delete set null` |
| `is_pinned` | `boolean` | `not null default false` |
| `pinned_at` | `timestamptz` | Nullable |
| `archived_at` | `timestamptz` | Nullable; null means active |
| `last_message_at` | `timestamptz` | Nullable, updated when messages are created |
| `created_at` | `timestamptz` | `not null default now()` |
| `updated_at` | `timestamptz` | `not null default now()` |

Constraints and indexes:
- `(user_id, archived_at, updated_at desc)` for sidebar listing.
- `(user_id, is_pinned, updated_at desc)` for pinned grouping.
- `(selected_model_id)`.
- `(active_leaf_message_id)`.
- `title` is non-empty after trim; max length validated at API boundary (proposed 200 characters).
- `active_leaf_message_id` must reference a message belonging to the same conversation. Enforce via service validation and an optional composite FK if practical after schema review.

Circular relationship note:
- `conversations.active_leaf_message_id` references `messages`, while `messages.conversation_id` references `conversations`. Create the tables first, then add the active-leaf foreign key in a follow-up migration, or use a deferrable constraint if Drizzle support is verified.

### 5.2 `messages`

Purpose: complete persisted message tree and stream lifecycle.

| Column | Type | Constraints / Notes |
|---|---|---|
| `id` | `uuid` | Primary key, default `gen_random_uuid()` |
| `conversation_id` | `uuid` | `not null`, FK → `conversations.id`, `on delete cascade` |
| `parent_message_id` | `uuid` | Nullable, FK → `messages.id`, `on delete cascade` |
| `role` | message role enum | `user`, `assistant`, `system` |
| `content` | `text` | `not null default ''`; may be partial while streaming |
| `status` | message status enum | `pending`, `streaming`, `completed`, `interrupted`, `failed`, `cancelled` |
| `provider_id` | `uuid` | Nullable, FK → `ai_providers.id`, `on delete set null` |
| `model_id` | `uuid` | Nullable, FK → `ai_models.id`, `on delete set null` |
| `provider_slug` | `text` | Nullable snapshot for durable attribution |
| `model_key` | `text` | Nullable snapshot for durable attribution |
| `input_tokens_reported` | `integer` | Nullable, provider-reported only |
| `output_tokens_reported` | `integer` | Nullable, provider-reported only |
| `input_tokens_estimated` | `integer` | Nullable, clearly estimated |
| `output_tokens_estimated` | `integer` | Nullable, clearly estimated |
| `idempotency_key` | `text` | Nullable; unique with conversation for user submissions |
| `error_category` | `text` | Nullable normalized category |
| `error_message` | `text` | Nullable safe user-facing message; no secrets/upstream bodies |
| `created_at` | `timestamptz` | `not null default now()` |
| `updated_at` | `timestamptz` | `not null default now()` |
| `completed_at` | `timestamptz` | Nullable |

Indexes:
- `(conversation_id, created_at asc, id asc)` for chronological retrieval.
- `(parent_message_id)` for branch traversal.
- Unique partial index on `(conversation_id, idempotency_key)` where `idempotency_key is not null`.
- Partial index on `status` where `status in ('pending','streaming')` for stale-stream reconciliation.
- Partial UNIQUE index `messages_one_active_assistant_per_conversation` on `conversation_id` where `role='assistant' and status in ('pending','streaming')` (migration `0008`, issue #50): at most one active assistant per conversation, enforced by the database; violations surface as HTTP 409 `STREAM_ACTIVE`. Branch switch and context reset are refused (409) while a stream is active.
- `(conversation_id, role, created_at)` for export/search support.
- GIN index on a generated `search_vector` for full-text content search.

Constraints:
- User messages require non-empty content.
- Assistant messages may be empty while `pending`/`streaming`.
- `completed_at` is required when status is `completed`; enforced by service and optionally a check constraint.
- Assistant messages should have provider/model attribution when completed, except mock or system-generated records where explicitly documented.
- A message cannot be its own parent.
- Parent must belong to the same conversation; enforce via service validation and integration tests.

Full-text search:
- A generated `search_vector tsvector` uses `to_tsvector('simple', coalesce(content,''))`.
- `simple` is chosen because conversation content may contain Bengali, English, code, and mixed syntax; stemming is deliberately avoided.
- Search queries use `websearch_to_tsquery('simple', $1)` and are ownership-scoped.
- Conversation title search can use a separate indexed expression or a title-side `tsvector`. Short/partial title queries may use parameterized `ILIKE` with a low limit.
- Search returns conversation references and safe snippets, not entire conversations.

### 5.3 `ai_providers`

Purpose: provider catalog and policy state. Credentials are not stored here.

| Column | Type | Constraints / Notes |
|---|---|---|
| `id` | `uuid` | Primary key |
| `slug` | `text` | Unique, stable identifier, e.g. `mock` |
| `display_name` | `text` | Human-readable |
| `adapter_kind` | provider adapter enum | `mock`, `openai_compatible` |
| `is_enabled` | `boolean` | `not null default false`; mock may be enabled in development |
| `requires_consent` | `boolean` | `not null default true` for external providers |
| `capabilities` | `jsonb` | Provider-level supported features |
| `notes` | `text` | Nullable safe notes |
| `created_at` | `timestamptz` | `not null default now()` |
| `updated_at` | `timestamptz` | `not null default now()` |

Base URLs are fixed code constants per provider slug (registry `EXTERNAL_PROVIDERS`). API keys live encrypted in `provider_credentials` (migration `0009`, AES-256-GCM, master key in server env); `ai_providers` itself never contains secrets. `admin_audit_logs` records admin actions without key material.

### 5.4 `ai_models`

Purpose: model catalog, capabilities, and fail-closed free-only eligibility.

| Column | Type | Constraints / Notes |
|---|---|---|
| `id` | `uuid` | Primary key |
| `provider_id` | `uuid` | `not null`, FK → `ai_providers.id`, `on delete cascade` |
| `model_key` | `text` | `not null`, provider model identifier |
| `display_name` | `text` | `not null` |
| `context_window` | `integer` | `not null`, positive |
| `max_output_tokens` | `integer` | Nullable; provider limit |
| `capabilities` | `jsonb` | Required capabilities, e.g. streaming, text, vision |
| `is_enabled` | `boolean` | `not null default false` |
| `free_eligible` | `boolean` | `not null default false` |
| `pricing_status` | pricing status enum | `verified_free`, `verified_paid`, `unknown` |
| `input_price_per_million` | `numeric(20,8)` | Nullable; must be zero for verified free |
| `output_price_per_million` | `numeric(20,8)` | Nullable; must be zero for verified free |
| `currency` | `text` | Nullable |
| `pricing_source_url` | `text` | Nullable HTTPS verification reference |
| `pricing_verified_at` | `timestamptz` | Nullable; required for free eligibility |
| `pricing_notes` | `text` | Nullable safe notes |
| `created_at` | `timestamptz` | `not null default now()` |
| `updated_at` | `timestamptz` | `not null default now()` |

Constraints:
- Unique `(provider_id, model_key)`.
- `context_window > 0`.
- Verified free models must have zero/zero relevant prices and a verification timestamp.
- Unknown pricing is ineligible in free-only mode.
- Freshness is computed against `PRICING_MAX_AGE_DAYS`, default 30. Stale models are ineligible even if `free_eligible` remains true.
- `is_enabled` is necessary but not sufficient for eligibility.

### 5.5 `user_settings`

Purpose: one settings row per user.

| Column | Type | Constraints / Notes |
|---|---|---|
| `user_id` | auth user ID type | Primary key, FK → `user.id`, `on delete cascade` |
| `default_provider_id` | `uuid` | Nullable, FK → `ai_providers.id`, `on delete set null` |
| `default_model_id` | `uuid` | Nullable, FK → `ai_models.id`, `on delete set null` |
| `system_prompt` | `text` | Nullable, length bounded |
| `context_token_limit` | `integer` | Nullable; validated within model-safe bounds |
| `max_output_tokens` | `integer` | Nullable; positive and within model limits |
| `theme` | theme enum | `system`, `light`, `dark`; default `system` |
| `free_only` | `boolean` | `not null default true` |
| `fallback_enabled` | `boolean` | `not null default false` |
| `fallback_consented_at` | `timestamptz` | Nullable |
| `created_at` | `timestamptz` | `not null default now()` |
| `updated_at` | `timestamptz` | `not null default now()` |

Settings values never override server-side security policy. Invalid model/limit combinations are rejected.

### 5.6 `provider_consents`

Purpose: explicit consent to send conversation context to a provider.

| Column | Type | Constraints / Notes |
|---|---|---|
| `user_id` | auth user ID type | FK → `user.id`, `on delete cascade` |
| `provider_id` | `uuid` | FK → `ai_providers.id`, `on delete cascade` |
| `consented_at` | `timestamptz` | `not null default now()` |
| `revoked_at` | `timestamptz` | Nullable |

Primary key: `(user_id, provider_id)`.

Consent is required for external providers before any context is transmitted. Revocation prevents future requests but does not delete historical attribution.

### 5.7 `usage_logs`

Purpose: request-level evidence without fabricated quotas.

| Column | Type | Constraints / Notes |
|---|---|---|
| `id` | `uuid` | Primary key |
| `user_id` | auth user ID type | `not null`, FK → `user.id`, `on delete cascade` |
| `conversation_id` | `uuid` | Nullable, FK → `conversations.id`, `on delete set null` |
| `message_id` | `uuid` | Nullable, FK → `messages.id`, `on delete set null` |
| `request_id` | `uuid` | Correlation ID |
| `provider_id` | `uuid` | Nullable, FK → `ai_providers.id`, `on delete set null` |
| `model_id` | `uuid` | Nullable, FK → `ai_models.id`, `on delete set null` |
| `provider_slug` | `text` | Snapshot |
| `model_key` | `text` | Snapshot |
| `status` | usage status enum | `success`, `cancelled`, `interrupted`, `failed` |
| `error_category` | `text` | Nullable normalized category |
| `input_tokens_reported` | `integer` | Nullable |
| `output_tokens_reported` | `integer` | Nullable |
| `input_tokens_estimated` | `integer` | Nullable |
| `output_tokens_estimated` | `integer` | Nullable |
| `latency_ms` | `integer` | Nullable, measured server-side |
| `quota_metadata` | `jsonb` | Nullable, only reliable provider evidence |
| `created_at` | `timestamptz` | `not null default now()` |

Indexes:
- `(user_id, created_at desc)`.
- `(provider_slug, model_key, created_at desc)`.
- `(status, created_at desc)`.

No balance, quota, or charge is invented. Absent provider evidence is represented as null and displayed as “not reported”.

### 5.8 `conversation_summaries`

Purpose: optional summaries for older context segments. The table may exist before the feature is enabled; summaries are never treated as the source of truth.

| Column | Type | Constraints / Notes |
|---|---|---|
| `id` | `uuid` | Primary key |
| `conversation_id` | `uuid` | `not null`, FK → `conversations.id`, `on delete cascade` |
| `covers_from_message_id` | `uuid` | Nullable, FK → `messages.id`, `on delete set null` |
| `covers_to_message_id` | `uuid` | Nullable, FK → `messages.id`, `on delete set null` |
| `content` | `text` | `not null` |
| `model_id` | `uuid` | Nullable, FK → `ai_models.id`, `on delete set null` |
| `token_count_estimated` | `integer` | Nullable |
| `created_at` | `timestamptz` | `not null default now()` |

Index: `(conversation_id, created_at desc)`.

Summaries must not be sent across conversations and must not replace persistent history.

### 5.9 `rate_limits`

Purpose: PostgreSQL-backed login and API rate limiting without Redis.

| Column | Type | Constraints / Notes |
|---|---|---|
| `key` | `text` | Primary key; hashed bucket key, never raw secret |
| `window_start` | `timestamptz` | `not null` |
| `count` | `integer` | `not null default 0` |
| `expires_at` | `timestamptz` | `not null` |

Index: `(expires_at)` for cleanup.

Keys may include HMAC-hashed IP and account identifiers. Raw IP addresses are minimized. Expired buckets are removed by maintenance.

## 6. Enums

- `message_role`: `user`, `assistant`, `system`
- `message_status`: `pending`, `streaming`, `completed`, `interrupted`, `failed`, `cancelled`
- `provider_adapter_kind`: `mock`, `openai_compatible`
- `pricing_status`: `verified_free`, `verified_paid`, `unknown`
- `theme`: `system`, `light`, `dark`
- `usage_status`: `success`, `cancelled`, `interrupted`, `failed`

Exact PostgreSQL enum names may be prefixed by the project (`orvyneloa_...`) if needed to avoid collisions.

## 7. Deletion and Data Lifecycle

| Action | Behavior |
|---|---|
| Delete conversation | Cascade delete its messages and summaries; usage logs preserve aggregate metadata with conversation/message references set null |
| Delete user | Cascade auth records, conversations, messages, settings, consents, usage logs |
| Delete account/all data | Explicit application action removes user-owned records; requires typed confirmation |
| Delete model | Set null on message/usage references; snapshot slug/key preserves attribution |
| Delete provider | Cascade models and consents; set null on message/usage references |
| Archive conversation | Set `archived_at`; do not delete messages |
| Edit user message | Create new branch; preserve old branch |
| Regenerate response | Create sibling/descendant branch; preserve previous assistant response |
| Stale stream | Mark `interrupted`; preserve partial content |

Deletion behavior must be verified by integration tests. A user-facing delete action must be scoped by owner.

## 8. Migration Policy

- Use `drizzle-kit generate` to create SQL migrations and commit them under `drizzle/`.
- Use a dedicated migration runner against the target database.
- Run migrations before starting a new application version in production.
- Never use `drizzle-kit push` against production.
- Never automatically drop columns/tables/data in production.
- Use expand/contract for breaking schema changes:
  1. Add nullable/new structures.
  2. Deploy compatible application code.
  3. Backfill with a reviewed script.
  4. Remove old structures only in a later approved migration.
- Back up the database before migrations that modify or remove data.
- Migration execution and results are recorded in `TESTING.md` and the session log.
- Fresh-database migration and restore-from-backup tests are release requirements.

## 9. Backup and Restore

- PostgreSQL data is stored in a persistent named volume.
- Backups are created with `pg_dump` custom format outside the database volume.
- Backups may contain private chat content and must be protected accordingly.
- Retention and encryption at rest are deployment decisions.
- Restore is tested into an isolated database before release.
- No restore to production occurs without explicit approval.

## 10. Performance and Indexing Notes

- Sidebar queries are indexed by owner, archive state, pin state, and update time.
- Message path loading is indexed by conversation and chronological order.
- Search uses PostgreSQL full-text indexes; no vector search.
- Usage dashboards aggregate bounded time windows.
- Large content is not duplicated in indexes beyond the generated search vector.
- Rate-limit cleanup is scheduled or performed opportunistically.
- Connection pooling is configured for the single application instance; PgBouncer is not required for MVP.

## 11. Open Schema Decisions

These require confirmation during implementation, with an ADR if they change established behavior:

- Exact Better Auth generated table and ID types.
- Whether the active-leaf foreign key uses a deferrable constraint or service validation.
- Whether a composite FK can enforce message parent/conversation consistency cleanly in Drizzle.
- Final full-text search indexing strategy for title and content.
- Whether usage logs should be deleted with conversations or retained as content-free metadata. Current plan: retain aggregate metadata and null references.
- Optional exact tokenizer package and its schema impact (none expected).

## 12. Verification Requirements

- Generate and apply migrations against a clean PostgreSQL database.
- Verify all foreign keys and unique constraints.
- Verify cascade/set-null behavior with integration tests.
- Verify conversation ownership isolation.
- Verify idempotency uniqueness.
- Verify full-text search with Bengali, English, and code-containing content.
- Verify stream lifecycle transitions.
- Verify backup and restore.
- Record actual commands and outcomes; no schema test is claimed before execution.
