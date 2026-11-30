#!/bin/zsh
# Owner-run check for the OIH → NRG Agent lead hand-off. Never prints the key.
# 1) asks for the tenant lead key (hidden input), checks its shape (nrgl_ + 32 hex = 37 chars)
# 2) sets it on the OIH Worker with _checks/set_secret.sh (same as before)
# 3) posts ONE test lead straight to app.nrgtech.ca with that key and prints only the HTTP status + answer
#    200 → the key is right; the problem is the OIH Worker's outbound call.  401 → the pasted key is wrong.
set -e
ROOT="/Users/roozbeh/NRGTech Website-Code-Claude"
printf 'Paste the NRG Agent lead key (hidden): '
read -rs KEY; echo
KEY="${KEY//[[:space:]]/}"
if [[ ! "$KEY" =~ ^nrgl_[a-f0-9]{32}$ ]]; then
  LOWER="${KEY:l}"
  if [[ "$LOWER" =~ ^nrgl_[a-f0-9]{32}$ ]]; then
    echo "NOTE: the pasted key contained UPPERCASE letters (the app's keys are lowercase). Using the lowercase form."
    echo "      This alone would make every lead fail with 401 — the copy from the admin page is being uppercased."
    KEY="$LOWER"
  else
    BAD=$(printf '%s' "$KEY" | LC_ALL=C tr -d 'a-f0-9_' | sed 's/nrgl//')
    echo "SHAPE CHECK FAILED: length ${#KEY}; characters outside nrgl_ + hex: [${BAD}]"
    echo "Rotate the key again in nrgtech.ca/admin → Customers → Ottawa Ideal Homes → Website leads, copy it exactly, re-run."
    exit 1
  fi
fi
echo "shape OK (37 chars, lowercase)"
echo "— setting NRG_AGENT_LEAD_KEY on the OIH Worker"
zsh "$ROOT/_checks/set_secret.sh" NRG_AGENT_LEAD_KEY "$KEY"
echo "— waiting 15 s for the secret to propagate"; sleep 15
echo "— posting one test lead to app.nrgtech.ca with the same key"
BODY='{"id":0,"category":"contact","name":"Lead Key Check","email":"perpalate@gmail.com","phone":null,"message":"TEST from lead_key_check.sh — Narges, please Dismiss this one, do not send.","details":null,"source":"lead_key_check","consent":false}'
curl -sS -o /tmp/lead_key_check.json -w 'HTTP %{http_code}\n' -X POST "https://app.nrgtech.ca/api/leads/in" -H "Authorization: Bearer $KEY" -H "content-type: application/json" --data "$BODY"
cat /tmp/lead_key_check.json; echo
echo "— now submit the contact form on ottawaidealhomes.ca once more, then tell the chat: \"key check done\""
