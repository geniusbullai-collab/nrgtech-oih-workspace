#!/bin/zsh
# Uploads one public demo file into the nrgtech-site FILES bucket through the Worker's admin-gated route
# (POST /api/admin/demo-asset, see src/a2_team_demo.js). Served back at /assets/<name> or, for demo/nrg-agent-team-demo.mp4,
# at /nrg-agent/team-demo/video.mp4. The admin session comes from credentials.env via env.sh and is never printed.
# Usage: zsh nrg-ai/scripts/upload_demo_assets.sh <local file> <assets/name | demo/name> <content-type> [https://nrgtech.ca]
set -e; source "$(dirname "$0")/env.sh"
: "${NRGTECH_JOURNEY_ADMIN_SESSION:?NRGTECH_JOURNEY_ADMIN_SESSION missing in credentials.env}"
FILE="$1"; KEY="$2"; TYPE="$3"; BASE="${4:-https://nrgtech.ca}"
[[ -f "$FILE" ]] || { echo "no file $FILE"; exit 1 }
[[ -n "$KEY" && -n "$TYPE" ]] || { echo "usage: upload_demo_assets.sh <file> <assets/name|demo/name> <content-type>"; exit 1 }
echo "uploading $(stat -f%z "$FILE") bytes as $KEY ($TYPE)"
curl -sS --max-time 600 -X POST "$BASE/api/admin/demo-asset?key=$KEY" \
  -H "Cookie: nrg_admin_session=$NRGTECH_JOURNEY_ADMIN_SESSION" -H "x-demo-upload: 1" -H "Content-Type: $TYPE" \
  -A "nrg-demo-upload" --data-binary "@$FILE" -w "\nHTTP %{http_code}\n"
