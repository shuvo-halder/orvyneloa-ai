# Orvyneloa production image (issue #43, MN-P07-004).
#
# Multi-stage: deps -> builder -> runner (standalone, non-root).
# A separate `migrator` stage carries drizzle-kit + migrations for
# the controlled one-shot migration command (never auto-run on app
# start; see docker-compose.prod.yml profile "migrate").
#
# No secrets are baked into any layer: configuration arrives at
# runtime via env_file. Build needs no DATABASE_URL/secrets.
#
#   docker build -t orvyneloa:0.1.0-alpha .
#   docker build --target migrator -t orvyneloa-migrator:0.1.0-alpha .

FROM node:24-alpine AS base
RUN corepack enable && corepack prepare pnpm@12.28.0 --activate
WORKDIR /app

# --- dependencies (cached unless manifests/lockfile change) --------
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

# --- build ---------------------------------------------------------
FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm build

# --- migrator (one-shot: db:migrate + admin:provision) -------------
FROM base AS migrator
COPY --from=deps /app/node_modules ./node_modules
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml drizzle.config.ts ./
COPY drizzle ./drizzle
COPY scripts ./scripts
COPY src ./src
COPY tsconfig.json ./
USER node
# Overridden by compose; default is a no-op reminder.
CMD ["sh", "-c", "echo 'run: pnpm db:migrate (see docs/DEPLOYMENT.md)'"]

# --- runtime -------------------------------------------------------
FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
RUN addgroup -S -g 1001 nodejs && adduser -S -u 1001 -G nodejs nextjs
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
# One-shot ops without devDependencies (node scripts/migrate.mjs,
# node scripts/provision-admin.mjs) — pg/better-auth/drizzle-orm are
# traced into the standalone bundle.
COPY --chown=nextjs:nodejs drizzle ./drizzle
COPY --chown=nextjs:nodejs scripts/migrate.mjs scripts/provision-admin.mjs ./scripts/
USER nextjs
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:3000/api/health || exit 1
CMD ["node", "server.js"]
