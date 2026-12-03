#!/usr/bin/env python3
"""OIH admin redesign, phase G (2026-11-30): HAI chat counter and the first-email-reply median on Today.

PLAN.md phase G, section 2.3 ("Speed to lead" built as "First email reply · median", email only) and section 2.4 row 7
(the HAI chats line in "Where leads came from").
  HAI chats  /api/chat counts a session when a visitor sends the FIRST message of a chat (exactly one user turn in the
             history): one D1 app_state upsert per new session on the Ottawa day key "hai_sessions:YYYY-MM-DD", never
             per message, never KV. Today shows "HAI chats started · {n}" for this month under the source bars, with
             the deck's note that every chat counts. Counting starts when G is deployed (no history before it).
  Reply time For inquiries that arrived in the selected period (7 days / 30 days / this year; VOW sign-ups and the Test
             folder left out): time from arrival to Narges's first email reply = the earliest of a reply logged on the
             inquiry (inquiry_activity draft_sent / follow_up_email) or an outbound mailbox_messages email to the same
             address after it arrived. The card shows the median and the deck's footnote; no goal line (Roozbeh,
             2026-11-30: "No goal line"). Fewer than 3 replies in the
             period: "–" with a neutral line; none: the deck's "No replies in this period".
Stacked on phase J; refuses without J. Earlier phases (B-J) refuse --remove while G is applied.

Usage:
  python3 _checks/patch_admin_redesign_g_counters.py <path/to/worker.js>            apply (idempotent)
  python3 _checks/patch_admin_redesign_g_counters.py <path/to/worker.js> --remove   take it back out (original bytes)
  python3 _checks/patch_admin_redesign_g_counters.py <path/to/worker.js> --check    exit 0 applied, 1 absent, 2 partial
Smoke: _checks/smoke_admin_counters.cjs. Copy: t.card.reply.*, t.sources.hai, t.sources.hai_note (microcopy 2.2, 2.9);
one new key, t.card.reply.sub.few ("Not enough replies yet"), for Content.
"""
import sys

TAG = "ADMIN-REDESIGN-G"
LATER_PHASES = []  # marker prefixes of phases stacked on this one (refuse --remove while present)

SERVER = r'''// --- Today counters (OIH admin redesign phase G, 2026-11-30) ----------------------------------------------------
const G_HAI_KEY_PREFIX = "hai_sessions:";
const G_REPLY_MIN_COUNT = 3;
const G_REPLY_TYPES = ["draft_sent", "follow_up_email"];
// The only automatic sends from Narges's own mailbox (sendContactEmail -> Graph, saved to Sent Items): the Ottawa Guide
// and First-Time Buyer Guide emails, sent the moment those forms arrive (QA G1). Every other Graph send is hers (a
// reply from the admin, or a HAIPA draft she approved). They are not replies, so they never count.
const G_AUTO_SUBJECTS = ["Your Ultimate Ottawa Guide — Ottawa Ideal Homes", "Your Ottawa First-Time Buyer Guide — Ottawa Ideal Homes"].map((x) => x.toLowerCase());
function gIsAutoSend(subject) { return G_AUTO_SUBJECTS.indexOf(String(subject || "").trim().replace(/\s+/g, " ").toLowerCase()) !== -1; }
// Pure: outbound mailbox rows -> { email: [sent times] }, automatic sends left out.
function gOutboundByEmail(rows) {
  const out = {};
  for (const o of rows || []) {
    if (gIsAutoSend(o.subject)) continue;
    const e = String(o.e || "").trim().toLowerCase();
    (out[e] = out[e] || []).push(todayTime(o.t));
  }
  return out;
}
function gYmd(z, back) { const d = new Date(Date.UTC(z.y, z.m - 1, z.d - (back || 0))); return d.toISOString().slice(0, 10); }
// A new HAI chat = the request carrying the chat's first user message.
function gIsNewHaiSession(messages) { return Array.isArray(messages) && messages.filter((m) => m && m.role === "user").length === 1; }
// One D1 upsert per new session on today's Ottawa day key; never KV; a failure never touches the chat.
async function gCountHaiSession(env, now) {
  if (!env.OIH_DB) return false;
  try {
    await ensureAppStateTable(env);
    const key = G_HAI_KEY_PREFIX + gYmd(todayZone(now || Date.now()), 0);
    await env.OIH_DB.prepare("INSERT INTO app_state (key, value, expires_at, updated_at) VALUES (?, '1', NULL, ?) ON CONFLICT(key) DO UPDATE SET value = CAST(CAST(app_state.value AS INTEGER) + 1 AS TEXT), updated_at = excluded.updated_at")
      .bind(key, now || Date.now()).run();
    return true;
  } catch (err) { return false; }
}
function gMedian(list) {
  if (!list.length) return null;
  const s = list.slice().sort((a, b) => a - b), m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
}
// Pure: inquiries + first replies -> { "7d" | "30d" | "year": { n, medianMs } }.
function gReplyStats(rows, actByInquiry, outByEmail, z, now) {
  const DAY = 86400000;
  const starts = { "7d": now - 7 * DAY, "30d": now - 30 * DAY, year: z.yearStart };
  const out = {};
  for (const p of Object.keys(starts)) out[p] = [];
  for (const r of rows || []) {
    if (r.category === "vow_registration") continue;
    const at = todayTime(r.created_at);
    if (!at) continue;
    let first = null;
    for (const t of actByInquiry[r.id] || []) if (t >= at && (first === null || t < first)) first = t;
    for (const t of outByEmail[String(r.email || "").trim().toLowerCase()] || []) if (t >= at && (first === null || t < first)) first = t;
    if (first === null) continue;
    for (const p of Object.keys(starts)) if (at >= starts[p]) out[p].push(first - at);
  }
  const res = {};
  for (const p of Object.keys(out)) res[p] = { n: out[p].length, medianMs: out[p].length >= G_REPLY_MIN_COUNT ? gMedian(out[p]) : null };
  return res;
}
async function gLoad(env, { z, now }) {
  if (!env.OIH_DB) return { ok: false, error: "not_configured" };
  const DAY = 86400000, since = Math.min(z.yearStart, now - 30 * DAY);
  const db = env.OIH_DB;
  await ensureInquiryFolderColumn(env);
  const [hai, rows, act, out] = await Promise.all([
    db.prepare("SELECT key, value FROM app_state WHERE key >= ? AND key <= ?").bind(G_HAI_KEY_PREFIX + gYmd(z, 400), G_HAI_KEY_PREFIX + gYmd(z, 0)).all().then((r) => r.results || [], () => null),
    db.prepare("SELECT id, email, category, created_at FROM inquiries WHERE created_at >= ? AND " + INQUIRY_NOT_TEST_SQL + " ORDER BY created_at DESC LIMIT 3000").bind(since).all().then((r) => r.results || []),
    db.prepare("SELECT inquiry_id, created_at FROM inquiry_activity WHERE type IN (" + G_REPLY_TYPES.map(() => "?").join(", ") + ") AND created_at >= ? ORDER BY created_at DESC LIMIT 10000").bind(...G_REPLY_TYPES, since).all().then((r) => r.results || [], () => []),
    db.prepare("SELECT lower(counterpart_email) AS e, received_at AS t, subject FROM mailbox_messages WHERE direction = 'outbound' AND received_at >= ? ORDER BY received_at DESC LIMIT 10000").bind(since).all().then((r) => r.results || [], () => []),
  ]);
  const actBy = {}; for (const a of act) (actBy[a.inquiry_id] = actBy[a.inquiry_id] || []).push(todayTime(a.created_at));
  const outBy = gOutboundByEmail(out);
  let haiCounts = null;
  if (hai) {
    const sumFrom = (ymd) => hai.filter((x) => String(x.key).slice(G_HAI_KEY_PREFIX.length) >= ymd).reduce((a, x) => a + (parseInt(x.value, 10) || 0), 0);
    const monthStart = z.y + "-" + String(z.m).padStart(2, "0") + "-01", yearStart = z.y + "-01-01";
    haiCounts = { "7d": sumFrom(gYmd(z, 6)), "30d": sumFrom(gYmd(z, 29)), year: sumFrom(yearStart), month: sumFrom(monthStart) };
  }
  return { ok: true, reply: gReplyStats(rows, actBy, outBy, z, now), hai: haiCounts ? Object.assign({ ok: true }, haiCounts) : { ok: false } };
}

// Page script for the counters, below phase J's (same IIFE). Uses B's td* helpers. Template-literal rules apply.
const G_ADMIN_JS = `
  // ---- Today counters (OIH admin redesign phase G) ----
  // Word for word from OIH/Admin-Redesign/copy/2026-11-29-microcopy.md 2.2 and 2.9. t.card.reply.sub.few is new (Content).
  var G_T = {
    't.card.reply.title': 'First email reply · median',
    't.card.reply.value': '{h} h {m} m',
    't.card.reply.value_min': '{m} min',
    't.card.reply.sub.none': 'No replies in this period',
    't.card.reply.sub.few': 'Not enough replies yet',
    't.card.reply.footnote': '*Email replies only. Calls and texts from your phone aren’t counted.',
    't.sources.hai': 'HAI chats started · {n}',
    't.sources.hai_note': 'Every chat on the site counts, not only the ones that became inquiries.'
  };
  function gT(key, vars) {
    var s = G_T[key];
    if (s == null) return '';
    if (vars) Object.keys(vars).forEach(function (k) { s = s.split('{' + k + '}').join(String(vars[k] == null ? '' : vars[k])); });
    return s;
  }
  function gDuration(ms) {
    var min = Math.max(0, Math.round(ms / 60000));
    if (min < 60) return gT('t.card.reply.value_min', { m: min });
    return gT('t.card.reply.value', { h: Math.floor(min / 60), m: min % 60 });
  }
  // "First email reply · median *" between Waiting on you and Birthdays (PLAN 2.3 order).
  function gReplyKpiHtml(d) {
    var c = d && d.counters;
    if (!c || !c.ok || !c.reply) return '';
    var r = c.reply[tdState.period] || { n: 0, medianMs: null };
    var value = r.medianMs == null ? '–' : gDuration(r.medianMs);
    // No goal line (Roozbeh, 2026-11-30); the sub-line only explains an empty value.
    var sub = r.medianMs != null ? '' : (r.n ? gT('t.card.reply.sub.few') : gT('t.card.reply.sub.none'));
    return tdKpi(gT('t.card.reply.title') + ' *', value, sub ? tdEsc(sub) : '', '');
  }
  function gFootnoteHtml(d) {
    var c = d && d.counters;
    if (!c || !c.ok || !c.reply) return '';
    return '<p class="g-fn">' + tdEsc(gT('t.card.reply.footnote')) + '</p>';
  }
  // The HAI line under the source bars: this month, like the bars.
  function gHaiHtml(d) {
    var c = d && d.counters;
    if (!c || !c.ok || !c.hai || !c.hai.ok) return '';
    return '<div class="g-hai"><b>' + tdEsc(gT('t.sources.hai', { n: c.hai.month || 0 })) + '</b><span>' + tdEsc(gT('t.sources.hai_note')) + '</span></div>';
  }
`;
'''

HAI_HOOK = """    // ADMIN redesign G: one D1 write per new HAI chat session (its first user turn), never per message, never KV.
    if (gIsNewHaiSession(messages)) await gCountHaiSession(env);
"""
TODAY_START = "  const gP = todaySafe(() => gLoad(env, { z, now }), ms);\n"
TODAY_MERGE = """  const gc = await gP;
  body.counters = gc.ok ? gc : { ok: false, error: gc.error || "error" };
"""
ADMIN_JS = "${G_ADMIN_JS}\n"
KPI = "      var gk = gReplyKpiHtml(d); if (gk) out.push(gk);\n"

CSS = """  .g-fn { margin:-10px 0 0 0; font-size:12px; color:#6e6e73; }
  /* Seven or eight number cards on desktop: two rows of four, so no label wraps past two lines (QA G3). Phone keeps 2 x n. */
  @media (min-width: 861px) { .td-kpis[style*="--td-n:7"], .td-kpis[style*="--td-n:8"] { grid-template-columns:repeat(4, minmax(0, 1fr)); } }
  .g-hai { margin:8px 0 0 0; padding-top:10px; border-top:1px solid #ebebed; display:flex; flex-direction:column; gap:2px; }
  .g-hai b { font-size:13px; font-weight:600; color:#1d1d1f; }
  .g-hai span { font-size:12.5px; color:#6e6e73; }
  @media (max-width: 860px) { .g-fn { margin:-4px 2px 0 2px; } }
"""

BLOCKS = [
    ("server", "below", "js", "// ADMIN-REDESIGN-J:END server\n", SERVER),
    ("hai-count", "above", "js", "    // Working copy for the internal tool_use/tool_result round trip only — never sent back to\n", HAI_HOOK),
    ("today-start", "above", "js", "  const [inq, haipa, video, schedule, listings, blog, mu, ads, touch] = await Promise.all([\n", TODAY_START),
    ("today-merge", "above", "js", "  await appStateSet(env, TODAY_CACHE_KEY, JSON.stringify(body), { expirationTtl: TODAY_CACHE_TTL_S });\n", TODAY_MERGE),
    ("admin-js", "below", "js", "// ADMIN-REDESIGN-J:END admin-js\n", ADMIN_JS),
    ("kpi", "below", "js", "      out.push(tdKpi(tdT('t.card.wait.title'),", KPI),
    ("css", "above", "css", "  @media (max-width: 370px) {\n    .m-tab { font-size:10px; }\n", CSS),
]

INLINE = [
    ("footnote", """    return '<div class="td-kpis" style="--td-n:' + out.length + '">' + out.join('') + '</div>';""",
     """    return '<div class="td-kpis" style="--td-n:' + out.length + '">' + out.join('') + '</div>' + gFootnoteHtml(d);""", "js"),
    ("hai-line", """'</ul><p class="td-top">' + tdEsc(tdT('t.sources.top', { category: tdCat(src[0].category) })) + '</p>';""",
     """'</ul>' + gHaiHtml(d) + '<p class="td-top">' + tdEsc(tdT('t.sources.top', { category: tdCat(src[0].category) })) + '</p>';""", "js"),
    ("hai-line-empty", """      if (!src.length) body = '<p class="td-cap td-cap0">' + tdEsc(tdT('t.sources.empty')) + '</p>';""",
     """      if (!src.length) body = '<p class="td-cap td-cap0">' + tdEsc(tdT('t.sources.empty')) + '</p>' + gHaiHtml(d);""", "js"),
]

REQUIRES = ["// ADMIN-REDESIGN-J:BEGIN server\n", "// ADMIN-REDESIGN-B:BEGIN server\n"]


def client_side_text():
    js = SERVER[SERVER.index("const G_ADMIN_JS = `") + len("const G_ADMIN_JS = `"):SERVER.rindex("`;")]
    out = {"admin js": js, "css": CSS, "kpi": KPI}
    for name, _, new, _s in INLINE:
        out[name] = new
    return out


def assert_template_safe():
    for name, text in client_side_text().items():
        for bad in ("\\", "`", "${"):
            assert bad not in text, f"{name}: contains {bad!r} (worker.js template-literal rule)"


def markers(name, style, indent):
    if style == "html":
        return f"{indent}<!-- {TAG}:BEGIN {name} -->\n", f"{indent}<!-- {TAG}:END {name} -->\n"
    if style == "css":
        return f"{indent}/* {TAG}:BEGIN {name} */\n", f"{indent}/* {TAG}:END {name} */\n"
    return f"{indent}// {TAG}:BEGIN {name}\n", f"{indent}// {TAG}:END {name}\n"


def inline_markers(name, style="js"):
    if style == "html":
        return f"<!-- {TAG}:BEGIN {name} -->", f"<!-- {TAG}:END {name} -->"
    return f"/* {TAG}:BEGIN {name} */", f"/* {TAG}:END {name} */"


def find_block(s, name):
    for b_mark, e_mark in ((f"// {TAG}:BEGIN {name}\n", f"// {TAG}:END {name}\n"),
                           (f"<!-- {TAG}:BEGIN {name} -->\n", f"<!-- {TAG}:END {name} -->\n"),
                           (f"/* {TAG}:BEGIN {name} */\n", f"/* {TAG}:END {name} */\n")):
        b = s.find(b_mark)
        if b != -1:
            assert s.find(b_mark, b + 1) == -1, f"{name}: two BEGIN markers"
            e = s.find(e_mark, b)
            assert e != -1, f"{name}: BEGIN without END"
            return s.rfind("\n", 0, b) + 1, e + len(e_mark)
    return None


def find_inline(s, name):
    for style in ("js", "html"):
        b_mark, e_mark = inline_markers(name, style)
        b = s.find(b_mark)
        if b != -1:
            break
    if b == -1:
        return None
    assert s.find(b_mark, b + 1) == -1, f"{name}: two BEGIN markers"
    e = s.find(e_mark, b)
    assert e != -1, f"{name}: BEGIN without END"
    return b, e + len(e_mark)


def anchor_span(s, key):
    n = s.count(key)
    assert n == 1, f"anchor found {n} times (expected 1): {key[:100]!r}"
    at = s.index(key)
    start = s.rfind("\n", 0, at) + 1
    assert not key.endswith("\n") or start == at, f"anchor does not start a line: {key[:100]!r}"
    end = s.find("\n", at + len(key) - 1) + 1
    return start, end


def indent_of(line):
    return line[: len(line) - len(line.lstrip())]


def apply_one(s, block):
    name, kind, style, key, content = block
    content = content if content.endswith("\n") else content + "\n"
    start, end = anchor_span(s, key)
    b, e = markers(name, style, indent_of(content.split("\n", 1)[0]))
    at = end if kind == "below" else start
    return s[:at] + b + content + e + s[at:]


def apply_inline(s, item):
    name, old, new, style = item
    n = s.count(old)
    assert n == 1, f"{name}: text found {n} times (expected 1): {old[:80]!r}"
    b, e = inline_markers(name, style)
    return s.replace(old, b + new + e, 1)


def remove(s):
    for item in reversed(INLINE):
        loc = find_inline(s, item[0])
        if loc:
            s = s[: loc[0]] + item[1] + s[loc[1]:]
    for block in reversed(BLOCKS):
        loc = find_block(s, block[0])
        if loc:
            s = s[: loc[0]] + s[loc[1]:]
    return s


def apply(s):
    for r in REQUIRES:
        assert r in s, f"refusing: {r.strip()!r} is not in this file (apply phase J first)"
    s = remove(s)
    for block in BLOCKS:
        s = apply_one(s, block)
    for item in INLINE:
        s = apply_inline(s, item)
    return s


def status(s):
    found = [find_block(s, b[0]) is not None for b in BLOCKS] + [find_inline(s, i[0]) is not None for i in INLINE]
    return "applied" if all(found) else ("absent" if not any(found) else "partial")


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    flags = [a for a in sys.argv[1:] if a.startswith("--")]
    if len(args) != 1:
        print(__doc__)
        sys.exit(64)
    assert_template_safe()
    path = args[0]
    s = open(path, encoding="utf-8").read()
    # Phases stack (B, then C, then D) and the later ones edit lines inside the earlier ones' blocks: removing or
    # re-applying an earlier phase under a later one would leave the later phase broken (QA D1). Refuse with exit 3.
    on_top = [t.split(":")[0] for t in LATER_PHASES if t in s]
    if on_top and "--check" not in flags:
        if "--remove" in flags or status(s) != "applied":
            print(f"{TAG} refusing: {', '.join(on_top)} is applied on top of this phase; remove it first: {path}")
            sys.exit(3)
        print(f"{TAG} apply: no change (applied, {', '.join(on_top)} on top): {path}")
        return
    if "--check" in flags:
        st = status(s)
        print(f"{TAG} {st}: {path}")
        sys.exit({"applied": 0, "absent": 1, "partial": 2}[st])
    out = remove(s) if "--remove" in flags else apply(s)
    if out == s:
        print(f"{TAG} {'remove' if '--remove' in flags else 'apply'}: no change ({status(s)}): {path}")
        return
    open(path, "w", encoding="utf-8").write(out)
    print(f"{TAG} {'removed from' if '--remove' in flags else 'applied to'} {path} ({status(out)})")


if __name__ == "__main__":
    main()
