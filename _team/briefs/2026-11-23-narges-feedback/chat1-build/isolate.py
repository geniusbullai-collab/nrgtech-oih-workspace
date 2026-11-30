# Live modules + ONLY chat 1's hunks (accuracy B1-B6). Content-classified: every app hunk must be clearly chat 1's or clearly another chat's.
import difflib, os, sys
B = os.environ.get('ISO_DIR') or os.path.dirname(os.path.abspath(__file__)); SRC = "/Users/roozbeh/NRGTech Website-Code-Claude/nrg-ai/src"
THEIRS = ["agTeam", "agCrmQueue", "agMcQueue", "agMailArchiveApi", "agTodayAssigned", "agClientCreate", "ownerId", "SHELL", "respondWith", "showNotification",
  "notificationclick", "/app.js", "maxAgents", "team_removed", "fubText", "agFubUpsert", "fub_id", "source = 'fub'", "ag_mail WHERE user_id", "comment: agMailHtml",
  '["new", "done", "ignored"]', "find_clients", "agClients", "client: c, notes", "assigned", "<tr><td><b>", 'journey-test@nrgtech.ca" ? true', "consent_type, tags",
  "ag_notes WHERE user_id", "agTaskCard(t, null)", "greeting: greet", "clients/new", "setup/team", "agClientDetail", "SELECT * FROM ag_clients WHERE", "agFubPushPending", "CRM write-back", "feed_request"]
MINE = ["agSaleDate", "agFeedTime", "agListedDate", "AG_FEED_STATUS", "AG_FEED_", "QA 2026-11-24", "cardRows", "AG_STREET_", "agStreetKey", "agSameStreet", "agListingSimple", "agFeedCollect", "agFeedSearch",
  "agFeedLookup", "agListingsReplyRule", "lookup=", "agCmaSelect", "status: agClip(url.searchParams.get(\"status\")", "r.window", "AG_DESC_", "AG_RULE_", "attach_document_ids",
  "agDocLinksIn", "docIds", "agRememberListings", "agTurnContext", "c.type === \"document\"", "c.type === \"listings\"", "MLS® FEED IS CONNECTED", "DOCUMENTS: create_document",
  "agDocsBridge", "agCmaCreate", "r.selection", "pagesPerPass", "runPass", "found.sort", "Search the tenant's feed", "raw.status", "total: r.total", "agFeedPage(conn.credentials, qs", "g = p.geo", "sold_date: ", "statusKey", "status: { type: \"string\", description: \"active", "can_send: canSend, attach: attach", "too large to attach to an email", "ag_events_type", "ag_documents_tenant", "docLinks"]
def hunks(a, b):
    sm = difflib.SequenceMatcher(None, a, b, autojunk=False)
    return [(i1, i2, j1, j2) for tag, i1, i2, j1, j2 in sm.get_opcodes() if tag != "equal"]
os.makedirs(os.path.join(B, "mine"), exist_ok=True); patch = []; bad = []
CLIENT_MINE = "This card needs the newest app version"
for m, classify in (("b0_agent_app", True), ("b0_docs", False), ("b0_agent_client", "client")):
    live = open(os.path.join(B, "live", m + ".js"), encoding="utf-8").read().strip("\n").split("\n")
    cur = open(os.path.join(SRC, m + ".js"), encoding="utf-8").read().strip("\n").split("\n")
    hs = hunks(live, cur); keep = []
    for (i1, i2, j1, j2) in hs:
        txt = "\n".join(live[i1:i2] + cur[j1:j2])
        t = any(x in txt for x in THEIRS); mi = any(x in txt for x in MINE)
        if not classify: mi, t = True, False
        if classify == "client": mi = CLIENT_MINE in txt; t = not mi
        if t and mi or (not t and not mi): bad.append((m, i1 + 1, txt[:240])); continue
        if mi: keep.append((i1, i2, j1, j2))
    out = live[:]
    for (i1, i2, j1, j2) in reversed(keep): out[i1:i2] = cur[j1:j2]
    open(os.path.join(B, "mine", m + ".js"), "w", encoding="utf-8").write("\n".join(out) + "\n")
    patch += list(difflib.unified_diff(live, out, "a/nrg-ai/src/%s.js" % m, "b/nrg-ai/src/%s.js" % m, lineterm="", n=3))
    print(m, "hunks:", len(hs), "kept:", len(keep))
# chat 2 later extended the fallback line with its in-app PDF viewer (isOwnUrl/docLink, not live): ship chat 1's own version of that line
MY_FALLBACK = '    return c && c.doc ? docCard(c.doc, c.stats) : c && (c.title || c.url) ? h("div", { class: "card" }, [h("span", { class: "k" }, String(c.title || "Card")), c.url ? h("div", { class: "row-btns" }, [h("a", { class: "btn pri", href: c.url, target: "_blank", rel: "noopener", style: "text-decoration:none" }, "Open")]) : null]) : h("div", { class: "card" }, [h("div", { class: "sub" }, "This card needs the newest app version. Close the app and open it again.")]); /* B4b (2026-11-24): never raw JSON */'
cp = os.path.join(B, "mine", "b0_agent_client.js"); ct = open(cp, encoding="utf-8").read().split("\n")
idx = [i for i, l in enumerate(ct) if "This card needs the newest app version" in l]
assert len(idx) == 1; ct[idx[0]] = MY_FALLBACK; open(cp, "w", encoding="utf-8").write("\n".join(ct))
for b in bad: print("UNCLASSIFIED", b)
if bad: sys.exit(1)
open(os.path.join(B, "chat1-accuracy-2026-11-24.patch"), "w", encoding="utf-8").write("\n".join(patch) + "\n")
app = open(os.path.join(B, "mine", "b0_agent_app.js"), encoding="utf-8").read()
for must in ("agSaleDate", "agFeedCollect", "agFeedLookup", "agListingsReplyRule", "agTurnContext", "agDocsBridge", "AG_DESC_SEARCH", "agDocLinksIn", "lookup=<MLS"):
    assert must in app, "missing " + must
for never in THEIRS[:6] + ["nrg-agent-shell-v3"]:
    assert never not in app, "other chat's code leaked: " + never
print("isolated modules OK (mine in, others out)")
