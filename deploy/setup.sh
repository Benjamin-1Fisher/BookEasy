#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
umask 077
if [ ! -f business.json ]; then
  cp deploy/business.example.json business.json
  echo "Edit business.json and run this command again."
  exit 1
fi
if grep -q '0500000000\|סטודיו לדוגמה\|החליפו בכתובת' business.json; then
  echo "Replace the sample business details in business.json."
  exit 1
fi
if [ ! -f .env ]; then
  host=${1:?Pass the booking hostname}
  case "$host" in *[!a-z0-9.-]*) exit 1 ;; esac
  printf 'SITE_HOST=%s\nOWNER_PASSWORD=%s\nCLIENT_DEPLOYMENT_ID=%s\n' "$host" "$(openssl rand -hex 24)" "$(openssl rand -hex 16)" > .env
fi
test "$(sed -n 's/^OWNER_PASSWORD=//p' .env | wc -c)" -ge 25
if ! grep -Eq '^CLIENT_DEPLOYMENT_ID=[a-f0-9]{32}$' .env || [ "$(grep -c '^CLIENT_DEPLOYMENT_ID=' .env)" -ne 1 ]; then
  echo "Missing or invalid CLIENT_DEPLOYMENT_ID; do not assign a new identity to an existing database. See deploy/README.md."
  exit 1
fi
chmod 644 business.json
docker compose up --build -d --wait
site=$(sed -n 's/^SITE_HOST=//p' .env)
curl -fsSL --retry 8 --retry-all-errors --retry-delay 5 "https://$site/" >/dev/null
test "$(curl -s -o /dev/null -w '%{http_code}' "https://$site/dashboard")" = 401
printf 'Booking https://%s/\nOwner https://%s/dashboard (owner, password in .env)\n' "$site" "$site"
