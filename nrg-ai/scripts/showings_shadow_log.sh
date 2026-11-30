#!/bin/zsh
# showings_shadow_log.sh: READ-ONLY view of what NRG Agent's seller-automations module (src/b0_showings.js)
# has logged in shadow mode: the ShowingTime emails it read and the showings it parsed, from live D1.
#
#   zsh scripts/showings_shadow_log.sh                 summary + last 20 emails + anything in review/failed
#   zsh scripts/showings_shadow_log.sh -n 50           last 50 emails
#   zsh scripts/showings_shadow_log.sh --days 7        summary window (default 30 days)
#   zsh scripts/showings_shadow_log.sh --unmask        agent/seller names, emails, phones in full (Roozbeh only)
#   zsh scripts/showings_shadow_log.sh --sqlite F.db   run against a local SQLite copy instead (offline tests)
#
# Safety: every statement is checked before anything runs; anything other than a single SELECT stops the
# script (exit 2). It never writes to D1, never prints the API token, and leaves out the deploy gate's
# journey-test account (it only reports how many rows that account has). See SHOWINGS-SHADOW-LOG.md.
set -e
HERE="${0:A:h}"
for a in "$@"; do
  case "$a" in
    -h|--help) sed -n '2,14p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    --sqlite) USE_SQLITE=1 ;;
  esac
done
if [[ -z "$USE_SQLITE" ]]; then
  source "$HERE/env.sh"   # exports CF_API_TOKEN / CF_ACCOUNT_ID from ~/.config/nrgtech/credentials.env; prints no values
fi
exec python3 -I - "$@" <<'PY'
import datetime, json, os, re, sqlite3, sys, urllib.error, urllib.request

DB_ID = "2be650e1-6b61-49ee-9d11-9e2fe4a8e3a7"       # nrgtech-site D1 (same id journey_test.py uses)
JOURNEY = "journey-test@nrgtech.ca"                   # deploy-gate account: counted, never shown
TABLES = ["ag_showing_mail", "ag_showings", "ag_seller_listings", "ag_showing_agents", "ag_seller_reports", "ag_showing_tenants"]
ST_DOMAINS = ("showingtime.com", "showingtime.net")

# ---------- args ----------
argv = sys.argv[1:]
LIMIT, DAYS, UNMASK, SQLITE = 20, 30, False, None
i = 0
while i < len(argv):
    a = argv[i]
    if a in ("-n", "--limit"): LIMIT = int(argv[i + 1]); i += 1
    elif a == "--days": DAYS = int(argv[i + 1]); i += 1
    elif a == "--unmask": UNMASK = True
    elif a == "--sqlite": SQLITE = argv[i + 1]; i += 1
    else: sys.exit("unknown option: %s (try --help)" % a)
    i += 1
LIMIT = max(1, min(LIMIT, 500)); DAYS = max(1, min(DAYS, 3650))

# ---------- read-only guard ----------
WRITE_WORDS = re.compile(r"\b(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|REPLACE|UPSERT|PRAGMA|ATTACH|DETACH|VACUUM|REINDEX|ANALYZE|BEGIN|COMMIT|ROLLBACK|SAVEPOINT|RELEASE|TRUNCATE|GRANT|TRIGGER)\b")
def guard(sql):
    s = re.sub(r"'(?:[^']|'')*'", "''", sql)              # ignore words inside string literals
    s = re.sub(r"--[^\n]*|/\*.*?\*/", " ", s, flags=re.S).strip()
    if s.endswith(";"): s = s[:-1].rstrip()
    u = s.upper()
    if not u.startswith("SELECT") or ";" in u or WRITE_WORDS.search(u):
        sys.stderr.write("REFUSED: not a single read-only SELECT:\n  %s\n" % " ".join(sql.split())[:300]); sys.exit(2)
    return sql

# ---------- queries (all validated before any network call) ----------
NOT_JOURNEY = "COALESCE(u.email, '') <> ?"
Q = {
 "tables": "SELECT name, sql FROM sqlite_master WHERE type = 'table' AND name IN (%s) ORDER BY name" % ", ".join("'%s'" % t for t in TABLES + ["ag_mail", "ag_users", "ag_tenants"]),
 "journey_mail": "SELECT COUNT(*) AS n FROM ag_showing_mail m JOIN ag_users u ON u.id = m.user_id WHERE u.email = ?",
 "journey_show": "SELECT COUNT(*) AS n FROM ag_showings s JOIN ag_users u ON u.id = s.user_id WHERE u.email = ?",
 "flags": "SELECT st.tenant_id, st.shadow, st.senders_json, st.updated_at, t.name AS tenant_name FROM ag_showing_tenants st LEFT JOIN ag_tenants t ON t.id = st.tenant_id ORDER BY st.tenant_id",
 "users": "SELECT u.id, u.email, u.name, u.tenant_id, t.name AS tenant_name FROM ag_users u LEFT JOIN ag_tenants t ON t.id = u.tenant_id WHERE u.id IN (SELECT user_id FROM ag_showing_mail UNION SELECT user_id FROM ag_showings UNION SELECT user_id FROM ag_seller_listings) AND " + NOT_JOURNEY,
 "sum_mail": "SELECT u.tenant_id, m.user_id, m.status, COALESCE(m.event_type, '(not parsed)') AS event_type, COUNT(*) AS n FROM ag_showing_mail m LEFT JOIN ag_users u ON u.id = m.user_id WHERE COALESCE(m.received_at, m.created_at) >= ? AND " + NOT_JOURNEY + " GROUP BY u.tenant_id, m.user_id, m.status, event_type ORDER BY u.tenant_id, m.user_id, m.status, event_type",
 "sum_show": "SELECT COALESCE(s.tenant_id, u.tenant_id) AS tenant_id, s.user_id, s.source, s.status, s.feedback_state, COUNT(*) AS n FROM ag_showings s LEFT JOIN ag_users u ON u.id = s.user_id WHERE s.created_at >= ? AND " + NOT_JOURNEY + " GROUP BY 1, 2, 3, 4, 5 ORDER BY 1, 2, 3, 4, 5",
 "sum_listings": "SELECT l.tenant_id, l.user_id, l.status, l.feedback_mode, l.report_mode, COUNT(*) AS n FROM ag_seller_listings l LEFT JOIN ag_users u ON u.id = l.user_id WHERE " + NOT_JOURNEY + " GROUP BY 1, 2, 3, 4, 5 ORDER BY 1, 2, 3, 4, 5",
 "sum_reports": "SELECT r.user_id, r.status, COUNT(*) AS n FROM ag_seller_reports r LEFT JOIN ag_users u ON u.id = r.user_id WHERE " + NOT_JOURNEY + " GROUP BY 1, 2 ORDER BY 1, 2",
 "sum_agents": "SELECT a.user_id, COUNT(*) AS n, SUM(CASE WHEN a.opted_out_at IS NOT NULL THEN 1 ELSE 0 END) AS opted_out FROM ag_showing_agents a LEFT JOIN ag_users u ON u.id = a.user_id WHERE " + NOT_JOURNEY + " GROUP BY 1 ORDER BY 1",
}
MAIL_COLS = ("m.mail_id, m.user_id, m.showing_id, m.event_type, m.status, m.tries, m.verified, m.note, {subject} AS subject, m.received_at, m.created_at, m.parsed_json, "
             "am.from_email AS sender, s.status AS showing_status, s.start_at, s.end_at, s.start_local AS s_start_local, s.address AS s_address, s.mls AS s_mls, "
             "s.appointment_ref AS s_ref, s.agent_name AS s_agent_name, s.agent_email AS s_agent_email, s.agent_phone AS s_agent_phone, s.agent_brokerage AS s_agent_brokerage, "
             "s.feedback_state, s.parse_note")
MAIL_FROM = (" FROM ag_showing_mail m LEFT JOIN ag_users u ON u.id = m.user_id LEFT JOIN ag_mail am ON am.id = m.mail_id AND am.user_id = m.user_id "
             "LEFT JOIN ag_showings s ON s.id = m.showing_id WHERE " + NOT_JOURNEY)
Q["last"] = "SELECT " + MAIL_COLS + MAIL_FROM + " ORDER BY COALESCE(m.received_at, m.created_at) DESC LIMIT ?"
Q["attention"] = "SELECT " + MAIL_COLS + MAIL_FROM + " AND m.status IN ('review', 'failed', 'unmatched', 'pending', 'retrying') ORDER BY COALESCE(m.received_at, m.created_at) DESC LIMIT 100"
Q["show_failed"] = "SELECT s.id, s.user_id, s.address, s.start_at, s.status, s.feedback_state, s.reminder_state, s.parse_note FROM ag_showings s LEFT JOIN ag_users u ON u.id = s.user_id WHERE (s.feedback_state = 'failed' OR s.reminder_state = 'failed') AND " + NOT_JOURNEY + " ORDER BY s.id DESC LIMIT 50"
Q["rep_failed"] = "SELECT r.id, r.user_id, r.listing_id, r.week_key, r.status, r.tries, r.error FROM ag_seller_reports r LEFT JOIN ag_users u ON u.id = r.user_id WHERE r.status = 'failed' AND " + NOT_JOURNEY + " ORDER BY r.id DESC LIMIT 50"
for k in list(Q): guard(Q[k].format(subject="m.subject"))

# ---------- D1 access ----------
def q(sql, params=None):
    guard(sql)
    params = params or []
    if SQLITE:
        con = sqlite3.connect("file:%s?mode=ro" % SQLITE, uri=True); con.row_factory = sqlite3.Row
        try: return [dict(r) for r in con.execute(sql, params).fetchall()]
        finally: con.close()
    tok, acct = os.environ.get("CF_API_TOKEN"), os.environ.get("CF_ACCOUNT_ID")
    req = urllib.request.Request("https://api.cloudflare.com/client/v4/accounts/%s/d1/database/%s/query" % (acct, DB_ID),
        data=json.dumps({"sql": sql, "params": params}).encode(), headers={"Authorization": "Bearer " + tok, "content-type": "application/json"})
    try: d = json.load(urllib.request.urlopen(req, timeout=60))
    except urllib.error.HTTPError as e:
        try: d = json.loads(e.read().decode())
        except Exception: sys.exit("D1 HTTP %d" % e.code)
    if not d.get("success"): sys.exit("D1 error: %s" % json.dumps([{"code": x.get("code"), "message": x.get("message")} for x in d.get("errors") or []]))
    return (d.get("result") or [{}])[0].get("results") or []

# ---------- masking ----------
def m_name(s):
    if not s: return "-"
    if UNMASK: return s
    return " ".join((w[0] + "***") if w else w for w in str(s).split())
def m_email(e):
    if not e: return "-"
    e = str(e)
    if UNMASK or "@" not in e: return e if UNMASK else "***"
    loc, dom = e.split("@", 1)
    return (loc[:1] or "") + "***@" + dom
def m_phone(p):
    if not p: return "-"
    d = re.sub(r"\D", "", str(p))
    return str(p) if UNMASK else "***-***-**" + d[-2:]
EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
PHONE_RE = re.compile(r"(?<!\d)(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}(?!\d)")
def scrub(text, names=()):
    """Free text (subjects, notes): masks any email, phone and the known agent/seller names in it."""
    if not text: return ""
    t = str(text)
    if UNMASK: return t
    t = EMAIL_RE.sub(lambda mo: m_email(mo.group(0)) if not mo.group(0).lower().split("@")[1].endswith(ST_DOMAINS) else mo.group(0), t)
    t = PHONE_RE.sub(lambda mo: m_phone(mo.group(0)), t)
    for n in names:
        if n and len(n) > 1: t = re.sub(re.escape(n), m_name(n), t, flags=re.I)
    return t
def sender(e):
    if not e: return "- (not in ag_mail)"
    dom = e.lower().split("@")[-1]
    return e if (UNMASK or dom.endswith(ST_DOMAINS)) else m_email(e) + "  (not a ShowingTime domain)"

# ---------- time ----------
try:
    from zoneinfo import ZoneInfo; TOR = ZoneInfo("America/Toronto")
except Exception:
    TOR = None
def tor(iso):
    """UTC ISO -> America/Toronto 'YYYY-MM-DD HH:MM EST'."""
    if not iso: return "-"
    try:
        dt = datetime.datetime.fromisoformat(str(iso).replace("Z", "+00:00"))
        if dt.tzinfo is None: dt = dt.replace(tzinfo=datetime.timezone.utc)
        return dt.astimezone(TOR).strftime("%Y-%m-%d %H:%M %Z") if TOR else dt.strftime("%Y-%m-%d %H:%M UTC")
    except Exception:
        return str(iso)
def local(s):
    return str(s).replace("T", " ") if s else "-"

# ---------- run ----------
src = ("local SQLite %s" % SQLITE) if SQLITE else "live D1 nrgtech-site (app.nrgtech.ca)"
now = datetime.datetime.now(datetime.timezone.utc)
since = (now - datetime.timedelta(days=DAYS)).strftime("%Y-%m-%dT%H:%M:%S")
print("NRG Agent seller automations: shadow log   (%s)" % src)
print("Read-only: %d SELECT statements checked, nothing written.  Now: %s   Names/emails/phones: %s" % (len(Q), tor(now.isoformat()), "SHOWN IN FULL" if UNMASK else "masked (use --unmask)"))
print()

tabs = {r["name"]: r["sql"] for r in q(Q["tables"])}
print("== Tables ==")
for t in TABLES: print("  %-20s %s" % (t, "exists" if t in tabs else "MISSING"))
missing = [t for t in TABLES if t not in tabs]
if missing:
    print("\nSome tables do not exist yet: the module creates them the first time it runs for a user. Nothing more to show."); sys.exit(0)
if "subject" not in (tabs.get("ag_showing_mail") or ""):   # added by a migration; older tables lack it
    Q["last"] = Q["last"].replace("{subject}", "NULL"); Q["attention"] = Q["attention"].replace("{subject}", "NULL")
else:
    Q["last"] = Q["last"].replace("{subject}", "m.subject"); Q["attention"] = Q["attention"].replace("{subject}", "m.subject")

jm, js = q(Q["journey_mail"], [JOURNEY])[0]["n"], q(Q["journey_show"], [JOURNEY])[0]["n"]
print("  journey-test account (deploy gate fixtures, left out below): %d mail rows, %d showings" % (jm, js))

print("\n== Shadow flag per tenant (ag_showing_tenants; no row = shadow ON by default) ==")
flags = q(Q["flags"])
if not flags: print("  (no rows: every tenant is on the default, shadow ON)")
for f in flags:
    snd = json.loads(f["senders_json"] or "[]") if f.get("senders_json") else []
    print("  tenant %s %-24s shadow %-3s  extra senders: %s   updated %s" % (f["tenant_id"], "(" + (f.get("tenant_name") or "?") + ")", "ON" if f["shadow"] != 0 else "OFF",
          (", ".join(snd) if UNMASK else str(len(snd))) if snd else "none", tor(f["updated_at"])))

users = {r["id"]: r for r in q(Q["users"], [JOURNEY])}
def who(uid, tid=None):
    u = users.get(uid) or {}
    t = tid if tid is not None else u.get("tenant_id")
    return "tenant %s (%s) / user #%s %s" % (t if t is not None else "?", u.get("tenant_name") or "?", uid, m_email(u.get("email")))

print("\n== (a) Summary ==")
print("ShowingTime emails, last %d days (ag_showing_mail):" % DAYS)
rows = q(Q["sum_mail"], [since, JOURNEY])
if not rows: print("  0 emails")
last = None
for r in rows:
    k = (r["tenant_id"], r["user_id"])
    if k != last: print("  " + who(r["user_id"], r["tenant_id"])); last = k
    print("      %-10s %-18s %4d" % (r["status"], r["event_type"], r["n"]))
print("Showings created in the last %d days (ag_showings), by status / feedback state:" % DAYS)
rows = q(Q["sum_show"], [since, JOURNEY]); last = None
if not rows: print("  0 showings")
for r in rows:
    k = (r["tenant_id"], r["user_id"])
    if k != last: print("  " + who(r["user_id"], r["tenant_id"])); last = k
    print("      source %-12s status %-10s feedback %-12s %4d" % (r["source"], r["status"], r["feedback_state"], r["n"]))
rows = q(Q["sum_listings"], [JOURNEY])
print("Seller listings switched on (ag_seller_listings): " + ("0" if not rows else ""))
for r in rows: print("  %s: status %s, feedback %s, report %s: %d" % (who(r["user_id"], r["tenant_id"]), r["status"], r["feedback_mode"], r["report_mode"], r["n"]))
rows = q(Q["sum_reports"], [JOURNEY])
print("Seller reports (ag_seller_reports): " + ("0" if not rows else ", ".join("user #%s %s %d" % (r["user_id"], r["status"], r["n"]) for r in rows)))
rows = q(Q["sum_agents"], [JOURNEY])
print("Showing agents remembered (ag_showing_agents): " + ("0" if not rows else ", ".join("user #%s %d (%d opted out)" % (r["user_id"], r["n"], r["opted_out"] or 0) for r in rows)))

def block(i, r):
    pj = {}
    try: pj = json.loads(r["parsed_json"]) if r.get("parsed_json") else {}
    except Exception: pj = {"_bad": True}
    v = pj.get("v") or {}; L = v.get("listing") or {}; S = v.get("showing") or {}; A = v.get("showing_agent") or {}; F = v.get("feedback") or {}
    names = [A.get("name"), r.get("s_agent_name")]
    when = r.get("received_at") or r.get("created_at")
    print("[%d] received %s   %s" % (i, tor(when), who(r["user_id"])))
    print("    from: %s" % sender(r.get("sender")))
    print("    subject: %s" % (scrub(r.get("subject"), names) or "-"))
    st = r["status"] + (" (verified)" if r.get("verified") else (" (not verified)" if r.get("parsed_json") else ""))
    print("    status: %-26s event: %-18s tries: %s" % (st, r.get("event_type") or "-", r.get("tries")))
    if not r.get("parsed_json"):
        print("    parsed: nothing yet (the model has not read it)")
    else:
        addr = ", ".join(x for x in [L.get("address"), ("unit " + L["unit"]) if L.get("unit") else None, L.get("city")] if x) or "-"
        print("    address: %s   MLS(R): %s   appointment ref: %s   role: %s" % (addr, L.get("mls") or "-", v.get("appointment_ref") or "-", v.get("role") or "-"))
        prev = ("   previous start: %s" % local(S.get("previous_start_local"))) if S.get("previous_start_local") else ""
        print("    start/end as printed (Toronto): %s -> %s%s" % (local(S.get("start_local")), local(S.get("end_local")), prev))
        print("    agent: %s   email found: %s   phone found: %s   brokerage: %s" % (m_name(A.get("name")), ("yes, " + m_email(A["email"])) if A.get("email") else "no", ("yes, " + m_phone(A["phone"])) if A.get("phone") else "no", A.get("brokerage") or "-"))
        if F.get("answers") or F.get("free_text") or F.get("interest"):
            print("    feedback in email: %d answers, free text %s, interest %s" % (len(F.get("answers") or []), "yes" if F.get("free_text") else "no", F.get("interest") or "-"))
        c = v.get("confidence") or {}
        if c: print("    model confidence: address %s, time %s, agent %s   language: %s" % (c.get("address"), c.get("time"), c.get("agent"), v.get("language") or "-"))
        if pj.get("_bad"): print("    parsed_json: unreadable")
    if r.get("showing_id"):
        print("    -> showing #%s: %s, start %s, end %s, feedback state %s%s" % (r["showing_id"], r.get("showing_status") or "?", tor(r.get("start_at")), tor(r.get("end_at")), r.get("feedback_state") or "-",
              ("   agent email on row: " + m_email(r["s_agent_email"])) if r.get("s_agent_email") else ""))
    probs = "; ".join(x for x in [scrub(r.get("note"), names), "; ".join(scrub(p, names) for p in (pj.get("problems") or []))] if x)
    if probs: print("    note / problems: %s" % probs)
    print()

print("\n== (b) Last %d ShowingTime emails (newest first) ==" % LIMIT)
rows = q(Q["last"], [JOURNEY, LIMIT])
if not rows: print("  0 rows")
for i, r in enumerate(rows, 1): block(i, r)

print("\n== (c) Needs a look: review, failed, unmatched, waiting to retry ==")
rows = q(Q["attention"], [JOURNEY])
if not rows: print("  0 emails")
for i, r in enumerate(rows, 1): block(i, r)
rows = q(Q["show_failed"], [JOURNEY])
print("Showings whose feedback note or reminder failed: " + ("0" if not rows else ""))
for r in rows: print("  showing #%s %s %s: feedback %s, reminder %s, reason: %s" % (r["id"], who(r["user_id"]), r.get("address") or "-", r["feedback_state"], r["reminder_state"], scrub(r.get("parse_note")) or "-"))
rows = q(Q["rep_failed"], [JOURNEY])
print("Seller reports that failed: " + ("0" if not rows else ""))
for r in rows: print("  report #%s listing #%s week %s, tries %s, reason: %s" % (r["id"], r["listing_id"], r["week_key"], r["tries"], scrub(r.get("error")) or "-"))
PY
