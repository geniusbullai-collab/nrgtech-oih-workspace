#!/bin/zsh
# One-off cleanup (2026-11-04): clears budgets that came from FUB "price" values under $50,000 (rents, not home budgets)
# on imported clients. The import rule itself was fixed the same day. Usage: fix_fub_budgets.sh [user_id]
set -e; source "$(dirname "$0")/env.sh"
UID_="${1:-3}"; DB="2be650e1-6b61-49ee-9d11-9e2fe4a8e3a7"
q() { cf -X POST "$CF_API/accounts/$CF_ACCOUNT_ID/d1/database/$DB/query" -H "content-type: application/json" --data "{\"sql\":$(python3 -c 'import json,sys;print(json.dumps(sys.argv[1]))' "$1")}" | python3 -c 'import sys,json;d=json.load(sys.stdin);r=d["result"][0] if d.get("success") else {};print(json.dumps(r.get("results")), "| changes:", (r.get("meta") or {}).get("changes")) if d.get("success") else print("ERROR", d.get("errors"))'; }
echo "before:"; q "SELECT COUNT(*) AS small_budgets FROM ag_clients WHERE user_id = $UID_ AND source = 'fub' AND budget IS NOT NULL AND budget NOT LIKE '%/mo' AND CAST(replace(replace(budget,'\$',''),',','') AS INTEGER) < 50000"
echo "clearing:"; q "UPDATE ag_clients SET budget = NULL, updated_at = updated_at WHERE user_id = $UID_ AND source = 'fub' AND budget IS NOT NULL AND budget NOT LIKE '%/mo' AND CAST(replace(replace(budget,'\$',''),',','') AS INTEGER) < 50000"
echo "after:"; q "SELECT COUNT(*) AS small_budgets, (SELECT COUNT(*) FROM ag_clients WHERE user_id = $UID_ AND source = 'fub' AND budget IS NOT NULL) AS budgets_left FROM ag_clients WHERE user_id = $UID_ AND source = 'fub' AND budget IS NOT NULL AND budget NOT LIKE '%/mo' AND CAST(replace(replace(budget,'\$',''),',','') AS INTEGER) < 50000"
