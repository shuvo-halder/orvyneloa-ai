# Orvyneloa — Deployment Guide

- Status: Phase 00 target design; not yet implemented or deployed
- Last updated: 2026-12-09
- Related: `ARCHITECTURE.md`, `SECURITY.md`, `TESTING.md`, `.env.example`

> No production deployment has been performed. Commands and configurations described here are planned and must be implemented and verified in Phase 07. Do not modify a live VPS or existing production service without explicit approval.

## 1. Deployment Target

- Linux VPS.
- Docker Engine and Docker Compose.
- Approximately 2–4 GB RAM planning assumption without local inference; verify in Phase 07.
- Services:
  - `orvyneloa-app`
  - `orvyneloa-db`
  - `orvyneloa-nginx` when a dedicated reverse proxy is required.
- PostgreSQL persistent volume.
- Private Docker network.
- HTTPS at the edge.
- No public PostgreSQL port.
- No Redis, Kubernetes, or local model runtime.

## 2. Local Development Prerequisites

- Node.js LTS with Corepack.
- pnpm activated through Corepack.
- PostgreSQL 16+ or Docker Compose PostgreSQL.
- Docker Engine/Desktop and Compose.
- Git, if version control is authorized.
- A local `.env` copied from `.env.example`.

Current local environment at Phase 00:

- Node `v24.11.1`.
- Corepack `0.34.2`.
- pnpm not activated.
- Docker/Compose not installed.
- `psql` not installed.
- Not a Git repository.

These must be resolved before the corresponding Phase 01 checks.

## 3. Environment Configuration

1. Copy `.env.example` to `.env`.
2. Generate a strong `BETTER_AUTH_SECRET`.
3. Set a strong PostgreSQL password.
4. Set `APP_URL` and `BETTER_AUTH_URL`.
5. Set `TRUSTED_ORIGINS` to the exact production origin.
6. Set `SESSION_COOKIE_SECURE=true` in production.
7. Keep `FREE_ONLY_DEFAULT=true` unless explicitly changed.
8. Keep external providers disabled until verified.
9. Never commit `.env`.
10. Remove/rotate provisioning credentials after creating the administrator.

Production must fail validation if required secrets are missing, placeholder values remain, or insecure production settings are detected.

## 4. Planned Local Workflow

After Phase 01:

```bash
corepack enable
corepack prepare pnpm@<pinned-version> --activate
pnpm install
cp .env.example .env
pnpm db:generate
pnpm db:migrate
pnpm dev
```

After Phase 02, provision the administrator with the dedicated script. Do not enable public signup.

Verification commands:

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm test:e2e
pnpm build
docker compose config
```

These commands are not available at Phase 00.

## 5. Docker Compose Target

Planned services:

### `orvyneloa-app`

- Multi-stage production image.
- Next.js standalone output where supported.
- Non-root runtime user.
- Read-only filesystem where practical; writable temp only.
- Environment from `.env`/secrets.
- Depends on database health.
- Internal private network.
- No public port when Nginx fronts it.
- Health check calling `/api/health`.
- Restart policy `unless-stopped`.
- Log rotation with size and file limits.
- Resource limits to be verified.
- Migrations not run automatically on every start; use a controlled one-shot command.

### `orvyneloa-db`

- PostgreSQL supported stable major version, pinned image.
- Named persistent volume.
- No published ports.
- Private network only.
- Strong credentials.
- Health check with `pg_isready`.
- Restart policy `unless-stopped`.
- Log rotation.
- Conservative memory settings for small VPS.
- Backup access through `docker compose exec` or controlled scripts.

### `orvyneloa-nginx`

- Public ports 80/443 when used as the edge.
- HTTPS certificates.
- Reverse proxy to `orvyneloa-app`.
- SSE settings:
  - `proxy_buffering off`.
  - Appropriate read timeout.
  - No compression that breaks streaming.
  - HTTP/1.1 where required by SSE behavior.
- Request body size limit.
- Security headers.
- Access/error logs with rotation.
- Depends on app.
- Not required if the VPS already has a compatible reverse proxy; document integration instead.

## 6. Docker Networks

- `edge` network: Nginx and application only if needed.
- `internal` network: application and database; database is not attached to the edge network.
- PostgreSQL must not publish host ports.
- App should not be directly exposed when Nginx is used.
- Network names and service names are stable in Compose.

## 7. Database Migrations

Production procedure:

1. Take/verify a recent backup.
2. Build/deploy the new application image.
3. Run the migration command once against the target database.
4. Verify migration exit status and logs.
5. Start/roll the application.
6. Verify health and a smoke test.

Rules:

- Never use `drizzle-kit push` in production.
- Never auto-drop data.
- Use expand/contract for breaking changes.
- Migrations are forward-only in production.
- Image rollback must remain compatible with the migrated schema.
- A destructive migration requires explicit approval and a tested restore plan.

Migration command will be documented exactly after Phase 01/02 implementation.

## 8. HTTPS

Dedicated-proxy path:

- DNS points to the VPS.
- Nginx serves TLS.
- Certificates managed by a documented ACME flow (for example Certbot) or existing certificate automation.
- HTTP redirects to HTTPS.
- HSTS enabled after HTTPS is verified.
- Secure cookies enabled.
- Renewal tested.

Existing-proxy path:

- Integrate with the current reverse proxy.
- Do not stop or reconfigure unrelated services.
- Forward the correct host/protocol headers.
- Ensure SSE buffering is disabled for `/api/chat`.
- Ensure request body limits are compatible.
- Document the exact upstream address and network path.
- Do not expose PostgreSQL or the app directly to the public internet.

## 9. Nginx SSE Requirements

Streaming will fail or appear delayed if buffered. Required behavior:

```nginx
location /api/chat {
    proxy_pass http://orvyneloa-app:3000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_buffering off;
    proxy_cache off;
    proxy_read_timeout 300s;
    add_header X-Accel-Buffering no;
}
```

Final configuration will be implemented and tested in Phase 07. Exact timeout values may change based on provider limits.

## 10. Health Checks

- `/api/health` checks database connectivity with a short timeout.
- Docker health check uses a lightweight Node fetch or supported tool.
- Nginx should not route to an unhealthy app.
- Health response exposes no secrets.
- Startup should fail safely if required configuration is invalid.

## 11. Backups

Plan:

- `pg_dump` custom format from `orvyneloa-db`.
- Store outside the database volume.
- Restrict access; optionally encrypt at rest.
- Retention default 14 days, configurable.
- Record backup success/failure.
- Verify dump readability.
- Do not back up provider secrets into the database dump (they are env-only).
- `.env` backup is separate and protected.

Planned script interface:

```bash
scripts/backup-db.sh
scripts/restore-db.sh <backup-file> --target <database>
```

Final scripts and commands are Phase 07 deliverables.

## 12. Restore

Procedure:

1. Create/choose an isolated target database.
2. Stop writes to the affected application if restoring in place.
3. Verify the backup file integrity.
4. Restore with `pg_restore`.
5. Run schema/version verification.
6. Start the application.
7. Verify login, conversation load, and a mock chat.
8. Record results.
9. Do not restore to production without explicit approval.

Restore into a temporary database must be tested before release.

## 13. Rollback

Application rollback:

- Keep versioned application images.
- Deploy the previous image if health checks fail.
- Ensure the previous image is compatible with the current schema.
- Never roll back the database automatically.

Database rollback:

- Restore from a verified backup only with approval.
- Prefer forward fixes and expand/contract migrations over destructive rollback.
- Document the data-loss window.

## 14. Resource Planning

Planning baseline:

- Total VPS RAM: 2–4 GB.
- App: target under approximately 512 MB steady state; measure.
- PostgreSQL: conservative shared buffers and connections; measure.
- Nginx: small footprint.
- No local inference or model weights.
- Log rotation and bounded connections.
- Alerting is optional for MVP; health checks and operator monitoring are required.

These are estimates, not verified measurements.

## 15. Secrets Management

- `.env` permissions restricted to owner/operator.
- Never commit `.env`.
- Do not bake secrets into Docker images.
- Do not pass secrets in public build args.
- Provider keys and auth secrets are server-side only.
- Rotate credentials after suspected exposure.
- Remove one-time administrator password from environment after provisioning.

## 16. Logging and Monitoring

- Container logs with rotation.
- Application structured logs with request IDs.
- No full prompts, responses, secrets, or cookies by default.
- Health endpoint monitored.
- Disk usage monitored for PostgreSQL volume and backups.
- Certificate expiry monitored.
- Provider error categories tracked through usage logs.
- No fake uptime or usage claims.

## 17. Troubleshooting

### Application fails to start

- Validate environment variables.
- Check database connectivity.
- Check migration status.
- Inspect non-sensitive logs.

### Database healthy but app cannot connect

- Check `DATABASE_URL` host/port/credentials.
- Confirm both services share the internal network.
- Confirm the database is healthy.

### Streaming appears all at once

- Check Nginx `proxy_buffering off`.
- Check compression/proxy layers.
- Confirm the route returns `text/event-stream`.
- Test directly against the app on the private network.

### Login loop

- Verify `APP_URL`, `BETTER_AUTH_URL`, and `TRUSTED_ORIGINS`.
- Verify secure cookie settings match HTTPS.
- Verify reverse-proxy forwarded headers.

### Migrations fail

- Stop deployment.
- Inspect migration logs.
- Restore from backup only if safe and approved.
- Fix forward; record the issue.

## 18. Deployment Checklist

Before deployment:

- [ ] Phase 07 release checks pass.
- [ ] Secrets configured; placeholders removed.
- [ ] Production HTTPS ready.
- [ ] Database backup verified.
- [ ] Migrations reviewed.
- [ ] No public database port.
- [ ] App non-root.
- [ ] Health checks configured.
- [ ] Log rotation configured.
- [ ] Resource limits considered.
- [ ] Rollback plan documented.
- [ ] User approval obtained.

After deployment:

- [ ] Health check passes.
- [ ] Login works.
- [ ] Mock/eligible provider smoke test passes.
- [ ] Streaming through Nginx works.
- [ ] Persistent conversation survives restart.
- [ ] Backup script runs.
- [ ] Logs contain no secrets.
- [ ] Documentation updated with actual results.

## 19. Current Deployment Status

- Not implemented.
- Not deployed.
- Docker unavailable locally at Phase 00.
- No VPS has been inspected or modified.
- No backup or restore has been executed.
- Deployment claims must wait for actual Phase 07 evidence.

## 20. Actual Deployment — 2026-12-23 (ai.omeluvo.online)

Deployed mock-only to the Omeluvo VPS (40.121.6.90, RHEL 9.4,
Docker) coexisting with Omeluvo Zone:

- DNS `ai.omeluvo.online` A -> 40.121.6.90 (already present).
- Disk constraint: `/var` 78% full before deploy, so the app was
  built as a Next.js standalone bundle in the dev VM (65MB) and
  transferred to `/opt/orvyneloa/app`, run in `node:24-alpine`
  with `postgres:16-alpine` (private `orvyneloa-internal` network,
  no published DB/app ports, mem limits 768m/512m, log rotation).
  The repo `Dockerfile` + `docker-compose.prod.yml` remain the
  canonical build path for a host with disk headroom; the runner
  stage copies the same standalone output.
- App joined the existing `omeluvo-zone_proxy` network as
  `orvyneloa-app`; Caddy site block added to
  `/var/opt/omeluvo-zone/deploy/Caddyfile` (backup
  `Caddyfile.bak-20261223`), `flush_interval -1` + no encode on
  `/api/*` for unbuffered SSE. Validated + reloaded; zone stayed 200.
  Warning: an Omeluvo redeploy overwriting that Caddyfile drops the
  ai site — re-add the block if that happens.
- Secrets generated on-box in `/opt/orvyneloa/.env` (chmod 600);
  `ADMIN_*` removed after provisioning. Migrations via
  `node scripts/migrate.mjs`, admin via
  `node scripts/provision-admin.mjs` (no devDependencies needed).
- Verified live: LE cert (expires 2027-03-23), /login 200,
  /api/health ok, admin login, mock SSE chat, restart persistence,
  app ~60MiB RAM, db ~67MiB, /var 81% after deploy.
- Rollback: `cd /opt/orvyneloa && docker compose down` (volume
  `orvyneloa-db-data` persists); restore Caddyfile backup + reload
  to remove the site. DB restore only from verified backup with
  owner approval (scripts/restore-db.sh guards production target).
