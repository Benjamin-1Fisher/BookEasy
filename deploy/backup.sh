#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
umask 077
mkdir -p backups
file="backups/client-$(date -u +%Y%m%dT%H%M%SZ).sqlite"
docker compose exec -T app node backup.mjs > "$file.tmp"
test -s "$file.tmp"
mv "$file.tmp" "$file"
find backups -name 'client-*.sqlite' -type f -mtime +14 -delete
