#!/usr/bin/env python3
"""Point a WhatsApp sender's webhooks at NRG Agent through Twilio's Senders API (Messaging v2). Run by Rome AFTER the WhatsApp bundle is live.

  python3 nrg-ai/scripts/set_whatsapp_webhook.py                      # dry run: shows the sender and what would change (default)
  python3 nrg-ai/scripts/set_whatsapp_webhook.py --apply              # checks the Worker routes, sets the two URLs, reads them back

Options: --number +13434594450 (the sender; OIH by default) · --app-host app.nrgtech.ca
A sender on a tenant SUBACCOUNT: export TWILIO_SUB_ACCOUNT_SID and TWILIO_SUB_AUTH_TOKEN in the shell first (Senders API calls are made as
the account that owns the sender). Otherwise the main account from ~/.config/nrgtech/credentials.env is used.
Never prints a secret: only SIDs (which are identifiers, not credentials), status, display name and the webhook URLs.
Sets: webhook.callback_url = https://<app-host>/api/whatsapp/twilio (POST), webhook.status_callback_url = https://<app-host>/api/whatsapp/status (POST).
UNVERIFIED until the first run: the exact v2 field names. The script prints the sender's webhook object as Twilio returns it before and
after, and exits non-zero if the read-back does not show both URLs, so a mismatch is visible and nothing is left half-set silently."""
import base64, json, os, sys, urllib.request, urllib.error

args = sys.argv[1:]
def opt(name, default=None):
    if name in args:
        i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return v
    return default
APPLY = "--apply" in args
if APPLY: args.remove("--apply")
NUMBER = opt("--number", "+13434594450"); HOST = opt("--app-host", "app.nrgtech.ca")
if args: sys.exit("unknown arguments: " + " ".join(args))

def creds():
    sid, tok = os.environ.get("TWILIO_SUB_ACCOUNT_SID"), os.environ.get("TWILIO_SUB_AUTH_TOKEN")
    if sid and tok: return sid, tok, "subaccount"
    path = os.path.expanduser("~/.config/nrgtech/credentials.env"); vals = {}
    for line in open(path, encoding="utf-8"):
        line = line.strip()
        if "=" in line and not line.startswith("#"):
            k, v = line.split("=", 1); vals[k.strip()] = v.strip().strip('"').strip("'")
    if not vals.get("TWILIO_ACCOUNT_SID") or not vals.get("TWILIO_AUTH_TOKEN"): sys.exit("TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN missing in credentials.env")
    return vals["TWILIO_ACCOUNT_SID"], vals["TWILIO_AUTH_TOKEN"], "main account"
SID, TOK, WHO = creds()
AUTH = "Basic " + base64.b64encode((SID + ":" + TOK).encode()).decode()
API = os.environ.get("NRG_SENDERS_API_BASE", "https://messaging.twilio.com/v2/Channels/Senders")  # override = offline test only
APP_BASE = os.environ.get("NRG_APP_BASE", "https://" + HOST)  # override = offline test only

def call(method, url, body=None, auth=True, form=False):
    data = json.dumps(body).encode() if body is not None and not form else (body.encode() if isinstance(body, str) else None)
    hdrs = {"Accept": "application/json", "User-Agent": "nrgtech-set-whatsapp-webhook"}
    if auth: hdrs["Authorization"] = AUTH
    if body is not None: hdrs["content-type"] = "application/x-www-form-urlencoded" if form else "application/json"
    req = urllib.request.Request(url, data=data, method=method, headers=hdrs)
    try:
        r = urllib.request.urlopen(req, timeout=30); raw = r.read().decode("utf-8", "ignore"); status = r.status
    except urllib.error.HTTPError as e:
        raw = e.read().decode("utf-8", "ignore"); status = e.code
    try: return status, json.loads(raw) if raw else {}
    except ValueError: return status, {"raw": raw[:200]}

def find_sender():
    url = API + "?Channel=whatsapp&PageSize=50"
    while url:
        st, d = call("GET", url)
        if st != 200: sys.exit("Senders API list failed: HTTP %d %s" % (st, str(d.get("message") or d)[:200]))
        for s in d.get("senders", []):
            if str(s.get("sender_id", "")).replace("whatsapp:", "") == NUMBER: return s
        url = (d.get("meta") or {}).get("next_page_url")
    return None

def show(label, s):
    p = s.get("profile") or {}
    print("%s: sid %s · status %s · display name %s" % (label, s.get("sid"), s.get("status"), p.get("name") or "?"))
    print("  webhook as Twilio returns it: %s" % json.dumps(s.get("webhook") or {}, sort_keys=True))

print("Account: %s (%s) · sender whatsapp:%s" % (SID[:6] + "…" + SID[-4:], WHO, NUMBER))
s = find_sender()
if not s: sys.exit("No WhatsApp sender whatsapp:%s on this account. A tenant subaccount needs TWILIO_SUB_ACCOUNT_SID / TWILIO_SUB_AUTH_TOKEN." % NUMBER)
show("Now", s)
want = {"callback_url": "https://%s/api/whatsapp/twilio" % HOST, "callback_method": "POST", "status_callback_url": "https://%s/api/whatsapp/status" % HOST, "status_callback_method": "POST"}
print("Would set: %s" % json.dumps(want, sort_keys=True))
if not APPLY:
    print("Dry run: nothing changed. Re-run with --apply once the WhatsApp bundle is deployed."); sys.exit(0)

# preflight: the Worker must already answer on both routes (an unsigned POST is refused with 403; 401/404 = not deployed yet)
for path in ("/api/whatsapp/twilio", "/api/whatsapp/status"):
    st, _ = call("POST", APP_BASE + path, "MessageSid=SMpreflight&From=whatsapp%%3A%s&To=whatsapp%%3A%s&Body=preflight" % (NUMBER.replace("+", "%2B"), NUMBER.replace("+", "%2B")), auth=False, form=True)
    if st != 403: sys.exit("Preflight: %s answered HTTP %d (expected 403 for an unsigned post). Deploy the WhatsApp bundle first; nothing was changed." % (path, st))
print("Preflight: both routes answer 403 to an unsigned post (deployed).")

st, d = call("POST", API + "/" + s["sid"], {"webhook": want})
if st not in (200, 202): sys.exit("Update failed: HTTP %d %s" % (st, str(d.get("message") or d)[:300]))
s2 = find_sender(); show("After", s2)
w = s2.get("webhook") or {}
ok = w.get("callback_url") == want["callback_url"] and w.get("status_callback_url") == want["status_callback_url"]
print("RESULT: %s" % ("OK, both webhooks set" if ok else "NOT CONFIRMED: the read-back doesn't show both URLs; set them in Console → Messaging → Senders → WhatsApp senders → Edit"))
print("Next: in Admin → Customers → NRG Agent WhatsApp senders, put sender SID %s on the tenant and set the status to Live once Ops has checked a test message." % s2.get("sid"))
sys.exit(0 if ok else 1)
