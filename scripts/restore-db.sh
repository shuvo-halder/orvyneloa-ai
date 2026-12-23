#!/usr/bin/env sh
# Orvyneloa database restore (issue #45, MN-P07-007).
#
# Usage:
#   scripts/restore-db.sh <backup.dump> --target <postgres-url>
#
# Restores into an ISOLATED target database (create it first, e.g.
# createdb orvyneloa_restore_test). Refuses to restore over the
# database in $DATABASE_URL unless --allow-same-target is given
# explicitly (production restore requires owner approval; stop app
# writes first — see docs/DEPLOYMENT.md §12).
set -eu

FILE="${1:-}"
TARGET=""
ALLOW_SAME=0
shift || true
while [ $# -gt 0 ]; do
  case "$1" in
    --target) TARGET="${2:-}"; shift 2 ;;
    --allow-same-target) ALLOW_SAME=1; shift ;;
    *) echo "unknown argument: $1" >&2; exit 2 ;;
  esac
done

[ -n "$FILE" ] && [ -f "$FILE" ] || { echo "usage: $0 <backup.dump> --target <postgres-url>" >&2; exit 2; }
[ -n "$TARGET" ] || { echo "--target <postgres-url> is required" >&2; exit 2; }
command -v pg_restore >/dev/null || { echo "pg_restore not found" >&2; exit 1; }

if [ "$ALLOW_SAME" -ne 1 ] && [ -n "${DATABASE_URL:-}" ] && [ "$TARGET" = "$DATABASE_URL" ]; then
  echo "refusing to restore over DATABASE_URL (production?) — use an isolated target or --allow-same-target with owner approval" >&2
  exit 1
fi

# Integrity check first; a corrupt dump must not half-restore.
pg_restore --list "$FILE" >/dev/null

# PGDATABASE accepts a full connection string; keeps password
# out of argv/ps (security review 2026-12-23).
PGDATABASE="$TARGET" pg_restore --clean --if-exists --no-owner --no-privileges "$FILE"
echo "restore complete into target database"
