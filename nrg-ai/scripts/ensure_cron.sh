#!/bin/zsh
# Makes sure the nrgtech-site Worker has its cron trigger (every 5 minutes, for NRG Agent reminders and the morning brief).
# Idempotent: reads the schedules, adds the trigger only when missing. Called by deploy_worker.sh after every upload.
set -e; source "$(dirname "$0")/env.sh"
CRON="*/5 * * * *"
HAVE=$(cf "$CF_API/accounts/$CF_ACCOUNT_ID/workers/scripts/$SCRIPT_NAME/schedules" | python3 -c 'import sys,json;d=json.load(sys.stdin);print("|".join(s.get("cron","") for s in (d.get("result") or {}).get("schedules",[])) if d.get("success") else "ERROR "+json.dumps(d.get("errors")))')
if [[ "$HAVE" == ERROR* ]]; then echo "cron: could not read schedules: $HAVE"; exit 1; fi
if [[ "$HAVE" == *"$CRON"* ]]; then echo "cron trigger present: $HAVE"; exit 0; fi
cf -X PUT "$CF_API/accounts/$CF_ACCOUNT_ID/workers/scripts/$SCRIPT_NAME/schedules" -H "content-type: application/json" --data "[{\"cron\":\"$CRON\"}]" | python3 -c 'import sys,json;d=json.load(sys.stdin);print("cron trigger set:",d.get("success"),[s.get("cron") for s in (d.get("result") or {}).get("schedules",[])],"errors:",d.get("errors"));sys.exit(0 if d.get("success") else 1)'
