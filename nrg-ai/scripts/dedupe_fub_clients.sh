#!/bin/zsh
# One-off cleanup (2026-11-04): removes duplicate imported FUB clients for a user (keeps the lowest id per fub_id).
# The duplicates came from two overlapping first-import runs before the running lock existed. Usage: dedupe_fub_clients.sh [user_id]
set -e; source "$(dirname "$0")/env.sh"
UID_="${1:-3}"; DB="2be650e1-6b61-49ee-9d11-9e2fe4a8e3a7"
q() { cf -X POST "$CF_API/accounts/$CF_ACCOUNT_ID/d1/database/$DB/query" -H "content-type: application/json" --data "{\"sql\":$(python3 -c 'import json,sys;print(json.dumps(sys.argv[1]))' "$1")}" | python3 -c 'import sys,json;d=json.load(sys.stdin);r=d["result"][0] if d.get("success") else {};print(json.dumps(r.get("results")), "| changes:", (r.get("meta") or {}).get("changes")) if d.get("success") else print("ERROR", d.get("errors"))'; }
echo "before:"; q "SELECT COUNT(*) AS rows_, COUNT(DISTINCT fub_id) AS contacts FROM ag_clients WHERE user_id = $UID_ AND source = 'fub'"
echo "references to duplicates (must be 0):"; q "SELECT (SELECT COUNT(*) FROM ag_tasks WHERE client_id IN (SELECT c.id FROM ag_clients c WHERE c.user_id = $UID_ AND c.fub_id IS NOT NULL AND c.id > (SELECT MIN(id) FROM ag_clients m WHERE m.user_id = $UID_ AND m.fub_id = c.fub_id))) + (SELECT COUNT(*) FROM ag_notes WHERE client_id IN (SELECT c.id FROM ag_clients c WHERE c.user_id = $UID_ AND c.fub_id IS NOT NULL AND c.id > (SELECT MIN(id) FROM ag_clients m WHERE m.user_id = $UID_ AND m.fub_id = c.fub_id))) AS refs"
echo "deleting duplicates:"; q "DELETE FROM ag_clients WHERE user_id = $UID_ AND fub_id IS NOT NULL AND id > (SELECT MIN(id) FROM ag_clients m WHERE m.user_id = $UID_ AND m.fub_id = ag_clients.fub_id)"
echo "after:"; q "SELECT COUNT(*) AS rows_, COUNT(DISTINCT fub_id) AS contacts FROM ag_clients WHERE user_id = $UID_ AND source = 'fub'"
