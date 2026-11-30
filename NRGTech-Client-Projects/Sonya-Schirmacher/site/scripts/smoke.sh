#!/bin/zsh
# Post-deploy functional probe (lesson from the 2026-10-01 NRG AI outage: a syntax check is not
# enough). Usage: scripts/smoke.sh https://sonyaschirmacher.com   (or http://127.0.0.1:8787)
# Exits non-zero if any page, the MLS feed, the database or the lead endpoint is broken.
# The lead test uses the honeypot field, so it exercises the endpoint WITHOUT saving or emailing.
B="${1:?usage: smoke.sh <base-url>}"; fail=0
check() { code=$(curl -s -o /dev/null -w '%{http_code}' "$B$1"); [[ "$code" == "$2" ]] && echo "ok   $1 ($code)" || { echo "FAIL $1 got $code want $2"; fail=1; } }
for p in / /about /buyers /sellers /listings /testimonials /contact /communities /communities/stittsville /communities/white-lake /home-evaluation /second-homes-abroad /privacy /terms /sitemap.xml /robots.txt /site.webmanifest /media/headshot.webp /admin; do check $p 200; done
check /communities/not-a-place 404
code=$(curl -s -o /dev/null -w '%{http_code}' -X POST "$B/admin/testimonials/1/delete"); [[ "$code" == "303" ]] && echo "ok   admin action without sign-in is refused ($code)" || { echo "FAIL admin action without sign-in returned $code"; fail=1; }
# CRM: the contact export must never be served without signing in.
ct=$(curl -s -o /dev/null -w '%{content_type}' "$B/admin/contacts.csv"); [[ "$ct" != text/csv* ]] && echo "ok   contacts export needs sign-in" || { echo "FAIL contacts export served without sign-in"; fail=1; }
check /this-page-does-not-exist 404
h=$(curl -s "$B/api/health"); echo "health $h"; [[ "$h" == *'"ok":true'* ]] || fail=1
l=$(curl -s -X POST -H 'accept: application/json' -F name=Smoke -F email=smoke@example.com -F website=probe "$B/api/lead"); echo "lead  $l"; [[ "$l" == *'"ok":true'* ]] || fail=1
if [[ "$h" == *'"mls":"off"'* ]]; then check /search 404   # MLS switched off for this client
else check /search 200; id=$(curl -s "$B/search" | grep -o '/listing/[0-9]*' | head -1); [[ -n "$id" ]] && check "$id" 200 || { echo "FAIL no listings on /search"; fail=1; }; fi
# blog: a post page loads, and the comment endpoint answers (bot-trap field set, so nothing is saved)
# The blog stays hidden (404) until Sonya publishes her first post; once it's live, a post must open.
if [[ "$(curl -s -o /dev/null -w '%{http_code}' "$B/blog")" == "200" ]]; then post=$(curl -s "$B/blog" | grep -o '/blog/[a-z0-9-]*' | head -1); [[ -n "$post" ]] && check "$post" 200 || { echo "FAIL no posts on /blog"; fail=1; }; else echo "ok   /blog hidden (no posts yet)"; fi
c=$(curl -s -o /dev/null -w '%{http_code}' -X POST -H 'content-type: application/json' -d '{"slug":"x","name":"probe","text":"probe","hp":"1"}' "$B/blog/api/comment"); [[ "$c" == "400" ]] && echo "ok   comment endpoint answers ($c)" || { echo "FAIL comment endpoint returned $c"; fail=1; }
(( fail )) && { echo "SMOKE FAILED"; exit 4; } || echo "SMOKE OK"
