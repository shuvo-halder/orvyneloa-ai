#!/usr/bin/env sh
# Orvyneloa database backup (issue #45, MN-P07-007).
#
# Usage:
#   DATABASE_URL=postgres://... scripts/backup-db.sh [backup-dir]
#   scripts/backup-db.sh [backup-dir]        # via docker compose prod db
#
# Writes a pg_dump custom-format file (orvyneloa-<UTC timestamp>.dump)
# outside the database volume, verifies it is readable with
# pg_restore --list, and prunes dumps older than BACKUP_RETENTION_DAYS
# (default 14). Provider secrets are env-only and never in the dump;
# back up .env separately with restricted permissions.
set -eu

BACKUP_DIR="${1:-backups}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"
mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR" 2>/dev/null || true

STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT="$BACKUP_DIR/orvyneloa-$STAMP.dump"
TMP="$OUT.partial"

if [ -n "${DATABASE_URL:-}" ]; then
  command -v pg_dump >/dev/null || { echo "pg_dump not found" >&2; exit 1; }
  # PGDATABASE accepts a full connection string; keeps password
  # out of argv/ps (security review 2026-12-23).
  PGDATABASE="$DATABASE_URL" pg_dump --format=custom --no-owner --no-privileges > "$TMP"
else
  # Production compose path: dump inside the db container, stream out.
  docker compose -f docker-compose.prod.yml exec -T orvyneloa-db \
    sh -c 'pg_dump --format=custom --no-owner --no-privileges -U "$POSTGRES_USER" "$POSTGRES_DB"' > "$TMP"
fi

# Verify readability before publishing the file.
if command -v pg_restore >/dev/null; then
  pg_restore --list "$TMP" >/dev/null
fi
mv "$TMP" "$OUT"
chmod 600 "$OUT" 2>/dev/null || true
echo "backup written: $OUT ($(wc -c < "$OUT") bytes)"

# Retention prune (only our own dump pattern).
find "$BACKUP_DIR" -name 'orvyneloa-*.dump' -mtime +"$RETENTION_DAYS" -delete
