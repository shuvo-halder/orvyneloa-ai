# Orvyneloa — Provider Verification and Configuration

- Status: Gemini free-tier enablement prepared (key pending owner entry)
- Last updated: 2026-12-23
- Related: `ARCHITECTURE.md`, `SECURITY.md`, `PRD.md`, `DATABASE.md`

## 1. Policy Summary

- Orvyneloa is provider-independent.
- External providers are **disabled by default**.
- Google Gemini (free tier) was verified 2026-12-23; see the verification record in section 14.
- The deterministic mock provider remains available as a local fallback.
- A provider/model may be enabled only after its API access, eligibility, pricing, privacy policy, model availability, and limits are verified.
- Free-only mode treats unknown or stale pricing as ineligible.
- Application-side checks cannot guarantee zero external charges.
- Provider limits, safety systems, eligibility rules, and billing controls must not be bypassed.

## 2. Current Provider State

| Provider                   | Adapter                     | Status                                                     | Verification date                         | Notes                                                  |
| -------------------------- | --------------------------- | ---------------------------------------------------------- | ----------------------------------------- | ------------------------------------------------------ |
| Mock                       | Internal deterministic mock | Enabled (local fallback)                                   | 2026-12-10                               | No network. Deterministic output for tests.            |
| Google Gemini (free tier)  | `openai_compatible`         | Seeded + consented; env disabled until owner enters API key | 2026-12-23                               | Base URL + allowlist set on the VPS; `OPENAI_COMPATIBLE_ENABLED=false` until the key is entered via the one-time secure form. Model: `gemini-3.5-flash-lite`, verified_free 0/0. |

**Important:** No external request has been made yet. The provider becomes live only after the owner enters an AI Studio API key (server env only, never in the repo) and a first test request succeeds. Free-only stays on; application-side filtering cannot guarantee zero provider charges, but a no-card free-tier account cannot be billed.

## 3. Provider Eligibility Requirements

Before enabling an external provider:

1. Confirm authorized access to the provider API.
2. Confirm the provider permits the intended personal use.
3. Read the current privacy policy and data-retention terms.
4. Read the current pricing page and quota/free-tier terms.
5. Confirm the exact model identifier and capabilities.
6. Determine whether the relevant request cost is zero for the intended use.
7. Record a verification source URL and verification timestamp.
8. Confirm rate limits and expected error behavior.
9. Confirm the endpoint is a fixed HTTPS host on the server allowlist.
10. Configure the credential only in the server environment.
11. Record explicit user consent before sending conversation context.
12. Test with the smallest possible request and verify actual provider billing if available.

If any item is unclear, keep the provider disabled.

## 4. Free-Only Pricing Rules

- `FREE_ONLY` defaults to true.
- Unknown pricing means ineligible.
- Nonzero input or output cost means ineligible in free-only mode.
- Models require `pricing_status = verified_free`.
- Models require zero/zero relevant prices.
- Models require a verification timestamp.
- Verification expires after `PRICING_MAX_AGE_DAYS`, default 30 days.
- Stale verification makes the model ineligible, even if previously marked free.
- Provider-side quotas and billing remain authoritative.
- The application does not purchase credits, enable billing, or bypass quotas.
- Automatic routing never selects a paid model.
- Fallback does not circumvent exhausted quotas or rate limits.

The 30-day window is an initial policy recorded in `DECISIONS.md`. It may be changed through a documented decision.

## 5. Configuration Model

Credentials and endpoints are server-side environment variables for the MVP.

### Mock Provider

The mock provider is always available locally (no enable flag); it
makes no network calls.

Behavior:

- No network calls.
- Deterministic streaming text.
- Configurable test delays/failures via test-only configuration.
- Usage data may be synthetic for test purposes and must be labeled as mock.

### OpenAI-Compatible Provider

```env
OPENAI_COMPATIBLE_ENABLED=false
OPENAI_COMPATIBLE_BASE_URL=
OPENAI_COMPATIBLE_API_KEY=
OPENAI_COMPATIBLE_ALLOWED_HOSTS=
```

Rules:

- Base URL is fixed server-side, not user-editable.
- HTTPS only.
- Host must be allowlisted.
- Credentials never stored in the database or returned by APIs.
- Provider/model metadata may be seeded into catalog tables without credentials.
- Enabling the provider requires explicit owner action after verification.
- Consent is required before context is transmitted.
- Provider-specific parameters are only sent when supported by the selected model.

No real key or base URL is recorded in this repository.

## 6. Model Capability Metadata

Each model should record:

- Provider.
- Provider model key.
- Display name.
- Context window.
- Maximum output tokens where known.
- Streaming support.
- Text input/output.
- Other capabilities only when verified (for example vision), and not exposed in the MVP UI unless implemented.
- Enabled state.
- Free eligibility and pricing status.
- Pricing verification source/date.
- Known limitations.

Auto mode must match required capabilities and context size. It must not silently downgrade capabilities. If a capability is unavailable, the request fails or the user is asked to choose an eligible model.

## 7. Verification Record Template

For each external provider/model, record:

```text
Provider:
Model key:
Adapter:
Official documentation URL:
Pricing source URL:
Privacy policy URL:
Eligibility requirements:
Relevant request price (input/output):
Currency:
Free-tier conditions:
Rate limits:
Context window:
Max output tokens:
Capabilities:
Verification date (UTC):
Verified by:
Last test request:
Observed billing/quota evidence:
Notes / limitations:
Enabled: yes/no
Consent recorded: yes/no
```

Do not fill this with assumed values. Leave unavailable fields explicitly unknown.

## 8. Rate Limits and Quotas

- Respect provider HTTP rate-limit headers when present.
- Treat provider `429` and quota errors as authoritative.
- Do not retry aggressively.
- Do not rotate keys to bypass limits.
- Do not fabricate a quota balance.
- Display quota information only when provider evidence is available and parsed reliably.
- Application-side rate limits are additional protection, not a substitute for provider limits.
- Fallback is not a quota-bypass mechanism.

## 9. Error Normalization

Provider errors map to safe categories:

- Authentication failure.
- Rate limited.
- Quota exhausted.
- Timeout.
- Content policy rejection.
- Invalid request.
- Provider unavailable.
- Network failure.
- Cancelled.
- Unknown.

Raw upstream bodies and headers are not returned to the client. Credentials are redacted from logs.

## 10. Data Transmitted to Providers

At minimum, a request may include:

- Selected system prompt.
- Active-branch messages within the context budget.
- Model parameters supported by the provider.
- Request metadata required by the provider API.

It does not include:

- Unrelated conversations.
- Provider credentials for other providers.
- Database credentials.
- Session tokens.
- User password or auth secrets.
- Full database dumps.

The UI must disclose that selected context is sent to the active external provider.

## 11. Consent

- Consent is recorded per user/provider in `provider_consents`.
- External providers require consent before context transmission.
- Consent can be revoked for future requests.
- Revocation does not erase historical messages or provider attribution.
- Fallback requires explicit consent for the alternate provider.
- Auto mode is limited to consented providers.

## 12. Provider Availability Changes

- A provider may change model availability or pricing at any time.
- Stale verification is treated as ineligible in free-only mode.
- Repeated provider failures should disable or mark the model unavailable based on documented policy.
- The application should not silently substitute a different provider or model.
- The owner must review provider changes.

## 13. Candidate External Provider Checklist

Before adding any provider to `ai_providers` and `ai_models`:

- [ ] Provider has an official, documented HTTP API.
- [ ] API access is authorized for the owner.
- [ ] HTTPS endpoint is fixed and allowlisted.
- [ ] Streaming support and event format are documented.
- [ ] Input/output pricing and free-tier conditions are documented.
- [ ] Relevant request cost is verified as zero for the intended use.
- [ ] Privacy/retention terms are reviewed.
- [ ] Rate limits and quota behavior are documented.
- [ ] Model context/output limits are known.
- [ ] Error schema is understood.
- [ ] Credentials are configured only in server environment.
- [ ] Consent UI and disclosure are ready.
- [ ] Mock and integration tests are unaffected.
- [ ] Verification record is complete.
- [ ] Date/source are stored and fresh.

## 14. Verification Records

### Google Gemini — free tier (2026-12-23)

```text
Provider: Google Gemini API (AI Studio)
Model key: gemini-3.5-flash-lite
Adapter: openai_compatible (slug openai-compatible, display name "Google Gemini")
Official documentation URL: https://ai.google.dev/gemini-api/docs/models
Pricing source URL: https://ai.google.dev/gemini-api/docs/pricing
Privacy policy URL: https://ai.google.dev/gemini-api/terms
Eligibility requirements: Google account; free tier needs no payment card
Relevant request price (input/output): 0 / 0 on the free tier (verified_free)
Currency: USD
Free-tier conditions: rate-limited free quota; no billing account required.
  Exceeding quota rejects requests; a no-card account cannot be charged.
Rate limits: Flash-Lite ~15 RPM / ~500 RPD per project (per-model limits
  shown in AI Studio; Google no longer publishes exact per-model tables)
Context window: 1,000,000 tokens
Max output tokens: 65,536
Capabilities: streaming, text
Verification date (UTC): 2026-12-23
Verified by: owner-directed check (official docs + pricing pages)
Last test request: pending owner API-key entry
Observed billing/quota evidence: none yet (no key, no request made)
Notes / limitations: free-tier prompts/outputs may be used by Google to
  improve its products (outside EEA/CH/UK paid-terms regions). Pricing
  verification expires after 30 days (2027-01-22) and must be re-verified.
  Base URL: https://generativelanguage.googleapis.com/v1beta/openai/
  Allowlisted host: generativelanguage.googleapis.com
Enabled: seeded enabled in DB + consent recorded 2026-12-23; env
  OPENAI_COMPATIBLE_ENABLED stays false until the key is entered
Consent recorded: yes — owner explicitly chose Gemini enablement 2026-12-23
```

## 15. Open Questions

- Whether to add a second external provider later (single OpenAI-compatible slot today).
- Whether provider streaming usage is reported reliably.
- Whether providers expose quota evidence suitable for display.
- Whether exact tokenizers are available without violating the lightweight deployment constraint.

No answer is assumed. The safe default is disabled.
