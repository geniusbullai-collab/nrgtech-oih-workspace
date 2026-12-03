#!/usr/bin/env python3
"""HAI chat rate limit (2026-11-30, rev 2 after QA): the public HAI endpoints on ottawaidealhomes.ca.

  POST /api/chat                 every message is a Claude call
  POST /api/chat/report          one Claude call per report
  POST /api/chat/report/deliver  stores the PDF in KV, records a CRM inquiry and sends an OIH email to any address

Limits (HAI_RL_* constants; a visitor is one IP, an IPv6 visitor one /64, kept only as a keyed hash; a recipient is
the email, hashed):
  chat     20 messages / 10 min and 100 / 24 h per visitor; 10 new chats / h per visitor
  report   5 / h per visitor (key "report"), and it also counts against the visitor's 100 / 24 h and the site cap
  site     300 chat+report calls / h for the whole site (circuit breaker; fixed 1-hour window, so a lockout ends
           within the hour). No daily site backstop: the hourly cap already bounds a day at 7,200 calls, and a 24-hour
           window is exactly the day-long lockout QA flagged.
  deliver  3 / h and 10 / 24 h per visitor, 3 / 24 h per recipient address, 50 / 24 h for the whole site; uploads over
           HAI_RL_DELIVER_MAX_B64 (3,000,000 base64 chars, about 2.2 MB of PDF) are refused as too_large. Measured
           2026-11-30 with the live page's own buildReportPdf + jsPDF 2.5.1: a typical report 16 KB, a long one 52 KB,
           the worst case before the history trim (a 320,000-char fallback transcript) 622 KB (829,252 base64 chars).
Counting: increment-then-decide in ONE atomic D1 statement per request (INSERT ... ON CONFLICT DO UPDATE ... RETURNING,
same fixed-window upsert as the VOW counters), refused if any returned count is over its max. So parallel requests
cannot slip past. A refused request still bumps its own visitor rows, but never the site row: the site row only moves
when every visitor row in the statement is still within its limit (DO UPDATE ... WHERE NOT EXISTS ...), so one blocked
script cannot lock everyone out. "[hai-rate] site cap reached" is logged once per site window. At most once per hour
(a new chat site window) one extra DELETE clears expired hai_rl rows. D1 app_state only, never KV.
Over a limit: 429 {error:"rate_limited", limit, retryAfter, text, link:{label,url}} + Retry-After; no Claude call,
no HAI chats count, no KV write, no inquiry, no email. The HAI page, the Resource Hub ask box and the report form show
the text and a "Book a call with Narges" link in place. Admin sessions are exempt; the admin cookie is only looked up
when a request is over a limit. A D1 failure lets the request through (fail open) and logs "[hai-rate]".
Token-cost guard (chat + report, before Claude): each assistant turn cut to its first 2,000 chars, history capped at
24,000 chars by dropping the oldest turns; the latest user turn stays whole. Normal request/response shapes unchanged.

Needs VOW-TERMS-PRIVACY (reuses vowActivityIpHash). Independent of phase G (no anchor inside G's blocks).

Usage:
  python3 _checks/patch_hai_chat_rate_limit.py <path/to/worker.js>            apply (idempotent)
  python3 _checks/patch_hai_chat_rate_limit.py <path/to/worker.js> --remove   take it back out (original bytes)
  python3 _checks/patch_hai_chat_rate_limit.py <path/to/worker.js> --check    exit 0 applied, 1 absent, 2 partial
Smoke: _checks/smoke_hai_rate_limit.cjs (loaded by smoke.cjs; SKIP when not applied).
"""
import sys

TAG = "HAI-CHAT-RATE-LIMIT"
LATER_PHASES = []

SERVER = r'''// --- HAI rate limit (2026-11-30, _checks/patch_hai_chat_rate_limit.py) ------------------------------------------------
// /api/chat, /api/chat/report and /api/chat/report/deliver are public. Per visitor (IP; IPv6 per /64; kept only as a
// keyed hash), per recipient (deliver) and for the whole site. D1 app_state rows "hai_rl:*" (never KV), bumped and
// read back in ONE atomic statement per request (increment-then-decide, so parallel requests cannot slip past).
// Admin sessions are exempt (looked up only when over a limit); a counter failure lets the request through.
const HAI_RL_BURST_MAX = 20;                        // chat messages per visitor per 10 minutes
const HAI_RL_BURST_WINDOW_MS = 10 * 60 * 1000;
const HAI_RL_DAY_MAX = 100;                         // chat messages + reports per visitor per 24 hours
const HAI_RL_DAY_WINDOW_MS = 24 * 60 * 60 * 1000;
const HAI_RL_CHATS_MAX = 10;                        // new chats (first message) per visitor per hour
const HAI_RL_CHATS_WINDOW_MS = 60 * 60 * 1000;
const HAI_RL_REPORT_MAX = 5;                        // reports per visitor per hour
const HAI_RL_REPORT_WINDOW_MS = 60 * 60 * 1000;
const HAI_RL_SITE_MAX = 300;                        // chat messages + reports per hour, whole site (circuit breaker)
const HAI_RL_SITE_WINDOW_MS = 60 * 60 * 1000;
const HAI_RL_DELIVER_HOUR_MAX = 3;                  // report emails per visitor per hour
const HAI_RL_DELIVER_HOUR_WINDOW_MS = 60 * 60 * 1000;
const HAI_RL_DELIVER_DAY_MAX = 10;                  // report emails per visitor per 24 hours
const HAI_RL_DELIVER_DAY_WINDOW_MS = 24 * 60 * 60 * 1000;
const HAI_RL_DELIVER_TO_MAX = 3;                    // report emails per recipient address per 24 hours
const HAI_RL_DELIVER_TO_WINDOW_MS = 24 * 60 * 60 * 1000;
const HAI_RL_DELIVER_SITE_MAX = 50;                 // report emails per 24 hours, whole site
const HAI_RL_DELIVER_SITE_WINDOW_MS = 24 * 60 * 60 * 1000;
// Largest accepted report upload (base64 chars). Real reports: 16-52 KB; worst case before the history trim 622 KB.
const HAI_RL_DELIVER_MAX_B64 = 3000000;
// Token-cost guard on the history sent to Claude (chat and report).
const HAI_HISTORY_ASSISTANT_MAX_CHARS = 2000;
const HAI_HISTORY_MAX_CHARS = 24000;
const HAI_RL_KEY_PREFIX = "hai_rl:";
// HAI's own voice, no blame; {wait} = "a minute" | "7 minutes" | "an hour" | "5 hours".
const HAI_RL_COPY = {
  short: "You’ve sent quite a few messages in a short time, so I need a quick pause. Please try again in about {wait}, or contact Narges directly and she’ll be glad to help.",
  day: "We’ve covered a lot today, and I’ve reached my limit for now. Please try again in about {wait}, or contact Narges directly and she’ll be glad to help.",
  site: "I can’t take new questions right now. Please try again in about {wait}, or contact Narges directly and she’ll be glad to help.",
  reports: "I’ve prepared quite a few reports already, so I need to pause before making another. Please try again in about {wait}, or contact Narges directly and she’ll be glad to help.",
  reports_site: "I can’t prepare reports right now. Please try again in about {wait}, or contact Narges directly and she’ll be glad to help.",
  link: "Book a call with Narges",
  topic: "Question from the HAI chat",
};
// One visitor = one IPv4 address, or one IPv6 /64 (a home or phone usually holds a whole /64).
function haiRateIpKey(ip) {
  const s = String(ip || "").trim().toLowerCase();
  if (!s) return "unknown";
  if (s.indexOf(":") === -1) return s;
  if (s.indexOf(".") !== -1) return s.slice(s.lastIndexOf(":") + 1);
  const halves = s.split("::");
  const head = halves[0] ? halves[0].split(":") : [];
  const tail = halves.length > 1 && halves[1] ? halves[1].split(":") : [];
  const fill = halves.length > 1 ? Math.max(0, 8 - head.length - tail.length) : 0;
  const all = head.concat(new Array(fill).fill("0"), tail);
  return all.slice(0, 4).map((h) => (parseInt(h, 16) || 0).toString(16)).join(":") + "::/64";
}
// A new chat = the request carries exactly one user turn. Known limit (QA finding 3, accepted): the client sends the
// history, so a script can dodge the new-chat count by padding it; the per-visitor message limits still hold.
function haiRateIsNewChat(messages) {
  return Array.isArray(messages) && messages.filter((m) => m && m.role === "user").length === 1;
}
// site: true rows are only bumped while every visitor row of the same request is within its limit.
function haiRatePlan(endpoint, visitor, opts) {
  opts = opts || {};
  const k = (name) => HAI_RL_KEY_PREFIX + name + ":" + visitor;
  if (endpoint === "deliver") {
    const p = [
      { kind: "dhour", key: k("dhour"), max: HAI_RL_DELIVER_HOUR_MAX, windowMs: HAI_RL_DELIVER_HOUR_WINDOW_MS },
      { kind: "dday", key: k("dday"), max: HAI_RL_DELIVER_DAY_MAX, windowMs: HAI_RL_DELIVER_DAY_WINDOW_MS },
    ];
    if (opts.to) p.push({ kind: "to", key: HAI_RL_KEY_PREFIX + "to:" + opts.to, max: HAI_RL_DELIVER_TO_MAX, windowMs: HAI_RL_DELIVER_TO_WINDOW_MS });
    p.push({ kind: "dsite", key: HAI_RL_KEY_PREFIX + "dsite", max: HAI_RL_DELIVER_SITE_MAX, windowMs: HAI_RL_DELIVER_SITE_WINDOW_MS, site: true });
    return p;
  }
  const p = [{ kind: "day", key: k("day"), max: HAI_RL_DAY_MAX, windowMs: HAI_RL_DAY_WINDOW_MS }];
  if (endpoint === "report") p.push({ kind: "report", key: k("report"), max: HAI_RL_REPORT_MAX, windowMs: HAI_RL_REPORT_WINDOW_MS });
  else {
    p.push({ kind: "burst", key: k("burst"), max: HAI_RL_BURST_MAX, windowMs: HAI_RL_BURST_WINDOW_MS });
    if (opts.newChat) p.push({ kind: "chats", key: k("chats"), max: HAI_RL_CHATS_MAX, windowMs: HAI_RL_CHATS_WINDOW_MS });
  }
  p.push({ kind: "site", key: HAI_RL_KEY_PREFIX + "site", max: HAI_RL_SITE_MAX, windowMs: HAI_RL_SITE_WINDOW_MS, site: true });
  return p;
}
// One statement: bump every row (fixed window, same upsert as vowCountState) and return the new counts. Visitor rows
// come first, so the site row's condition sees this request's own bump.
function haiRateSql(plan, now) {
  const vis = plan.filter((p) => !p.site), site = plan.filter((p) => p.site), rows = vis.concat(site);
  const binds = [];
  for (const p of rows) binds.push(p.key, now + p.windowMs, now);
  let sql = "INSERT INTO app_state (key, value, expires_at, updated_at) VALUES " + rows.map(() => "(?, '1', ?, ?)").join(", ") + " ON CONFLICT(key) DO UPDATE SET "
    + "value = CASE WHEN app_state.expires_at IS NULL OR app_state.expires_at < excluded.updated_at THEN '1' ELSE CAST(COALESCE(CAST(app_state.value AS INTEGER), 0) + 1 AS TEXT) END, "
    + "expires_at = CASE WHEN app_state.expires_at IS NULL OR app_state.expires_at < excluded.updated_at THEN excluded.expires_at ELSE app_state.expires_at END, "
    + "updated_at = excluded.updated_at";
  if (site.length && vis.length) {
    sql += " WHERE app_state.key NOT IN (" + site.map(() => "?").join(", ") + ") OR NOT EXISTS (SELECT 1 FROM app_state AS v WHERE v.expires_at >= ? AND ("
      + vis.map(() => "(v.key = ? AND CAST(v.value AS INTEGER) > ?)").join(" OR ") + "))";
    for (const p of site) binds.push(p.key);
    binds.push(now);
    for (const p of vis) binds.push(p.key, p.max);
  }
  return { sql: sql + " RETURNING key, value, expires_at", binds };
}
// Pure: plan + the counts the statement returned -> the limits this request went over ([] = go ahead).
function haiRateOver(plan, rows, now) {
  const byKey = {};
  for (const r of rows || []) byKey[r.key] = r;
  const over = [];
  for (const p of plan) {
    const r = byKey[p.key];
    if (r && (parseInt(r.value, 10) || 0) > p.max) over.push({ kind: p.kind, retryAfter: Math.max(1, Math.ceil(((Number(r.expires_at) || now + 60000) - now) / 1000)) });
  }
  return over;
}
function haiRateWait(seconds) {
  const m = Math.max(1, Math.ceil((Number(seconds) || 60) / 60));
  if (m <= 1) return "a minute";
  if (m < 60) return m + " minutes";
  const h = Math.max(1, Math.round(m / 60));
  return h === 1 ? "an hour" : h + " hours";
}
// The 429 body: the strictest limit picks the wording (site, then day, then the rest), the longest wait wins.
function haiRateLimitedBody(over, endpoint) {
  const rank = { site: 0, dsite: 0, day: 1, dday: 1, to: 1 };
  const first = over.slice().sort((a, b) => (a.kind in rank ? rank[a.kind] : 2) - (b.kind in rank ? rank[b.kind] : 2))[0];
  const retryAfter = Math.max.apply(null, over.map((o) => o.retryAfter));
  const reports = endpoint === "report" || endpoint === "deliver";
  let tpl;
  if (first.kind === "site" || first.kind === "dsite") tpl = reports ? HAI_RL_COPY.reports_site : HAI_RL_COPY.site;
  else if (first.kind === "day") tpl = HAI_RL_COPY.day;
  else tpl = reports ? HAI_RL_COPY.reports : HAI_RL_COPY.short;
  return { error: "rate_limited", limit: first.kind, retryAfter, text: tpl.split("{wait}").join(haiRateWait(retryAfter)), link: { label: HAI_RL_COPY.link, url: consultationBookingUrl(HAI_RL_COPY.topic) } };
}
// null = go ahead; a 429 Response = refused. opts: { newChat } for chat, { email } for deliver.
async function haiRateLimit(request, env, endpoint, opts) {
  opts = opts || {};
  const now = opts.now || Date.now();
  if (!env.OIH_DB) return null;
  let plan, rows;
  try {
    const visitor = await vowActivityIpHash(env, "hai:" + haiRateIpKey(request.headers.get("CF-Connecting-IP")));
    const to = opts.email ? await vowActivityIpHash(env, "hai-to:" + String(opts.email).trim().toLowerCase()) : null;
    plan = haiRatePlan(endpoint, visitor, { newChat: !!opts.newChat, to });
    await ensureAppStateTable(env);
    const q = haiRateSql(plan, now);
    const res = await env.OIH_DB.prepare(q.sql).bind(...q.binds).all();
    rows = (res && res.results) || [];
  } catch (err) {
    console.error("[hai-rate] counter unavailable, request allowed: " + String((err && err.message) || err));
    return null;
  }
  const byKey = {};
  for (const r of rows) byKey[r.key] = r;
  for (const p of plan) {
    const r = p.site ? byKey[p.key] : null;
    if (r && parseInt(r.value, 10) === p.max + 1) console.error("[hai-rate] site cap reached: " + p.kind + " " + p.max + " per " + Math.round(p.windowMs / 60000) + " min, until " + new Date(Number(r.expires_at) || now).toISOString());
  }
  const over = haiRateOver(plan, rows, now);
  if (!over.length) {
    // Housekeeping when the chat site window starts again (at most once an hour): drop expired hai_rl rows.
    const site = byKey[HAI_RL_KEY_PREFIX + "site"];
    if (site && String(site.value) === "1") {
      try { await env.OIH_DB.prepare("DELETE FROM app_state WHERE key LIKE 'hai_rl:%' AND expires_at IS NOT NULL AND expires_at < ?").bind(now).run(); } catch (err) { /* best effort */ }
    }
    return null;
  }
  try { if (await getAdminSessionUser(request, env)) return null; } catch (err) { /* not signed in as admin */ }
  const body = haiRateLimitedBody(over, endpoint);
  return new Response(JSON.stringify(body), { status: 429, headers: { "content-type": "application/json", "retry-after": String(body.retryAfter), "cache-control": "no-store" } });
}
// Token-cost guard, in place: assistant turns keep their first 2,000 chars; then the oldest turns go until the history
// fits 24,000 chars. The latest user turn is never cut or dropped; the history still starts with a user turn.
function haiTrimHistory(messages) {
  if (!Array.isArray(messages) || !messages.length) return messages;
  for (let i = 0; i < messages.length; i++) {
    const m = messages[i];
    if (m.role === "assistant" && m.content.length > HAI_HISTORY_ASSISTANT_MAX_CHARS) messages[i] = { role: m.role, content: m.content.slice(0, HAI_HISTORY_ASSISTANT_MAX_CHARS) };
  }
  let lastUser = -1;
  for (let i = messages.length - 1; i >= 0; i--) if (messages[i].role === "user") { lastUser = i; break; }
  let total = messages.reduce((a, m) => a + m.content.length, 0);
  let dropped = 0;
  while (total > HAI_HISTORY_MAX_CHARS && messages.length > 1 && dropped < lastUser) { total -= messages.shift().content.length; dropped++; }
  if (dropped) while (messages.length > 1 && messages[0].role === "assistant" && dropped < lastUser) { messages.shift(); dropped++; }
  return messages;
}

'''

CHAT_HOOK = """  // Rate limit before Claude and before the HAI chats counter (phase G); then the token-cost trim.
  const haiLimited = await haiRateLimit(request, env, "chat", { newChat: haiRateIsNewChat(messages) });
  if (haiLimited) return haiLimited;
  haiTrimHistory(messages);
"""

REPORT_HOOK = """  // Rate limit before Claude (report key + the visitor's day and the site cap); then the token-cost trim.
  const haiLimited = await haiRateLimit(request, env, "report");
  if (haiLimited) return haiLimited;
  haiTrimHistory(messages);
"""

DELIVER_HOOK = """  // Rate limit before the KV write, the inquiry and the email (per visitor, per recipient, site).
  const haiLimited = await haiRateLimit(request, env, "deliver", { email });
  if (haiLimited) return haiLimited;
"""

# HAI page (renderChatPage): show the 429 in place. Template-literal rules apply (no backslash, backtick or dollar-brace).
CHAT_JS = """  // HAI rate limit: a 429 carries HAI's message and a booking link; show them in place, and take the unanswered
  // question back out of the history so a later retry starts clean.
  function haiRateLimitedTurn(rl) {
    if (messages.length && messages[messages.length - 1].role === 'user') messages.pop();
    addAssistantTurn(String((rl && rl.text) || ''));
    var turn = transcriptEl.lastElementChild;
    var link = rl && rl.link;
    if (turn && link && typeof link.url === 'string' && link.url.indexOf('https://') === 0) {
      var p = document.createElement('p');
      var a = document.createElement('a');
      a.href = link.url;
      a.target = '_blank';
      a.rel = 'noopener';
      a.className = 'hai-rl-link';
      a.textContent = link.label || 'Book a call with Narges';
      a.style.cssText = 'display:inline-block; padding:9px 18px; border-radius:980px; background:#1d1d1f; color:#ffffff; font-weight:600; font-size:14px; text-decoration:none;';
      p.appendChild(a);
      turn.appendChild(p);
    }
    scrollToBottom();
  }

"""

# HAI page report form (pdf gate): a 429 from /api/chat/report or /deliver shows HAI's message instead of the error.
GATE_JS = """  // HAI rate limit: a 429 from the report or the delivery carries HAI's message; the form shows it (in ink, not as an
  // error) with the booking link, instead of "Something went wrong".
  function haiGateJson(r) {
    if (r.status === 429) return r.json().then(function (d) { var e = new Error('rate_limited'); e.haiRate = d; throw e; });
    if (!r.ok) throw new Error('bad status');
    return r.json();
  }
  function haiGateShowLimit(rl) {
    pdfGateErr.textContent = '';
    var span = document.createElement('span');
    span.className = 'hai-rl-note';
    span.style.color = '#1d1d1f';
    span.textContent = String(rl.text || '');
    pdfGateErr.appendChild(span);
    var link = rl.link;
    if (link && typeof link.url === 'string' && link.url.indexOf('https://') === 0) {
      var a = document.createElement('a');
      a.href = link.url;
      a.target = '_blank';
      a.rel = 'noopener';
      a.className = 'hai-rl-link';
      a.textContent = link.label || 'Book a call with Narges';
      a.style.cssText = 'margin-left:6px; color:#1d1d1f; font-weight:600; text-decoration:underline;';
      pdfGateErr.appendChild(a);
    }
    pdfGateErr.style.display = '';
  }

"""

# Resource Hub ask box (dark box): same idea.
RH_JS = """  // HAI rate limit: show the 429's message and booking link in place; drop the unanswered question.
  function haiRhRateLimited(rl) {
    if (history.length && history[history.length - 1].role === "user") history.pop();
    var div = appendMsg("assistant", String((rl && rl.text) || ""));
    var link = rl && rl.link;
    if (div && link && typeof link.url === "string" && link.url.indexOf("https://") === 0) {
      var a = document.createElement("a");
      a.href = link.url;
      a.target = "_blank";
      a.rel = "noopener";
      a.className = "hai-rl-link";
      a.textContent = link.label || "Book a call with Narges";
      a.style.cssText = "display:inline-block; margin-top:10px; padding:8px 16px; border-radius:980px; background:#f5f5f7; color:#1d1d1f; font-weight:600; font-size:13.5px; text-decoration:none;";
      div.appendChild(document.createElement("br"));
      div.appendChild(a);
    }
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

"""

VALIDATION = """  if (!messages.length || messages[messages.length - 1].role !== "user") {
    return new Response(JSON.stringify({ error: "bad_request" }), { status: 400, headers: { "content-type": "application/json" } });
  }
"""

BLOCKS = [
    ("server", "above", "js", "async function handleChatApi(request, env) {\n", SERVER),
    ("check", "below", "js", VALIDATION, CHAT_HOOK),
    ("report-check", "above", "js", "  const transcriptText = messages.map((m) => `${m.role === \"user\" ? \"Visitor\" : \"HAI\"}: ${m.content}`).join(\"\\n\\n\");\n", REPORT_HOOK),
    ("deliver-check", "above", "js", "  const token = crypto.randomUUID();\n  await env.BLOG_KV.put(`report_pdf:${token}`, pdfBase64, { expirationTtl: 60 * 60 * 24 * 30 });\n", DELIVER_HOOK),
    ("chat-page-js", "above", "js", "  function sendMessage(text) {\n", CHAT_JS),
    ("gate-js", "above", "js", "  var pdfGateOverlay = document.getElementById('pdf-gate-overlay');\n", GATE_JS),
    ("rh-js", "above", "js", "  function sendQuestion(text) {\n", RH_JS),
]

INLINE = [
    ("chat-page-429",
     """.then(function (r) { if (!r.ok) throw new Error('bad status'); return r.json(); })
      .then(function (data) {
        removeTyping();
        var hasListings = data.listings && data.listings.length;""",
     """.then(function (r) { if (r.status === 429) return r.json().then(function (d) { return { haiRateLimited: d }; }); if (!r.ok) throw new Error('bad status'); return r.json(); })
      .then(function (data) {
        removeTyping();
        if (data && data.haiRateLimited) { haiRateLimitedTurn(data.haiRateLimited); return; }
        var hasListings = data.listings && data.listings.length;""", "js"),
    ("rh-429",
     """}).then(function (r) { return r.json(); }).then(function (data) {
      var hasListings = data && data.listings && data.listings.length;""",
     """}).then(function (r) { return r.json(); }).then(function (data) {
      if (data && data.error === "rate_limited" && data.text) { haiRhRateLimited(data); restoreScrollIfJumped(scrollYBefore); return; }
      var hasListings = data && data.listings && data.listings.length;""", "js"),
    ("gate-report-429",
     """.then(function (r) { if (!r.ok) throw new Error('bad status'); return r.json(); })
      .then(function (data) {
        if (data.report && data.report.title) reportTitle = data.report.title;""",
     """.then(haiGateJson)
      .then(function (data) {
        if (data.report && data.report.title) reportTitle = data.report.title;""", "js"),
    ("gate-deliver-429",
     """.then(function (r) { if (!r.ok) throw new Error('bad status'); return r.json(); })
      .then(function () {
        pdfGateFormWrap.style.display = 'none';""",
     """.then(haiGateJson)
      .then(function () {
        pdfGateFormWrap.style.display = 'none';""", "js"),
    ("gate-catch",
     """.catch(function () {
        pdfGateErr.textContent = "Something went wrong - please try again.";""",
     """.catch(function (err) {
        if (err && err.haiRate && err.haiRate.text) { haiGateShowLimit(err.haiRate); return; }
        pdfGateErr.textContent = "Something went wrong - please try again.";""", "js"),
    ("deliver-size",
     "if (pdfBase64.length > 8000000) {",
     "if (pdfBase64.length > HAI_RL_DELIVER_MAX_B64) {", "js"),
]

REQUIRES = ["// VOW-TERMS-PRIVACY:BEGIN server\n", "async function vowActivityIpHash(env, ip) {\n"]


def client_side_text():
    out = {"chat page js": CHAT_JS, "report form js": GATE_JS, "resource hub js": RH_JS}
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
        assert r in s, f"refusing: {r.strip()!r} is not in this file (apply the VOW terms + privacy add-on first)"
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
    on_top = [t.split(":")[0] for t in LATER_PHASES if t in s]
    if on_top and "--check" not in flags:
        if "--remove" in flags or status(s) != "applied":
            print(f"{TAG} refusing: {', '.join(on_top)} is applied on top of this add-on; remove it first: {path}")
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
