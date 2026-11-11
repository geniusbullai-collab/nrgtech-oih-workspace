#!/usr/bin/env python3
"""End-to-end client-journey test on the hidden fixture inquiry (#NRGTECH_JOURNEY_PROPOSAL_ID).
Walks: initial proposal -> client saves sections -> admin page -> demo booked/done -> final proposal ->
client confirms (paid path reaches Stripe, zero path auto-settles) -> NDA -> sign -> intake form -> submit.
Every /api/* reply must be JSON, every page must render with parseable inline scripts, and no
request_exception may be logged. Sends no email, makes no AI call. Resets the fixture before and after.
Usage: journey_test.py [--keep] (keep = leave final state for inspection)"""
import json, os, re, subprocess, sys, tempfile, time, urllib.request, urllib.error, datetime, uuid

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
print("Journey test on inquiry #%d" % PID)
reset()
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
        expect_page(http("GET", "/portal", CL), must=["Start Your Subscription", "$168.99/mo", "starts when NRG Agent launches"])
        d = expect_json(http("POST", "/api/portal/checkout", CL))
        if not str(d.get("url", "")).startswith("https://checkout.stripe.com"): raise AssertionError("expected a Stripe subscription checkout URL, got %s" % d)
        return "confirm -> $168.99/mo subscription checkout (Presence + Local SEO + MLS; NRG Agent Pro waits for launch)"
    finally:
        q("UPDATE proposals SET proposal_json = ?, project_stage = ?, proposal_phase = ? WHERE id = ?", [orig, row["project_stage"], row["proposal_phase"], PID])
        q("DELETE FROM client_selections WHERE proposal_id = ? AND phase = 'final'", [PID])
        q("DELETE FROM project_events WHERE proposal_id = ? AND id > ?", [PID, last_event])
step("2027 proposal: portal confirm opens a subscription checkout (no deposit)", portal_2027)
step("admin Waitlist and Customers tabs render", lambda: expect_page(http("GET", "/admin/waitlist?tests=1", AD), must=["NRG Agent sign-ups", "founding solo seats", "on trial / trial ended"]) + " / " + expect_page(http("GET", "/admin/customers?view=test", AD), must=["Customers", "MLS® feed", "NRG Agent tenants", "Ottawa Ideal Homes", "/api/admin/agent/tenants/1/feed", "/api/admin/agent/tenants/1/fub", "/api/admin/agent/tenants/1/sms", "/api/admin/agent/tenants/1/website", "/api/admin/agent/tenants/1/mailchimp"]))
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
    want = re.search(r'const AG_BUILD = "([^"]+)"', open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "worker.js"), encoding="utf-8").read())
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
    if not cx.get("ok") or kinds != ["fub", "google", "library", "mailchimp", "microsoft", "simplyrets", "twilio", "website", "whatsapp"]: raise AssertionError("connections list: %s" % cx)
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
def no_exceptions():
    rows = q("SELECT created_at, meta FROM nrg_ai_events WHERE event_type = 'request_exception' AND created_at >= ?", [started])
    if rows: raise AssertionError("%d request_exception logged: %s" % (len(rows), rows[0]["meta"][:200]))
    return "none"
step("no server exceptions logged during the run", no_exceptions)

if "--keep" not in sys.argv: reset()
fails = [r for r in results if not r[0]]
print("JOURNEY TEST: %s (%d/%d passed)" % ("PASS" if not fails else "FAIL", len(results) - len(fails), len(results)))
sys.exit(1 if fails else 0)
