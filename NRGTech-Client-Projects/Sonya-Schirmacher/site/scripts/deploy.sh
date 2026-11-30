#!/bin/zsh
# Deploys Sonya's site to her own Cloudflare account (free plan). Safe to re-run: it creates the
# database, photo storage and secrets only if they don't exist yet, then deploys and smoke-tests.
#
# Needs ~/.config/nrgtech/clients/sonya.env (chmod 600) with:
#   CLOUDFLARE_ACCOUNT_ID=...     the dedicated account for this project
#   CLOUDFLARE_API_TOKEN=...      token scoped to that account (see ../HOSTING_SETUP.md)
# Generated secrets (admin password, settings key) are appended to that same file, never printed.
set -e
ENV_FILE="$HOME/.config/nrgtech/clients/sonya.env"
WORKER="sonya-site"   # worker, database, photo storage and spam-check names all derive from this
[[ -f "$ENV_FILE" ]] || { echo "Missing $ENV_FILE (see HOSTING_SETUP.md)"; exit 1 }
set -a; source "$ENV_FILE"; set +a
: "${CLOUDFLARE_ACCOUNT_ID:?missing in $ENV_FILE}"; : "${CLOUDFLARE_API_TOKEN:?missing in $ENV_FILE}"
cd "$(dirname "$0")/.."
API="https://api.cloudflare.com/client/v4/accounts/$CLOUDFLARE_ACCOUNT_ID"
cf() { curl -sS -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" -H "content-type: application/json" "$@"; }
jq_py() { python3 -c "import json,sys;d=json.load(sys.stdin);$1"; }

echo "== Account check"
cf "$API" | jq_py "print('   account:', d['result']['name']) if d.get('success') else sys.exit('token cannot read this account: %s' % d.get('errors'))"

echo "== Database (D1)"
D1_ID=$(cf "$API/d1/database?name=$WORKER" | jq_py "r=[x for x in d.get('result',[]) if x['name']=='$WORKER'];print(r[0]['uuid'] if r else '')")
if [[ -z "$D1_ID" ]]; then
  D1_ID=$(cf -X POST "$API/d1/database" -d '{"name":"'"$WORKER"'"}' | jq_py "print(d['result']['uuid']) if d.get('success') else sys.exit('D1 create failed: %s' % d.get('errors'))")
  echo "   created"
fi

echo "== Photo storage (KV)"
KV_ID=$(cf "$API/storage/kv/namespaces?per_page=100" | jq_py "r=[x for x in d.get('result',[]) if x['title']=='$WORKER-media'];print(r[0]['id'] if r else '')")
if [[ -z "$KV_ID" ]]; then
  KV_ID=$(cf -X POST "$API/storage/kv/namespaces" -d '{"title":"'"$WORKER"'-media"}' | jq_py "print(d['result']['id']) if d.get('success') else sys.exit('KV create failed: %s' % d.get('errors'))")
  echo "   created"
fi

echo "== workers.dev address"
SUB=$(cf "$API/workers/subdomain" | jq_py "print((d.get('result') or {}).get('subdomain') or '')")
if [[ -z "$SUB" ]]; then
  SUB="sonyaschirmacher-$(python3 -c 'import secrets;print(secrets.token_hex(2))')"
  cf -X PUT "$API/workers/subdomain" -d "{\"subdomain\":\"$SUB\"}" | jq_py "sys.exit('could not set workers.dev subdomain: %s' % d.get('errors')) if not d.get('success') else None"
fi
PREVIEW="https://$WORKER.$SUB.workers.dev"

echo "== Domain"
# If the domain has been added to this Cloudflare account AND its nameservers point here
# ("active"), the site is connected to it. Otherwise we deploy to the workers.dev address only.
DOMAIN="${DOMAIN:-sonyaschirmacher.com}"
ZONE_JSON=$(curl -sS -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" "https://api.cloudflare.com/client/v4/zones?name=$DOMAIN&account.id=$CLOUDFLARE_ACCOUNT_ID" || echo '{}')
ZONE_ID=$(print -r -- "$ZONE_JSON" | jq_py "r=d.get('result') or [];print(r[0]['id'] if r else '')" 2>/dev/null || true)
ZONE_STATUS=$(print -r -- "$ZONE_JSON" | jq_py "r=d.get('result') or [];print(r[0]['status'] if r else '')" 2>/dev/null || true)
ZONE_NS=$(print -r -- "$ZONE_JSON" | jq_py "r=d.get('result') or [];print(', '.join(r[0].get('name_servers') or []) if r else '')" 2>/dev/null || true)
ON_DOMAIN=0
if [[ -z "$ZONE_ID" ]]; then
  echo "   $DOMAIN is not in this Cloudflare account yet (or the token can't see it). Deploying to the preview address only."
elif [[ "$ZONE_STATUS" != "active" ]]; then
  echo "   $DOMAIN is added but not active yet (status: $ZONE_STATUS). At GoDaddy, set its nameservers to: $ZONE_NS"
  echo "   Deploying to the preview address only. Re-run this script once Cloudflare shows the domain as Active."
else
  echo "   $DOMAIN is active on Cloudflare."; ON_DOMAIN=1
fi
if (( ON_DOMAIN )); then SITE_URL="https://$DOMAIN"; else SITE_URL="$PREVIEW"; fi
SITE_MODE="${SITE_MODE:-review}"   # "review" = online but hidden from search engines; set SITE_MODE=live in the env file at launch

echo "== Spam check (Cloudflare Turnstile)"
# Creates the widget once. Needs "Turnstile: Edit" on the token; if it's missing we carry on
# with the built-in bot trap only and say so.
TS_SITEKEY=""; TS_SECRET=""
TS_JSON=$(cf "$API/challenges/widgets?per_page=50" || echo '{}')
TS_SITEKEY=$(print -r -- "$TS_JSON" | jq_py "r=[x for x in (d.get('result') or []) if x.get('name')=='$WORKER'];print(r[0]['sitekey'] if r else '')" 2>/dev/null || true)
if [[ -z "$TS_SITEKEY" ]]; then
  TS_NEW=$(cf -X POST "$API/challenges/widgets" -d "{\"name\":\"$WORKER\",\"mode\":\"managed\",\"domains\":[\"$WORKER.$SUB.workers.dev\",\"$DOMAIN\",\"www.$DOMAIN\"]}" || echo '{}')
  TS_SITEKEY=$(print -r -- "$TS_NEW" | jq_py "print((d.get('result') or {}).get('sitekey') or '')" 2>/dev/null || true)
  TS_SECRET=$(print -r -- "$TS_NEW" | jq_py "print((d.get('result') or {}).get('secret') or '')" 2>/dev/null || true)
  [[ -n "$TS_SITEKEY" ]] && echo "   widget created" || echo "   SKIPPED: the token can't manage Turnstile (add 'Turnstile: Edit' to it). Forms keep the basic bot trap."
else
  echo "   widget exists"
fi

echo "== Production config"
python3 - "$D1_ID" "$KV_ID" "$SITE_URL" "$TS_SITEKEY" "$SITE_MODE" <<'PY'
import sys,re
d1,kv,site,ts,mode=sys.argv[1:6]
s=open("wrangler.toml").read()
s=s.replace('database_id = "00000000-0000-0000-0000-000000000000"','database_id = "%s"'%d1)
s=s.replace('id = "00000000000000000000000000000000"','id = "%s"'%kv)
s=re.sub(r'SITE_URL = "[^"]*"','SITE_URL = "%s"'%site,s)
s=re.sub(r'SITE_MODE = "[^"]*"','SITE_MODE = "%s"'%mode,s)
assert mode in ("review","live","draft"), "SITE_MODE must be review or live"
assert d1 in s and kv in s and site in s, "placeholders not found in wrangler.toml"
if ts: s=s.replace('[vars]','[vars]\nTURNSTILE_SITEKEY = "%s"'%ts,1)
open("wrangler.prod.toml","w").write("# GENERATED by scripts/deploy.sh from wrangler.toml. Do not edit.\n"+s)
PY

echo "== Database migrations"
npx wrangler d1 migrations apply $WORKER --remote --config wrangler.prod.toml

echo "== Deploy"
npx wrangler deploy --config wrangler.prod.toml

echo "== Secrets (created once)"
HAVE=$(cf "$API/workers/scripts/$WORKER/secrets" | jq_py "print(' '.join(x['name'] for x in d.get('result',[])))")
for NAME in ADMIN_PASSWORD SETTINGS_KEY; do
  if [[ " $HAVE " != *" $NAME "* ]]; then
    if [[ "$NAME" == "ADMIN_PASSWORD" ]]; then LEN=14; else LEN=32; fi
    VAL=$(python3 -c "import secrets;print(secrets.token_urlsafe($LEN))")
    print -r -- "$VAL" | npx wrangler secret put "$NAME" --config wrangler.prod.toml >/dev/null
    print -r -- "${NAME}=\"$VAL\"" >> "$ENV_FILE"
    echo "   $NAME set (value saved in $ENV_FILE)"
  fi
done

put_secret() { print -r -- "$2" | npx wrangler secret put "$1" --config wrangler.prod.toml >/dev/null && echo "   $1 set"; }
[[ -n "$TS_SECRET" ]] && put_secret TURNSTILE_SECRET "$TS_SECRET"

echo "== Email sending (Resend)"
# Add RESEND_API_KEY to the env file once the Resend account and domain are ready (see EMAIL_SETUP.md).
if [[ -n "$RESEND_API_KEY" ]]; then
  put_secret RESEND_API_KEY "$RESEND_API_KEY"
  put_secret MAIL_FROM "${MAIL_FROM:-Sonya Schirmacher <hello@sonyaschirmacher.com>}"
  put_secret LEAD_TO "${LEAD_TO:-sonyayouragent@gmail.com}"
else
  echo "   SKIPPED: no RESEND_API_KEY in $ENV_FILE yet. Leads are saved in the admin, but no emails go out."
fi


# GoDaddy's forwarding/parking records (A 15.197.225.128 / 3.33.251.168 etc.) get copied into Cloudflare
# when a domain is added, and they stop a Worker custom domain from attaching (Pouya, 2026-10-16).
# Remove A/AAAA/CNAME records on a host ONLY if that host isn't connected to the Worker yet.
ATTACHED=$(cf "$API/workers/domains" | jq_py "print(' '.join(x['hostname'] for x in d.get('result',[])))" 2>/dev/null || true)
clear_parking() { # zone_id host
  [[ " $ATTACHED " == *" $2 "* ]] && return 0
  cf "https://api.cloudflare.com/client/v4/zones/$1/dns_records?name=$2&per_page=50" \
    | jq_py "print('\\n'.join(x['id']+' '+x['type']+' '+x['content'] for x in d.get('result',[]) if x['type'] in ('A','AAAA','CNAME')))" \
    | while read -r RID RTYPE RCONTENT; do
        [[ -z "$RID" ]] && continue
        cf -X DELETE "https://api.cloudflare.com/client/v4/zones/$1/dns_records/$RID" >/dev/null && echo "   removed old $RTYPE $2 -> $RCONTENT"
      done
}

if (( ON_DOMAIN )); then
  echo "== Connect $DOMAIN and www.$DOMAIN to the site"
  for HOST in "$DOMAIN" "www.$DOMAIN"; do
    clear_parking "$ZONE_ID" "$HOST"
    cf -X PUT "$API/workers/domains" -d "{\"hostname\":\"$HOST\",\"service\":\"$WORKER\",\"zone_id\":\"$ZONE_ID\",\"environment\":\"production\",\"override_existing_dns_record\":true}" \
      | jq_py "print('   %s connected' % d['result']['hostname']) if d.get('success') else print('   COULD NOT connect $HOST: %s' % d.get('errors'))"
  done
fi

# Extra domain(s) to attach to the same Worker, which 301s them to $DOMAIN (see SITE.redirectDomains).
# None for Sonya: sonyahomes.com stays at GoDaddy forwarding to her Royal LePage page (2026-10-20).
for EXTRA in; do
  EZ=$(cf "https://api.cloudflare.com/client/v4/zones?name=$EXTRA&account.id=$CLOUDFLARE_ACCOUNT_ID" | jq_py "r=d.get('result') or [];print((r[0]['id']+' '+r[0]['status']) if r else '')" 2>/dev/null || true)
  if [[ "$EZ" == *" active" ]]; then
    echo "== Connect $EXTRA and www.$EXTRA (forward to $DOMAIN)"
    for HOST in "$EXTRA" "www.$EXTRA"; do
      clear_parking "${EZ%% *}" "$HOST"
      cf -X PUT "$API/workers/domains" -d "{\"hostname\":\"$HOST\",\"service\":\"$WORKER\",\"zone_id\":\"${EZ%% *}\",\"environment\":\"production\",\"override_existing_dns_record\":true}" \
        | jq_py "print('   %s connected' % d['result']['hostname']) if d.get('success') else print('   COULD NOT connect $HOST: %s' % d.get('errors'))"
    done
  else echo "   $EXTRA not active on Cloudflare yet (${EZ#* }); skipped."; fi
done

echo "== Smoke test (waits for the deploy to reach the edge)"
LOG=$(mktemp)
for i in 1 2 3 4 5 6; do
  # Once live, the preview address forwards to the domain, so test the domain itself.
  TARGET="$PREVIEW"; [[ "$SITE_MODE" == "live" ]] && (( ON_DOMAIN )) && TARGET="https://$DOMAIN"
  if scripts/smoke.sh "$TARGET" > "$LOG" 2>&1; then tail -3 "$LOG"; echo "ONLINE at $PREVIEW  (mode: $SITE_MODE)"; (( ON_DOMAIN )) && echo "Domain: https://$DOMAIN  (the certificate can take a few minutes on the first run)"; exit 0; fi
  sleep 15
done
cat "$LOG"; echo "!!! SMOKE FAILED at $TARGET"; exit 4
