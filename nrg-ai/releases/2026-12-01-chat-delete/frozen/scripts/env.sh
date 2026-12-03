#!/bin/zsh
# Shared loader for NRGTech Cloudflare credentials. Never prints secret values.
CRED_FILE="${NRGTECH_CRED_FILE:-$HOME/.config/nrgtech/credentials.env}"
if [[ ! -f "$CRED_FILE" ]]; then
  echo "ERROR: credentials file not found at $CRED_FILE" >&2; exit 1
fi
perms=$(stat -f "%Lp" "$CRED_FILE")
if [[ "$perms" != "600" ]]; then
  echo "WARNING: $CRED_FILE has permissions $perms; run: chmod 600 \"$CRED_FILE\"" >&2
fi
set -a; source "$CRED_FILE"; set +a
: "${CF_API_TOKEN:?CF_API_TOKEN missing in $CRED_FILE}"
: "${CF_ACCOUNT_ID:?CF_ACCOUNT_ID missing in $CRED_FILE}"
SCRIPT_NAME="${SCRIPT_NAME:-nrgtech-site}"
CF_API="https://api.cloudflare.com/client/v4"
cf() { curl -sS -H "Authorization: Bearer $CF_API_TOKEN" "$@"; }
