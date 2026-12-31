#!/usr/bin/env bash
#
# backup.sh — timestamped backup of a directory with rotation
# Usage: ./backup.sh <source_dir> [dest_dir] [keep_count]
# Example: ./backup.sh ~/projects ~/backups 7
#
# Creates: <dest_dir>/<source_name>-YYYYMMDD-HHMMSS.tar.gz
# Keeps only the newest <keep_count> backups (default: 5).

set -euo pipefail

SRC="${1:-}"
DEST="${2:-$HOME/backups}"
KEEP="${3:-5}"

if [[ -z "$SRC" ]]; then
    echo "Usage: $0 <source_dir> [dest_dir] [keep_count]" >&2
    exit 1
fi

if [[ ! -d "$SRC" ]]; then
    echo "Error: source directory not found: $SRC" >&2
    exit 1
fi

mkdir -p "$DEST"

NAME="$(basename "$SRC")"
STAMP="$(date +%Y%m%d-%H%M%S)"
ARCHIVE="$DEST/${NAME}-${STAMP}.tar.gz"

echo "Backing up $SRC -> $ARCHIVE"
tar -czf "$ARCHIVE" -C "$(dirname "$SRC")" "$NAME"
echo "Backup complete: $ARCHIVE"

# Rotation: delete oldest backups beyond KEEP
echo "Rotating backups (keeping newest $KEEP)..."
# shellcheck disable=SC2046
ls -1t "$DEST"/"${NAME}"-*.tar.gz 2>/dev/null | tail -n +"$((KEEP + 1))" | while read -r old; do
    echo "Removing old backup: $old"
    rm -f "$old"
done

echo "Done. Current backups:"
ls -1t "$DEST"/"${NAME}"-*.tar.gz 2>/dev/null || echo "  (none)"
