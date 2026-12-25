#!/usr/bin/env bash
set -euo pipefail

# Automated SchoolIQ PostgreSQL backup script
# Usage: ./scripts/backup-db.sh
# Cron (daily 02:30 AM IST): 30 2 * * * /Users/krishna/Desktop/SchoolIQ/schooliq-backend/scripts/backup-db.sh

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
BACKUP_DIR="$BACKEND_DIR/backups"
KEEP_DAYS=14

if [[ -f "$BACKEND_DIR/.env" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "$BACKEND_DIR/.env"
  set +a
fi

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "ERROR: DATABASE_URL is not set." >&2
  exit 1
fi

if ! command -v pg_dump >/dev/null 2>&1; then
  echo "ERROR: pg_dump is not installed. Install PostgreSQL client tools first." >&2
  exit 1
fi

mkdir -p "$BACKUP_DIR"
STAMP="$(date +%Y%m%d_%H%M%S)"
OUT_FILE="$BACKUP_DIR/schooliq_${STAMP}.sql.gz"

echo "Starting backup -> $OUT_FILE"
pg_dump "$DATABASE_URL" --no-owner --no-privileges | gzip > "$OUT_FILE"
find "$BACKUP_DIR" -name "schooliq_*.sql.gz" -type f -mtime +"$KEEP_DAYS" -delete
echo "Backup complete: $(du -h "$OUT_FILE" | cut -f1)"
