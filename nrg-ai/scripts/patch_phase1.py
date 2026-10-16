#!/usr/bin/env python3
"""Phase 1 patch for the nrgtech-site Worker: expert prompt v2, knowledge injection,
open-question escalation, rate limiting, turn logging, session id.
Idempotent: refuses to run twice (checks for a marker)."""
import json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = os.path.join(ROOT, "src", "worker.js")
src = open(W, encoding="utf-8").read()
MARK = "/* NRG_AI_PHASE1 */"
if MARK in src:
    print("phase 1 already applied"); sys.exit(0)

def rep(old, new, count=1):
    global src
    n = src.count(old)
    if n != count:
        raise SystemExit("anchor count %d != %d for: %s" % (n, count, old[:90]))
    src = src.replace(old, new)

# 1. System prompt v2 -------------------------------------------------------
prompt = open(os.path.join(ROOT, "src", "prompts", "system_prompt_v2.txt"), encoding="utf-8").read().strip()
m = re.search(r'^const NRG_AI_SYSTEM_PROMPT = ".*?";$', src, re.M)
if not m: raise SystemExit("system prompt const not found")
src = src[:m.start()] + "const NRG_AI_SYSTEM_PROMPT = " + json.dumps(prompt, ensure_ascii=False) + ";" + src[m.end():]

# 2. Summary prompt: language rule ------------------------------------------
rep("do not include any pricing, cost estimates, or timeline information.",
    "do not include any pricing, cost estimates, or timeline information. Write needs_summary in the same language the visitor used in the conversation (English or French).")

# 3. Helpers inserted before callClaude --------------------------------------
helpers = MARK + r'''
function extractOpenQuestions(text) {
  var out = [];
  var cleaned = String(text || "").replace(/\[\[OPEN_QUESTION\]\]([\s\S]*?)\[\[\/OPEN_QUESTION\]\]/g, function(_, q) {
    var s = q.replace(/\s+/g, " ").trim();
    if (s) out.push(s.slice(0, 300));
    return "";
  });
  cleaned = cleaned.replace(/\[\[OPEN_QUESTION\]\]([^\n]*)$/g, function(_, q) {
    var s = q.replace(/\s+/g, " ").trim();
    if (s) out.push(s.slice(0, 300));
    return "";
  });
  return { text: cleaned.replace(/\n{3,}/g, "\n\n").trim(), openQuestions: out };
}

var NRG_AI_KB_ALWAYS = ["01_company", "07_playbooks"];
var NRG_AI_KB_CHAR_BUDGET = 32000;
function selectKbDocs(messages) {
  if (typeof NRG_AI_KB === "undefined" || !Array.isArray(NRG_AI_KB) || !NRG_AI_KB.length) return [];
  var lastUser = "";
  for (var i = messages.length - 1; i >= 0; i--) {
    if (messages[i].role === "user") { lastUser = messages[i].content || ""; break; }
  }
  var recentText = messages.slice(-8).map(function(m) { return m.content || ""; }).join("\n").toLowerCase();
  var lastText = lastUser.toLowerCase();
  var chosen = [], ids = {};
  NRG_AI_KB.forEach(function(d) { if (NRG_AI_KB_ALWAYS.indexOf(d.id) !== -1) { chosen.push(d); ids[d.id] = 1; } });
  var scored = NRG_AI_KB.map(function(doc) {
    var s = 0;
    (doc.keywords || []).forEach(function(k) {
      if (!k || k.length < 3) return;
      var kk = String(k).toLowerCase();
      if (lastText.indexOf(kk) !== -1) s += 3;
      if (recentText.indexOf(kk) !== -1) s += 1;
    });
    return { doc: doc, score: s };
  }).filter(function(x) { return x.score > 0 && !ids[x.doc.id]; })
    .sort(function(a, b) { return b.score - a.score; })
    .slice(0, 3);
  scored.forEach(function(x) { chosen.push(x.doc); ids[x.doc.id] = 1; });
  var budget = NRG_AI_KB_CHAR_BUDGET, out = [];
  chosen.forEach(function(d) {
    if (d.content.length <= budget) { out.push(d); budget -= d.content.length; }
  });
  return out;
}
function buildKbPromptText(docs) {
  if (!docs || !docs.length) return "";
  return "\n\nNRGTECH KNOWLEDGE (source of truth for this conversation; quote it, do not contradict it):\n\n" +
    docs.map(function(d) { return "<<< " + d.title + " >>>\n" + d.content; }).join("\n\n");
}

var NRG_AI_RATE = new Map();
var NRG_AI_RATE_WINDOW_MS = 10 * 60 * 1000;
var NRG_AI_RATE_MAX = 60;
function nrgAiClientIp(request) {
  return request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for") || "unknown";
}
function nrgAiRateLimited(request) {
  var ip = nrgAiClientIp(request);
  var now = Date.now();
  var rec = NRG_AI_RATE.get(ip);
  if (!rec || now - rec.start > NRG_AI_RATE_WINDOW_MS) { rec = { start: now, count: 0 }; }
  rec.count += 1;
  NRG_AI_RATE.set(ip, rec);
  if (NRG_AI_RATE.size > 5000) { NRG_AI_RATE.clear(); }
  return rec.count > NRG_AI_RATE_MAX;
}

var NRG_AI_TABLES_READY = false;
async function ensureNrgAiTables(env) {
  if (NRG_AI_TABLES_READY || !env || !env.DB) return;
  try {
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS nrg_ai_events (id INTEGER PRIMARY KEY AUTOINCREMENT, created_at TEXT NOT NULL, session_id TEXT, event_type TEXT NOT NULL, turn_index INTEGER, latency_ms INTEGER, kb_docs TEXT, meta TEXT)").run();
  } catch (e) {}
  try { await env.DB.prepare("CREATE TABLE IF NOT EXISTS nrg_ai_audits (id INTEGER PRIMARY KEY AUTOINCREMENT, url TEXT NOT NULL, created_at TEXT NOT NULL, result_json TEXT)").run(); } catch (e) {}
  try { await env.DB.prepare("ALTER TABLE proposals ADD COLUMN open_questions TEXT").run(); } catch (e) {}
  try { await env.DB.prepare("ALTER TABLE proposals ADD COLUMN session_id TEXT").run(); } catch (e) {}
  NRG_AI_TABLES_READY = true;
}
function logNrgAiEvent(env, ctx, fields) {
  if (!env || !env.DB) return;
  var work = (async function() {
    try {
      await ensureNrgAiTables(env);
      await env.DB.prepare("INSERT INTO nrg_ai_events (created_at, session_id, event_type, turn_index, latency_ms, kb_docs, meta) VALUES (?,?,?,?,?,?,?)")
        .bind(new Date().toISOString(), fields.sessionId || null, fields.eventType || "unknown",
              (typeof fields.turnIndex === "number") ? fields.turnIndex : null,
              (typeof fields.latencyMs === "number") ? fields.latencyMs : null,
              fields.kbDocs ? JSON.stringify(fields.kbDocs) : null,
              fields.meta ? JSON.stringify(fields.meta).slice(0, 4000) : null).run();
    } catch (e) {}
  })();
  if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(work);
}
function nrgAiSessionId(body) {
  var s = body && typeof body.sessionId === "string" ? body.sessionId : "";
  return /^[A-Za-z0-9_-]{8,64}$/.test(s) ? s : null;
}

'''
rep("async function callClaude(env, systemPrompt, messages, maxTokens) {", helpers + "async function callClaude(env, systemPrompt, messages, maxTokens) {")

# 4. Chat handler ------------------------------------------------------------
rep("async function handleNrgAiChat(request, env) {\n  if (!env || !env.ANTHROPIC_API_KEY) {",
    "async function handleNrgAiChat(request, env, ctx) {\n  if (nrgAiRateLimited(request)) {\n    return new Response(JSON.stringify({ error: \"Too many requests. Please wait a few minutes and try again.\" }), {\n      status: 429, headers: { \"content-type\": \"application/json\" }\n    });\n  }\n  if (!env || !env.ANTHROPIC_API_KEY) {")
rep("""  let aiReply;
  try {
    const result = await callClaude(env, NRG_AI_SYSTEM_PROMPT, messages, 900);
    aiReply = result.text;
  } catch (e) {""",
"""  const sessionId = nrgAiSessionId(body);
  const kbDocs = selectKbDocs(messages);
  const systemPromptWithKb = NRG_AI_SYSTEM_PROMPT + buildKbPromptText(kbDocs);
  const startedAt = Date.now();
  let aiReply;
  try {
    const result = await callClaude(env, systemPromptWithKb, messages, 1100);
    aiReply = result.text;
  } catch (e) {
    logNrgAiEvent(env, ctx, { sessionId: sessionId, eventType: "chat_error", turnIndex: safeHistory.length, latencyMs: Date.now() - startedAt, meta: { error: String(e && e.message || e) } });""")
rep("""  const parsed = extractOptions(aiReply);

  return new Response(JSON.stringify({ reply: parsed.text, done: done, options: parsed.options }), {""",
"""  const oq = extractOpenQuestions(aiReply);
  const parsed = extractOptions(oq.text);
  logNrgAiEvent(env, ctx, {
    sessionId: sessionId, eventType: done ? "chat_done" : "chat_turn", turnIndex: safeHistory.length,
    latencyMs: Date.now() - startedAt, kbDocs: kbDocs.map(function(d) { return d.id; }),
    meta: { options: parsed.options ? parsed.options.type : null, openQuestions: oq.openQuestions.length, replyChars: parsed.text.length }
  });

  return new Response(JSON.stringify({ reply: parsed.text, done: done, options: parsed.options, openQuestions: oq.openQuestions }), {""")
rep("      return handleNrgAiChat(request, env);", "      return handleNrgAiChat(request, env, ctx);")
rep("      return handleNrgAiFinalize(request, env);", "      return handleNrgAiFinalize(request, env, ctx);")

# 5. Finalize handler --------------------------------------------------------
rep("async function handleNrgAiFinalize(request, env) {", "async function handleNrgAiFinalize(request, env, ctx) {")
rep("""  const rawHistory = Array.isArray(body.history) ? body.history : [];
  const marketingConsent = !!body.marketingConsent;""",
"""  const rawHistory = Array.isArray(body.history) ? body.history : [];
  const marketingConsent = !!body.marketingConsent;
  const finalizeSessionId = nrgAiSessionId(body);
  const openQuestions = (Array.isArray(body.openQuestions) ? body.openQuestions : [])
    .filter(function(q) { return typeof q === "string" && q.trim(); })
    .map(function(q) { return q.trim().slice(0, 300); })
    .slice(0, 20);
  const finalizeStartedAt = Date.now();""")
# add open questions into the proposal object right before the D1 insert
rep("""  const createdAt = new Date().toISOString();
  let proposalId = null;

  if (env.DB) {
    try {
      const insertResult = await env.DB.prepare(""",
"""  proposal.open_questions = openQuestions;
  if (openQuestions.length) {
    const oqText = "Open questions NRG AI flagged for the team: " + openQuestions.map(function(q, i) { return (i + 1) + ") " + q; }).join(" ");
    proposal.additional_notes = proposal.additional_notes ? (proposal.additional_notes + "\\n\\n" + oqText) : oqText;
  }

  const createdAt = new Date().toISOString();
  let proposalId = null;

  if (env.DB) {
    try {
      const insertResult = await env.DB.prepare(""")
rep("""      proposalId = insertResult && insertResult.meta ? insertResult.meta.last_row_id : null;
""",
"""      proposalId = insertResult && insertResult.meta ? insertResult.meta.last_row_id : null;

      if (proposalId && (openQuestions.length || finalizeSessionId)) {
        try {
          await ensureNrgAiTables(env);
          await env.DB.prepare("UPDATE proposals SET open_questions = ?, session_id = ? WHERE id = ?")
            .bind(openQuestions.length ? JSON.stringify(openQuestions) : null, finalizeSessionId, proposalId).run();
        } catch (e) {}
      }
      logNrgAiEvent(env, ctx, { sessionId: finalizeSessionId, eventType: "finalize", turnIndex: safeHistory.length, latencyMs: Date.now() - finalizeStartedAt, meta: { proposalId: proposalId, openQuestions: openQuestions.length, blank: !proposal.client_proposal } });
""")

# 6. Admin detail: open questions block ---------------------------------------
rep("""          <p class="admin-kv"><b>Decision Process</b> ${escapeHtml(proposalJson.decision_process || "—")}</p>
""",
"""          <p class="admin-kv"><b>Decision Process</b> ${escapeHtml(proposalJson.decision_process || "—")}</p>
          ${Array.isArray(proposalJson.open_questions) && proposalJson.open_questions.length ? `<div style="margin-top:14px; padding:12px 14px; border:1px solid rgba(255,184,0,.45); border-radius:10px; background:rgba(255,184,0,.06);"><b style="font-size:13px;">Open questions NRG AI flagged for the team (${proposalJson.open_questions.length})</b><ul style="margin:8px 0 0; padding-left:18px; font-size:13px; line-height:1.6;">${proposalJson.open_questions.map(function(q) { return "<li>" + escapeHtml(q) + "</li>"; }).join("")}</ul><p style="font-size:12px; color:#a1a1a6; margin:8px 0 0;">Answer these in your follow-up; the visitor was told a person would get back to them.</p></div>` : ""}
""")

# 7. Frontend ----------------------------------------------------------------
rep("""  var history = [];
  var stage = 'chat';
  var currentOptions = null;
""",
"""  var history = [];
  var stage = 'chat';
  var currentOptions = null;
  var openQuestions = [];
  var sessionId = (function() {
    try {
      var s = sessionStorage.getItem('nrgAiSession');
      if (!s) {
        s = (window.crypto && crypto.randomUUID) ? crypto.randomUUID().replace(/-/g, '') : ('s' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12));
        sessionStorage.setItem('nrgAiSession', s);
      }
      return s;
    } catch (e) { return 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12); }
  })();
""")
rep("body: JSON.stringify({ history: history, segment: history.length ? undefined : initialSegment, tierId: history.length ? undefined : initialTier, customServiceIds: history.length ? undefined : initialCustomServices })",
    "body: JSON.stringify({ history: history, sessionId: sessionId, segment: history.length ? undefined : initialSegment, tierId: history.length ? undefined : initialTier, customServiceIds: history.length ? undefined : initialCustomServices })")
rep("      if (data.options) { renderOptions(data.options); }\n      if (data.done) {",
    "      if (data.options) { renderOptions(data.options); }\n      if (data.openQuestions && data.openQuestions.length) { openQuestions = openQuestions.concat(data.openQuestions); }\n      if (data.done) {")
rep("body: JSON.stringify({ history: history, marketingConsent: !!(consentMarketing && consentMarketing.checked) })",
    "body: JSON.stringify({ history: history, sessionId: sessionId, openQuestions: openQuestions, marketingConsent: !!(consentMarketing && consentMarketing.checked) })")

open(W, "w", encoding="utf-8").write(src)
print("phase 1 patch applied")
