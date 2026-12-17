#!/usr/bin/env python3
"""End-to-end client-journey test on the hidden fixture inquiry (#NRGTECH_JOURNEY_PROPOSAL_ID).
Walks: initial proposal -> client saves sections -> admin page -> demo booked/done -> final proposal ->
client confirms (paid path reaches Stripe, zero path auto-settles) -> NDA -> sign -> intake form -> submit.
Every /api/* reply must be JSON, every page must render with parseable inline scripts, and no
request_exception may be logged. Sends no email, makes no AI call. Resets the fixture before and after.
Usage: journey_test.py [--keep] (keep = leave final state for inspection)
       journey_test.py --local-agent  (runs ONLY the "NRG Agent deals" and "NRG Agent team" steps against nrg-agent-local on 127.0.0.1:8791 with the
       local sqlite stand-in via scripts/local_db.mjs; touches neither nrgtech.ca nor live D1)"""
import json, os, re, subprocess, sys, tempfile, time, urllib.request, urllib.error, datetime, uuid
LOCAL = "--local-agent" in sys.argv
APP_HOST = "http://127.0.0.1:8791" if LOCAL else "https://app.nrgtech.ca"

def load_creds():
    p = os.path.expanduser("~/.config/nrgtech/credentials.env"); out = {}
    for line in open(p):
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            k, v = line.split("=", 1); out[k.strip()] = v.strip()
    return out
C = load_creds()
ACCT, TOK = C["CF_ACCOUNT_ID"], C["CF_API_TOKEN"]
PID = int(C["NRGTECH_JOURNEY_PROPOSAL_ID"]); CS = C["NRGTECH_JOURNEY_CLIENT_SESSION"]; AS = C["NRGTECH_JOURNEY_ADMIN_SESSION"]
DB = "2be650e1-6b61-49ee-9d11-9e2fe4a8e3a7"; BASE = "https://nrgtech.ca"
UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/128.0 Safari/537.36 nrg-journey-test"
results = []; started = datetime.datetime.utcnow().strftime("%Y-%m-%dT%H:%M:%S")

def q(sql, params=None):
    if LOCAL:  # the local sqlite stand-in (same file nrg-agent-local uses)
        out = subprocess.run([os.environ.get("NODE", "/Users/roozbeh/.local/node/bin/node"), os.path.join('/Users/roozbeh/NRGTech Website-Code-Claude/nrg-ai/scripts', "local_db.mjs"), "sql", sql, json.dumps(params or [])], capture_output=True, text=True)
        if out.returncode != 0: raise RuntimeError("local db: " + (out.stderr or out.stdout)[:300])
        s = out.stdout.strip()
        return json.loads(s[4:]) if s.startswith("RUN:") else json.loads(s or "[]")
    req = urllib.request.Request("https://api.cloudflare.com/client/v4/accounts/%s/d1/database/%s/query" % (ACCT, DB),
        data=json.dumps({"sql": sql, "params": params or []}).encode(), headers={"Authorization": "Bearer " + TOK, "content-type": "application/json"})
    try: d = json.load(urllib.request.urlopen(req, timeout=60))
    except urllib.error.HTTPError as e:
        try: d = json.loads(e.read().decode())
        except Exception: raise RuntimeError("D1 HTTP %d" % e.code)
    if not d.get("success"): raise RuntimeError("D1: %s" % d.get("errors"))
    return d["result"][0]["results"]

def reset():
    for t in ["client_selections", "nda_documents", "intake_forms", "intake_form_files", "intake_form_versions"]:
        try: q("DELETE FROM %s WHERE proposal_id = ?" % t, [PID])
        except RuntimeError as e:
            if "no such table" not in str(e): raise
    q("DELETE FROM project_events WHERE proposal_id = ?", [PID])
    q("DELETE FROM proposal_versions WHERE proposal_id = ? AND version_number > 1", [PID])
    q("UPDATE proposals SET project_stage = 'sent', proposal_phase = 'initial', final_sent_at = NULL WHERE id = ?", [PID])
    q("INSERT INTO proposal_status (proposal_id, status, updated_at) VALUES (?,?,?) ON CONFLICT(proposal_id) DO UPDATE SET status=excluded.status, updated_at=excluded.updated_at", [PID, "lost", started])

class Resp:
    def __init__(self, status, body, headers): self.status, self.body, self.headers = status, body, headers
    def json(self): return json.loads(self.body)

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k): return None
OPENER = urllib.request.build_opener(NoRedirect)

def http(method, path, cookie, body=None, ctype="application/json", raw=None):
    headers = {"User-Agent": UA, "Origin": BASE, "Referer": BASE + "/portal", "Cookie": cookie}
    data = None
    if raw is not None: data = raw; headers["content-type"] = ctype
    elif body is not None: data = json.dumps(body).encode(); headers["content-type"] = ctype
    req = urllib.request.Request(BASE + path, data=data, method=method, headers=headers)
    try:
        r = OPENER.open(req, timeout=90); return Resp(r.status, r.read().decode("utf-8", "ignore"), dict(r.headers))
    except urllib.error.HTTPError as e:
        return Resp(e.code, e.read().decode("utf-8", "ignore"), dict(e.headers))

def scripts_ok(html):
    bad = []
    for i, s in enumerate(re.findall(r"<script(?![^>]*src=)[^>]*>(.*?)</script>", html, re.S)):
        st = s.strip()
        if not st or st[0] in "[{": continue
        tf = tempfile.NamedTemporaryFile("w", suffix=".js", delete=False, encoding="utf-8"); tf.write(s); tf.close()
        jxa = "ObjC.import('Foundation'); var src = ObjC.unwrap($.NSString.stringWithContentsOfFileEncodingError(%s, 4, null)); try{ eval('(function(){ '+src+' })'); 'OK' }catch(e){ 'ERR: '+e }" % json.dumps(tf.name)
        out = subprocess.run(["osascript", "-l", "JavaScript", "-e", jxa], capture_output=True, text=True).stdout.strip()
        os.unlink(tf.name)
        if out != "OK": bad.append("script %d: %s" % (i, out))
    return bad

def step(name, fn):
    if LOCAL and not (name.startswith("NRG Agent deals") or name.startswith("NRG Agent team") or name.startswith("NRG Agent accuracy") or name.startswith("NRG Agent seller") or name.startswith("NRG Agent market")): return  # --local-agent: only the deals + team steps (everything else needs the live fixture)
    try:
        detail = fn(); results.append((True, name, detail or ""))
        print("  PASS  " + name + (("  (" + detail + ")") if detail else ""))
    except Exception as e:
        results.append((False, name, str(e))); print("  FAIL  " + name + "  -> " + str(e)[:300])

def expect_json(r, want_ok=True, status=None):
    if "application/json" not in (r.headers.get("Content-Type") or r.headers.get("content-type") or ""):
        raise AssertionError("not JSON (HTTP %d): %s" % (r.status, r.body[:160]))
    d = r.json()
    if status is not None and r.status != status: raise AssertionError("HTTP %d, want %d: %s" % (r.status, status, d))
    if want_ok is not None and bool(d.get("ok")) != want_ok: raise AssertionError("ok=%s, want %s: %s" % (d.get("ok"), want_ok, d))
    return d

def expect_page(r, must=(), mustnot=()):
    if r.status != 200: raise AssertionError("HTTP %d: %s" % (r.status, r.body[:160]))
    for m in must:
        if m not in r.body: raise AssertionError("missing %r" % m)
    for m in mustnot:
        if m in r.body: raise AssertionError("unexpected %r" % m)
    bad = scripts_ok(r.body)
    if bad: raise AssertionError("broken inline script: " + "; ".join(bad)[:300])
    return "%d KB" % (len(r.body) // 1024)

def stage(): return q("SELECT project_stage, proposal_phase FROM proposals WHERE id = ?", [PID])[0]

CL = "nrg_client_session=" + CS; AD = "nrg_admin_session=" + AS
print("Journey test on inquiry #%d" % PID if not LOCAL else "Journey test, --local-agent: deals + team steps only against " + APP_HOST)
if not LOCAL: reset()
# ---------- initial phase, client ----------
step("client portal renders (initial proposal)", lambda: expect_page(http("GET", "/portal", CL), must=["Initial proposal", 'id="portalSelSave"'], mustnot=['id="portalConfirmBtn"']))
step("client saves section selections", lambda: str(expect_json(http("POST", "/api/portal/selections", CL, {"selected": [0, 1], "note": "journey test"}))["selected"]))
step("client confirm before final is refused gracefully (JSON 400)", lambda: expect_json(http("POST", "/api/portal/confirm", CL, {"selected": [0]}), want_ok=False, status=400)["error"][:50])
def offer_catalog():
    import urllib.parse
    q = urllib.parse.quote(json.dumps({"segment": "team", "packageId": "team-growth", "extraSeats": 3}))
    d = expect_json(http("GET", "/api/admin/offer?quote=" + q, AD), want_ok=True)
    if d.get("monthlyTotal") != 752.97 or d.get("seats") != 8: raise AssertionError("unexpected quote %s" % d)
    a = expect_json(http("GET", "/api/admin/offer?quote=" + urllib.parse.quote(json.dumps({"segment": "solo", "agent": True, "agentTier": "assist"})), AD), want_ok=True)
    if a.get("monthlyTotal") != 49.99: raise AssertionError("Assist should be 49.99 with no MLS line, got %s" % a.get("monthlyTotal"))
    pr = expect_json(http("GET", "/api/admin/offer?quote=" + urllib.parse.quote(json.dumps({"segment": "solo", "agent": True})), AD), want_ok=True)
    if pr.get("monthlyTotal") != 128.99: raise AssertionError("Pro should be 128.99, got %s" % pr.get("monthlyTotal"))
    full = json.loads(http("GET", "/api/admin/offer", AD).body)
    if full["offer"]["agent"]["solo"]["monthly"] != 49.99: raise AssertionError("solo agent price drifted")
    return "team-growth+3 seats 752.97; Assist 49.99; Pro 128.99"
step("2027 offer catalog and quote engine", offer_catalog)
def self_serve_checkout():
    import urllib.parse
    qd = expect_json(http("GET", "/api/checkout/quote?seg=solo&bill=monthly&service=web_pro&service=comp&service=idx", ""), want_ok=True)
    if qd.get("total") != "$158.98": raise AssertionError("basket quote drifted: %s" % qd)
    no = expect_json(http("POST", "/api/checkout/subscribe", "", {"segment": "solo", "packageId": "solo-growth", "email": "journey-test@nrgtech.ca"}), want_ok=False, status=400)
    r = http("POST", "/checkout", "", raw=urllib.parse.urlencode({"segment": "solo", "package": "solo-launch", "billing": "monthly", "email": "journey-test@nrgtech.ca"}).encode(), ctype="application/x-www-form-urlencoded")
    loc = r.headers.get("Location") or r.headers.get("location") or ""
    if r.status != 303 or not loc.startswith("https://checkout.stripe.com/"): raise AssertionError("checkout HTTP %d -> %s %s" % (r.status, loc[:60], r.body[:120]))
    expect_page(http("GET", "/pricing?tab=services", ""), must=['action="/checkout"', 'class="a2-cart"'])
    return "basket $158.98; NRG Agent package refused; Launch -> Stripe (%s)" % ("sandbox" if "cs_test_" in loc else "LIVE")
step("self-serve subscription checkout (Stripe session, no charge)", self_serve_checkout)
# ---- Splice into nrg-ai/scripts/journey_test.py right after the line
#      step("self-serve subscription checkout (Stripe session, no charge)", self_serve_checkout)
# Uses the file's own helpers: q, http, expect_page, expect_json, step.
# DEPLOY-LOCK rule 5: probes /pricing first; on a build where the Team card still says "Subscribe" the step reports "skipped"
# and sends nothing (so it never opens a Stripe session for Team on the old build).
def team_brokerage_demo_only():
    # R2 (2026-11-25) put Team and Brokerage behind a demo while their features were unbuilt. Team sells again since 2026-12-03 (P1-P4), Brokerage
    # since 2026-12-04 (P5): both cards post to /checkout, neither card says "Planned", the Enterprise line still does (multi-office is later),
    # a team or brokerage trial sign-up gets a trial (the journey email already has a waitlist row, so no email goes out; the row is put back).
    for seg in ("team", "brokerage"):
        pg = http("GET", "/pricing?seg=%s&tab=agent" % seg, "")
        expect_page(pg)
        if 'name="agent" value="%s"' % seg not in pg.body: return "skipped: the %s tier is not self-serve on this build" % seg
        if "Planned: lead routing" in pg.body or "Planned: broker console" in pg.body: raise AssertionError("%s card still says a feature is planned" % seg)
    expect_page(http("GET", "/teams-and-brokerages", ""), must=['name="agent" value="team"', 'name="agent" value="brokerage"', "Planned: multi-office"], mustnot=["broker console planned", "A broker console is planned"])
    # the quote endpoint prices both segments (no session is created here)
    expect_json(http("GET", "/api/checkout/quote?seg=team&bill=monthly&service=web_pro", ""), want_ok=True)
    expect_json(http("GET", "/api/checkout/quote?seg=brokerage&bill=monthly&service=web_pro", ""), want_ok=True)
    before = q("SELECT segment, status, trial_ends FROM nrg_agent_waitlist WHERE email = ?", ["journey-test@nrgtech.ca"])
    try:
        for seg in ("team", "brokerage"):
            tt = expect_json(http("POST", "/api/nrg-agent/trial", "", {"name": "Journey Test", "email": "journey-test@nrgtech.ca", "segment": seg, "consent": True, "source": "journey"}))
            if tt.get("demo"): raise AssertionError("a %s sign-up still answers with a demo: %s" % (seg, tt))
    finally:
        if before: q("UPDATE nrg_agent_waitlist SET segment = ?, status = ?, trial_ends = ? WHERE email = ?", [before[0]["segment"], before[0]["status"], before[0]["trial_ends"], "journey-test@nrgtech.ca"])
        else: q("DELETE FROM nrg_agent_waitlist WHERE email = ?", ["journey-test@nrgtech.ca"])  # the step created it; remove it
    return "Team and Brokerage cards -> Subscribe (checkout) + trial, no Planned bullets; Enterprise multi-office still Planned"
step("Every NRG Agent plan sells again (Team 2026-12-03, Brokerage 2026-12-04); Enterprise multi-office still planned", team_brokerage_demo_only)
step("unauthenticated portal API returns JSON 401", lambda: expect_json(http("POST", "/api/portal/selections", "x=y", {"selected": [0]}), want_ok=False, status=401) and "ok")
# ---------- admin ----------
step("admin inquiry page renders with 'Finalize as Final Proposal'", lambda: expect_page(http("GET", "/admin/proposals/%d" % PID, AD), must=["Finalized as initial proposal", "Finalize as Final Proposal", "selections"]))
step("admin marks demo booked", lambda: expect_json(http("POST", "/api/admin/proposals/%d/meeting-status" % PID, AD, {"status": "booked"})) and "ok")
step("admin marks demo done", lambda: expect_json(http("POST", "/api/admin/proposals/%d/meeting-status" % PID, AD, {"status": "done"})) and stage()["project_stage"])
def promote():
    pj = q("SELECT proposal_json FROM proposals WHERE id = ?", [PID])[0]["proposal_json"]
    q("INSERT INTO proposal_versions (proposal_id, version_number, proposal_json, revision_notes, created_at) VALUES (?,?,?,?,?)", [PID, 2, pj, "Finalize QA pass (final proposal): journey test", started])
    q("UPDATE proposals SET proposal_phase = 'final' WHERE id = ?", [PID]); return "phase final (simulated finalize, no AI call)"
step("proposal promoted to final", promote)
step("admin page shows final state", lambda: expect_page(http("GET", "/admin/proposals/%d" % PID, AD), must=["Finalized as final proposal"]))
def portal_2027():
    row = q("SELECT proposal_json, project_stage, proposal_phase FROM proposals WHERE id = ?", [PID])[0]
    orig = row["proposal_json"]
    last_event = (q("SELECT COALESCE(MAX(id), 0) AS m FROM project_events WHERE proposal_id = ?", [PID]) or [{"m": 0}])[0]["m"]
    try:
        p = json.loads(orig); cp = p["client_proposal"]; sol = cp["recommended_solution"]
        if len(sol) < 3: raise AssertionError("fixture proposal needs 3+ sections, has %d" % len(sol))
        for i, ids in enumerate([["solo-presence"], ["lseo"], ["solo-pro"]]):
            sol[i]["catalog_service_ids"] = ids; sol[i]["selectable"] = True
            for k in ("price_override", "requires", "locked_when_only", "required"): sol[i].pop(k, None)
        p["pricing_model"] = "2027"; cp["pricing_model"] = "2027"; cp["pricing_segment"] = "solo"
        q("UPDATE proposals SET proposal_json = ?, project_stage = 'meeting_done', proposal_phase = 'final' WHERE id = ?", [json.dumps(p), PID])
        q("DELETE FROM client_selections WHERE proposal_id = ? AND phase = 'final'", [PID])
        expect_page(http("GET", "/portal", CL), must=["Your monthly subscription is calculated", 'id="portalConfirmBtn"'])
        expect_page(http("GET", "/admin/proposals/%d" % PID, AD), must=["2027 pricing", "$168.99/mo"])
        expect_json(http("POST", "/api/portal/confirm", CL, {"selected": [0, 1, 2]}))
        st = stage()["project_stage"]
        if st != "client_confirmed": raise AssertionError("stage %s, want client_confirmed (2027 must not auto-settle)" % st)
        pr = http("GET", "/portal", CL); expect_page(pr, must=["Start Your Subscription", "$168.99/mo"])
        if "14-day free trial" not in pr.body and "starts when NRG Agent launches" not in pr.body: raise AssertionError("missing the NRG Agent line ('14-day free trial' once the live-rule update ships, 'starts when NRG Agent launches' before)")
        d = expect_json(http("POST", "/api/portal/checkout", CL))
        if not str(d.get("url", "")).startswith("https://checkout.stripe.com"): raise AssertionError("expected a Stripe subscription checkout URL, got %s" % d)
        return "confirm -> $168.99/mo subscription checkout (Presence + Local SEO + MLS; NRG Agent Pro via its 14-day free trial)"
    finally:
        q("UPDATE proposals SET proposal_json = ?, project_stage = ?, proposal_phase = ? WHERE id = ?", [orig, row["project_stage"], row["proposal_phase"], PID])
        q("DELETE FROM client_selections WHERE proposal_id = ? AND phase = 'final'", [PID])
        q("DELETE FROM project_events WHERE proposal_id = ? AND id > ?", [PID, last_event])
step("2027 proposal: portal confirm opens a subscription checkout (no deposit)", portal_2027)
# ---- Splice into nrg-ai/scripts/journey_test.py right after the line
#      step("2027 proposal: portal confirm opens a subscription checkout (no deposit)", portal_2027)
# Uses the file's own helpers: q, http, expect_page, expect_json, stage, step, PID, CL, AD, uuid.
# DEPLOY-LOCK rule 5: probes for the new pay-card marker first and reports "skipped" on a build without the MLS guard
# (that build also has no has_mls column, so nothing is inserted before the probe passes).
def portal_2027_mls_cover():
    # MLS(R) guard (2026-11-25): when the portal email already pays the MLS line on another active subscription,
    # the proposal checkout leaves it out. The cover is a status 'test' row whose subscription id starts "sub_journeymls_",
    # the only kind of test row the guard counts (and only for journey-test@nrgtech.ca).
    row = q("SELECT proposal_json, project_stage, proposal_phase FROM proposals WHERE id = ?", [PID])[0]
    orig = row["proposal_json"]
    last_event = (q("SELECT COALESCE(MAX(id), 0) AS m FROM project_events WHERE proposal_id = ?", [PID]) or [{"m": 0}])[0]["m"]
    cover_sub = "sub_journeymls_" + uuid.uuid4().hex[:12]
    inserted = False
    try:
        p = json.loads(orig); cp = p["client_proposal"]; sol = cp["recommended_solution"]
        if len(sol) < 3: raise AssertionError("fixture proposal needs 3+ sections, has %d" % len(sol))
        for i, ids in enumerate([["solo-presence"], ["lseo"], ["solo-pro"]]):
            sol[i]["catalog_service_ids"] = ids; sol[i]["selectable"] = True
            for k in ("price_override", "requires", "locked_when_only", "required"): sol[i].pop(k, None)
        p["pricing_model"] = "2027"; cp["pricing_model"] = "2027"; cp["pricing_segment"] = "solo"
        q("UPDATE proposals SET proposal_json = ?, project_stage = 'meeting_done', proposal_phase = 'final' WHERE id = ?", [json.dumps(p), PID])
        q("DELETE FROM client_selections WHERE proposal_id = ? AND phase = 'final'", [PID])
        expect_json(http("POST", "/api/portal/confirm", CL, {"selected": [0, 1, 2]}))
        before = http("GET", "/portal", CL)
        expect_page(before, must=["Start Your Subscription", "$168.99/mo"])
        if 'data-mls-check="1"' not in before.body: return "skipped: MLS guard not live"
        if 'data-mls-covered="1"' in before.body: raise AssertionError("MLS shown as covered with no cover row (fixture email pays MLS somewhere?)")
        q("INSERT INTO nrg_customers (created_at, updated_at, email, segment, billing, agent_tier, has_mls, stripe_session_id, stripe_subscription_id, livemode, status, notes) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
          [started, started, "journey-test@nrgtech.ca", "solo", "monthly", "solo-pro", 1, "cs_" + cover_sub, cover_sub, None, "test", "Journey MLS cover fixture"])
        inserted = True
        expect_page(http("GET", "/portal", CL), must=['data-mls-covered="1"', "already on your NRG Agent subscription", "$89.99/mo"], mustnot=["$168.99/mo"])
        d = expect_json(http("POST", "/api/portal/checkout", CL))
        if not str(d.get("url", "")).startswith("https://checkout.stripe.com"): raise AssertionError("expected a Stripe subscription checkout URL, got %s" % d)
        rows = q("SELECT monthly_total, has_mls FROM nrg_customers WHERE mls_covered_by = ? AND created_at >= ?", [cover_sub, started])
        if not rows: raise AssertionError("checkout row does not record mls_covered_by")
        if abs(float(rows[0]["monthly_total"] or 0) - 89.99) > 0.001 or int(rows[0]["has_mls"] or 0) != 0:
            raise AssertionError("checkout row %s, want monthly_total 89.99 and has_mls 0" % rows[0])
        return "cover row -> portal $89.99/mo, MLS line left out of the Stripe session (unpaid, expires on its own)"
    finally:
        if inserted:
            q("DELETE FROM nrg_customers WHERE stripe_subscription_id = ? OR mls_covered_by = ?", [cover_sub, cover_sub])
        q("UPDATE proposals SET proposal_json = ?, project_stage = ?, proposal_phase = ? WHERE id = ?", [orig, row["project_stage"], row["proposal_phase"], PID])
        q("DELETE FROM client_selections WHERE proposal_id = ? AND phase = 'final'", [PID])
        q("DELETE FROM project_events WHERE proposal_id = ? AND id > ?", [PID, last_event])
step("2027 proposal: MLS already paid on NRG Agent is not billed twice", portal_2027_mls_cover)
step("admin Waitlist and Customers tabs render", lambda: expect_page(http("GET", "/admin/waitlist?tests=1", AD), must=["NRG Agent sign-ups", "founding solo seats", "on trial / trial ended"]) + " / " + expect_page(http("GET", "/admin/customers?view=test", AD), must=["Customers", "MLS® feed", "NRG Agent tenants", "Ottawa Ideal Homes", "/api/admin/agent/tenants/1/feed", "/api/admin/agent/tenants/1/fub", "/api/admin/agent/tenants/1/sms", "/api/admin/agent/tenants/1/website", "/api/admin/agent/tenants/1/mailchimp"]))
def client_journeys():
    # A6 Client journeys (2026-12-15): guarded, a 404 means the page isn't deployed yet. The journey-test row is a test entry:
    # send logs "test_not_sent" and never reaches Resend. Every client_comms / client_journey_actions row it makes is removed.
    import urllib.parse
    r = http("GET", "/admin/journeys?tests=1&f=all", AD)
    if r.status == 404: return "skipped (not deployed)"
    expect_page(r, must=["Client journeys", "Needs you", "Journey Test"])
    row = q("SELECT id FROM nrg_agent_waitlist WHERE email = ?", ["journey-test@nrgtech.ca"])
    if not row: return "list OK; no journey-test sign-up row to open"
    key = "w%d" % row[0]["id"]; em = "journey-test@nrgtech.ca"
    try:
        expect_page(http("GET", "/admin/journeys/" + key, AD), must=["Journey Test", "Write to Journey", "Everything with Journey", 'action="/api/admin/journeys/' + key + '/send"'])
        form0 = lambda d: urllib.parse.urlencode(d).encode()
        def post(path, d):
            r = http("POST", path, AD, raw=form0(d), ctype="application/x-www-form-urlencoded")
            loc = (r.headers.get("Location") or r.headers.get("location") or "")
            if r.status != 303 or "/admin/journeys/" + key not in loc: raise AssertionError("want 303 back to the page, got HTTP %d %s" % (r.status, loc))
            return http("GET", loc.replace(BASE, ""), AD)
        n = post("/api/admin/journeys/" + key + "/note", {"body": "journey note"})
        expect_page(n, must=["Note added.", "journey note"])
        s = post("/api/admin/journeys/" + key + "/send", {"subject": "Journey subject", "body": "journey body", "action_key": "nosignin_24"})
        expect_page(s, must=["Test entry: logged, not sent.", "Journey subject"])
        got = q("SELECT status FROM client_comms WHERE email = ? AND direction = 'out'", [em])
        if not got or any(g["status"] != "test_not_sent" for g in got): raise AssertionError("test send should be logged as test_not_sent, got %s" % got)
        h = q("SELECT state FROM client_journey_actions WHERE email = ? AND action_key = 'nosignin_24'", [em])
        if not h or h[0]["state"] != "handled": raise AssertionError("send should mark the follow-up handled, got %s" % h)
        bad = post("/api/admin/journeys/" + key + "/action", {"action_key": "bogus", "do": "handled"})
        expect_page(bad, must=["Unknown action."])
        # P2 (2026-12-15), guarded: saving a draft (no AI call, so no usage) and the sidebar count
        extra = ""
        c = http("GET", "/api/admin/journeys/count", AD)
        if c.status != 404:
            d = expect_json(c, want_ok=True)
            if not isinstance(d.get("needs"), int): raise AssertionError("count should be a number, got %s" % d)
            sv = post("/api/admin/journeys/" + key + "/draft-save", {"subject": "Journey draft", "body": "journey draft body", "action_key": "day7"})
            expect_page(sv, must=["Draft saved.", "journey draft body", "Draft with NRG AI"])
            dr = q("SELECT direction, kind, status FROM client_comms WHERE email = ? AND direction = 'draft'", [em])
            if not dr or dr[0]["status"] != "draft" or dr[0]["kind"] != "manual": raise AssertionError("draft row wrong: %s" % dr)
            extra = ", draft saved, count %d" % d["needs"]
        # P3 (2026-12-16), guarded: the info@ card renders and Connect answers safely in every state (no Gmail is read here)
        lst = http("GET", "/admin/journeys", AD)
        if "info@ mailbox:" in lst.body:
            c = http("GET", "/admin/journeys/mailbox/connect", AD)
            loc = (c.headers.get("Location") or c.headers.get("location") or "")
            if c.status not in (302, 303) or not (loc.startswith("https://accounts.google.com/") or "/admin/journeys?err=" in loc): raise AssertionError("Connect info@ should go to Google or explain why not, got HTTP %d %s" % (c.status, loc[:80]))
            bad = http("GET", "/admin/journeys/mailbox/callback?code=x&state=journeytest", AD)
            bl = (bad.headers.get("Location") or bad.headers.get("location") or "")
            if "err=" not in bl: raise AssertionError("a callback with a wrong state must be refused, got %s" % bl[:80])
            extra += ", info@ card + connect " + ("to Google" if loc.startswith("https://accounts.google.com/") else "not configured") + ", bad callback refused"
        # P4 (2026-12-16), guarded: website inquiries are on the page; the fixture inquiry (same test email) joins the test person's
        # page instead of a page of its own, and a test send never writes onto the inquiry
        if "Inquiries · " in lst.body:
            iq = http("GET", "/admin/journeys/q%d" % PID, AD)
            il = (iq.headers.get("Location") or iq.headers.get("location") or "")
            if iq.status in (301, 302, 303) and il: iq = http("GET", il.replace(BASE, ""), AD)
            expect_page(iq, must=["Journey Test", "Open inquiry #%d" % PID])
            if 'href="/admin/journeys/q%d' % PID in http("GET", "/admin/journeys?tests=1&f=all", AD).body: raise AssertionError("the fixture inquiry should join the test person, not get its own row")
            leak = q("SELECT COUNT(*) AS c FROM proposal_communications WHERE proposal_id = ? AND body LIKE ?", [PID, "%[sent from Client journeys]"])[0]["c"]
            if leak: raise AssertionError("a test send must not be written onto the inquiry")
            extra += ", inquiries listed, fixture inquiry joined"
        return "list + page, note, test send logged not sent, follow-up handled, bad action refused" + extra
    finally:
        q("DELETE FROM client_comms WHERE email = ?", [em]); q("DELETE FROM client_journey_actions WHERE email = ?", [em])
step("admin Client journeys: list, page, note, test send, follow-up", client_journeys)
def prepare_customer():
    """B1 Prepare a customer (ONBOARD-B1, 2026-12-16): guarded, skipped while Admin → Customers has no "Prepare a customer" card.
    Prepares a 2-person team with journey-prep-* addresses (never emailed), checks the sign-in refusal, sends invitations, signs the
    member in with a code written straight to D1 (no email), then removes every row it made."""
    import hashlib, urllib.parse
    OW, MB = "journey-prep-owner@nrgtech.ca", "journey-prep-member@nrgtech.ca"
    def clean():
        for em in (OW, MB):
            for u in q("SELECT id FROM ag_users WHERE email = ?", [em]):
                for t in ("ag_sessions", "ag_events", "ag_clients", "ag_tasks", "ag_messages"): q("DELETE FROM %s WHERE user_id = ?" % t, [u["id"]])
                q("DELETE FROM ag_users WHERE id = ?", [u["id"]])
            q("DELETE FROM nrg_agent_waitlist WHERE email = ?", [em]); q("DELETE FROM ag_login_codes WHERE email = ?", [em])
        q("DELETE FROM ag_tenants WHERE name = 'Journey Prep Team'")
    page = http("GET", "/admin/customers?view=test", AD)
    if page.status == 200 and "Prepare a customer" not in page.body: return "skipped (not deployed yet)"
    expect_page(page, must=["Prepare a customer", "/api/admin/agent/prepare"])
    clean()
    try:
        form = urllib.parse.urlencode({"name": "Journey Prep Team", "segment": "team", "brokerage": "Journey Brokerage", "trial_start": (datetime.date.today() + datetime.timedelta(days=20)).isoformat(),
                                       "owner_name": "Journey Owner", "owner_email": OW, "members": "Journey Member, " + MB}).encode()
        r = http("POST", "/api/admin/agent/prepare", AD, raw=form, ctype="application/x-www-form-urlencoded")
        loc = r.headers.get("Location") or r.headers.get("location") or ""
        if r.status != 303 or "prep=ok" not in loc: raise AssertionError("prepare: HTTP %d %s" % (r.status, urllib.parse.unquote(loc)[:200]))
        t = q("SELECT id, segment, owner_user_id FROM ag_tenants WHERE name = 'Journey Prep Team'")[0]
        roles = {u["email"]: u for u in q("SELECT id, email, role, tenant_id FROM ag_users WHERE email IN (?, ?)", [OW, MB])}
        if t["segment"] != "team" or roles[OW]["role"] != "owner" or roles[MB]["role"] != "member" or roles[MB]["tenant_id"] != t["id"] or roles[OW]["id"] != t["owner_user_id"]: raise AssertionError("rows wrong: %s %s" % (t, roles))
        if q("SELECT id FROM nrg_agent_waitlist WHERE email = ?", [OW]): raise AssertionError("waitlist row made before invitations")
        A = APP_HOST
        def call(path, body):
            req = urllib.request.Request(A + path, data=json.dumps(body).encode(), method="POST", headers={"User-Agent": UA, "Origin": A, "content-type": "application/json"})
            try: x = OPENER.open(req, timeout=60); return Resp(x.status, x.read().decode("utf-8", "ignore"), dict(x.headers))
            except urllib.error.HTTPError as e: return Resp(e.code, e.read().decode("utf-8", "ignore"), dict(e.headers))
        s = call("/api/auth/start", {"email": MB})
        if s.status != 403 or "being set up" not in s.body: raise AssertionError("sign-in before invitations should be refused: HTTP %d %s" % (s.status, s.body[:160]))
        r = http("POST", "/api/admin/agent/tenants/%d/invite" % t["id"], AD, raw=b"", ctype="application/x-www-form-urlencoded")
        loc = urllib.parse.unquote(r.headers.get("Location") or r.headers.get("location") or "")
        if r.status != 303 or "prep=ok" not in loc or "2 test addresses not emailed" not in loc: raise AssertionError("invite: HTTP %d %s" % (r.status, loc[:200]))
        w = q("SELECT status, segment, trial_ends FROM nrg_agent_waitlist WHERE email = ?", [OW])
        if not w or w[0]["status"] != "trial" or w[0]["segment"] != "team" or not w[0]["trial_ends"]: raise AssertionError("owner waitlist row: %s" % w)
        code = "135792"
        q("INSERT INTO ag_login_codes (email, code_hash, expires_at, created_at) VALUES (?,?,?,?)", [MB, hashlib.sha256((MB + ":" + code).encode()).hexdigest(), (datetime.datetime.utcnow() + datetime.timedelta(minutes=10)).strftime("%Y-%m-%dT%H:%M:%S.000Z"), started])
        v = call("/api/auth/verify", {"email": MB, "code": code}); d = v.json() if v.status == 200 else {}
        if v.status != 200 or d.get("user", {}).get("tenant", {}).get("id") != t["id"] or d["user"]["tenant"]["role"] != "member" or not d.get("access", {}).get("allowed"): raise AssertionError("member sign-in after invitations: HTTP %d %s" % (v.status, v.body[:200]))
        return "prepared tenant %d, refused before, member in after (%s)" % (t["id"], d["access"].get("plan"))
    finally:
        clean()
step("admin Prepare a customer: create, refuse sign-in, invite, member signs in", prepare_customer)
def lead_copy():
    """B2 Lead copy (ONBOARD-B2, 2026-12-17): guarded, skipped while Admin → Customers has no "Lead copy" card. On a throw-away tenant:
    bad target refused, a journey-* target saved OFF, Send test logged as sent (journey addresses are never emailed), turned on, shown
    on the card, removed; then every row it made is deleted. The lead hook itself is covered by the local harness (test_leadcopy_local.mjs)."""
    import urllib.parse
    NAME, DROP = "Journey Lead Copy", "journey-leadcopy@nrgtech.ca"
    def clean():
        for t in q("SELECT id FROM ag_tenants WHERE name = ?", [NAME]):
            try: q("DELETE FROM ag_lead_copies WHERE tenant_id = ?", [t["id"]])
            except Exception: pass
            q("DELETE FROM ag_tenants WHERE id = ?", [t["id"]])
    page = http("GET", "/admin/customers?view=test", AD)
    if page.status == 200 and "Lead copy to the team" not in page.body: return "skipped (not deployed yet)"
    clean()
    now = datetime.datetime.utcnow().strftime("%Y-%m-%dT%H:%M:%S.000Z")
    q("INSERT INTO ag_tenants (slug, name, segment, owner_user_id, settings_json, created_at, updated_at) VALUES (NULL, ?, 'team', NULL, '{}', ?, ?)", [NAME, now, now])
    tid = q("SELECT id FROM ag_tenants WHERE name = ?", [NAME])[0]["id"]
    def post(path, form):
        r = http("POST", path, AD, raw=urllib.parse.urlencode(form).encode(), ctype="application/x-www-form-urlencoded")
        return r.status, urllib.parse.unquote(r.headers.get("Location") or r.headers.get("location") or "")
    try:
        st, loc = post("/api/admin/agent/tenants/%d/leadcopy" % tid, {"target": "ftp://example.com/x"})
        if st != 303 or "lc=error" not in loc: raise AssertionError("a bad target should be refused: HTTP %d %s" % (st, loc[:160]))
        st, loc = post("/api/admin/agent/tenants/%d/leadcopy" % tid, {"target": DROP})
        if st != 303 or "lc=ok" not in loc or "OFF" not in loc: raise AssertionError("save: HTTP %d %s" % (st, loc[:160]))
        st, loc = post("/api/admin/agent/tenants/%d/leadcopy/test" % tid, {})
        if st != 303 or "lc=ok" not in loc: raise AssertionError("test send: HTTP %d %s" % (st, loc[:200]))
        c = q("SELECT status, test FROM ag_lead_copies WHERE tenant_id = ?", [tid])
        if len(c) != 1 or c[0]["status"] != "sent" or c[0]["test"] != 1: raise AssertionError("test copy row: %s" % c)
        st, loc = post("/api/admin/agent/tenants/%d/leadcopy" % tid, {"on": "1"})
        if "is ON" not in loc: raise AssertionError("turn on: %s" % loc[:160])
        expect_page(http("GET", "/admin/customers?view=test", AD), must=['data-leadcopy-tenant="%d"' % tid, DROP, "Turn off"])
        st, loc = post("/api/admin/agent/tenants/%d/leadcopy" % tid, {"remove": "1"})
        if "removed" not in loc: raise AssertionError("remove: %s" % loc[:160])
        return "tenant %d: refused bad target, saved OFF, test logged not emailed, on, removed" % tid
    finally:
        clean()
step("admin Lead copy: save, test, on, remove", lead_copy)
def send_domain():
    """B7 Sending domain (ONBOARD-B7, 2026-12-17): guarded, skipped while Admin → Customers has no "Sending domain" card. On a throw-away
    tenant it checks only what makes no Resend call (adding a real domain would create it in NRGTech's Resend account): the card lists the
    tenant, bad and nrgtech.ca domains are refused, check / on / test without a domain are refused; then the tenant is deleted."""
    import urllib.parse
    NAME = "Journey Send Domain"
    def clean():
        for t in q("SELECT id FROM ag_tenants WHERE name = ?", [NAME]): q("DELETE FROM ag_tenants WHERE id = ?", [t["id"]])
    page = http("GET", "/admin/customers?view=test", AD)
    if page.status == 200 and 'id="senddomain"' not in page.body: return "skipped (not deployed yet)"
    clean()
    now = datetime.datetime.utcnow().strftime("%Y-%m-%dT%H:%M:%S.000Z")
    q("INSERT INTO ag_tenants (slug, name, segment, owner_user_id, settings_json, created_at, updated_at) VALUES (NULL, ?, 'team', NULL, '{}', ?, ?)", [NAME, now, now])
    tid = q("SELECT id FROM ag_tenants WHERE name = ?", [NAME])[0]["id"]
    def post(form):
        r = http("POST", "/api/admin/agent/tenants/%d/senddomain" % tid, AD, raw=urllib.parse.urlencode(form).encode(), ctype="application/x-www-form-urlencoded")
        return r.status, urllib.parse.unquote(r.headers.get("Location") or r.headers.get("location") or "")
    try:
        expect_page(http("GET", "/admin/customers?view=test", AD), must=['data-senddomain-tenant="%d"' % tid, "Add in Resend"])
        for form, why in (({"action": "add", "domain": "not a domain"}, "bad domain"), ({"action": "add", "domain": "mail.nrgtech.ca"}, "nrgtech.ca domain"), ({"action": "check"}, "check without a domain"), ({"action": "on"}, "on without a domain"), ({"action": "test", "test_to": "journey-sd@nrgtech.ca"}, "test without a domain")):
            st, loc = post(form)
            if st != 303 or "sd=error" not in loc: raise AssertionError("%s should be refused: HTTP %d %s" % (why, st, loc[:160]))
        if "send_domain" in (q("SELECT settings_json FROM ag_tenants WHERE id = ?", [tid])[0]["settings_json"] or ""): raise AssertionError("a refused add saved something")
        return "tenant %d: card row, 5 refusals, nothing saved, no Resend call" % tid
    finally:
        clean()
step("admin Sending domain: card and refusals (no Resend call)", send_domain)
def followups():
    """B4 Follow-ups (ONBOARD-B4, 2026-12-17): guarded, skipped while app.nrgtech.ca/follow-ups still redirects (not deployed). The journey owner
    opens the page (suggested steps, no inline script), a bad day is refused, a save OFF is stored, the journey member gets the owner-only page,
    /app.js has the More button; the journey tenant's settings_json is put back exactly as it was. Nothing is drafted or sent."""
    import hashlib, urllib.parse
    A = APP_HOST
    def call(method, path, form=None, cookie=""):
        data = urllib.parse.urlencode(form).encode() if form is not None else None
        hdrs = {"User-Agent": UA, "Origin": A, "Cookie": cookie}
        if data is not None: hdrs["content-type"] = "application/x-www-form-urlencoded"
        req = urllib.request.Request(A + path, data=data, method=method, headers=hdrs)
        try: x = OPENER.open(req, timeout=60); return Resp(x.status, x.read().decode("utf-8", "ignore"), dict(x.headers))
        except urllib.error.HTTPError as e: return Resp(e.code, e.read().decode("utf-8", "ignore"), dict(e.headers))
    def signin(em, code):
        q("INSERT INTO ag_login_codes (email, code_hash, expires_at, created_at) VALUES (?,?,?,?)", [em, hashlib.sha256((em + ":" + code).encode()).hexdigest(), (datetime.datetime.utcnow() + datetime.timedelta(minutes=10)).strftime("%Y-%m-%dT%H:%M:%S.000Z"), started])
        req = urllib.request.Request(A + "/api/auth/verify", data=json.dumps({"email": em, "code": code}).encode(), method="POST", headers={"User-Agent": UA, "Origin": A, "content-type": "application/json"})
        try: x = OPENER.open(req, timeout=60); hd = dict(x.headers)
        except urllib.error.HTTPError as e: raise AssertionError("sign-in %s: HTTP %d" % (em, e.code))
        ck = re.search(r"ag_session=([a-f0-9]{64})", hd.get("Set-Cookie") or hd.get("set-cookie") or "")
        if not ck: raise AssertionError("sign-in %s: no session" % em)
        return "ag_session=" + ck.group(1)
    em, mem = "journey-test@nrgtech.ca", "journey-member@nrgtech.ca"
    owner = signin(em, "864209")
    pg = call("GET", "/follow-ups", cookie=owner)
    if pg.status in (301, 302, 303): return "skipped (not deployed yet)"
    tid = q("SELECT tenant_id FROM ag_users WHERE email = ?", [em])[0]["tenant_id"]
    if tid == 1: raise AssertionError("journey account must never sit on tenant 1")
    before = q("SELECT settings_json FROM ag_tenants WHERE id = ?", [tid])[0]["settings_json"]
    try:
        miss = [k for k in ("Follow up on new leads", "Save follow-ups", "Recent follow-ups") if k not in pg.body]
        if pg.status != 200 or miss:
            tl = re.search(r"<title>([^<]{0,80})", pg.body)
            raise AssertionError("owner page: HTTP %d, missing %s, %d bytes, title %s, ctype %s" % (pg.status, miss, len(pg.body), tl.group(1) if tl else "-", (pg.headers.get("content-type") or pg.headers.get("Content-Type") or "-")[:40]))
        bad = call("POST", "/follow-ups", {"action": "save", "on": "1", "s_buyer_0_day": "0", "s_buyer_0_channel": "email", "s_buyer_0_body": "x"}, cookie=owner)
        if "needs a day from 1 to 60" not in bad.body: raise AssertionError("day 0 should be refused")
        sv = call("POST", "/follow-ups", {"action": "save", "s_lead_0_day": "2", "s_lead_0_channel": "email", "s_lead_0_subject": "Following up", "s_lead_0_body": "Hi {first_name}, journey test."}, cookie=owner)
        st = json.loads(q("SELECT settings_json FROM ag_tenants WHERE id = ?", [tid])[0]["settings_json"] or "{}").get("cadences") or {}
        if "Follow-ups are OFF" not in sv.body or st.get("on") is not False or len((st.get("seqs") or {}).get("lead") or []) != 1: raise AssertionError("save OFF not stored: %s" % json.dumps(st)[:200])
        extra = ""
        if q("SELECT id FROM ag_users WHERE email = ? AND tenant_id = ?", [mem, tid]):
            mp = call("GET", "/follow-ups", cookie=signin(mem, "864210"))
            if mp.status != 403 or "Only the account owner" not in mp.body: raise AssertionError("member page: HTTP %d" % mp.status)
            extra = ", member refused"
        js = call("GET", "/app.js")
        if 'location.href = "/follow-ups"' not in js.body: raise AssertionError("/app.js has no Follow-ups button")
        return "owner page, bad day refused, save OFF stored" + extra + ", More button; settings restored"
    finally:
        q("UPDATE ag_tenants SET settings_json = ? WHERE id = ?", [before, tid])
step("NRG Agent Follow-ups: owner page, save OFF, member refused (nothing sent)", followups)
def import_dates():
    """B5 Import birthdays (ONBOARD-B5, 2026-12-17): guarded, skipped while app.nrgtech.ca/import-dates still redirects (not deployed). The journey
    account previews a one-row CSV (a journey-dates address), imports it as a new client, checks the stored birthday, then deletes that client.
    Nothing is sent to anyone."""
    import hashlib, urllib.parse
    A = APP_HOST
    def call(method, path, form=None, cookie=""):
        data = urllib.parse.urlencode(form).encode() if form is not None else None
        hdrs = {"User-Agent": UA, "Origin": A, "Cookie": cookie}
        if data is not None: hdrs["content-type"] = "application/x-www-form-urlencoded"
        req = urllib.request.Request(A + path, data=data, method=method, headers=hdrs)
        try: x = OPENER.open(req, timeout=60); return Resp(x.status, x.read().decode("utf-8", "ignore"), dict(x.headers))
        except urllib.error.HTTPError as e: return Resp(e.code, e.read().decode("utf-8", "ignore"), dict(e.headers))
    em, probe = "journey-test@nrgtech.ca", "journey-dates@nrgtech.ca"
    q("INSERT INTO ag_login_codes (email, code_hash, expires_at, created_at) VALUES (?,?,?,?)", [em, hashlib.sha256((em + ":" + "864311").encode()).hexdigest(), (datetime.datetime.utcnow() + datetime.timedelta(minutes=10)).strftime("%Y-%m-%dT%H:%M:%S.000Z"), started])
    req = urllib.request.Request(A + "/api/auth/verify", data=json.dumps({"email": em, "code": "864311"}).encode(), method="POST", headers={"User-Agent": UA, "Origin": A, "content-type": "application/json"})
    try: x = OPENER.open(req, timeout=60); hd = dict(x.headers)
    except urllib.error.HTTPError as e: raise AssertionError("sign-in: HTTP %d" % e.code)
    ck = re.search(r"ag_session=([a-f0-9]{64})", hd.get("Set-Cookie") or hd.get("set-cookie") or "")
    if not ck: raise AssertionError("sign-in: no session")
    cookie = "ag_session=" + ck.group(1)
    pg = call("GET", "/import-dates", cookie=cookie)
    if pg.status in (301, 302, 303): return "skipped (not deployed yet)"
    uid = q("SELECT id FROM ag_users WHERE email = ?", [em])[0]["id"]
    csv = "Name,Email,Birthday,Closing Date\r\nJourney Dates Probe," + probe + ",03/04/1980,2021-06-30"
    try:
        if pg.status != 200 or "Birthdays and home anniversaries" not in pg.body: raise AssertionError("upload page: HTTP %d, %d bytes" % (pg.status, len(pg.body)))
        pv = call("POST", "/import-dates", {"action": "preview", "csv": csv}, cookie=cookie)
        if pv.status != 200 or "Check the import" not in pv.body or "match no client" not in pv.body: raise AssertionError("preview: HTTP %d, %s" % (pv.status, "Check the import" in pv.body))
        if q("SELECT id FROM ag_clients WHERE email = ?", [probe]): raise AssertionError("the preview created a client")
        im = call("POST", "/import-dates", {"action": "import", "csv": csv, "order": "mdy", "create": "1", "kind": "other"}, cookie=cookie)
        rows = q("SELECT user_id, birthday, home_anniversary, source, consent_type FROM ag_clients WHERE email = ?", [probe])
        if im.status != 200 or "1 new client added" not in im.body or len(rows) != 1: raise AssertionError("import: HTTP %d, %d rows" % (im.status, len(rows)))
        r = rows[0]
        if r["user_id"] != uid or r["birthday"] != "1980-03-04" or r["home_anniversary"] != "2021-06-30" or r["source"] != "csv" or r["consent_type"]: raise AssertionError("stored: %s" % json.dumps(r))
        return "upload page, preview (nothing written), import as a new client with 1980-03-04 + 2021-06-30, no consent; probe client removed"
    finally:
        q("DELETE FROM ag_clients WHERE email = ?", [probe])
step("NRG Agent Import birthdays: preview, import, stored dates (probe removed, nothing sent)", import_dates)
def forms_b6():
    """B6 Checklists and forms (ONBOARD-B6, 2026-12-17): guarded, skipped while app.nrgtech.ca/forms still redirects (not deployed). The journey
    account makes a buyer-checklist link for a journey-forms probe client (Just the link: no draft, nothing sent), opens it signed out, ticks
    one item and sends it back, then checks the link is done, the PDF row, the to-do and the client's details. Probe client, link, to-do and
    document row are deleted afterwards."""
    import hashlib, urllib.parse
    A = APP_HOST
    def call(method, path, form=None, cookie=""):
        data = urllib.parse.urlencode(form).encode() if form is not None else None
        hdrs = {"User-Agent": UA, "Origin": A, "Cookie": cookie}
        if data is not None: hdrs["content-type"] = "application/x-www-form-urlencoded"
        req = urllib.request.Request(A + path, data=data, method=method, headers=hdrs)
        try: x = OPENER.open(req, timeout=60); return Resp(x.status, x.read().decode("utf-8", "ignore"), dict(x.headers))
        except urllib.error.HTTPError as e: return Resp(e.code, e.read().decode("utf-8", "ignore"), dict(e.headers))
    em, probe = "journey-test@nrgtech.ca", "journey-forms@nrgtech.ca"
    q("INSERT INTO ag_login_codes (email, code_hash, expires_at, created_at) VALUES (?,?,?,?)", [em, hashlib.sha256((em + ":" + "864312").encode()).hexdigest(), (datetime.datetime.utcnow() + datetime.timedelta(minutes=10)).strftime("%Y-%m-%dT%H:%M:%S.000Z"), started])
    req = urllib.request.Request(A + "/api/auth/verify", data=json.dumps({"email": em, "code": "864312"}).encode(), method="POST", headers={"User-Agent": UA, "Origin": A, "content-type": "application/json"})
    try: x = OPENER.open(req, timeout=60); hd = dict(x.headers)
    except urllib.error.HTTPError as e: raise AssertionError("sign-in: HTTP %d" % e.code)
    ck = re.search(r"ag_session=([a-f0-9]{64})", hd.get("Set-Cookie") or hd.get("set-cookie") or "")
    if not ck: raise AssertionError("sign-in: no session")
    cookie = "ag_session=" + ck.group(1)
    pg = call("GET", "/forms", cookie=cookie)
    if pg.status in (301, 302, 303): return "skipped (not deployed yet)"
    uid = q("SELECT id FROM ag_users WHERE email = ?", [em])[0]["id"]
    q("INSERT INTO ag_clients (user_id, name, email, kind, stage, created_at, updated_at) VALUES (?, 'Journey Forms Probe', ?, 'buyer', 'active', ?, ?)", [uid, probe, started, started])
    cid = q("SELECT id FROM ag_clients WHERE user_id = ? AND email = ?", [uid, probe])[0]["id"]
    try:
        if pg.status != 200 or "Checklists and forms" not in pg.body: raise AssertionError("agent page: HTTP %d, %d bytes" % (pg.status, len(pg.body)))
        mk = call("POST", "/forms", {"action": "create_link", "client": str(cid), "form": "buyer_checklist"}, cookie=cookie)
        ln = q("SELECT * FROM ag_form_links WHERE client_id = ?", [cid])
        if mk.status != 200 or len(ln) != 1 or ("/f/" + ln[0]["token"]) not in mk.body: raise AssertionError("create link: HTTP %d, %d links" % (mk.status, len(ln)))
        if q("SELECT id FROM ag_approvals WHERE client_id = ?", [cid]): raise AssertionError("Just the link made a draft")
        tok = ln[0]["token"]
        op = call("GET", "/f/" + tok)
        if op.status != 200 or "Buyer checklist" not in op.body or "Journey Forms Probe" not in op.body: raise AssertionError("client page: HTTP %d" % op.status)
        sb = call("POST", "/f/" + tok, {"action": "submit", "q_pre": "1"})
        l2 = q("SELECT status, done_count, doc_id FROM ag_form_links WHERE id = ?", [ln[0]["id"]])[0]
        if sb.status != 200 or l2["status"] != "done" or l2["done_count"] != 1: raise AssertionError("submit: HTTP %d, %s" % (sb.status, json.dumps(l2)))
        dr = q("SELECT kind, format, size FROM ag_documents WHERE id = ? AND client_id = ?", [l2["doc_id"] or 0, cid])
        if not dr or dr[0]["kind"] != "checklist" or dr[0]["format"] != "pdf" or dr[0]["size"] < 1000: raise AssertionError("pdf row: %s" % dr)
        tk = q("SELECT title FROM ag_tasks WHERE client_id = ? AND source = 'form'", [cid])
        if len(tk) != 1 or "buyer checklist" not in tk[0]["title"]: raise AssertionError("to-do: %s" % tk)
        if "Buyer checklist sent back" not in (q("SELECT details FROM ag_clients WHERE id = ?", [cid])[0]["details"] or ""): raise AssertionError("client details not updated")
        return "agent page, Just the link (no draft), client page signed out, sent back: done, PDF row, to-do, details; probe removed"
    finally:
        q("DELETE FROM ag_tasks WHERE client_id = ?", [cid]); q("DELETE FROM ag_documents WHERE client_id = ?", [cid]); q("DELETE FROM ag_approvals WHERE client_id = ?", [cid])
        q("DELETE FROM ag_form_links WHERE client_id = ?", [cid]); q("DELETE FROM ag_clients WHERE id = ?", [cid])
step("NRG Agent Checklists and forms: link, client page, sent back, PDF + to-do (probe removed, nothing sent)", forms_b6)
def calendly_b3():
    """B3 Calendly bookings (ONBOARD-B3, 2026-12-17): guarded, skipped while app.nrgtech.ca/api/calendly/<id> is not routed (not deployed).
    No Calendly account is touched and nothing is written: the journey team has no Calendly connection, so its webhook URL must answer
    404 "isn't connected" (signed or not), and the staff route must refuse a signed-out POST."""
    import urllib.parse
    tid = q("SELECT tenant_id FROM ag_users WHERE email = ?", ["journey-test@nrgtech.ca"])[0]["tenant_id"]
    if q("SELECT id FROM ag_connections WHERE tenant_id = ? AND kind = 'calendly'", [tid]): raise AssertionError("journey tenant unexpectedly has a Calendly connection")
    def post(base, path, body, ctype, extra=None):
        hdrs = {"User-Agent": UA, "content-type": ctype}; hdrs.update(extra or {})
        req = urllib.request.Request(base + path, data=body.encode(), method="POST", headers=hdrs)
        try: x = OPENER.open(req, timeout=60); return Resp(x.status, x.read().decode("utf-8", "ignore"), dict(x.headers))
        except urllib.error.HTTPError as e: return Resp(e.code, e.read().decode("utf-8", "ignore"), dict(e.headers))
    r = post(APP_HOST, "/api/calendly/%d" % tid, json.dumps({"event": "invitee.created", "payload": {}}), "application/json", {"Calendly-Webhook-Signature": "t=1,v1=" + "0" * 64})
    if r.status == 401 and "sign in" in r.body.lower(): return "skipped (not deployed yet)"
    if r.status != 404 or "isn't connected" not in r.body: raise AssertionError("webhook for a team without Calendly: HTTP %d %s" % (r.status, r.body[:120]))
    site = "http://127.0.0.1:8792" if LOCAL else BASE  # the onboard build copy's site server when local
    a = post(site, "/api/admin/agent/tenants/%d/calendly" % tid, urllib.parse.urlencode({"action": "on"}), "application/x-www-form-urlencoded", {"Origin": site})
    if a.status == 303 and "cal=ok" in (a.headers.get("Location") or a.headers.get("location") or ""): raise AssertionError("staff route accepted a signed-out POST")
    if q("SELECT id FROM ag_connections WHERE tenant_id = ? AND kind = 'calendly'", [tid]): raise AssertionError("a Calendly connection appeared")
    return "webhook URL routed (404 for a team without Calendly), staff route refuses signed out (HTTP %d), nothing written" % a.status
step("NRG Agent Calendly bookings: webhook routed, staff route guarded (no Calendly call, nothing written)", calendly_b3)
def google_ads():
    # Read-only Google Ads panel (2026-11-11): the page must render whether or not the GOOGLE_ADS_* secrets exist, and the
    # report route must answer JSON in every state: not_configured (missing secrets listed by name), ok (report), or upstream_error.
    expect_page(http("GET", "/admin/google-ads", AD), must=["Google Ads", 'id="gadsContent"', "Open Google Ads"])
    d = expect_json(http("GET", "/api/admin/google-ads/report", AD), want_ok=None)
    if d.get("ok") and d.get("connected"): return "connected to %s: %d campaigns, %s impressions in 30 days" % (d.get("customerName") or d.get("customerId"), len(d.get("campaigns") or []), (d.get("totals") or {}).get("impressions"))
    if d.get("error") == "not_configured" and d.get("missing"): return "not configured (missing %s)" % ", ".join(d["missing"])
    raise AssertionError("unexpected report state: %s" % json.dumps(d)[:200])
step("admin Google Ads panel renders and its report route answers cleanly", google_ads)
step("legacy inquiry shows its pricing model", lambda: expect_page(http("GET", "/admin/proposals/%d" % PID, AD), must=["Pricing model: legacy"]))
# ---------- final phase, client ----------
step("client portal renders (final proposal + Confirm)", lambda: expect_page(http("GET", "/portal", CL), must=["Final proposal", 'id="portalConfirmBtn"']))
step("paid path: confirm with a paid section", lambda: expect_json(http("POST", "/api/portal/confirm", CL, {"selected": [0, 2]})) and stage()["project_stage"])
def paid_checkout():
    d = expect_json(http("POST", "/api/portal/checkout", CL))
    if not str(d.get("url", "")).startswith("https://checkout.stripe.com"): raise AssertionError("expected a Stripe checkout URL, got %s" % d.get("url"))
    return "Stripe checkout session created (unpaid, expires on its own)"
step("paid path: checkout reaches Stripe", paid_checkout)
def back_to_confirm():
    q("UPDATE proposals SET project_stage = 'meeting_done' WHERE id = ?", [PID]); q("DELETE FROM client_selections WHERE proposal_id = ? AND phase = 'final'", [PID]); return "reset to meeting_done"
step("reset for zero-downpayment path", back_to_confirm)
def zero_confirm():
    expect_json(http("POST", "/api/portal/confirm", CL, {"selected": [0, 1]}))
    st = stage()["project_stage"]
    if st != "paid": raise AssertionError("stage %s, want paid (auto-settled)" % st)
    return "auto-settled to paid"
step("zero path: confirming free sections settles with no payment", zero_confirm)
step("zero path: Continue button endpoint answers OK", lambda: expect_json(http("POST", "/api/portal/checkout", CL)).get("url"))
step("client portal renders confirmed state", lambda: expect_page(http("GET", "/portal", CL), must=["Confirmed"]))
# ---------- NDA + intake ----------
step("admin generates NDA", lambda: expect_json(http("POST", "/api/admin/proposals/%d/generate-nda" % PID, AD)) and "ok")
step("client NDA page renders", lambda: expect_page(http("GET", "/portal/nda", CL)))
step("client signs NDA", lambda: expect_json(http("POST", "/api/portal/nda/sign", CL, {"signedName": "Journey Test"})) and stage()["project_stage"])
step("admin generates intake form", lambda: expect_json(http("POST", "/api/admin/proposals/%d/generate-intake-form" % PID, AD)) and "ok")
def draft_hidden():
    r = http("GET", "/portal/intake", CL)
    if r.status not in (302, 303): raise AssertionError("draft intake reachable by client (HTTP %d)" % r.status)
    page = http("GET", "/portal", CL)
    if "Fill Out Form" in page.body: raise AssertionError("portal shows the draft intake form")
    return "client is redirected; portal shows no form"
step("draft intake form is hidden from the client", draft_hidden)
step("admin intake preview renders", lambda: expect_page(http("GET", "/admin/proposals/%d/intake-preview" % PID, AD), must=["Preview for NRGTech", "disabled in preview", "Draft"]))
step("admin page shows draft intake with Confirm & Send and Revise", lambda: expect_page(http("GET", "/admin/proposals/%d" % PID, AD), must=["Confirm &amp; Send to Client", "Revise With NRG AI", "intakeModalOverlay"]))
step("intake revise refuses empty instructions (JSON 400)", lambda: expect_json(http("POST", "/api/admin/proposals/%d/intake-revise" % PID, AD, {}), want_ok=False, status=400)["error"][:40])
step("intake chat refuses empty history (JSON 400)", lambda: expect_json(http("POST", "/api/admin/proposals/%d/intake-chat" % PID, AD, {"history": []}), want_ok=None, status=400) and "ok")
def send_intake():
    d = expect_json(http("POST", "/api/admin/proposals/%d/intake-send" % PID, AD, {"notify": False}))
    if d.get("emailed"): raise AssertionError("emailed although notify=false")
    return "sent, no email"
step("admin confirms and sends intake form (email off)", send_intake)
step("admin page shows intake as sent", lambda: expect_page(http("GET", "/admin/proposals/%d" % PID, AD), must=["Sent to the client"]))
step("client portal shows the intake form card", lambda: expect_page(http("GET", "/portal", CL), must=["Fill Out Form"]))
step("client intake page renders", lambda: expect_page(http("GET", "/portal/intake", CL)))
def intake_submit():
    fj = json.loads(q("SELECT form_json FROM intake_forms WHERE proposal_id = ?", [PID])[0]["form_json"])
    b = "----nrgjourney" + uuid.uuid4().hex; parts = []
    for sec in fj.get("sections", []):
        for f in sec.get("fields", []):
            if f.get("type") == "file": continue
            val = (f.get("options") or ["test"])[0] if f.get("type") in ("select", "radio") else "journey test"
            parts.append("--%s\r\nContent-Disposition: form-data; name=\"%s\"\r\n\r\n%s\r\n" % (b, f["key"], val))
    raw = ("".join(parts) + "--%s--\r\n" % b).encode()
    r = http("POST", "/portal/intake/submit", CL, raw=raw, ctype="multipart/form-data; boundary=" + b)
    if r.status not in (302, 303): raise AssertionError("HTTP %d: %s" % (r.status, r.body[:160]))
    st = stage()["project_stage"]
    if st != "form_submitted": raise AssertionError("stage %s, want form_submitted" % st)
    return "stage form_submitted"
step("client submits intake form", intake_submit)
step("client portal renders after intake", lambda: expect_page(http("GET", "/portal", CL), must=["Submitted"]))
step("admin inquiry page renders at the end", lambda: expect_page(http("GET", "/admin/proposals/%d" % PID, AD)))
def agent_app():
    import hashlib, urllib.request
    A = "https://app.nrgtech.ca"
    def call(method, path, body=None, cookie="", headers=None):
        data = json.dumps(body).encode() if body is not None else None
        hdrs = {"User-Agent": UA, "Origin": A, "content-type": "application/json", "Cookie": cookie}; hdrs.update(headers or {})
        req = urllib.request.Request(A + path, data=data, method=method, headers=hdrs)
        try:
            r = OPENER.open(req, timeout=60); return Resp(r.status, r.read().decode("utf-8", "ignore"), dict(r.headers))
        except urllib.error.HTTPError as e:
            return Resp(e.code, e.read().decode("utf-8", "ignore"), dict(e.headers))
    # wait until app.nrgtech.ca serves the build we just uploaded (the colo answering us has lagged a new version by minutes before)
    want = re.search(r'const AG_BUILD = "([^"]+)"', open(os.path.join('/Users/roozbeh/NRGTech Website-Code-Claude/nrg-ai/scripts', "..", "src", "worker.js"), encoding="utf-8").read())
    if want:
        live = None
        for attempt in range(30):
            try: live = call("GET", "/api/health").json().get("build")
            except Exception: live = None
            if live == want.group(1): break
            time.sleep(5)
        if live != want.group(1): raise AssertionError("app host still serves build %s after 150 s; uploaded %s" % (live, want.group(1)))
    home = call("GET", "/")
    if home.status != 200 or "NRG Agent" not in home.body: raise AssertionError("app home HTTP %d" % home.status)
    js = call("GET", "/app.js")
    bad = scripts_ok("<script>" + js.body + "</script>") + scripts_ok("<script>" + call("GET", "/sw.js").body + "</script>")
    if bad: raise AssertionError("app script broken: " + "; ".join(bad)[:200])
    if call("GET", "/api/me").status != 401: raise AssertionError("/api/me should be 401 when signed out")
    hz = call("GET", "/api/health")
    if hz.status != 200 or not hz.json().get("ok") or not isinstance(hz.json().get("cron_age_s"), int): raise AssertionError("health endpoint: HTTP %d %s" % (hz.status, hz.body[:160]))
    gate = call("POST", "/api/auth/start", {"email": "not-invited-journey@example.com"})
    if gate.status != 403 or not gate.json().get("waitlist"): raise AssertionError("beta gate open: HTTP %d %s" % (gate.status, gate.body[:120]))
    em = "journey-test@nrgtech.ca"; code = "135790"
    q("INSERT INTO ag_login_codes (email, code_hash, expires_at, created_at) VALUES (?,?,?,?)", [em, hashlib.sha256((em + ":" + code).encode()).hexdigest(), (datetime.datetime.utcnow() + datetime.timedelta(minutes=10)).strftime("%Y-%m-%dT%H:%M:%S.000Z"), started])
    v = call("POST", "/api/auth/verify", {"email": em, "code": code})
    ck = re.search(r"ag_session=([a-f0-9]{64})", v.headers.get("Set-Cookie") or v.headers.get("set-cookie") or "")
    if v.status != 200 or not ck: raise AssertionError("sign-in failed: HTTP %d %s" % (v.status, v.body[:160]))
    cookie = "ag_session=" + ck.group(1)
    t = call("GET", "/api/today", cookie=cookie).json()
    if not t.get("ok"): raise AssertionError("today failed: %s" % t)
    # P1 Today v2 (2026-12-03): tiles, one ranked list (needs_count = its length), schedule, pipeline, buyers, closings, touch; v1 fields still there
    if t.get("v2") != 2 or t.get("v2_error"): raise AssertionError("today v2 missing or errored: %s" % str({k: t.get(k) for k in ("v2", "v2_error")}))
    for k in ("tiles", "needs", "needs_count", "schedule", "pipeline", "buyers", "closings", "touch", "leads", "summary", "overdue", "today", "upcoming", "followups"):
        if k not in t: raise AssertionError("today v2 lacks %r" % k)
    if sorted(t["tiles"].keys()) != ["closings", "leads", "needs", "schedule"] or t["needs_count"] != len(t["needs"]) or [p["key"] for p in t["pipeline"]] != ["new", "active", "offer", "conditional", "firm", "closed"]: raise AssertionError("today v2 shape: %s" % str(t["tiles"])[:200])
    if t["tiles"]["needs"]["n"] != t["needs_count"] or t["tiles"]["schedule"]["n"] != len(t["schedule"]): raise AssertionError("today v2 tile counts disagree with the lists")
    for r in t["needs"]:
        if r.get("tone") not in ("red", "amber", "grey") or not r.get("title") or not r.get("action", {}).get("kind"): raise AssertionError("needs row shape: %s" % r)
    # Phase 1 step 1: every user has a tenant, OIH is tenant 1, connections list + sealed-credential round trip work live
    me = call("GET", "/api/me", cookie=cookie).json()
    if not (me.get("ok") and (me.get("user") or {}).get("tenant", {}).get("id")): raise AssertionError("no tenant on /api/me: %s" % me)
    # go-live: /api/me carries the plan; the journey account is internal, an unknown email is refused with a reason, the public trial sign-up works end to end
    if not ((me.get("access") or {}).get("allowed") and me["access"].get("plan") == "internal" and me["access"].get("mls")): raise AssertionError("access on /api/me: %s" % me.get("access"))
    if gate.json().get("reason") != "no_account": raise AssertionError("gate reason: %s" % gate.body[:160])
    tr = http("POST", "/api/nrg-agent/trial", "", {"name": "Journey Test", "email": em, "segment": "solo", "consent": True, "source": "journey"})
    if tr.status != 200 or not tr.json().get("ok") or not tr.json().get("trial_ends"): raise AssertionError("trial sign-up: HTTP %d %s" % (tr.status, tr.body[:160]))
    wl = q("SELECT status, trial_ends, plan FROM nrg_agent_waitlist WHERE email = ?", [em])
    if not wl or wl[0]["status"] != "test" or not wl[0]["trial_ends"]: raise AssertionError("trial row: %s" % wl)
    nc = http("POST", "/api/nrg-agent/trial", "", {"name": "x", "email": "nobody@example.com", "segment": "solo", "consent": False})
    if nc.status != 400: raise AssertionError("trial without consent should be 400, got %d" % nc.status)
    # go-live step 1: the owner's Set up checklist and self-serve connection routes answer (owner-only; nothing is bought or connected here)
    su = call("GET", "/api/setup", cookie=cookie).json()
    if not (su.get("ok") and su.get("owner") and len(su.get("items") or []) >= 8 and "seats" in su): raise AssertionError("setup checklist: %s" % str(su)[:200])
    if call("POST", "/api/setup/sms", {"area_code": "000"}, cookie=cookie).status != 400: raise AssertionError("setup sms should refuse a bad area code")
    if call("POST", "/api/setup/feed", {"board": ""}, cookie=cookie).status != 400: raise AssertionError("setup feed should require a board")
    if not call("POST", "/api/setup/dismiss", {"hidden": False}, cookie=cookie).json().get("ok"): raise AssertionError("setup dismiss failed")
    # brief A (2026-11-09): the occasions tool answers (the journey account has no CRM dates, so count is 0 with a truthful note)
    oc = call("POST", "/api/tools/run", {"name": "upcoming_occasions", "input": {"days": 30}}, cookie=cookie).json()
    if not (oc.get("ok") and oc["result"].get("count") == 0 and "No client record" in (oc["result"].get("note") or "")): raise AssertionError("occasions tool: %s" % str(oc)[:200])
    # go-live step 3: export works, deletion demands the exact email (and refuses the internal journey account), support needs text, honeypot swallows bots
    ex = call("GET", "/api/account/export", cookie=cookie)
    if ex.status != 200 or "attachment" not in (ex.headers.get("Content-Disposition") or ex.headers.get("content-disposition") or "") or ex.json().get("profile", {}).get("email") != em: raise AssertionError("account export: HTTP %d" % ex.status)
    if call("POST", "/api/account/delete", {"confirm": "wrong"}, cookie=cookie).status != 400: raise AssertionError("delete with a wrong confirmation should be 400")
    dl = call("POST", "/api/account/delete", {"confirm": em}, cookie=cookie)
    if dl.status != 400 or "NRGTech-managed" not in dl.body: raise AssertionError("internal account deletion should be refused: HTTP %d %s" % (dl.status, dl.body[:120]))
    if call("POST", "/api/support", {"message": ""}, cookie=cookie).status != 400: raise AssertionError("support with no text should be 400")
    # go-live step 5: the trial-started landing page, the assets route and attribution on the trial row
    st = http("GET", "/nrg-agent/started?seg=solo", "")
    if st.status != 200 or "Your trial" not in st.body or "noindex" not in st.body or 'event: "trial_started"' not in st.body: raise AssertionError("trial started page: HTTP %d" % st.status)
    if http("GET", "/assets/does-not-exist.png", "").status != 404: raise AssertionError("missing asset should be 404")
    tr2 = http("POST", "/api/nrg-agent/trial", "", {"name": "Journey Test", "email": em, "segment": "solo", "consent": True, "source": "journey", "attrib": json.dumps({"ts": 1, "utm_source": "journey", "utm_campaign": "gate", "landing": "/nrg-agent"})})
    if tr2.status != 200 or not tr2.json().get("ok"): raise AssertionError("trial re-post with attribution: HTTP %d" % tr2.status)
    if "journey" not in (q("SELECT utm_json FROM nrg_agent_waitlist WHERE email = ?", [em])[0]["utm_json"] or ""): raise AssertionError("utm_json not stored on the trial row")
    hp = http("POST", "/api/nrg-agent/trial", "", {"name": "Bot", "email": "journey-honeypot@example.com", "segment": "solo", "consent": True, "website": "spam"})
    if hp.status != 200 or q("SELECT COUNT(*) AS c FROM nrg_agent_waitlist WHERE email = ?", ["journey-honeypot@example.com"])[0]["c"] != 0: raise AssertionError("honeypot should answer ok and store nothing")
    oih = q("SELECT id, name, owner_user_id FROM ag_tenants WHERE id = 1")
    if not oih or oih[0]["name"] != "Ottawa Ideal Homes": raise AssertionError("tenant 1 is not Ottawa Ideal Homes: %s" % oih)
    cx = call("GET", "/api/connections", cookie=cookie).json()
    kinds = sorted(c["kind"] for c in cx.get("connections", []))
    if not cx.get("ok") or kinds != ["calendly", "fub", "google", "library", "mailchimp", "microsoft", "simplyrets", "twilio", "website", "whatsapp"]: raise AssertionError("connections list: %s" % cx)
    if not cx.get("encryption"): raise AssertionError("AG_TOKEN_KEY is not set on the Worker")
    feed = [c for c in cx["connections"] if c["kind"] == "simplyrets"][0]
    if not feed.get("managed"): raise AssertionError("MLS feed row should be staff-managed: %s" % feed)
    if not [c for c in cx["connections"] if c["kind"] == "fub"][0].get("managed"): raise AssertionError("FUB row should be staff-managed")
    if not [c for c in cx["connections"] if c["kind"] == "twilio"][0].get("managed"): raise AssertionError("Twilio row should be staff-managed")
    if not [c for c in cx["connections"] if c["kind"] == "website"][0].get("managed"): raise AssertionError("Website row should be staff-managed")
    bad = call("POST", "/api/leads/in", {"name": "x", "email": "x@example.com"}, cookie="")
    if bad.status != 401: raise AssertionError("lead intake without a key should be 401, got %d" % bad.status)
    # brief G (2026-11-09): a key pasted UPPERCASED must still work; refusals are logged and shown in Admin → Customers
    tenant_id = (me.get("user") or {}).get("tenant", {}).get("id")
    mk = http("POST", "/api/admin/agent/tenants/%d/website" % tenant_id, AD, raw=b"label=journey-site", ctype="application/x-www-form-urlencoded")
    loc = mk.headers.get("Location") or mk.headers.get("location") or ""
    km = re.search(r"nrgl_[a-f0-9]{32}", urllib.parse.unquote(loc))
    if mk.status != 303 or not km: raise AssertionError("make lead key: HTTP %d %s" % (mk.status, loc[:120]))
    up = None
    for attempt in range(8):  # the app host can lag the new version by up to a minute right after an upload (edge propagation); the old code has no lowercase step
        up = call("POST", "/api/leads/in", {"name": "Journey Lead", "email": "journey-lead@example.com", "message": "journey"}, cookie="", headers={"Authorization": "Bearer " + km.group(0).upper()})
        if up.status == 200: break
        time.sleep(5)
    if up.status != 200 or not up.json().get("ok"): raise AssertionError("uppercased lead key refused after retries: HTTP %d %s" % (up.status, up.body[:160]))
    wrong = call("POST", "/api/leads/in", {"name": "x", "email": "x@example.com"}, cookie="", headers={"Authorization": "Bearer nrgl_" + "f" * 32})
    if wrong.status != 401: raise AssertionError("wrong lead key should be 401, got %d" % wrong.status)
    if not q("SELECT id FROM ag_events WHERE type = 'lead_refused' AND detail LIKE 'Unknown lead key.%' ORDER BY id DESC LIMIT 1"): raise AssertionError("no lead_refused event logged")
    expect_page(http("GET", "/admin/customers?view=test", AD), must=["Last refused lead", "Last lead "])
    # the public Twilio webhook must refuse an unsigned post (403 once the Twilio secrets are set; 503 before)
    tw = call("POST", "/api/sms/twilio", None, cookie="")
    req = urllib.request.Request(A + "/api/sms/twilio", data=b"MessageSid=SMx&From=%2B16135550100&To=%2B13434594450&Body=hi", method="POST", headers={"User-Agent": UA, "content-type": "application/x-www-form-urlencoded"})
    try: OPENER.open(req, timeout=30); raise AssertionError("unsigned Twilio post was accepted")
    except urllib.error.HTTPError as e:
        if e.code not in (403, 503): raise AssertionError("unsigned Twilio post: HTTP %d" % e.code)
    st = call("POST", "/api/connections/simplyrets/selftest", {}, cookie).json()
    if not st.get("roundtrip") or (st.get("listed") or {}).get("status") != "connected": raise AssertionError("sealed-credential self-test failed: %s" % st)
    # Phase 1 step 2: VAPID keys on the Worker, brief-time setting, and the job runner (forced brief for the test user only)
    pk = call("GET", "/api/push/key", cookie=cookie).json()
    if not pk.get("key"): raise AssertionError("VAPID keys are not set on the Worker: %s" % pk)
    if call("POST", "/api/settings", {"brief_time": "07:30"}, cookie).json().get("settings", {}).get("brief_time") != "07:30": raise AssertionError("settings save failed")
    # one undated to-do for today so the brief goes through Haiku (about $0.0005), then everything is cleaned up
    import zoneinfo
    today_to = datetime.datetime.now(zoneinfo.ZoneInfo("America/Toronto")).strftime("%Y-%m-%d")
    q("INSERT INTO ag_tasks (user_id, title, due_date, status, source, created_at) VALUES ((SELECT id FROM ag_users WHERE email = ?), 'Journey lender call for the Elm Street buyers', ?, 'open', 'journey', ?)", [em, today_to, started])
    cr = call("POST", "/api/cron/run", {}, cookie).json()
    hist = call("GET", "/api/chat/history", cookie=cookie).json().get("messages", [])
    brief = [m for m in hist if m["role"] == "assistant" and str(m.get("text", "")).startswith("Morning brief")]
    q("DELETE FROM ag_tasks WHERE user_id = (SELECT id FROM ag_users WHERE email = ?) AND source = 'journey'", [em])
    q("DELETE FROM ag_messages WHERE user_id = (SELECT id FROM ag_users WHERE email = ?) AND (text LIKE 'Morning brief%' OR text LIKE 'Evening wrap%')", [em])
    q("UPDATE ag_users SET last_wrap_date = NULL WHERE email = ?", [em])
    if not any(m["role"] == "assistant" and str(m.get("text", "")).startswith("Evening wrap") for m in hist): raise AssertionError("evening wrap not in chat history")
    if not cr.get("ok") or cr.get("briefs") != 1 or cr.get("errors"): raise AssertionError("job runner: %s" % cr)
    if not brief or "lender" not in brief[-1]["text"].lower(): raise AssertionError("brief missing or does not mention the to-do: %s" % (brief[-1]["text"][:200] if brief else None))
    q("UPDATE ag_users SET last_brief_date = NULL WHERE email = ?", [em])
    # Phase 1 step 3: Outlook connect flow is wired to the Entra app (no real sign-in here)
    c = call("GET", "/api/connect/microsoft", cookie=cookie)
    loc = c.headers.get("Location") or c.headers.get("location") or ""
    if c.status != 302 or not loc.startswith("https://login.microsoftonline.com/common/oauth2/v2.0/authorize?") or "client_id=" not in loc or "redirect_uri=https%3A%2F%2Fapp.nrgtech.ca%2Fapi%2Fconnect%2Fmicrosoft%2Fcallback" not in loc or "Files.Read.All" not in loc: raise AssertionError("connect redirect: %d %s" % (c.status, loc[:140]))
    cb = call("GET", "/api/connect/microsoft/callback?state=bogus&code=x", cookie=cookie)
    if cb.status != 302 or "connect_error=" not in (cb.headers.get("Location") or cb.headers.get("location") or ""): raise AssertionError("callback should reject a bad state: %d" % cb.status)
    g = call("GET", "/api/connect/google", cookie=cookie)
    gloc = g.headers.get("Location") or g.headers.get("location") or ""
    if g.status != 302 or not gloc.startswith("https://accounts.google.com/o/oauth2/v2/auth?") or "client_id=" not in gloc or "redirect_uri=https%3A%2F%2Fapp.nrgtech.ca%2Fapi%2Fconnect%2Fgoogle%2Fcallback" not in gloc or "access_type=offline" not in gloc: raise AssertionError("google connect redirect: %d %s" % (g.status, gloc[:140]))
    ml = call("GET", "/api/mail", cookie=cookie).json()
    if not ml.get("ok") or ml.get("connected") is not False: raise AssertionError("mail list: %s" % ml)
    call("POST", "/api/auth/logout", {}, cookie)
    if call("GET", "/api/me", cookie=cookie).status != 401: raise AssertionError("session survived logout")
    return "app.nrgtech.ca: shell + scripts OK, beta gate closed, code sign-in, Today, tenant %s, OIH = tenant 1, connections + sealed credentials OK, VAPID set, brief job ran, Outlook + Google connect wired, logout" % me["user"]["tenant"]["id"]
step("NRG Agent app: sign-in and Today", agent_app)
def agent_deals():
    """Deals + forms Phase 1 (2026-11-20): save_deal and prefill_form through /api/tools/run as the journey account, the checklist,
    the ag_forms row (Phase 2 columns empty), the deal sheet PDF row + bytes, /api/deals; every row made here is removed again."""
    import hashlib
    A = APP_HOST
    def call(method, path, body=None, cookie="", headers=None):
        data = json.dumps(body).encode() if body is not None else None
        hdrs = {"User-Agent": UA, "Origin": A, "content-type": "application/json", "Cookie": cookie}; hdrs.update(headers or {})
        req = urllib.request.Request(A + path, data=data, method=method, headers=hdrs)
        try:
            r = OPENER.open(req, timeout=60); return Resp(r.status, r.read().decode("utf-8", "ignore"), dict(r.headers))
        except urllib.error.HTTPError as e:
            return Resp(e.code, e.read().decode("utf-8", "ignore"), dict(e.headers))
    em = "journey-test@nrgtech.ca"; code = "246813"
    q("INSERT INTO ag_login_codes (email, code_hash, expires_at, created_at) VALUES (?,?,?,?)", [em, hashlib.sha256((em + ":" + code).encode()).hexdigest(), (datetime.datetime.utcnow() + datetime.timedelta(minutes=10)).strftime("%Y-%m-%dT%H:%M:%S.000Z"), started])
    v = call("POST", "/api/auth/verify", {"email": em, "code": code})
    ck = re.search(r"ag_session=([a-f0-9]{64})", v.headers.get("Set-Cookie") or v.headers.get("set-cookie") or "")
    if v.status != 200 or not ck: raise AssertionError("sign-in failed: HTTP %d %s" % (v.status, v.body[:160]))
    cookie = "ag_session=" + ck.group(1)
    uid = q("SELECT id FROM ag_users WHERE email = ?", [em])[0]["id"]
    # send_for_signature / signature_status are Phase 2: not tools yet
    nt = call("POST", "/api/tools/run", {"name": "send_for_signature", "input": {}}, cookie=cookie)
    if nt.status != 400 or "Unknown tool" not in nt.body: raise AssertionError("send_for_signature should not exist yet: HTTP %d %s" % (nt.status, nt.body[:120]))
    sd = call("POST", "/api/tools/run", {"name": "save_deal", "input": {"kind": "buy", "property_address": "7 Journey Way", "property_city": "Ottawa", "price": 650000, "deposit_amount": 30000, "deposit_when": "upon acceptance", "chattels": ["fridge"], "exclusions": ["none"], "rentals": ["none"], "conditions": [{"type": "financing", "deadline": "2026-12-15"}], "parties": [{"role": "buyer", "name": "Journey Buyer", "address": "1 Test St, Ottawa", "email": "journey-buyer@nrgtech.ca"}, {"role": "seller", "name": "Journey Seller"}]}}, cookie=cookie).json()
    res = sd.get("result") or {}
    if not (sd.get("ok") and res.get("ok") and res.get("created") and res.get("parties") == 2 and res.get("status") == "draft"): raise AssertionError("save_deal: %s" % str(sd)[:300])
    deal_id = res["deal_id"]
    pf = call("POST", "/api/tools/run", {"name": "prefill_form", "input": {"form_type": "aps", "deal_id": deal_id}}, cookie=cookie).json()
    res = pf.get("result") or {}
    try:
        if not (pf.get("ok") and res.get("ok") and res.get("form_type") == "aps" and len(res.get("fields") or []) >= 20 and res.get("document_id") and "never sign" in (res.get("reply_rule") or "")): raise AssertionError("prefill_form: %s" % str(pf)[:300])
        missing = res.get("missing") or []
        for want in ("Legal description", "Irrevocable until (date and time)", "Completion date", "RECO registration number"):
            if want not in missing: raise AssertionError("missing list lacks %r: %s" % (want, missing))
        for notwant in ("Deposit amount", "Chattels included", "Buyer(s), full legal names", "Purchase price"):
            if notwant in missing: raise AssertionError("missing list wrongly has %r" % notwant)
        fm = q("SELECT * FROM ag_forms WHERE id = ? AND user_id = ?", [res["form_id"], uid])
        if not fm or fm[0]["form_type"] != "aps" or fm[0]["source"] != "nrg" or fm[0]["esign_status"] != "draft" or fm[0]["document_id"] != res["document_id"] or fm[0]["filled_key"] or fm[0]["envelope_id"] or fm[0]["signed_key"]: raise AssertionError("ag_forms row: %s" % fm)
        if json.loads(fm[0]["field_map_json"]).get("buyer_names") != "Journey Buyer": raise AssertionError("field map buyer_names: %s" % fm[0]["field_map_json"][:200])
        dr = q("SELECT kind, format, size FROM ag_documents WHERE id = ? AND user_id = ?", [res["document_id"], uid])
        if not dr or dr[0]["kind"] != "deal" or dr[0]["format"] != "pdf" or dr[0]["size"] < 1500: raise AssertionError("deal sheet row: %s" % dr)
        f = call("GET", "/api/documents/%d/file" % res["document_id"], cookie=cookie)
        if f.status != 200 or "application/pdf" not in (f.headers.get("Content-Type") or f.headers.get("content-type") or "") or not f.body.startswith("%PDF-"): raise AssertionError("deal sheet file: HTTP %d %s" % (f.status, f.body[:40]))
        ls = call("GET", "/api/deals?filter=active", cookie=cookie).json()
        mine = [d for d in ls.get("deals") or [] if d["id"] == deal_id]
        if not (ls.get("ok") and mine and mine[0]["forms"] and mine[0]["forms"][0]["document_id"] == res["document_id"] and mine[0]["forms"][0]["missing"] == len(missing) and mine[0]["status_label"] == "Draft" and "next_line" in mine[0] and "never signs or sends an offer by itself" in (ls.get("guard") or "") and ls["counts"]["active"] >= 1): raise AssertionError("/api/deals: %s" % str(ls)[:300])
        one = call("GET", "/api/deals/%d" % deal_id, cookie=cookie).json()
        if not (one.get("ok") and one["deal"]["price"] == 650000 and len(one["deal"]["parties"]) == 2 and one["deal"]["conditions"][0]["type"] == "financing" and one["next"]["actions"][0]["action"] == "fill" and [g["group"] for g in one["facts"]][:3] == ["Parties", "Property", "Money"] and len(one["tasks"]) == 1 and one["tasks"][0]["due_date"] == "2026-12-15"): raise AssertionError("/api/deals/<id>: %s" % str(one)[:300])
        # the fill page's API + status: facts land, the mirrored to-dos follow, a collision by bare address returns candidates instead of touching anything
        fx = call("POST", "/api/deals/%d/facts" % deal_id, {"facts": {"legal_description": "LOT 1, PLAN 4M-1, CITY OF OTTAWA", "completion_date": "2027-02-26", "hst": "included in the price"}}, cookie=cookie).json()
        if not (fx.get("ok") and "Legal description" not in fx["missing"] and "Completion date" not in fx["missing"]): raise AssertionError("facts: %s" % str(fx)[:200])
        tk = q("SELECT title, due_date, status FROM ag_tasks WHERE user_id = ? AND source = ? ORDER BY due_date", [uid, "deal:%d" % deal_id])
        if len(tk) != 2 or tk[1]["due_date"] != "2027-02-26" or not tk[1]["title"].startswith("Completion"): raise AssertionError("mirrored to-dos: %s" % tk)
        sd2 = call("POST", "/api/tools/run", {"name": "save_deal", "input": {"kind": "buy", "property_address": "7 Journey Way Unit 2", "property_city": "Ottawa", "price": 1}}, cookie=cookie).json()
        amb = call("POST", "/api/tools/run", {"name": "save_deal", "input": {"property_address": "7 Journey", "price": 2}}, cookie=cookie).json()
        if not (sd2["result"].get("ok") and amb["result"].get("error") and amb["result"].get("candidates") and len(amb["result"]["candidates"]) == 2): raise AssertionError("collision guard: %s" % str(amb)[:200])
        if q("SELECT price FROM ag_deals WHERE id = ?", [deal_id])[0]["price"] != 650000: raise AssertionError("ambiguous save changed a deal")
        st = call("POST", "/api/deals/%d/status" % deal_id, {"status": "closed"}, cookie=cookie).json()
        if not (st.get("ok") and st["status_label"] == "Closed") or q("SELECT COUNT(*) AS c FROM ag_tasks WHERE user_id = ? AND source = ? AND status = 'open'", [uid, "deal:%d" % deal_id])[0]["c"] != 0: raise AssertionError("status → closed should finish the deal to-dos")
    finally:
        # cleanup: the deal sheet (R2 object + row) through the API, the deal rows directly
        if res.get("document_id"): call("POST", "/api/documents/%d/delete" % res["document_id"], {}, cookie=cookie)
        q("DELETE FROM ag_forms WHERE user_id = ?", [uid])
        q("DELETE FROM ag_deal_parties WHERE deal_id IN (SELECT id FROM ag_deals WHERE user_id = ?)", [uid])
        q("DELETE FROM ag_deals WHERE user_id = ?", [uid])
        q("DELETE FROM ag_tasks WHERE user_id = ? AND source LIKE 'deal:%'", [uid])
        q("DELETE FROM ag_events WHERE user_id = ? AND type IN ('deal_saved', 'deal_updated', 'deal_facts', 'deal_status', 'form_prefilled', 'document')", [uid])
        call("POST", "/api/auth/logout", {}, cookie)
    if q("SELECT COUNT(*) AS c FROM ag_deals WHERE user_id = ?", [uid])[0]["c"] != 0 or q("SELECT COUNT(*) AS c FROM ag_tasks WHERE user_id = ? AND source LIKE 'deal:%'", [uid])[0]["c"] != 0: raise AssertionError("deal or task rows left behind")
    return "save_deal + prefill_form aps: %d fields, %d missing (legal description, irrevocable, completion, RECO), ag_forms draft row, deal sheet PDF %s, /api/deals filter + counts, deal page (facts, next step, key dates), facts + status API, collision guard; all rows removed" % (len(res.get("fields") or []), len(res.get("missing") or []), "%d KB" % (len(f.body) // 1024))
step("NRG Agent deals: save_deal + prefill_form + deal sheet", agent_deals)
def agent_showings():
    """Seller automations (2026-11-25, chat 3, src/b0_showings.js; scripts/showings_hooks.md H15): as the journey account, turn feedback notes on
    for 7 Journey Way (report off), record a showing that started 3 h ago, run the journey-only cron with its clock (H16), expect exactly one
    waiting feedback-note approval (email, showing_feedback, ref showing), then a dry report preview (no Sonnet, no PDF). Nothing is sent.
    Passes at any hour (at night the note is due at 08:00 and the override moves the clock there). Every row made here is removed again."""
    import hashlib
    from zoneinfo import ZoneInfo
    A = APP_HOST
    def call(method, path, body=None, cookie="", headers=None):
        data = json.dumps(body).encode() if body is not None else None
        hdrs = {"User-Agent": UA, "Origin": A, "content-type": "application/json", "Cookie": cookie}; hdrs.update(headers or {})
        req = urllib.request.Request(A + path, data=data, method=method, headers=hdrs)
        try:
            r = OPENER.open(req, timeout=90); return Resp(r.status, r.read().decode("utf-8", "ignore"), dict(r.headers))
        except urllib.error.HTTPError as e:
            return Resp(e.code, e.read().decode("utf-8", "ignore"), dict(e.headers))
    em = "journey-test@nrgtech.ca"; code = "531864"
    q("INSERT INTO ag_login_codes (email, code_hash, expires_at, created_at) VALUES (?,?,?,?)", [em, hashlib.sha256((em + ":" + code).encode()).hexdigest(), (datetime.datetime.utcnow() + datetime.timedelta(minutes=10)).strftime("%Y-%m-%dT%H:%M:%S.000Z"), started])
    v = call("POST", "/api/auth/verify", {"email": em, "code": code})
    ck = re.search(r"ag_session=([a-f0-9]{64})", v.headers.get("Set-Cookie") or v.headers.get("set-cookie") or "")
    if v.status != 200 or not ck: raise AssertionError("sign-in failed: HTTP %d %s" % (v.status, v.body[:160]))
    cookie = "ag_session=" + ck.group(1)
    # probe first (rule 5, DEPLOY-LOCK.md): builds without b0_showings.js answer the signed-in GET with 404 "Not found."; skip, never fail, on those
    if call("GET", "/api/showings/listings", cookie=cookie).status == 404:
        call("POST", "/api/auth/logout", {}, cookie); return "skipped: showings routes not live"
    uid = q("SELECT id FROM ag_users WHERE email = ?", [em])[0]["id"]
    tables = ["ag_showings", "ag_seller_listings", "ag_showing_agents", "ag_seller_reports", "ag_showing_mail"]
    def cleanup():
        for t in tables: q("DELETE FROM " + t + " WHERE user_id = ?", [uid])
        q("DELETE FROM ag_approvals WHERE user_id = ? AND (ref_kind IS NOT NULL OR lead_source IN ('showing_feedback', 'showing_reminder', 'seller_report'))", [uid])
        q("DELETE FROM ag_tasks WHERE user_id = ? AND source LIKE 'show%'", [uid])
        q("DELETE FROM ag_events WHERE user_id = ? AND type IN ('seller_updates', 'showing_conflict')", [uid])
    cleanup()  # a row left by an interrupted earlier run must not change the counts
    run = lambda name, inp: call("POST", "/api/tools/run", {"name": name, "input": inp}, cookie=cookie).json()
    try:
        su = run("set_seller_updates", {"address": "7 Journey Way", "city": "Ottawa", "feedback": "on", "report": "off"})
        listing = ((su.get("result") or {}).get("listing") or {})
        if not su.get("ok") or not listing.get("id"): raise AssertionError("set_seller_updates: %s" % json.dumps(su)[:240])
        ago = datetime.datetime.now(ZoneInfo("America/Toronto")) - datetime.timedelta(hours=3)
        rs = run("record_showing", {"address": "7 Journey Way", "date": ago.strftime("%Y-%m-%d"), "time": ago.strftime("%H:%M"), "agent_name": "Journey Agent", "agent_email": "journey-showing-agent@nrgtech.ca"})
        sh = ((rs.get("result") or {}).get("showing") or {})
        if sh.get("feedback_state") != "due" or not sh.get("feedback_due_at"): raise AssertionError("record_showing: %s" % json.dumps(rs)[:240])
        cr = call("POST", "/api/cron/run", {"showings_now": sh["feedback_due_at"]}, cookie)
        if cr.status != 200: raise AssertionError("cron run HTTP %d: %s" % (cr.status, cr.body[:200]))
        aps = q("SELECT kind, lead_source, ref_kind, status FROM ag_approvals WHERE user_id = ? AND (ref_kind IS NOT NULL OR lead_source LIKE 'showing%' OR lead_source = 'seller_report')", [uid])
        if len(aps) != 1 or aps[0] != {"kind": "email", "lead_source": "showing_feedback", "ref_kind": "showing", "status": "waiting"}: raise AssertionError("want exactly one waiting feedback-note approval, got %s" % json.dumps(aps)[:300])
        pv = call("POST", "/api/showings/report/preview", {"listing_id": listing["id"], "dry": True, "include_today": True}, cookie).json()
        facts = pv.get("facts") or {}
        # no feed connection (the live journey tenant) -> feed_pending_chat1; a connected feed and no MLS number -> feed_no_mls
        if facts.get("showing_count") != 1 or not ({"feed_pending_chat1", "feed_no_mls"} & set(facts.get("warnings") or [])): raise AssertionError("dry preview: showing_count %s, warnings %s, error %s" % (facts.get("showing_count"), facts.get("warnings"), pv.get("error")))
        return "feedback on, showing 3 h ago (due %s), cron drafted 1 waiting note, dry preview counts 1 showing (%s); nothing sent" % (sh["feedback_due_at"], ", ".join(facts.get("warnings") or []))
    finally:
        cleanup()
        left = sum(q("SELECT COUNT(*) AS c FROM " + t + " WHERE user_id = ?", [uid])[0]["c"] for t in tables) + q("SELECT COUNT(*) AS c FROM ag_approvals WHERE user_id = ? AND (ref_kind IS NOT NULL OR lead_source LIKE 'showing%' OR lead_source = 'seller_report')", [uid])[0]["c"] + q("SELECT COUNT(*) AS c FROM ag_tasks WHERE user_id = ? AND source LIKE 'show%'", [uid])[0]["c"]
        call("POST", "/api/auth/logout", {}, cookie)
        if left: raise AssertionError("%d showings rows left behind" % left)
step("NRG Agent seller automations: feedback note drafted, dry report preview", agent_showings)
def agent_team():
    """Team + hand-over + archive (2026-11-24, src/b0_team.js): staff sets the journey tenant to team (Admin → Customers form),
    the owner invites + renames journey-member@nrgtech.ca (no email for journey-* addresses), a client made on the Clients screen
    is handed to the member and back, Team scope lists it, a mail row is archived and restored (no Outlook on the journey account),
    /app.js carries the same build as /api/health. Every client / mail row made here is removed again; the member row stays as a fixture."""
    import hashlib
    A = APP_HOST
    def call(method, path, body=None, cookie="", headers=None):
        data = json.dumps(body).encode() if body is not None else None
        hdrs = {"User-Agent": UA, "Origin": A, "content-type": "application/json", "Cookie": cookie}; hdrs.update(headers or {})
        req = urllib.request.Request(A + path, data=data, method=method, headers=hdrs)
        try:
            r = OPENER.open(req, timeout=60); return Resp(r.status, r.read().decode("utf-8", "ignore"), dict(r.headers))
        except urllib.error.HTTPError as e:
            return Resp(e.code, e.read().decode("utf-8", "ignore"), dict(e.headers))
    def signin(em, code):
        q("INSERT INTO ag_login_codes (email, code_hash, expires_at, created_at) VALUES (?,?,?,?)", [em, hashlib.sha256((em + ":" + code).encode()).hexdigest(), (datetime.datetime.utcnow() + datetime.timedelta(minutes=10)).strftime("%Y-%m-%dT%H:%M:%S.000Z"), started])
        v = call("POST", "/api/auth/verify", {"email": em, "code": code})
        ck = re.search(r"ag_session=([a-f0-9]{64})", v.headers.get("Set-Cookie") or v.headers.get("set-cookie") or "")
        if v.status != 200 or not ck: raise AssertionError("sign-in %s failed: HTTP %d %s" % (em, v.status, v.body[:160]))
        return "ag_session=" + ck.group(1)
    def j(r, status=200):
        if "application/json" not in (r.headers.get("Content-Type") or r.headers.get("content-type") or ""): raise AssertionError("not JSON (HTTP %d): %s" % (r.status, r.body[:160]))
        if r.status != status: raise AssertionError("HTTP %d, want %d: %s" % (r.status, status, r.body[:200]))
        return r.json()
    em, mem = "journey-test@nrgtech.ca", "journey-member@nrgtech.ca"
    owner = signin(em, "975310")
    # probe first (Rome, 2026-11-24): the deploy gate runs this file from the working tree, so other chats deploy builds
    # without b0_team.js; on those the new routes 404 and the whole step is skipped instead of rolling their deploy back.
    # The new rename answers 400 "Enter a name." to an empty body; a build without it answers 404 "Not found.".
    if call("POST", "/api/setup/team/rename", {}, cookie=owner).status == 404: return "skipped: team routes not live"
    uid = q("SELECT id FROM ag_users WHERE email = ?", [em])[0]["id"]
    tid = j(call("GET", "/api/me", cookie=owner))["user"]["tenant"]["id"]
    if tid == 1: raise AssertionError("journey account must never sit on tenant 1")
    # plan size: the staff form on Admin → Customers (live), a direct row update on the local stand-in
    if LOCAL: q("UPDATE ag_tenants SET segment = 'team' WHERE id = ?", [tid])
    else:
        sg = http("POST", "/api/admin/agent/tenants/%d/segment" % tid, AD, raw=b"segment=team", ctype="application/x-www-form-urlencoded")
        if sg.status != 303 or "feed=ok" not in (sg.headers.get("Location") or sg.headers.get("location") or ""): raise AssertionError("segment form: HTTP %d %s" % (sg.status, sg.headers.get("Location")))
    if q("SELECT segment FROM ag_tenants WHERE id = ?", [tid])[0]["segment"] != "team": raise AssertionError("journey tenant is not team")
    inv = j(call("POST", "/api/setup/team/invite", {"email": mem, "name": "Journey Member"}, cookie=owner))
    if not inv.get("ok"): raise AssertionError("invite: %s" % inv)
    member = signin(mem, "975311")
    mid = q("SELECT id FROM ag_users WHERE email = ?", [mem])[0]["id"]
    j(call("GET", "/api/me", cookie=member))
    rn = j(call("POST", "/api/setup/team/rename", {"user_id": mid, "name": "Journey Member Renamed"}, cookie=owner))
    if not rn.get("ok") or q("SELECT name FROM ag_users WHERE id = ?", [mid])[0]["name"] != "Journey Member Renamed": raise AssertionError("rename: %s" % rn)
    j(call("POST", "/api/setup/team/rename", {"user_id": mid, "name": "Journey Member"}, cookie=owner))
    if call("POST", "/api/setup/team/rename", {"user_id": uid, "name": "x"}, cookie=member).status != 403: raise AssertionError("a member could rename")
    q("DELETE FROM ag_clients WHERE user_id IN (?, ?) AND email = 'journey-handover@nrgtech.ca'", [uid, mid])
    cn = j(call("POST", "/api/clients/new", {"name": "Journey Handover", "email": "journey-handover@nrgtech.ca", "kind": "buyer"}, cookie=owner))
    cid = cn["client"]["id"]
    try:
        a = j(call("POST", "/api/clients/%d/assign" % cid, {"user_id": mid}, cookie=owner))
        if not a.get("ok") or q("SELECT user_id FROM ag_clients WHERE id = ?", [cid])[0]["user_id"] != mid: raise AssertionError("hand-over: %s" % a)
        team = j(call("GET", "/api/clients?scope=team", cookie=owner))
        if not any(c["id"] == cid and (c.get("holder") or {}).get("id") == mid for c in team.get("clients", [])): raise AssertionError("Team scope misses the client")
        if call("GET", "/api/clients?scope=team", cookie=member).status != 403: raise AssertionError("a member saw the Team scope")
        td = j(call("GET", "/api/today", cookie=member))
        if not any(x["id"] == cid for x in td.get("assigned", [])): raise AssertionError("member's Today has no Assigned line: %s" % td.get("assigned"))
        back = j(call("POST", "/api/clients/%d/assign" % cid, {"user_id": uid}, cookie=member))
        if not back.get("ok") or q("SELECT user_id FROM ag_clients WHERE id = ?", [cid])[0]["user_id"] != uid: raise AssertionError("hand back: %s" % back)
        # P2 Team Today (2026-12-03): the owner's team payload, a member gets 403, shared facts round-trip, a nudge to the member
        tt = j(call("GET", "/api/today?scope=team&period=month", cookie=owner))
        if not (tt.get("team") is True and tt.get("period") == "month" and isinstance(tt.get("performance"), list) and len(tt["performance"]) >= 2 and set(["closings", "leads", "speed", "unassigned"]) <= set(tt["tiles"].keys()) and tt["needs_count"] == len(tt["needs"]) and "schedule" in tt and tt["knowledge"]["can_edit"] is True): raise AssertionError("team today shape: %s" % str({k: tt.get(k) for k in ("team", "period", "tiles", "needs_count")})[:300])
        if not any(p["id"] == mid for p in tt["performance"]) or not any(p["me"] for p in tt["performance"]): raise AssertionError("performance rows miss the member or the owner")
        if call("GET", "/api/today?scope=team", cookie=member).status != 403: raise AssertionError("a member got the Team view")
        me_today = j(call("GET", "/api/today", cookie=owner))
        if (me_today.get("team_size") or 0) < 2 or me_today.get("owner") is not True or me_today.get("team"): raise AssertionError("owner's own Today lacks team_size/owner: %s" % str({k: me_today.get(k) for k in ("team_size", "owner", "team")}))
        fx = j(call("POST", "/api/setup/team/facts", {"text": "Journey office: 1 Test Way. Lawyer: Journey Law LLP."}, cookie=owner))
        fg = j(call("GET", "/api/setup/team/facts", cookie=member))
        if not (fx.get("ok") and fg.get("facts") == "Journey office: 1 Test Way. Lawyer: Journey Law LLP." and fg.get("can_edit") is False): raise AssertionError("team facts: %s / %s" % (fx, fg))
        if call("POST", "/api/setup/team/facts", {"text": "x"}, cookie=member).status != 403: raise AssertionError("a member could edit the team facts")
        j(call("POST", "/api/setup/team/facts", {"text": ""}, cookie=owner))
        nd = j(call("POST", "/api/team/nudge", {"user_id": mid, "text": "Journey nudge"}, cookie=owner))
        if not nd.get("ok") or "pushed" not in nd: raise AssertionError("nudge: %s" % nd)
        if call("POST", "/api/team/nudge", {"user_id": uid, "text": "x"}, cookie=member).status != 403: raise AssertionError("a member could nudge")
        q("DELETE FROM ag_messages WHERE user_id = ? AND text LIKE '%Journey nudge%'", [mid]); q("DELETE FROM ag_events WHERE user_id = ? AND type IN ('team_nudge', 'team_facts')", [uid])
        # P3 lead routing (2026-12-03): rules round-trip + validation, a Farsi website lead lands with the member by round robin with its
        # language stamped, the no-reply sweep moves it to the next agent (backdated routed_at + forced cron run), the owner reassigns by hand,
        # a member gets 403 everywhere, the routing log names the lead. Rows and the website key are removed again.
        rt = j(call("GET", "/api/setup/team/routing", cookie=owner))
        if not (rt.get("ok") and isinstance(rt.get("rules"), list) and rt["config"]["no_reply_min"] in (0, 10, 15, 30, 60) and any(m["id"] == mid for m in rt["members"]) and rt.get("lines")): raise AssertionError("routing get: %s" % str(rt)[:200])
        sv = j(call("POST", "/api/setup/team/routing", {"on": True, "no_reply_min": 15, "alert_owner": True, "rules": [{"source": "any", "language": "any", "to": "round_robin", "pool": [mid]}]}, cookie=owner))
        if not (sv.get("ok") and sv.get("effective") is True and len(sv["rules"]) == 1): raise AssertionError("routing save: %s" % str(sv)[:200])
        if call("POST", "/api/setup/team/routing", {"rules": []}, cookie=member).status != 403: raise AssertionError("a member could save routing")
        if call("POST", "/api/setup/team/routing", {"rules": [{"source": "nope", "to": "round_robin"}]}, cookie=owner).status != 400: raise AssertionError("bad rule accepted")
        if call("POST", "/api/setup/team/routing", {"rules": [{"source": "any", "to": "user:999999"}]}, cookie=owner).status != 400: raise AssertionError("rule to a stranger accepted")
        wk = j(call("POST", "/api/setup/website", {"label": "journey routing"}, cookie=owner))
        if not (wk.get("ok") and re.match(r"nrgl_[a-f0-9]{32}$", wk.get("key") or "")): raise AssertionError("website key: %s" % str(wk)[:160])
        q("DELETE FROM ag_clients WHERE user_id IN (?, ?) AND email = 'journey-routed@example.com'", [uid, mid])
        rc = []
        try:
            li = call("POST", "/api/leads/in", {"name": "Journey Routed", "email": "journey-routed@example.com", "message": "سلام، می‌خواهم یک خانه بخرم", "category": "buyer"}, cookie="", headers={"Authorization": "Bearer " + wk["key"]}).json()
            rc = q("SELECT id, user_id, language, routed_at, route_json FROM ag_clients WHERE email = 'journey-routed@example.com' ORDER BY id DESC LIMIT 1", [])
            if not (li.get("ok") and rc and rc[0]["user_id"] == mid and rc[0]["language"] == "fa" and rc[0]["routed_at"] and "round_robin" in (rc[0]["route_json"] or "")): raise AssertionError("routed lead: %s / %s" % (str(li)[:160], rc))
            cid2 = rc[0]["id"]
            # the no-reply sweep: backdate the routing stamp 20 min, force the cron as the owner -> the lead moves to the next agent (the owner), once
            back = (datetime.datetime.utcnow() - datetime.timedelta(minutes=20)).strftime("%Y-%m-%dT%H:%M:%S.000Z")  # the lead arrived 20 min ago: its creation, contact and routing stamps all move back together
            q("UPDATE ag_clients SET created_at = ?, last_contact_at = ?, routed_at = ? WHERE id = ?", [back, back, back, cid2])
            cr = j(call("POST", "/api/cron/run", {}, cookie=owner))
            moved = q("SELECT user_id, route_json FROM ag_clients WHERE id = ?", [cid2])[0]
            if not (cr.get("ok") and (cr.get("reassigned") or 0) >= 1 and moved["user_id"] == uid and '"hops":1' in (moved["route_json"] or "")): raise AssertionError("sweep: %s / %s" % (str(cr)[:200], moved))
            ra = j(call("POST", "/api/team/reassign", {"client_id": cid2, "user_id": mid}, cookie=owner))
            if not ra.get("ok") or q("SELECT user_id FROM ag_clients WHERE id = ?", [cid2])[0]["user_id"] != mid: raise AssertionError("reassign: %s" % ra)
            if call("POST", "/api/team/reassign", {"client_id": cid2}, cookie=member).status != 403: raise AssertionError("a member could reassign")
            lg = j(call("GET", "/api/setup/team/routing", cookie=owner))
            if sum(1 for l in lg.get("log", []) if "Journey Routed" in (l.get("line") or "")) < 3: raise AssertionError("routing log misses the lead's moves: %s" % lg.get("log"))
            tt2 = j(call("GET", "/api/today?scope=team&period=month", cookie=owner))
            if not (tt2.get("routing") and tt2["routing"]["effective"] is True and tt2["routing"]["lines"]): raise AssertionError("team today lacks routing: %s" % tt2.get("routing"))
        finally:
            for r in rc:
                q("DELETE FROM ag_tasks WHERE client_id = ?", [r["id"]]); q("DELETE FROM ag_approvals WHERE client_id = ?", [r["id"]]); q("DELETE FROM ag_notes WHERE client_id = ?", [r["id"]]); q("DELETE FROM ag_clients WHERE id = ?", [r["id"]])
            q("DELETE FROM ag_connections WHERE tenant_id = ? AND kind = 'website' AND account = 'journey routing'", [tid])
            j(call("POST", "/api/setup/team/routing", {"on": None, "no_reply_min": 15, "alert_owner": True, "rules": []}, cookie=owner))
            q("DELETE FROM ag_events WHERE user_id IN (?, ?) AND type IN ('lead_routed', 'lead_reassigned', 'team_routing', 'lead_in', 'route_error')", [uid, mid])
        # P4 goals + GCI (2026-12-03): a closed deal with a 60/40 split, goals for the team and the member, GCI on the team and solo payloads,
        # the CSV export, a forced Monday team brief into the owner's chat; everything removed again.
        import zoneinfo as _zi
        year = datetime.datetime.now(_zi.ZoneInfo("America/Toronto")).strftime("%Y")
        closed_on = datetime.datetime.now(_zi.ZoneInfo("America/Toronto")).strftime("%Y-%m-%d")  # closed today: counts in this year's GCI and sits in the 90-day review window
        ins = q("INSERT INTO ag_deals (tenant_id, user_id, client_id, kind, status, property_address, property_city, price, completion_date, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)", [tid, uid, None, "buy", "closed", "9 Journey Gci Way", "Ottawa", 500000, closed_on, started, started])
        did = q("SELECT id FROM ag_deals WHERE user_id = ? AND property_address = '9 Journey Gci Way' ORDER BY id DESC LIMIT 1", [uid])[0]["id"]
        try:
            cm = j(call("POST", "/api/deals/%d/commission" % did, {"amount": 10000, "split": [{"user_id": uid, "pct": 60}, {"user_id": mid, "pct": 40}]}, cookie=owner))
            if not (cm.get("ok") and cm.get("amount") == 10000 and len(cm["split"]) == 2 and cm.get("counts") == "closed"): raise AssertionError("commission: %s" % str(cm)[:200])
            if call("POST", "/api/deals/%d/commission" % did, {"amount": 10000, "split": [{"user_id": uid, "pct": 70}, {"user_id": mid, "pct": 40}]}, cookie=owner).status != 400: raise AssertionError("a split of 110% was accepted")
            if call("GET", "/api/deals/%d/commission" % did, cookie=member).status != 404: raise AssertionError("a member read the owner's deal commission")
            gl = j(call("POST", "/api/setup/team/goals", {"year": year, "team_goal": 100000, "agents": {str(mid): 50000, str(uid): 40000}, "team_brief": True}, cookie=owner))
            if not (gl.get("ok") and gl.get("team_goal") == 100000 and gl.get("team_gci") == 10000 and any(a["id"] == mid and a["goal"] == 50000 and a["gci"] == 4000 and a["pct"] == 8 for a in gl["agents"])): raise AssertionError("goals: %s" % str(gl)[:300])
            if call("POST", "/api/setup/team/goals", {"team_goal": 1}, cookie=member).status != 403: raise AssertionError("a member set team goals")
            tg = j(call("GET", "/api/today?scope=team&period=month", cookie=owner))
            if not (tg.get("has_gci") and tg["gci"]["gci"] == 10000 and tg["gci"]["goal"] == 100000 and tg["tiles"].get("gci") and any(p["id"] == uid and p["gci"] == 6000 and p["goal"] == 40000 and p["rank"] == 1 for p in tg["performance"])): raise AssertionError("team gci: %s" % str({k: tg.get(k) for k in ("has_gci", "gci")})[:300])
            sg = j(call("GET", "/api/today", cookie=owner))
            if not (sg.get("gci") and sg["gci"]["gci"] == 6000 and sg["gci"]["goal"] == 40000 and sg["gci"]["pace"]["pct"] == 15 and sg["tiles"].get("gci")): raise AssertionError("solo gci: %s" % str(sg.get("gci"))[:300])
            og = j(call("GET", "/api/goals", cookie=member))
            if not (og.get("goal") == 50000 and og.get("gci") == 4000): raise AssertionError("member goals: %s" % og)
            ex = call("GET", "/api/team/export.csv?period=month", cookie=owner)
            if ex.status != 200 or "text/csv" not in (ex.headers.get("Content-Type") or ex.headers.get("content-type") or "") or "Journey Member" not in ex.body or "10000" not in ex.body: raise AssertionError("csv export: HTTP %d %s" % (ex.status, ex.body[:160]))
            if call("GET", "/api/team/export.csv", cookie=member).status != 403: raise AssertionError("a member exported the team report")
            q("DELETE FROM ag_messages WHERE user_id = ? AND text LIKE 'Team brief%'", [uid])
            cr2 = j(call("POST", "/api/cron/run", {"team_brief": True}, cookie=owner))
            tb = q("SELECT text FROM ag_messages WHERE user_id = ? AND text LIKE 'Team brief%' ORDER BY id DESC LIMIT 1", [uid])
            if not (cr2.get("ok") and (cr2.get("team_briefs") or 0) >= 1 and tb and "GCI this year $10,000" in tb[0]["text"] and "Top of the board" in tb[0]["text"]): raise AssertionError("team brief: %s / %s" % (str(cr2)[:200], tb))
            # P5 brokerage console (2026-12-03): a team with the member as lead, the lead's own Team view (403 on Office), the owner's Office view
            # with the review queue (the P4 deal lacks a legal description: Request -> Approve -> gone), teams at a glance, the audit log + CSV,
            # a routing rule to the team lands with the member. Rows removed again.
            gc = j(call("POST", "/api/setup/team/groups", {"action": "create", "name": "Journey Team"}, cookie=owner))
            gid = [g for g in gc["groups"] if g["name"] == "Journey Team"][0]["id"]
            try:
                mv = j(call("POST", "/api/setup/team/groups", {"action": "move", "user_id": mid, "group_id": gid}, cookie=owner))
                rl = j(call("POST", "/api/setup/team/groups", {"action": "role", "user_id": mid, "role": "lead"}, cookie=owner))
                if not (mv.get("ok") and rl.get("ok") and q("SELECT role, group_id FROM ag_users WHERE id = ?", [mid])[0]["role"] == "lead"): raise AssertionError("group move/role: %s / %s" % (mv, rl))
                if call("POST", "/api/setup/team/groups", {"action": "create", "name": "x"}, cookie=member).status != 403: raise AssertionError("a lead created a team")
                lt = j(call("GET", "/api/today?scope=team&period=month", cookie=member))
                if not (lt.get("team") and lt.get("group", {}).get("id") == gid and all(p["id"] == mid for p in lt["performance"])): raise AssertionError("lead's team view: %s" % str({k: lt.get(k) for k in ("team", "group")})[:200])
                if call("GET", "/api/today?scope=office", cookie=member).status != 403: raise AssertionError("a lead saw the office view")
                lm = j(call("GET", "/api/today", cookie=member))
                if not (lm.get("lead_group") and lm["lead_group"]["id"] == gid): raise AssertionError("lead's own Today lacks lead_group: %s" % lm.get("lead_group"))
                of = j(call("GET", "/api/today?scope=office&period=month", cookie=owner))
                if not (of.get("scope") == "office" and of.get("office", {}).get("teams") == 1 and any(t["id"] == gid for t in of.get("teams", [])) and "review" in of and "audit" in of and of["tiles"].get("review") and of["tiles"].get("active") and any(p["id"] == mid and p.get("team") == "Journey Team" for p in of["performance"])): raise AssertionError("office shape: %s" % str({k: of.get(k) for k in ("scope", "office", "teams")})[:300])
                rq = [r for r in of["review"] if r["deal_id"] == did]
                if not rq or rq[0]["complete"] or "Legal description" not in rq[0]["missing"]: raise AssertionError("review queue misses the deal or its gap: %s" % rq)
                ap = j(call("POST", "/api/deals/%d/review" % did, {"approved": True}, cookie=owner))
                of2 = j(call("GET", "/api/today?scope=office&period=month", cookie=owner))
                if not ap.get("ok") or any(r["deal_id"] == did for r in of2["review"]): raise AssertionError("approve did not clear the queue: %s" % ap)
                if call("POST", "/api/deals/%d/review" % did, {"approved": True}, cookie=member).status != 403: raise AssertionError("a lead approved a review")
                au = j(call("GET", "/api/team/audit?type=deals&limit=20", cookie=owner))
                if not any(e["type"] == "deal_reviewed" for e in au.get("events", [])): raise AssertionError("audit log lacks the review: %s" % str(au)[:200])
                ac = call("GET", "/api/team/audit.csv?type=all", cookie=owner)
                if ac.status != 200 or "text/csv" not in (ac.headers.get("Content-Type") or ac.headers.get("content-type") or "") or "deal_reviewed" not in ac.body: raise AssertionError("audit csv: HTTP %d" % ac.status)
                if call("GET", "/api/team/audit", cookie=member).status != 403: raise AssertionError("a lead read the audit log")
                # routing to the team: the only eligible agent in it is the member
                sv2 = j(call("POST", "/api/setup/team/routing", {"on": True, "no_reply_min": 15, "alert_owner": True, "rules": [{"source": "any", "language": "any", "to": "group:%d" % gid}]}, cookie=owner))
                if not (sv2.get("ok") and any("Journey Team" in l["to"] for l in sv2["lines"])): raise AssertionError("group rule: %s" % str(sv2.get("lines"))[:200])
                wk2 = j(call("POST", "/api/setup/website", {"label": "journey routing 2"}, cookie=owner))
                q("DELETE FROM ag_clients WHERE user_id IN (?, ?) AND email = 'journey-routed-2@example.com'", [uid, mid])
                li2 = call("POST", "/api/leads/in", {"name": "Journey Routed Two", "email": "journey-routed-2@example.com", "message": "Looking for a condo downtown", "category": "buyer"}, cookie="", headers={"Authorization": "Bearer " + wk2["key"]}).json()
                rc2 = q("SELECT id, user_id, route_json FROM ag_clients WHERE email = 'journey-routed-2@example.com' ORDER BY id DESC LIMIT 1", [])
                try:
                    if not (li2.get("ok") and rc2 and rc2[0]["user_id"] == mid and "team_robin" in (rc2[0]["route_json"] or "")): raise AssertionError("team routing: %s / %s" % (str(li2)[:120], rc2))
                finally:
                    for r in rc2: q("DELETE FROM ag_tasks WHERE client_id = ?", [r["id"]]); q("DELETE FROM ag_approvals WHERE client_id = ?", [r["id"]]); q("DELETE FROM ag_clients WHERE id = ?", [r["id"]])
                    q("DELETE FROM ag_connections WHERE tenant_id = ? AND kind = 'website' AND account = 'journey routing 2'", [tid])
                    j(call("POST", "/api/setup/team/routing", {"on": None, "no_reply_min": 15, "alert_owner": True, "rules": []}, cookie=owner))
            finally:
                j(call("POST", "/api/setup/team/groups", {"action": "role", "user_id": mid, "role": "member"}, cookie=owner))
                j(call("POST", "/api/setup/team/groups", {"action": "delete", "id": gid}, cookie=owner))
                q("DELETE FROM ag_events WHERE user_id IN (?, ?) AND type IN ('team_group', 'deal_reviewed', 'audit_export', 'lead_routed', 'lead_in', 'team_routing')", [uid, mid])
        finally:
            q("DELETE FROM ag_deals WHERE id = ?", [did]); q("DELETE FROM ag_messages WHERE user_id = ? AND text LIKE 'Team brief%'", [uid])
            j(call("POST", "/api/setup/team/goals", {"year": year, "team_goal": 0, "agents": {str(mid): 0, str(uid): 0}, "team_brief": True}, cookie=owner))
            q("DELETE FROM ag_events WHERE user_id IN (?, ?) AND type IN ('deal_commission', 'team_goals', 'team_brief', 'team_export')", [uid, mid])
    finally:
        q("DELETE FROM ag_tasks WHERE client_id = ?", [cid]); q("DELETE FROM ag_notes WHERE client_id = ?", [cid]); q("DELETE FROM ag_clients WHERE id = ?", [cid])
    mail_id = "journey-archive-" + uuid.uuid4().hex[:8]; now = datetime.datetime.utcnow().strftime("%Y-%m-%dT%H:%M:%S.000Z")
    q("INSERT INTO ag_mail (id, user_id, received_at, from_name, from_email, subject, preview, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)", [mail_id, uid, now, "Journey", "journey-test@nrgtech.ca", "Journey archive", "x", "new", now, now])
    try:
        ar = j(call("POST", "/api/mail/%s/archive" % mail_id, {}, cookie=owner))
        if not ar.get("ok") or ar.get("archived") != 1 or q("SELECT status FROM ag_mail WHERE id = ?", [mail_id])[0]["status"] != "archived": raise AssertionError("archive: %s" % ar)
        un = j(call("POST", "/api/mail/unarchive", {"ids": [mail_id]}, cookie=owner))
        if un.get("restored") != 1 or q("SELECT status FROM ag_mail WHERE id = ?", [mail_id])[0]["status"] != "new": raise AssertionError("unarchive: %s" % un)
        if call("POST", "/api/mail/archive", {"ids": []}, cookie=owner).status != 400: raise AssertionError("empty bulk archive accepted")
    finally:
        q("DELETE FROM ag_mail WHERE id = ?", [mail_id])
    js = call("GET", "/app.js").body; hb = json.loads(call("GET", "/api/health").body).get("build")  # health answers 503 when the cron is stale; the build is in the body either way
    if not js.startswith('var AG_APP_BUILD = "%s";' % hb): raise AssertionError("app.js build stamp %r vs health %s" % (js[:50], hb))
    sw = call("GET", "/sw.js").body
    if "nrg:push" not in sw or "nrg-agent-shell-v3" not in sw: raise AssertionError("service worker lacks the refresh message / v3 cache")
    return "tenant %d team, invite + rename member, client handed over + back (Team scope, Assigned on Today), mail archived + restored, build %s stamped" % (tid, hb)
step("NRG Agent team: plan size, rename, hand-over, archive, build stamp", agent_team)
def agent_accuracy():
    """Narges's feedback B1-B6 (2026-11-24, chat 1). Live: the journey tenant has no MLS feed (Rome decision 2), so it checks the
    feed-less search answer, the B5 documents bridge (lead key, list + file, 400/401/404) and B6 (a pasted /api/documents link becomes an
    attachment) on a deal-sheet PDF made without AI. --local-agent adds the mock-feed checks: sold and pending counts with a window and the
    CMA twice with identical comps. Every row made here is removed again."""
    import hashlib, secrets
    A = APP_HOST
    def call(method, path, body=None, cookie="", headers=None):
        data = json.dumps(body).encode() if body is not None else None
        hdrs = {"User-Agent": UA, "Origin": A, "content-type": "application/json", "Cookie": cookie}; hdrs.update(headers or {})
        req = urllib.request.Request(A + path, data=data, method=method, headers=hdrs)
        try:
            r = OPENER.open(req, timeout=90); return Resp(r.status, r.read().decode("utf-8", "ignore"), dict(r.headers))
        except urllib.error.HTTPError as e:
            return Resp(e.code, e.read().decode("utf-8", "ignore"), dict(e.headers))
    # deploy-order guard (rule 5, DEPLOY-LOCK.md): chat 1's routes answer a keyless call with "Unknown lead key."; older live builds fall through to "Please sign in again."
    if "Unknown lead key" not in call("GET", "/api/leads/documents").body: return "skipped: accuracy fixes not live"
    em = "journey-test@nrgtech.ca"; code = "864209"
    q("INSERT INTO ag_login_codes (email, code_hash, expires_at, created_at) VALUES (?,?,?,?)", [em, hashlib.sha256((em + ":" + code).encode()).hexdigest(), (datetime.datetime.utcnow() + datetime.timedelta(minutes=10)).strftime("%Y-%m-%dT%H:%M:%S.000Z"), started])
    v = call("POST", "/api/auth/verify", {"email": em, "code": code})
    ck = re.search(r"ag_session=([a-f0-9]{64})", v.headers.get("Set-Cookie") or v.headers.get("set-cookie") or "")
    if v.status != 200 or not ck: raise AssertionError("sign-in failed: HTTP %d %s" % (v.status, v.body[:160]))
    cookie = "ag_session=" + ck.group(1)
    me = q("SELECT id, tenant_id FROM ag_users WHERE email = ?", [em])[0]; uid, tid = me["id"], me["tenant_id"]
    run = lambda name, inp: call("POST", "/api/tools/run", {"name": name, "input": inp}, cookie=cookie).json()
    done = []
    if LOCAL:
        call("POST", "/api/setup/feed", {"key": "mock-key", "secret": "mock-secret"}, cookie=cookie)
        sold = run("search_listings", {"status": "sold", "days": 1})["result"]
        if not (sold.get("status") == "sold" and (sold.get("window") or {}).get("label") == "last 24 h" and sold.get("count", 0) >= 1 and "truncated" in sold): raise AssertionError("sold count with a window: %s" % str(sold)[:300])
        pend = run("search_listings", {"status": "pending", "days": 1})["result"]
        if pend.get("status") != "pending" or any(l.get("status") == "Active" for l in pend.get("listings", [])): raise AssertionError("pending: %s" % str(pend)[:200])
        c1 = call("POST", "/api/documents/cma", {"address": "251 Tofino Private, Ottawa, ON"}, cookie=cookie).json()
        c2 = call("POST", "/api/documents/cma", {"address": "251 Tofino Private, Ottawa, ON", "area": "Orleans"}, cookie=cookie).json()
        if not (c1.get("ok") and c2.get("ok") and c1["stats"] == c2["stats"] and c1["comps_used"] == c2["comps_used"] and c1["selection"]["district"] == "Kanata - Bridlewood"): raise AssertionError("CMA twice: %s / %s" % (str(c1)[:200], str(c2)[:200]))
        rv = call("POST", "/api/documents/%d/revise" % c1["doc"]["id"], {"changes": [{"op": "set_price_range", "low": 700000, "high": 740000}]}, cookie=cookie)
        if rv.status != 404:
            rj = rv.json()
            if not (rj.get("ok") and rj.get("version") == 2 and rj.get("parent_id") == c1["doc"]["id"] and rj["stats"] == c1["stats"]): raise AssertionError("CMA revise: %s" % str(rj)[:300])
            if call("GET", "/api/documents/%d/file" % c1["doc"]["id"], cookie=cookie).status != 200: raise AssertionError("CMA revise: the old version must be kept")
            call("POST", "/api/documents/%d/delete" % rj["doc"]["id"], {}, cookie=cookie)
        for d in (c1, c2): call("POST", "/api/documents/%d/delete" % d["doc"]["id"], {}, cookie=cookie)
        done.append("sold %d + pending %d in the last 24 h, CMA twice identical (%d comps, %s)" % (sold["count"], pend["count"], c1["comps"], c1["selection"]["reach_label"]))
    else:
        nf = run("search_listings", {"status": "sold", "days": 1})
        if not (nf.get("ok") and "No MLS" in (nf["result"].get("error") or "")): raise AssertionError("feed-less search should explain, got %s" % str(nf)[:200])
        done.append("feed-less search explains itself")
    sd = run("save_deal", {"kind": "buy", "property_address": "8 Journey Accuracy Way", "property_city": "Ottawa", "price": 640000, "parties": [{"role": "buyer", "name": "Journey Buyer"}]})
    deal_id = (sd.get("result") or {}).get("deal_id")
    doc_id = None; key = "nrgl_" + secrets.token_hex(16); conn_id = None
    try:
        if not deal_id: raise AssertionError("save_deal: %s" % str(sd)[:200])
        pf = run("prefill_form", {"form_type": "aps", "deal_id": deal_id})
        doc_id = (pf.get("result") or {}).get("document_id")
        if not doc_id: raise AssertionError("prefill_form: %s" % str(pf)[:200])
        dm = run("draft_message", {"channel": "email", "to": "journey-client@example.com", "subject": "Your deal sheet", "body": "Hi,\n\nHere it is: https://app.nrgtech.ca/api/documents/%d/file?dl=1\n\nJourney" % doc_id})["result"]
        if not (dm.get("ok") and len(dm.get("attached") or []) == 1 and not dm.get("dropped_document_ids")): raise AssertionError("B6 link -> attachment: %s" % str(dm)[:200])
        if LOCAL:
            q("INSERT INTO ag_connections (tenant_id, user_id, kind, status, account, scopes, meta_json, connected_at, created_at, updated_at) VALUES (?, NULL, 'website', 'connected', 'journey-accuracy', ?, '{}', ?, ?, ?)", [tid, hashlib.sha256(("lead:" + key).encode()).hexdigest(), started, started, started])
            conn_id = q("SELECT id FROM ag_connections WHERE tenant_id = ? AND kind = 'website' ORDER BY id DESC LIMIT 1", [tid])[0]["id"]
        else:
            mk = http("POST", "/api/admin/agent/tenants/%d/website" % tid, AD, raw=b"label=journey-site", ctype="application/x-www-form-urlencoded")
            km = re.search(r"nrgl_[a-f0-9]{32}", urllib.parse.unquote(mk.headers.get("Location") or mk.headers.get("location") or ""))
            if mk.status != 303 or not km: raise AssertionError("make lead key: HTTP %d" % mk.status)
            key = km.group(0)
        auth = {"Authorization": "Bearer " + key}
        ls = None
        for attempt in range(6):
            ls = call("GET", "/api/leads/documents?email=%s&address=%s" % (urllib.parse.quote(em), urllib.parse.quote("8 Journey Accuracy Way")), cookie="", headers=auth)
            if ls.status == 200: break
            time.sleep(5)
        mine = [d for d in (ls.json().get("documents") or []) if d["id"] == doc_id] if ls.status == 200 else []
        if not mine or set(mine[0].keys()) != {"id", "title", "kind", "clientEmail", "clientName", "address", "oihInquiryId", "createdAt", "contentType", "bytes"} or mine[0]["contentType"] != "application/pdf" or mine[0]["oihInquiryId"] is not None: raise AssertionError("B5 list: HTTP %d %s" % (ls.status, ls.body[:300]))
        f = call("GET", "/api/leads/documents/%d/file?download=1" % doc_id, cookie="", headers=auth)
        if f.status != 200 or not f.body.startswith("%PDF-") or "attachment" not in (f.headers.get("Content-Disposition") or f.headers.get("content-disposition") or ""): raise AssertionError("B5 file: HTTP %d" % f.status)
        if call("GET", "/api/leads/documents", cookie="", headers=auth).status != 400: raise AssertionError("B5 without email/address should be 400")
        al = call("GET", "/api/leads/documents?all=1&limit=2", cookie="", headers=auth)
        if al.status == 200:
            aj = al.json(); adocs = aj.get("documents") or []
            if not (aj.get("ok") and "next_before" in aj and 1 <= len(adocs) <= 2 and all("version" in d and "parent_id" in d for d in adocs) and all(adocs[i]["id"] > adocs[i + 1]["id"] for i in range(len(adocs) - 1))): raise AssertionError("B5 all=1: %s" % al.body[:300])
            if aj.get("next_before"):
                a2 = call("GET", "/api/leads/documents?all=1&limit=2&before=%d" % aj["next_before"], cookie="", headers=auth).json()
                if any(d["id"] >= aj["next_before"] for d in (a2.get("documents") or [])): raise AssertionError("B5 all=1 paging overlaps: %s" % str(a2)[:200])
        if call("GET", "/api/leads/documents?email=x%40example.com", cookie="", headers={"Authorization": "Bearer nrgl_" + "f" * 32}).status != 401: raise AssertionError("B5 unknown key should be 401")
        other = q("SELECT id FROM ag_documents WHERE tenant_id <> ? ORDER BY id LIMIT 1", [tid])
        if other and call("GET", "/api/leads/documents/%d/file" % other[0]["id"], cookie="", headers=auth).status != 404: raise AssertionError("B5 another tenant's document must be 404")
        done.append("B6 link -> attachment, B5 bridge list + file + 400/401/404")
    finally:
        if doc_id: call("POST", "/api/documents/%d/delete" % doc_id, {}, cookie=cookie)
        if deal_id:
            q("DELETE FROM ag_forms WHERE user_id = ? AND deal_id = ?", [uid, deal_id])
            q("DELETE FROM ag_deal_parties WHERE deal_id = ?", [deal_id])
            q("DELETE FROM ag_deals WHERE id = ? AND user_id = ?", [deal_id, uid])
            q("DELETE FROM ag_tasks WHERE user_id = ? AND source = ?", [uid, "deal:%d" % deal_id])
        if conn_id: q("DELETE FROM ag_connections WHERE id = ?", [conn_id])
        q("DELETE FROM ag_events WHERE (user_id = ? AND type IN ('deal_saved', 'deal_updated', 'form_prefilled', 'document')) OR (type = 'docs_bridge' AND detail LIKE ?)", [uid, "% tenant " + str(tid) + " %"])
        call("POST", "/api/auth/logout", {}, cookie)
    return "; ".join(done) + "; rows removed"
step("NRG Agent accuracy: counts, CMA, attachments, documents bridge", agent_accuracy)
def agent_market_archive():
    """Narges's list 2026-11-29 (items 1-3, 10, 18). Live: the journey tenant has no MLS feed, so market_summary must explain itself in one
    line; a journey client is archived (leaves the list, shows under Archived), restored, archived again and deleted with an explicit
    confirmation (refused without it). --local-agent adds the mock-feed table: Active (whole inventory) > New, sold conditional counted (2026-12-01).
    Skips when the archive route isn't live (another chat's build). Every row made here is removed again."""
    import hashlib
    A = APP_HOST
    def call(method, path, body=None, cookie=""):
        data = json.dumps(body).encode() if body is not None else None
        req = urllib.request.Request(A + path, data=data, method=method, headers={"User-Agent": UA, "Origin": A, "content-type": "application/json", "Cookie": cookie})
        try:
            r = OPENER.open(req, timeout=90); return Resp(r.status, r.read().decode("utf-8", "ignore"), dict(r.headers))
        except urllib.error.HTTPError as e:
            return Resp(e.code, e.read().decode("utf-8", "ignore"), dict(e.headers))
    em = "journey-test@nrgtech.ca"; code = "864231"
    q("INSERT INTO ag_login_codes (email, code_hash, expires_at, created_at) VALUES (?,?,?,?)", [em, hashlib.sha256((em + ":" + code).encode()).hexdigest(), (datetime.datetime.utcnow() + datetime.timedelta(minutes=10)).strftime("%Y-%m-%dT%H:%M:%S.000Z"), started])
    v = call("POST", "/api/auth/verify", {"email": em, "code": code})
    ck = re.search(r"ag_session=([a-f0-9]{64})", v.headers.get("Set-Cookie") or v.headers.get("set-cookie") or "")
    if v.status != 200 or not ck: raise AssertionError("sign-in failed: HTTP %d %s" % (v.status, v.body[:160]))
    cookie = "ag_session=" + ck.group(1)
    # deploy-order guard: a build without the archive route answers the router's "Not found."; this build answers "That client isn't on your account."
    if "isn't on your account" not in call("POST", "/api/clients/0/archive", {}, cookie=cookie).body: return "skipped: client archive not live"
    uid = q("SELECT id FROM ag_users WHERE email = ?", [em])[0]["id"]
    run = lambda name, inp: call("POST", "/api/tools/run", {"name": name, "input": inp}, cookie=cookie).json()
    done = []
    if LOCAL:
        call("POST", "/api/setup/feed", {"key": "mock-key", "secret": "mock-secret"}, cookie=cookie)
        m = run("market_summary", {})["result"]
        if not (m.get("active", {}).get("count", 0) > m.get("new", {}).get("count", 0) >= 1 and isinstance(m.get("sold_conditional"), dict) and m["sold_conditional"].get("count", 0) >= 1 and "not in this MLS" in str(m.get("price_changes")) and "Market Watch" in m.get("reply_rule", "")): raise AssertionError("market_summary: %s" % str(m)[:300])
        done.append("market table: %d active, %d new, %d sold, %d sold conditional" % (m["active"]["count"], m["new"]["count"], m["sold"]["count"], m["sold_conditional"]["count"]))
    else:
        nf = run("market_summary", {})
        if not (nf.get("ok") and "No MLS" in (nf["result"].get("error") or "")): raise AssertionError("feed-less market_summary should explain, got %s" % str(nf)[:200])
        done.append("feed-less market_summary explains itself")
    q("DELETE FROM ag_clients WHERE user_id = ? AND email = 'journey-archive@nrgtech.ca'", [uid])
    cn = call("POST", "/api/clients/new", {"name": "Journey Archive", "email": "journey-archive@nrgtech.ca", "kind": "buyer"}, cookie=cookie).json()
    cid = (cn.get("client") or {}).get("id")
    if not cid: raise AssertionError("new client: %s" % str(cn)[:200])
    try:
        a = call("POST", "/api/clients/%d/archive" % cid, {}, cookie=cookie).json()
        lst = call("GET", "/api/clients?scope=mine", cookie=cookie).json(); arc = call("GET", "/api/clients?scope=mine&archived=1", cookie=cookie).json()
        if not (a.get("ok") and not any(c["id"] == cid for c in lst.get("clients", [])) and any(c["id"] == cid for c in arc.get("clients", [])) and lst.get("counts", {}).get("archived", 0) >= 1): raise AssertionError("archive: %s" % str(a)[:200])
        u = call("POST", "/api/clients/%d/unarchive" % cid, {}, cookie=cookie).json()
        if not (u.get("ok") and any(c["id"] == cid for c in call("GET", "/api/clients?scope=mine", cookie=cookie).json().get("clients", []))): raise AssertionError("restore: %s" % str(u)[:200])
        call("POST", "/api/clients/%d/archive" % cid, {}, cookie=cookie)
        if call("POST", "/api/clients/%d/delete" % cid, {}, cookie=cookie).status != 400: raise AssertionError("delete without confirm accepted")
        d = call("POST", "/api/clients/%d/delete" % cid, {"confirm": True}, cookie=cookie).json()
        if not (d.get("ok") and not q("SELECT id FROM ag_clients WHERE id = ?", [cid])): raise AssertionError("delete: %s" % str(d)[:200])
        done.append("client archived, listed under Archived, restored, deleted only with confirm")
    finally:
        q("DELETE FROM ag_tasks WHERE client_id = ?", [cid]); q("DELETE FROM ag_notes WHERE client_id = ?", [cid]); q("DELETE FROM ag_clients WHERE id = ?", [cid])
        q("DELETE FROM ag_events WHERE user_id = ? AND type IN ('client_created', 'client_archived', 'client_restored', 'client_deleted')", [uid])
        call("POST", "/api/auth/logout", {}, cookie)
    return "; ".join(done) + "; rows removed"
step("NRG Agent market + archive: table without cards, client archive/restore/delete", agent_market_archive)
def agent_product_gaps():
    """2026-11-30 product-gaps bundle (Tech): CASL refusal, ZIP export, Google scopes + label, calendar card, admin MLS flag, privacy copy.
    Safe live: nothing is sent (the CASL refusal happens before any mail call and the journey account has no mailbox connected),
    nothing is written to a calendar or to Stripe. Probes first and reports "skipped" when the bundle isn't live (DEPLOY-LOCK rule 5).
    The one test client (journey-casl@nrgtech.ca) is removed in finally."""
    import hashlib
    A = APP_HOST
    def call(method, path, body=None, cookie="", headers=None, raw=False):
        data = json.dumps(body).encode() if body is not None else None
        hdrs = {"User-Agent": UA, "Origin": A, "content-type": "application/json", "Cookie": cookie}; hdrs.update(headers or {})
        req = urllib.request.Request(A + path, data=data, method=method, headers=hdrs)
        try:
            r = OPENER.open(req, timeout=60); b = r.read(); return Resp(r.status, b if raw else b.decode("utf-8", "ignore"), dict(r.headers))
        except urllib.error.HTTPError as e:
            return Resp(e.code, e.read().decode("utf-8", "ignore"), dict(e.headers))
    probe = call("GET", "/api/casl/unsubscribe?t=zz.000000000000000000000000", headers={"Origin": ""})
    if probe.status != 404 or "This link no longer works" not in probe.body: return "skipped (bundle not live: unsubscribe route answered HTTP %d)" % probe.status
    em = "journey-test@nrgtech.ca"; code = "357911"; test_email = "journey-casl@nrgtech.ca"; done = []
    q("INSERT INTO ag_login_codes (email, code_hash, expires_at, created_at) VALUES (?,?,?,?)", [em, hashlib.sha256((em + ":" + code).encode()).hexdigest(), (datetime.datetime.utcnow() + datetime.timedelta(minutes=10)).strftime("%Y-%m-%dT%H:%M:%S.000Z"), started])
    v = call("POST", "/api/auth/verify", {"email": em, "code": code})
    ck = re.search(r"ag_session=([a-f0-9]{64})", v.headers.get("Set-Cookie") or v.headers.get("set-cookie") or "")
    if v.status != 200 or not ck: raise AssertionError("sign-in failed: HTTP %d %s" % (v.status, v.body[:160]))
    cookie = "ag_session=" + ck.group(1)
    uid = q("SELECT id FROM ag_users WHERE email = ?", [em])[0]["id"]
    try:
        q("DELETE FROM ag_clients WHERE user_id = ? AND email = ?", [uid, test_email])
        q("INSERT INTO ag_clients (user_id, name, email, kind, stage, consent_type, consent_note, created_at, updated_at, source) VALUES (?,?,?,?,?,?,?,?,?,?)", [uid, "Journey CASL", test_email, "lead", "new", "none", "journey test row", started, started, "journey"])
        ms = call("POST", "/api/mail/send", {"to": test_email, "subject": "Journey CASL check", "body": "Not sent: consent none."}, cookie=cookie)
        if ms.status != 400 or ms.json().get("code") != "casl_opted_out": raise AssertionError("CEM to a consent-none client should be refused before sending: HTTP %d %s" % (ms.status, ms.body[:160]))
        done.append("CASL refusal before send")
        dr = call("POST", "/api/tools/run", {"name": "draft_message", "input": {"channel": "email", "to": test_email, "subject": "x", "body": "y"}}, cookie=cookie).json()
        if not (dr.get("ok") and (dr.get("result") or {}).get("casl_note")): raise AssertionError("draft to an opted-out client is not flagged: %s" % str(dr)[:200])
        zp = call("GET", "/api/account/export?format=zip", cookie=cookie, raw=True)
        ctype = zp.headers.get("Content-Type") or zp.headers.get("content-type") or ""
        if zp.status != 200 or "application/zip" not in ctype or not zp.body[:2] == b"PK" or b"clients.csv" not in zp.body or b"README.txt" not in zp.body: raise AssertionError("ZIP export: HTTP %d %s" % (zp.status, ctype))
        done.append("ZIP export %d KB" % (len(zp.body) // 1024))
        g = call("GET", "/api/connect/google", cookie=cookie)
        gl = urllib.parse.unquote(g.headers.get("Location") or g.headers.get("location") or "")
        if g.status != 302 or "calendar.events.owned" not in gl or "gmail.send" not in gl or "auth/calendar.events " in gl + " ": raise AssertionError("Google scopes: %s" % gl[:300])
        cx = call("GET", "/api/connections", cookie=cookie).json()
        gc = [c for c in cx.get("connections", []) if c["kind"] == "google"]
        if not gc or gc[0]["label"] != "Google Calendar and Gmail sending": raise AssertionError("Google label: %s" % gc)
        done.append("Google scopes + label")
        ce = call("POST", "/api/tools/run", {"name": "calendar_event", "input": {"title": "Journey showing", "date": "2030-01-02", "start": "10:00"}}, cookie=cookie).json()
        res = ce.get("result") or {}
        if not ce.get("ok") or not (res.get("not_added_yet") or "No calendar is connected" in str(res.get("error", ""))): raise AssertionError("calendar_event: %s" % str(ce)[:200])
        if call("POST", "/api/calendar/events", {"provider": "google", "title": "Journey", "date": "2030-01-02", "start": "10:00"}, cookie=cookie).status != 400: raise AssertionError("calendar add without a connected calendar should be 400")
        done.append("calendar card, no write")
        expect_page(http("GET", "/admin/customers", AD), must=["data-mls-open-alerts", "MLS® cover alerts to handle"])
        pv = http("GET", "/privacy", "")
        if pv.status != 200 or "gmail.send" not in pv.body or "calendar.events.owned" not in pv.body: raise AssertionError("privacy page copy missing")
        if scripts_ok(pv.body): raise AssertionError("privacy page script broken")
        done.append("admin MLS flag + privacy copy")
    finally:
        q("DELETE FROM ag_clients WHERE user_id = ? AND email = ?", [uid, test_email])
        call("POST", "/api/auth/logout", {}, cookie)
    return "; ".join(done) + "; test client removed"
step("NRG Agent product gaps: CASL, export, Google, calendar, MLS flag, privacy", agent_product_gaps)
def agent_clients_list():
    """Part 8 (2026-11-30): Clients vs newsletter subscribers. One subscriber row journey-sub@nrgtech.ca (inserted, like a Mailchimp import) on the
    journey account: hidden from the default list, present in ?view=subscribers and in a search (marked), a linked to-do makes it a client,
    paging fields present. Probes first ("view" in the reply) and skips while the change isn't live. Rows are removed in finally."""
    import hashlib
    A = APP_HOST
    def call(method, path, body=None, cookie=""):
        data = json.dumps(body).encode() if body is not None else None
        req = urllib.request.Request(A + path, data=data, method=method, headers={"User-Agent": UA, "Origin": A, "content-type": "application/json", "Cookie": cookie})
        try:
            r = OPENER.open(req, timeout=60); return Resp(r.status, r.read().decode("utf-8", "ignore"), dict(r.headers))
        except urllib.error.HTTPError as e:
            return Resp(e.code, e.read().decode("utf-8", "ignore"), dict(e.headers))
    em = "journey-test@nrgtech.ca"; code = "468024"; sub_email = "journey-sub@nrgtech.ca"
    q("INSERT INTO ag_login_codes (email, code_hash, expires_at, created_at) VALUES (?,?,?,?)", [em, hashlib.sha256((em + ":" + code).encode()).hexdigest(), (datetime.datetime.utcnow() + datetime.timedelta(minutes=10)).strftime("%Y-%m-%dT%H:%M:%S.000Z"), started])
    v = call("POST", "/api/auth/verify", {"email": em, "code": code})
    ck = re.search(r"ag_session=([a-f0-9]{64})", v.headers.get("Set-Cookie") or v.headers.get("set-cookie") or "")
    if v.status != 200 or not ck: raise AssertionError("sign-in failed: HTTP %d %s" % (v.status, v.body[:160]))
    cookie = "ag_session=" + ck.group(1)
    uid = q("SELECT id FROM ag_users WHERE email = ?", [em])[0]["id"]
    try:
        probe = call("GET", "/api/clients", cookie=cookie).json()
        if "view" not in probe: return "skipped (clients list change not live yet)"
        q("DELETE FROM ag_tasks WHERE user_id = ? AND source = 'journey-sub'", [uid])
        q("DELETE FROM ag_clients WHERE user_id = ? AND email = ?", [uid, sub_email])
        q("INSERT INTO ag_clients (user_id, name, email, kind, stage, tags, consent_type, consent_note, source, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)", [uid, "Journey Sub", sub_email, "subscriber", "nurture", "Newsletter", "express", "journey test row", "mailchimp", started, datetime.datetime.utcnow().strftime("%Y-%m-%dT%H:%M:%S.000Z")])
        sid = q("SELECT id FROM ag_clients WHERE user_id = ? AND email = ?", [uid, sub_email])[0]["id"]
        d = call("GET", "/api/clients", cookie=cookie).json()
        if any(c["id"] == sid for c in d["clients"]) or (d.get("counts") or {}).get("subscribers", 0) < 1 or "more" not in d: raise AssertionError("default view: %s" % str(d.get("counts"))[:160])
        sv = call("GET", "/api/clients?view=subscribers", cookie=cookie).json()
        if not any(c["id"] == sid and c.get("subscriber") is True for c in sv["clients"]): raise AssertionError("subscribers view missing the row")
        sq = call("GET", "/api/clients?q=" + urllib.parse.quote("Journey Sub"), cookie=cookie).json()
        hits = [c for c in sq["clients"] if c["id"] == sid]
        if not hits or hits[0].get("subscriber") is not True: raise AssertionError("search: %s" % str(sq["clients"])[:200])
        if call("GET", "/api/clients?q=journey-sub%40nrg", cookie=cookie).json()["clients"][0]["id"] != sid: raise AssertionError("email search")
        q("INSERT INTO ag_tasks (user_id, title, client_id, status, source, created_at) VALUES (?,?,?,?,?,?)", [uid, "Journey sub to-do", sid, "open", "journey-sub", started])
        d2 = call("GET", "/api/clients", cookie=cookie).json()
        if not any(c["id"] == sid and not c.get("subscriber") for c in d2["clients"]): raise AssertionError("a linked to-do should make it a client")
        dup = call("GET", "/api/clients/%d/duplicates" % sid, cookie=cookie)
        if dup.status != 200 or not dup.json().get("ok"): raise AssertionError("duplicates route: HTTP %d" % dup.status)
        if call("POST", "/api/clients/%d/merge" % sid, {"other_id": sid}, cookie=cookie).status != 400: raise AssertionError("merge without confirm should be 400")
        return "default hides subscribers, subscribers view + search mark them, to-do makes a client, duplicates/merge routes answer; rows removed"
    finally:
        q("DELETE FROM ag_tasks WHERE user_id = ? AND source = 'journey-sub'", [uid])
        q("DELETE FROM ag_clients WHERE user_id = ? AND email = ?", [uid, sub_email])
        call("POST", "/api/auth/logout", {}, cookie)
step("NRG Agent clients list: subscribers folder, search, paging, duplicates", agent_clients_list)
def agent_whatsapp():
    """Part 7 WhatsApp (bundle after the 2026-11-30 product gaps r3). Live-safe: unsigned webhook posts must be refused (403) and nothing is sent;
    the journey account's tenant has no WhatsApp sender, so the API and the draft card say so. Probes first and skips while not live."""
    import hashlib
    A = APP_HOST
    def call(method, path, body=None, cookie="", form=None):
        data = json.dumps(body).encode() if body is not None else (form.encode() if form is not None else None)
        hdrs = {"User-Agent": UA, "content-type": "application/x-www-form-urlencoded" if form is not None else "application/json", "Cookie": cookie}
        if form is None: hdrs["Origin"] = A
        req = urllib.request.Request(A + path, data=data, method=method, headers=hdrs)
        try:
            r = OPENER.open(req, timeout=60); return Resp(r.status, r.read().decode("utf-8", "ignore"), dict(r.headers))
        except urllib.error.HTTPError as e:
            return Resp(e.code, e.read().decode("utf-8", "ignore"), dict(e.headers))
    fake = "MessageSid=SMjourney&AccountSid=ACjourney&From=whatsapp%3A%2B16135550100&To=whatsapp%3A%2B13434594450&Body=journey"
    p1 = call("POST", "/api/whatsapp/twilio", form=fake)
    if p1.status == 401: return "skipped (WhatsApp routes not live yet)"
    if p1.status not in (403, 503): raise AssertionError("unsigned WhatsApp webhook should be refused: HTTP %d" % p1.status)
    if call("POST", "/api/whatsapp/status", form=fake + "&MessageStatus=delivered").status not in (403, 503): raise AssertionError("unsigned status callback should be refused")
    if call("POST", "/api/sms/twilio", form=fake).status not in (403, 503): raise AssertionError("unsigned post to the SMS webhook should be refused")
    em = "journey-test@nrgtech.ca"; code = "579135"
    q("INSERT INTO ag_login_codes (email, code_hash, expires_at, created_at) VALUES (?,?,?,?)", [em, hashlib.sha256((em + ":" + code).encode()).hexdigest(), (datetime.datetime.utcnow() + datetime.timedelta(minutes=10)).strftime("%Y-%m-%dT%H:%M:%S.000Z"), started])
    v = call("POST", "/api/auth/verify", {"email": em, "code": code})
    ck = re.search(r"ag_session=([a-f0-9]{64})", v.headers.get("Set-Cookie") or v.headers.get("set-cookie") or "")
    if v.status != 200 or not ck: raise AssertionError("sign-in failed: HTTP %d" % v.status)
    cookie = "ag_session=" + ck.group(1)
    try:
        wa = call("GET", "/api/whatsapp", cookie=cookie).json()
        if not wa.get("ok") or "connected" not in wa: raise AssertionError("GET /api/whatsapp: %s" % str(wa)[:160])
        if wa.get("connected"): return "journey tenant has a WhatsApp sender; send checks skipped (no real sends from the journey)"
        sd = call("POST", "/api/whatsapp/send", {"to": "+16135550100", "body": "journey"}, cookie=cookie)
        if sd.status != 400 or sd.json().get("code") != "wa_not_connected": raise AssertionError("send without a sender should be refused: HTTP %d %s" % (sd.status, sd.body[:120]))
        dr = call("POST", "/api/tools/run", {"name": "draft_message", "input": {"channel": "whatsapp", "to": "+16135550100", "body": "hi"}}, cookie=cookie).json()
        if not dr.get("ok") or (dr.get("result") or {}).get("can_send") is not False or "isn't set up" not in (dr.get("result") or {}).get("reply_rule", ""): raise AssertionError("whatsapp draft card: %s" % str(dr)[:200])
        expect_page(http("GET", "/admin/customers", AD), must=["NRG Agent WhatsApp senders"])
        return "webhooks refuse unsigned posts, API + draft card without a sender, Admin WhatsApp card; nothing sent"
    finally:
        call("POST", "/api/auth/logout", {}, cookie)
step("NRG Agent WhatsApp: webhooks signed-only, no sender = no send, Admin card", agent_whatsapp)
def agent_leads():
    """2026-12-07 (Sue Fisher): a website inquiry keeps its listing (client lead_json, to-do notes, draft context, a note, a chat card), the site's admin can
       report its own reply (/api/leads/replied -> draft handled, to-do done), drafts can be edited / marked handled from Today, to-dos edited / snoozed / deleted."""
    import hashlib, urllib.request
    A = "https://app.nrgtech.ca"
    def call(method, path, body=None, cookie="", headers=None):
        data = json.dumps(body).encode() if body is not None else None
        hdrs = {"User-Agent": UA, "Origin": A, "content-type": "application/json", "Cookie": cookie}; hdrs.update(headers or {})
        req = urllib.request.Request(A + path, data=data, method=method, headers=hdrs)
        try:
            r = OPENER.open(req, timeout=90); return Resp(r.status, r.read().decode("utf-8", "ignore"), dict(r.headers))
        except urllib.error.HTTPError as e:
            return Resp(e.code, e.read().decode("utf-8", "ignore"), dict(e.headers))
    def j(r):
        try: return r.json()
        except Exception: raise AssertionError("not JSON (HTTP %d): %s" % (r.status, r.body[:160]))
    em = "journey-test@nrgtech.ca"; code = "975310"; lead_em = "journey-listing@example.com"
    q("INSERT INTO ag_login_codes (email, code_hash, expires_at, created_at) VALUES (?,?,?,?)", [em, hashlib.sha256((em + ":" + code).encode()).hexdigest(), (datetime.datetime.utcnow() + datetime.timedelta(minutes=10)).strftime("%Y-%m-%dT%H:%M:%S.000Z"), started])
    v = call("POST", "/api/auth/verify", {"email": em, "code": code})
    ck = re.search(r"ag_session=([a-f0-9]{64})", v.headers.get("Set-Cookie") or v.headers.get("set-cookie") or "")
    if v.status != 200 or not ck: raise AssertionError("sign-in failed: HTTP %d %s" % (v.status, v.body[:160]))
    cookie = "ag_session=" + ck.group(1)
    uid = q("SELECT id FROM ag_users WHERE email = ?", [em])[0]["id"]
    tid = q("SELECT tenant_id FROM ag_users WHERE id = ?", [uid])[0]["tenant_id"]
    def clean():
        ids = [r["id"] for r in q("SELECT id FROM ag_clients WHERE lower(email) = ?", [lead_em])]
        for cid in ids:
            for t in ("ag_approvals", "ag_tasks", "ag_notes"): q("DELETE FROM %s WHERE client_id = ?" % t, [cid])
            q("DELETE FROM ag_clients WHERE id = ?", [cid])
        q("DELETE FROM ag_messages WHERE user_id IN (SELECT id FROM ag_users WHERE tenant_id = ?) AND (cards_json LIKE ? OR text LIKE ?)", [tid, "%" + lead_em + "%", "%Journey Listing%"])
        q("DELETE FROM ag_approvals WHERE user_id = ? AND lead_source = 'journey-edit'", [uid])
        q("DELETE FROM ag_tasks WHERE user_id = ? AND source = 'journey-edit'", [uid])
    clean()
    wk = j(call("POST", "/api/setup/website", {"label": "journey leads"}, cookie=cookie))
    if not (wk.get("ok") and re.match(r"nrgl_[a-f0-9]{32}$", wk.get("key") or "")): raise AssertionError("website key: %s" % str(wk)[:160])
    key = {"Authorization": "Bearer " + wk["key"]}
    out = []
    try:
        details = {"requestType": "Schedule a Showing", "mlsId": 123456, "listingId": "X1234567", "address": "12 Journey Way", "city": "Ottawa", "price": 650000, "beds": 3, "baths": 2, "photo": "https://example.com/p.jpg"}
        li = None
        for attempt in range(6):  # the app host can lag the new upload for a minute
            li = j(call("POST", "/api/leads/in", {"id": 424242, "category": "listing_inquiry", "name": "Journey Listing", "email": lead_em, "message": "[Schedule a Showing] Could I see it on Saturday afternoon?", "source": "Journey Site — Listing Inquiry", "url": "https://example.com/search?mlsId=123456", "details": details}, cookie="", headers=key))
            if li.get("ok") and li.get("listing"): break
            time.sleep(5)
        if not (li.get("ok") and li.get("client_id") and li.get("approval_id") and li.get("task_id")): raise AssertionError("lead in: %s" % str(li)[:200])
        if (li.get("listing") or {}).get("address") != "12 Journey Way" or (li.get("listing") or {}).get("mls") != "X1234567" or (li.get("listing") or {}).get("url") != "https://example.com/search?mlsId=123456": raise AssertionError("listing not parsed: %s" % str(li)[:200])
        cid, apid, tkid = li["client_id"], li["approval_id"], li["task_id"]
        c = q("SELECT user_id, lead_json, details, source FROM ag_clients WHERE id = ?", [cid])[0]
        lj = json.loads(c["lead_json"] or "{}")
        if not (lj.get("listing", {}).get("mls") == "X1234567" and lj.get("request") == "Schedule a Showing" and lj.get("approval_id") == apid and lj.get("task_id") == tkid and lj.get("external_id") == "424242" and lj.get("url") == "https://example.com/search?mlsId=123456"): raise AssertionError("lead_json: %s" % str(lj)[:300])
        if "12 Journey Way" not in (c["details"] or "") or c["source"] == "fub": raise AssertionError("client details/source: %s / %s" % ((c["details"] or "")[:160], c["source"]))
        ap = q("SELECT status, context, subject FROM ag_approvals WHERE id = ?", [apid])[0]
        if ap["status"] != "waiting" or not ap["context"].startswith("Schedule a Showing · 12 Journey Way, Ottawa · $650,000 · 3 bd 2 ba · MLS® X1234567"): raise AssertionError("draft context: %s" % ap["context"][:200])
        tk = q("SELECT status, notes FROM ag_tasks WHERE id = ?", [tkid])[0]
        if tk["status"] != "open" or "12 Journey Way" not in (tk["notes"] or "") or "https://example.com/search?mlsId=123456" not in (tk["notes"] or ""): raise AssertionError("to-do notes: %s" % (tk["notes"] or "")[:200])
        if not q("SELECT id FROM ag_notes WHERE client_id = ? AND text LIKE 'Website inquiry %'", [cid]): raise AssertionError("no inquiry note on the client")
        msgs = q("SELECT text, cards_json FROM ag_messages WHERE user_id = ? AND cards_json LIKE '%\"type\":\"lead\"%' ORDER BY id DESC LIMIT 1", [c["user_id"]])
        if not msgs or "Journey Listing" not in msgs[0]["text"] or "12 Journey Way" not in msgs[0]["text"]: raise AssertionError("no lead chat message: %s" % (msgs[0]["text"][:160] if msgs else None))
        card = json.loads(msgs[0]["cards_json"])[0]
        if card.get("type") != "lead" or card.get("status") != "waiting" or (card.get("listing") or {}).get("mls") != "X1234567" or card.get("client_id") != cid: raise AssertionError("lead card: %s" % str(card)[:200])
        out.append("lead stored with listing + chat card")
        mine = c["user_id"] == uid
        if mine:
            t = j(call("GET", "/api/today", cookie=cookie))
            row = [r for r in t.get("needs", []) if r.get("action", {}).get("kind") == "approval" and r["action"].get("id") == apid]
            if not row or "12 Journey Way" not in row[0].get("sub", "") or row[0]["action"].get("client_id") != cid: raise AssertionError("today row: %s" % (row[0] if row else t.get("needs", [])[:2]))
            apl = [a for a in t.get("approvals", []) if a["id"] == apid]
            if not apl or (apl[0].get("lead") or {}).get("listing", {}).get("mls") != "X1234567": raise AssertionError("today approvals lack the lead: %s" % str(apl)[:200])
            # the chat brings the inquiry back (recent_leads) with the listing
            ch = j(call("POST", "/api/chat", {"message": "Bring back the inquiry from Journey Listing. Which listing was it about?"}, cookie=cookie))
            lead_cards = [x for x in ch.get("cards", []) if x.get("type") == "lead"]
            if not ch.get("ok") or not (lead_cards or "12 Journey Way" in (ch.get("reply") or "") or "X1234567" in (ch.get("reply") or "")): raise AssertionError("chat could not bring the inquiry back: %s" % str(ch)[:300])
            out.append("Today row + chat recall OK")
        else: out.append("lead routed to a teammate (Today/chat checks skipped)")
        # the site's admin answered: the draft leaves Today, the to-do closes
        rp = j(call("POST", "/api/leads/replied", {"email": lead_em, "subject": "Re: your showing request", "via": "journey admin"}, cookie="", headers=key))
        if not (rp.get("ok") and rp.get("clients") >= 1 and rp.get("drafts") >= 1 and rp.get("tasks") >= 1): raise AssertionError("replied bridge: %s" % str(rp)[:200])
        if q("SELECT status FROM ag_approvals WHERE id = ?", [apid])[0]["status"] != "handled" or q("SELECT status FROM ag_tasks WHERE id = ?", [tkid])[0]["status"] != "done": raise AssertionError("replied bridge did not close the draft / to-do")
        lj2 = json.loads(q("SELECT lead_json FROM ag_clients WHERE id = ?", [cid])[0]["lead_json"])
        if (lj2.get("replied") or {}).get("via") != "journey admin" or not q("SELECT id FROM ag_notes WHERE client_id = ? AND text LIKE 'Replied from journey admin%'", [cid]): raise AssertionError("replied not recorded on the client: %s" % str(lj2.get("replied")))
        if call("POST", "/api/leads/replied", {"email": lead_em}, cookie="", headers={"Authorization": "Bearer nrgl_" + "f" * 32}).status != 401: raise AssertionError("replied with a wrong key should be 401")
        if call("POST", "/api/leads/replied", {}, cookie="", headers=key).status != 400: raise AssertionError("replied without email/phone should be 400")
        out.append("replied bridge OK")
        # Today sheet endpoints, on rows of the signed-in user: edit a draft, mark it handled; edit / snooze / delete a to-do
        q("INSERT INTO ag_approvals (user_id, kind, to_addr, subject, body, context, client_id, lead_source, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)", [uid, "email", lead_em, "Old subject", "Old body", "journey", cid, "journey-edit", "waiting", started, started])
        eid = q("SELECT id FROM ag_approvals WHERE user_id = ? AND lead_source = 'journey-edit' ORDER BY id DESC LIMIT 1", [uid])[0]["id"]
        ed = j(call("POST", "/api/approvals/%d/edit" % eid, {"subject": "New subject", "body": "New body, edited on Today."}, cookie=cookie))
        row = q("SELECT subject, body, status FROM ag_approvals WHERE id = ?", [eid])[0]
        if not ed.get("ok") or row["subject"] != "New subject" or row["body"] != "New body, edited on Today." or row["status"] != "waiting": raise AssertionError("edit draft: %s / %s" % (str(ed)[:120], row))
        if call("POST", "/api/approvals/%d/edit" % eid, {"body": ""}, cookie=cookie).status != 400: raise AssertionError("empty body accepted")
        hd = j(call("POST", "/api/approvals/%d/handled" % eid, {"how": "journey"}, cookie=cookie))
        if not hd.get("ok") or q("SELECT status FROM ag_approvals WHERE id = ?", [eid])[0]["status"] != "handled": raise AssertionError("handled: %s" % str(hd)[:120])
        if call("POST", "/api/approvals/%d/edit" % eid, {"body": "late"}, cookie=cookie).status != 409: raise AssertionError("editing a handled draft should be 409")
        q("INSERT INTO ag_tasks (user_id, title, notes, due_date, status, source, created_at) VALUES (?,?,?,?,?,?,?)", [uid, "Journey sheet to-do", "n1", "2026-01-01", "open", "journey-edit", started])
        tid2 = q("SELECT id FROM ag_tasks WHERE user_id = ? AND source = 'journey-edit' ORDER BY id DESC LIMIT 1", [uid])[0]["id"]
        te = j(call("POST", "/api/tasks/%d" % tid2, {"title": "Journey sheet to-do (edited)", "notes": "n2", "due_date": "2026-12-31", "due_time": "09:30"}, cookie=cookie))
        tr = q("SELECT title, notes, due_date, due_time, status FROM ag_tasks WHERE id = ?", [tid2])[0]
        if not te.get("ok") or te.get("status") != "open" or (te.get("task") or {}).get("notes") != "n2" or tr != {"title": "Journey sheet to-do (edited)", "notes": "n2", "due_date": "2026-12-31", "due_time": "09:30", "status": "open"}: raise AssertionError("task edit: %s / %s" % (str(te)[:160], tr))
        if not j(call("POST", "/api/tasks/%d" % tid2, {"due_date": ""}, cookie=cookie)).get("ok") or q("SELECT due_date FROM ag_tasks WHERE id = ?", [tid2])[0]["due_date"] is not None: raise AssertionError("clearing the due date failed")
        if j(call("POST", "/api/tasks/%d" % tid2, {"status": "done"}, cookie=cookie)).get("status") != "done": raise AssertionError("done failed")
        if j(call("POST", "/api/tasks/%d" % tid2, {"status": "deleted"}, cookie=cookie)).get("status") != "deleted" or q("SELECT id FROM ag_tasks WHERE id = ?", [tid2]): raise AssertionError("delete failed")
        if call("POST", "/api/tasks/%d" % tid2, {"status": "done"}, cookie=cookie).status != 404: raise AssertionError("a deleted to-do should be 404")
        out.append("draft edit/handled + to-do edit/snooze/delete OK")
    finally:
        clean()
    call("POST", "/api/auth/logout", {}, cookie)
    return "; ".join(out)
step("NRG Agent leads: listing kept, chat card, replied bridge, Today sheet endpoints", agent_leads)
def no_exceptions():
    rows = q("SELECT created_at, meta FROM nrg_ai_events WHERE event_type = 'request_exception' AND created_at >= ?", [started])
    if rows: raise AssertionError("%d request_exception logged: %s" % (len(rows), rows[0]["meta"][:200]))
    return "none"
step("no server exceptions logged during the run", no_exceptions)

if "--keep" not in sys.argv and not LOCAL: reset()
fails = [r for r in results if not r[0]]
print("JOURNEY TEST: %s (%d/%d passed)" % ("PASS" if not fails else "FAIL", len(results) - len(fails), len(results)))
sys.exit(1 if fails else 0)
