# Orvyneloa — Security and Privacy Model

- Status: Phase 00 baseline
- Last updated: 2026-12-09
- Related: `PRD.md`, `ARCHITECTURE.md`, `DATABASE.md`, `API.md`, `DEPLOYMENT.md`, `PROVIDERS.md`

## 1. Security Objectives

1. Only the owner can access the application and conversation data.
2. Provider credentials never reach the browser, logs, responses, screenshots, documentation, or Git.
3. Conversation ownership is enforced for every read and write.
4. External context transmission is explicit and disclosed.
5. Free-only routing fails closed and does not bypass provider controls.
6. Prompt/model output cannot execute scripts or access local resources through the UI.
7. The database is reachable only through the private application network.
8. Incomplete or failed streams cannot corrupt history or be misrepresented as complete.
9. Operators can recover from failure without destructive or undocumented operations.
10. Security limitations are documented honestly.

## 2. Scope and Trust Boundaries

### In Scope

- Browser client.
- Next.js application and API route handlers.
- PostgreSQL database.
- Better Auth session/password tables.
- Provider gateway and external provider APIs.
- Nginx reverse proxy.
- Docker Compose deployment.
- Backup and restore scripts.
- Environment configuration.

### Out of Scope for MVP

- Public registration, multi-tenant isolation, SaaS billing.
- Local model hosting.
- Autonomous tool execution.
- Plugin execution.
- End-to-end encrypted chat history.
- Guarantees about external provider retention or training policies.

### Trust Boundaries

| Boundary | Trust |
|---|---|
| Browser ↔ application | Untrusted input; authenticated session required for private data |
| Application ↔ PostgreSQL | Private network; application authorization still required |
| Application ↔ provider | External, untrusted response; credential protected server-side |
| Model output ↔ UI | Untrusted content; sanitized Markdown only |
| Nginx ↔ application | Private network; HTTPS terminates at edge in dedicated-proxy deployment |
| Operator ↔ backups | Backups contain sensitive content; protect at rest and in transit |

## 3. Assets

- Provider API keys and base URLs.
- Authentication secrets and session tokens.
- Password hashes and account records.
- Conversation titles and message content.
- System prompts and user settings.
- Usage metadata and provider quota evidence.
- Database credentials and backups.
- Application logs and error records.
- Provider/model eligibility and pricing metadata.

## 4. Threat Model (STRIDE-Oriented)

| Threat | Examples | Primary Controls |
|---|---|---|
| Spoofing | Stolen session, credential stuffing, forged origin | Secure cookies, session expiry, login rate limit, origin validation, HTTPS |
| Tampering | Modify another user’s data, tamper model selection, duplicate chat | Ownership checks, server-derived user ID, Zod validation, idempotency, transactions |
| Repudiation | No evidence of provider/model used | Immutable-ish usage logs, snapshots, request IDs, timestamps |
| Information disclosure | Keys in client bundle, logs, backups, SSRF, provider leakage | Encrypted-at-rest keys + env master key, redaction, safe errors, private networks, fixed endpoints |
| Denial of service | Login flood, chat flood, huge body, stuck streams | Nginx limits, DB-backed rate limits, body size caps, timeouts, cancellation |
| Elevation of privilege | Bypass auth via middleware assumptions, raw SQL, unsafe admin route | Server-side guards, parameterized queries, no public registration |
| XSS/script injection | Model outputs HTML, malicious links/code | No raw HTML, sanitization, CSP, safe link attributes |
| SSRF | User-controlled provider URL reaches internal services | Fixed env allowlist, HTTPS validation, no arbitrary URL UI |
| Prompt injection | Model output instructs user or future tool to reveal secrets | No tool execution, no secret context, safe rendering, explicit trust model |
| Supply chain | Malicious dependency | Pinned lockfile, review, audit, minimal dependencies |
| Billing abuse | Unknown-priced or paid model selected silently | Fail-closed free-only eligibility, consent, no auto paid fallback |
| Data loss | Container restart, destructive migration, failed stream | Persistent volume, migrations, backups, restore tests, lifecycle rules |

## 5. Authentication and Session Security

- Better Auth database sessions.
- Public registration disabled in configuration and routing.
- Single administrator provisioned by a dedicated script.
- Password hashing delegated to Better Auth-supported secure hashing.
- Password minimum policy enforced at provisioning/change time; no password values logged.
- Session cookie:
  - `HttpOnly`.
  - `Secure` in production.
  - `SameSite=Lax` or stricter if verified compatible with login flows.
  - Appropriate expiry and rotation.
- Logout revokes the session.
- Session validation is server-side for every protected page/route.
- Middleware is not an authorization boundary.
- Login errors are generic to prevent account enumeration.
- Login attempts and sensitive operations are rate limited.
- Secrets are generated with cryptographically secure randomness.
- Administrator password env var is used only for initial provisioning and rotated/removed afterward.

## 6. Authorization and Ownership

- Every conversation query is scoped by the authenticated user ID.
- Every message operation verifies that its conversation belongs to the user.
- Every export/delete/settings operation verifies ownership.
- IDs from the client are never trusted as proof of authorization.
- Cross-user access returns `404` where possible to avoid existence disclosure.
- Provider/model management routes are owner/admin-only.
- Server actions and route handlers repeat authorization checks; they do not rely on UI visibility.
- Integration tests must attempt unauthorized access, cross-owner access, and tampered IDs.

## 7. CSRF and Origin Protection

- Better Auth’s built-in protections are enabled and verified for the pinned version.
- Custom state-changing routes validate `Origin`/`Host` against `TRUSTED_ORIGINS`.
- Cookies use SameSite protections.
- GET requests do not mutate state.
- Login/logout and JSON APIs enforce content type expectations.
- Cross-origin browser requests are rejected unless explicitly trusted.
- CSRF behavior is tested, including missing and malicious origins.

## 8. Input Validation and Request Limits

- Zod validates body, query, and route params at server boundaries.
- Message content has a bounded maximum length.
- Conversation titles and system prompts have bounded lengths.
- Context/output token settings are bounded and checked against model limits.
- Unknown fields are rejected or stripped according to schema policy.
- Pagination limits are capped.
- Nginx enforces a maximum request body size.
- SSE payloads are bounded by model output limits.
- Error responses do not echo raw SQL or upstream payloads.

## 9. SQL Injection and Database Security

- Drizzle parameterized queries; no string concatenation of user values into SQL.
- Raw SQL, if required for full-text search, is parameterized and reviewed.
- Database credentials are server-only.
- PostgreSQL has no public port in production.
- Application database role has only required privileges.
- Migrations run through a controlled command, not automatic schema sync.
- Destructive operations require approval.
- Backups are protected and restore-tested.

## 10. XSS and Markdown Safety

- React Markdown raw HTML rendering is disabled.
- Sanitization is applied where required by the chosen Markdown/Shiki stack.
- Links are validated; dangerous schemes such as `javascript:` are blocked.
- External links use `rel="noopener noreferrer"` and appropriate target behavior.
- Remote images from model output are not rendered by default.
- Code highlighting output must not allow injected HTML/scripts.
- Content Security Policy restricts script/connect/image/frame sources.
- CSP must be tested against Next.js requirements before production.
- Model output is never inserted with `dangerouslySetInnerHTML` unless a reviewed sanitization path explicitly permits a narrow case.

## 11. Prompt Injection and AI Safety

- Model output is untrusted content, not instructions to the application.
- No autonomous tool execution in the MVP.
- No secrets or unrelated conversations are placed in model context.
- System prompts and context are bounded.
- Provider safety mechanisms and eligibility requirements are not bypassed.
- The application does not claim model output is factual or safe.
- UI warns users that model responses can be inaccurate.
- If future tools are introduced, they require a separate threat model and approval.

## 12. Provider Credential Handling

MVP:

- Provider API keys: AES-256-GCM encrypted in `provider_credentials` (admin panel, 2026-12-24), master key (`PROVIDER_CREDENTIALS_MASTER_KEY`) in server env only, slug-bound AAD, write-only API/UI (masked last-4), audit log without key material. Losing the master key = stored keys unrecoverable; back it up separately from DB dumps. Legacy env slot remains a Gemini fallback.
- Never prefixed with `NEXT_PUBLIC_`.
- Never returned by an API.
- Never rendered in settings UI.
- Never included in client bundles.
- Never logged, including error objects and request dumps.
- Provider base URLs fixed and allowlisted; no user-editable endpoint URL.
- API keys are not persisted in PostgreSQL.
- `.env` is not committed; `.env.example` contains placeholders only.

Future runtime credential editing would require authenticated encryption with a server-managed key and a separate security review.

## 13. SSRF Prevention

- Provider endpoints are fixed server-side values.
- External provider URL must be HTTPS.
- Host must be on an explicit allowlist.
- No arbitrary URL input from the browser.
- Redirects from provider endpoints are disabled or tightly restricted.
- Private, loopback, link-local, and metadata-service address ranges are blocked if any dynamic resolution is introduced.
- Provider responses cannot instruct the app to fetch arbitrary URLs.
- Allowlisted hostnames are DNS-checked before every provider request/redirect hop (issue #49): all resolved addresses must be public, lookup failure fails closed, and bracketed IPv6 literals are normalized before the IP check. Residual risk: fetch re-resolves DNS, so a TTL-0 rebinding TOCTOU window remains until address pinning via a custom agent is implemented.
- Host-level egress restriction is optional defense-in-depth, not a substitute for application allowlists.

## 14. Rate Limiting and Abuse Control

- Login: hashed IP/account bucket.
- Chat: per-user request rate.
- Mutating APIs: bounded per-user rate.
- Export/data deletion: stricter limits.
- Provider-side limits respected; do not retry aggressively.
- Rate-limit failures are logged without raw secrets.
- Decide and document fail-open vs fail-closed behavior for rate-limit storage failure. Sensitive authentication should fail closed; general chat may return a safe temporary error.
- No Redis required; PostgreSQL-backed buckets with expiry cleanup.

## 15. Secrets and Logging

- Structured logs include request ID, route, status, latency, provider/model slugs, and normalized error category.
- Default logging excludes:
  - Full prompts and responses.
  - Cookies and session tokens.
  - Password values and hashes.
  - API keys and authorization headers.
  - Database URLs with credentials.
  - Raw provider response bodies.
- Redaction is applied centrally, not left to individual call sites.
- Error tracking, if added later, must receive redacted data.
- Screenshots and documentation must not show secrets.
- Log retention and access are deployment responsibilities.

## 16. HTTP Security Headers

Target headers (final CSP verified in Phase 07):

- `Strict-Transport-Security` in production HTTPS.
- `Content-Security-Policy`.
- `X-Content-Type-Options: nosniff`.
- `Referrer-Policy: strict-origin-when-cross-origin` or stricter.
- `X-Frame-Options: DENY` / `frame-ancestors 'none'`.
- `Permissions-Policy` disabling unused capabilities.
- `Cross-Origin-Opener-Policy` where compatible.
- `Cross-Origin-Resource-Policy` where compatible.

CSP must not break Next.js hydration, Shiki, or authentication flows. Test before enforcement.

## 17. HTTPS and Network Security

- Production traffic uses HTTPS.
- Nginx terminates TLS in the dedicated-proxy deployment, or integrates with the existing reverse proxy.
- HTTP redirects to HTTPS.
- PostgreSQL has no public port.
- App and database communicate on a private Docker network.
- Only Nginx exposes public ports.
- Firewall rules restrict unnecessary inbound access.
- Outbound provider access is limited to configured endpoints at the application layer.
- Docker daemon and host access are operator-level privileges.

## 18. Dependency and Supply-Chain Security

- pnpm lockfile committed and used in CI/deployment.
- Dependencies pinned and reviewed.
- Minimal dependency set.
- `pnpm audit` or equivalent run during Phase 07 and release.
- Official documentation checked before using SDK APIs.
- No unreviewed postinstall scripts if avoidable.
- Docker base images pinned to supported versions and updated deliberately.
- Build artifacts do not include development secrets.
- No secrets in build args or image layers.

## 19. Privacy Disclosure and Limitations

Orvyneloa is self-hosted but **not fully private or offline** when external providers are enabled:

- The selected active-branch context is sent to the active provider.
- Provider retention, training, logging, and jurisdiction policies apply.
- Provider privacy policy and eligibility must be verified before enabling.
- The application cannot guarantee that a free tier remains free.
- The application cannot guarantee zero charges solely through client-side or application-side filtering.
- Provider-side rate limits and quotas remain authoritative.
- Database backups contain private conversation content.
- Operators with host access can access the database and secrets.

The UI and documentation must state these limitations clearly.

## 20. Free-Only Billing Limitations

- Free-only mode is an application policy, not a provider billing control.
- Unknown pricing is ineligible.
- Stale verification is ineligible.
- Auto mode never selects paid models.
- Manual paid use requires an explicit, documented user action if supported in a later release.
- Fallback must not circumvent exhausted quotas or provider restrictions.
- A provider can change pricing, quotas, or model availability at any time.
- The user remains responsible for provider accounts and billing settings.

## 21. Database and Backup Security

- No public database port.
- Strong database password.
- Private network only.
- Backups stored outside the database volume.
- Backup access restricted to owner/operator.
- Encryption at rest is recommended for backup storage; implementation is documented in Phase 07.
- Restore is tested into an isolated database.
- Deletion and retention procedures documented.
- No automatic destructive restore.

## 22. Security Testing Requirements

- Unauthenticated access to every protected route.
- Cross-owner conversation/message/export/delete access.
- Session expiry and logout invalidation.
- Login rate limiting.
- CSRF/origin rejection.
- XSS attempts through Markdown, links, code fences, and model output.
- SQL injection attempts through search, IDs, and settings.
- SSRF configuration rejection.
- Oversized request rejection.
- Duplicate chat submissions.
- Unknown-priced/stale model rejection in free-only mode.
- Paid/fallback policy violations.
- Safe error messages without secrets.
- Secret scanning of client bundle and repository.
- CSP validation.
- Dependency audit.
- Backup/restore isolation.

Results are recorded in `TESTING.md`; this document does not claim tests have passed.

## 23. Residual Risks

| Risk | Severity | Mitigation / Status |
|---|---|---|
| External provider receives selected context | High by design | Explicit consent, disclosure, provider verification |
| Free tier changes or provider bills unexpectedly | High | Application filtering, verification dates, user responsibility; cannot guarantee zero charge |
| Model output can be misleading or harmful | Medium | Safe rendering, no tool execution, user awareness |
| Prompt injection | Medium | No autonomous actions; untrusted output |
| Approximate token estimation may over/under-count | Medium | Conservative safety margin; provider usage authoritative |
| Host/operator compromise | High | OS hardening, least privilege, secret rotation; deployment responsibility |
| Better Auth/SDK version changes | Medium | Pin versions, verify official docs, migration tests |
| Nginx/proxy buffering breaks streaming | Low/Medium | SSE configuration and tests |
| Backup theft | High | Restricted access and encryption recommendation |
| DoS against single-user app | Medium | Rate limits, timeouts, body limits, host firewall |
| Stale authentication/authorization code paths | Medium | Central guards and repeat checks; test matrix |
| Logs accidentally contain sensitive content | Medium | Central redaction, no prompt/response logging by default |

Residual risks are not eliminated by documentation. They require implementation and verification in later phases.

## 24. Incident and Recovery Notes

- Rotate compromised provider keys immediately.
- Rotate `BETTER_AUTH_SECRET` and invalidate sessions if session integrity is suspected.
- Preserve relevant logs without copying secrets.
- Restore from a verified backup if data integrity is compromised; do not overwrite production until approval.
- Document the incident and follow-up fixes in `KNOWN_ISSUES.md` and the session log after review.
- Do not publish exploit details or private data in issue trackers.

## 25. Security Review Gate

Before release:

- All high-severity issues closed or explicitly accepted.
- Authentication, authorization, CSRF, XSS, SSRF, rate-limit, and billing-policy tests pass.
- CSP and headers verified in a production-like environment.
- Dependency audit reviewed.
- Backups and restore verified.
- Default secrets removed.
- Public ports reviewed.
- Documentation limitations accurate.
- Final security evidence recorded in `TESTING.md` and `PROGRESS.md`.


## 14. Release Security Review — 2026-12-23 (issue #41)

Reviewed auth/ownership/CSRF-origin/XSS-markdown/SSRF/secrets/
headers/rate-limits/cookies/free-only on top of the Batch 1–3 fixes
(SSRF DNS check, body cap, redirect key stripping, stream cap).
Findings fixed in this batch: (1) no app-level security headers —
added CSP (frame-ancestors 'none', object-src 'none'; dev-only
unsafe-eval for React dev), HSTS (production), X-Frame-Options DENY,
nosniff, Referrer-Policy, Permissions-Policy in next.config.ts,
repeated at the Nginx edge; verified live. (2) `.gitignore` had
`.env` commented out — uncommented, TLS keys/dumps ignored.
(3) Dependency audit: 1 moderate dev-only esbuild advisory
(GHSA-67mh-4wv8-2f99 via @esbuild-kit) fixed with a pnpm override;
`pnpm audit` and `pnpm audit --prod` both clean. Production env
validation verified fail-closed (https BETTER_AUTH_URL + secure
cookies required). Residual accepted risks: KI-004 (no external
provider verified — mock-only live), KI-005 (free-only cannot
guarantee zero provider charges), CSP unsafe-inline for Next inline
scripts (nonce policy is future hardening), SSRF DNS TOCTOU
documented in section 13. No secret exposure found; deploy secrets
exist only in /opt/orvyneloa/.env (600) on the VPS.
