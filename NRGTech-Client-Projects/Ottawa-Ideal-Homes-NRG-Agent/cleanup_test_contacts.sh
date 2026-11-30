#!/bin/zsh
# Owner-run cleanup of TEST contacts in Narges's NRG Agent client list (user 3, tenant Ottawa Ideal Homes).
# Default = PREVIEW (read-only). Run with --apply to delete.  Same D1 pattern as nrg-ai/scripts/dedupe_fub_clients.sh.
# Delete the FUB-sourced ones in Follow Up Boss FIRST (links printed below), or the next FUB sync may bring them back.
set -e; source "/Users/roozbeh/NRGTech Website-Code-Claude/nrg-ai/scripts/env.sh"
DB="2be650e1-6b61-49ee-9d11-9e2fe4a8e3a7"; UID_=3
IDS="37,92,93,94,95,100,590,887,1124,20"   # kept on purpose: 102 and 396 (Roozbeh's real FUB records)
q() { cf -X POST "$CF_API/accounts/$CF_ACCOUNT_ID/d1/database/$DB/query" -H "content-type: application/json" --data "{\"sql\":$(python3 -c 'import json,sys;print(json.dumps(sys.argv[1]))' "$1")}" | python3 -c 'import sys,json;d=json.load(sys.stdin);r=d["result"][0] if d.get("success") else {};print(json.dumps(r.get("results"),indent=0), "| changes:", (r.get("meta") or {}).get("changes")) if d.get("success") else print("ERROR", d.get("errors"))'; }
echo "== rows that would be deleted (user $UID_):"
q "SELECT id, name, email, source, fub_id, CASE WHEN fub_id IS NOT NULL THEN 'https://royallepage436.followupboss.com/2/people/view/' || fub_id ELSE '' END AS fub_link FROM ag_clients WHERE user_id = $UID_ AND id IN ($IDS) ORDER BY id"
echo "== linked rows that go with them:"
q "SELECT (SELECT COUNT(*) FROM ag_listing_alerts WHERE client_id IN ($IDS)) AS alerts, (SELECT COUNT(*) FROM ag_tasks WHERE client_id IN ($IDS)) AS tasks, (SELECT COUNT(*) FROM ag_approvals WHERE client_id IN ($IDS)) AS approvals, (SELECT COUNT(*) FROM ag_notes WHERE client_id IN ($IDS)) AS notes"
if [[ "$1" != "--apply" ]]; then echo; echo "PREVIEW ONLY. Delete the FUB ones in Follow Up Boss first, then run:  zsh $0 --apply"; exit 0; fi
echo "== deleting"
q "DELETE FROM ag_listing_alerts WHERE client_id IN ($IDS)"
q "DELETE FROM ag_approvals WHERE client_id IN ($IDS)"
q "DELETE FROM ag_tasks WHERE client_id IN ($IDS)"
q "DELETE FROM ag_notes WHERE client_id IN ($IDS)"
q "DELETE FROM ag_clients WHERE user_id = $UID_ AND id IN ($IDS)"
echo "== after:"; q "SELECT COUNT(*) AS clients FROM ag_clients WHERE user_id = $UID_"
