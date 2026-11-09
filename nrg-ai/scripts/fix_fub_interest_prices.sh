#!/bin/zsh
# One-off cleanup (brief B, 2026-11-09), owner-run: FUB "price" on sphere / past-client / seller / landlord contacts is the price of a
# listing they viewed (kvCore), not a budget. The import rule now files it as an "Interested around $X (from FUB)" detail; this moves the
# budgets already imported the old way the same way. Usage: fix_fub_interest_prices.sh [user_id]   (default 3 = Narges)
set -e; source "$(dirname "$0")/env.sh"
UID_="${1:-3}"; DB="2be650e1-6b61-49ee-9d11-9e2fe4a8e3a7"
q() { cf -X POST "$CF_API/accounts/$CF_ACCOUNT_ID/d1/database/$DB/query" -H "content-type: application/json" --data "{\"sql\":$(python3 -c 'import json,sys;print(json.dumps(sys.argv[1]))' "$1")}" | python3 -c 'import sys,json;d=json.load(sys.stdin);r=d["result"][0] if d.get("success") else {};print(json.dumps(r.get("results")), "| changes:", (r.get("meta") or {}).get("changes")) if d.get("success") else print("ERROR", d.get("errors"))'; }
WHERE="user_id = $UID_ AND source = 'fub' AND budget IS NOT NULL AND budget NOT LIKE '%/mo' AND kind IN ('sphere','past client','seller','landlord')"
echo "affected contacts:"; q "SELECT name, kind, budget FROM ag_clients WHERE $WHERE ORDER BY name"
echo "moving budget -> details:"; q "UPDATE ag_clients SET details = CASE WHEN details IS NULL OR details = '' THEN 'Interested around ' || budget || ' (from FUB)' ELSE details || char(10) || 'Interested around ' || budget || ' (from FUB)' END WHERE $WHERE AND (details IS NULL OR details NOT LIKE '%Interested around%')"
echo "clearing budget:"; q "UPDATE ag_clients SET budget = NULL WHERE $WHERE"
echo "after:"; q "SELECT COUNT(*) AS still_with_budget FROM ag_clients WHERE $WHERE"
