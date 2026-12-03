#!/usr/bin/env python3
"""Phase 3: server-side sessions + resume, returning-visitor recognition, personalized visitor brief email."""
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = os.path.join(ROOT, "src", "worker.js")
src = open(W, encoding="utf-8").read()
MARK = "/* NRG_AI_PHASE3 */"
if MARK in src: print("phase 3 already applied"); sys.exit(0)
def rep(old, new, count=1):
    global src
    n = src.count(old)
    if n != count: raise SystemExit("anchor count %d != %d for: %s" % (n, count, old[:100]))
    src = src.replace(old, new)

# --- tables -----------------------------------------------------------------
rep("""  try { await env.DB.prepare("ALTER TABLE proposals ADD COLUMN open_questions TEXT").run(); } catch (e) {}""",
"""  try {
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS nrg_ai_sessions (session_id TEXT PRIMARY KEY, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, email TEXT, history_json TEXT, notes_json TEXT, open_questions_json TEXT, status TEXT NOT NULL DEFAULT 'active', proposal_id INTEGER)").run();
  } catch (e) {}
  try { await env.DB.prepare("ALTER TABLE proposals ADD COLUMN open_questions TEXT").run(); } catch (e) {}""")

# --- helpers ----------------------------------------------------------------
helpers = MARK + r'''
function nrgAiExtractEmail(messages) {
  for (var i = 0; i < messages.length; i++) {
    if (messages[i].role !== "user") continue;
    var m = String(messages[i].content || "").match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
    if (m) return m[0].toLowerCase();
  }
  return null;
}
async function nrgAiSaveSession(env, sessionId, messages, notes, openQuestions, email) {
  if (!env || !env.DB || !sessionId) return;
  try {
    await ensureNrgAiTables(env);
    var now = new Date().toISOString();
    await env.DB.prepare(
      "INSERT INTO nrg_ai_sessions (session_id, created_at, updated_at, email, history_json, notes_json, open_questions_json, status) VALUES (?,?,?,?,?,?,?, 'active') " +
      "ON CONFLICT(session_id) DO UPDATE SET updated_at = excluded.updated_at, email = COALESCE(excluded.email, nrg_ai_sessions.email), history_json = excluded.history_json, notes_json = excluded.notes_json, open_questions_json = excluded.open_questions_json"
    ).bind(sessionId, now, now, email || null, JSON.stringify(messages).slice(0, 200000), JSON.stringify(notes || []), JSON.stringify(openQuestions || [])).run();
  } catch (e) {}
}
async function nrgAiReturningVisitorBlock(env, email, sessionId) {
  if (!env || !env.DB || !email) return null;
  try {
    var row = await env.DB.prepare(
      "SELECT p.id, p.created_at, p.contact_name, p.business_name, p.needs_summary, p.recommended_categories, p.session_id, COALESCE(s.status, 'new') AS status " +
      "FROM proposals p LEFT JOIN proposal_status s ON s.proposal_id = p.id WHERE lower(p.contact_email) = ? ORDER BY p.id DESC LIMIT 1"
    ).bind(email).first();
    if (!row || (sessionId && row.session_id === sessionId)) return null;
    var cats = [];
    try { cats = JSON.parse(row.recommended_categories || "[]"); } catch (e) {}
    var when = String(row.created_at || "").slice(0, 10);
    var statusText = { "new": "received, not yet reviewed", contacted: "the team has already reached out", won: "became a client", lost: "did not proceed at the time" }[row.status] || row.status;
    return { type: "text", text: "\n\nRETURNING VISITOR: this email matches a previous NRG AI inquiry from " + when +
      (row.contact_name ? " by " + row.contact_name : "") + (row.business_name ? " (" + row.business_name + ")" : "") +
      ". Previous summary: " + String(row.needs_summary || "n/a").slice(0, 600) + (cats.length ? " Areas then: " + cats.join(", ") + "." : "") +
      " Status: " + statusText + ". Welcome them back by name in one warm sentence, acknowledge you have their earlier inquiry on file, ask what has changed or what they want to add since then, and do not re-collect details you already have unless they may have changed. If the status is that the team already reached out, mention that too." };
  } catch (e) { return null; }
}
async function handleNrgAiSessionGet(request, env) {
  var url = new URL(request.url);
  var id = url.searchParams.get("id") || "";
  var headers = { "content-type": "application/json", "cache-control": "no-store" };
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(id) || !env || !env.DB) return new Response(JSON.stringify({ active: false }), { headers: headers });
  try {
    await ensureNrgAiTables(env);
    var row = await env.DB.prepare("SELECT updated_at, email, history_json, notes_json, open_questions_json, status FROM nrg_ai_sessions WHERE session_id = ?").bind(id).first();
    if (!row || row.status !== "active") return new Response(JSON.stringify({ active: false }), { headers: headers });
    if (Date.now() - new Date(row.updated_at).getTime() > 14 * 24 * 60 * 60 * 1000) return new Response(JSON.stringify({ active: false }), { headers: headers });
    var parse = function(s, d) { try { var v = JSON.parse(s || ""); return v == null ? d : v; } catch (e) { return d; } };
    return new Response(JSON.stringify({ active: true, updated_at: row.updated_at, history: parse(row.history_json, []), notes: parse(row.notes_json, []), openQuestions: parse(row.open_questions_json, []) }), { headers: headers });
  } catch (e) {
    return new Response(JSON.stringify({ active: false }), { headers: headers });
  }
}

'''
rep("async function callClaude(env, systemPrompt, messages, maxTokens) {", helpers + "async function callClaude(env, systemPrompt, messages, maxTokens) {")

# --- chat handler: returning visitor block + session save --------------------
rep("""  const priorNotes = nrgAiSanitizeNotes(body);
  const notesBlock = nrgAiNotesBlock(priorNotes);
  if (notesBlock) systemBlocks.push(notesBlock);""",
"""  const priorNotes = nrgAiSanitizeNotes(body);
  const notesBlock = nrgAiNotesBlock(priorNotes);
  if (notesBlock) systemBlocks.push(notesBlock);
  const visitorEmail = nrgAiExtractEmail(safeHistory);
  const returningBlock = await nrgAiReturningVisitorBlock(env, visitorEmail, sessionId);
  if (returningBlock) systemBlocks.push(returningBlock);
  const priorOpenQuestions = (Array.isArray(body.openQuestions) ? body.openQuestions : []).filter(function(q) { return typeof q === "string"; }).slice(0, 20);""")
rep("""    meta: { options: parsed.options ? parsed.options.type : null, openQuestions: oq.openQuestions.length, replyChars: parsed.text.length, usage: usage, tools: toolCalls }
  });
""",
"""    meta: { options: parsed.options ? parsed.options.type : null, openQuestions: oq.openQuestions.length, replyChars: parsed.text.length, usage: usage, tools: toolCalls, returning: !!returningBlock }
  });
  if (sessionId) {
    const saved = safeHistory.concat([{ role: "assistant", content: parsed.text }]);
    const saveWork = nrgAiSaveSession(env, sessionId, saved, priorNotes.concat(toolNotes).slice(-12), priorOpenQuestions.concat(oq.openQuestions), visitorEmail);
    if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(saveWork);
  }
""")

# --- routes ---------------------------------------------------------------
rep("""    if (path === "/api/nrg-ai/chat" && request.method === "POST") {""",
"""    if (path === "/api/nrg-ai/session" && request.method === "GET") {
      return handleNrgAiSessionGet(request, env);
    }

    if (path === "/api/nrg-ai/chat" && request.method === "POST") {""")

# --- finalize: close session ----------------------------------------------------
rep("""      logNrgAiEvent(env, ctx, { sessionId: finalizeSessionId, eventType: "finalize", turnIndex: safeHistory.length, latencyMs: Date.now() - finalizeStartedAt, meta: { proposalId: proposalId, openQuestions: openQuestions.length, blank: !proposal.client_proposal } });""",
"""      logNrgAiEvent(env, ctx, { sessionId: finalizeSessionId, eventType: "finalize", turnIndex: safeHistory.length, latencyMs: Date.now() - finalizeStartedAt, meta: { proposalId: proposalId, openQuestions: openQuestions.length, blank: !proposal.client_proposal } });
      if (finalizeSessionId) {
        try {
          await ensureNrgAiTables(env);
          await env.DB.prepare("UPDATE nrg_ai_sessions SET status = 'submitted', proposal_id = ?, updated_at = ? WHERE session_id = ?").bind(proposalId, createdAt, finalizeSessionId).run();
        } catch (e) {}
      }""")

# --- visitor brief email --------------------------------------------------------
rep("""  const html = [
    '<div style="font-family: Arial, sans-serif; max-width:520px; margin:0 auto; color:#111;">',
    emailHeaderHtml(),
    '<div style="padding:28px; background:#fff;">',
    "<p>Hi " + escapeHtml(c.name || "there") + ",</p>",
    "<p>Thanks for telling us about your business. Our team is reviewing what you shared and will follow up personally within 24 hours with a plan built around your needs.</p>",
    "<p>In the meantime, feel free to reply to this email if anything comes to mind.</p>",
    "<p>&mdash; The NRGTech Team</p>",
    "</div>",
    emailFooterHtml(null),
    "</div>"
  ].join("");""",
"""  const cp = proposal.client_proposal || {};
  const heardRaw = cp.understanding_of_needs ? String(cp.understanding_of_needs) : "";
  const heard = heardRaw ? heardRaw.replace(/<(?!\\/?(p|br)\\b)[^>]*>/gi, "") : (proposal.current_state && proposal.current_state.pain_points ? "<p>" + escapeHtml(proposal.current_state.pain_points) + "</p>" : "");
  const cats = (Array.isArray(proposal.recommended_services) ? proposal.recommended_services : []).map(function(s) { return s.category; }).filter(function(x, i, a) { return x && a.indexOf(x) === i; });
  const oqs = Array.isArray(proposal.open_questions) ? proposal.open_questions : [];
  const bookingUrl = env.CALENDLY_EVENT_URL && /^https:\\/\\/calendly\\.com\\//.test(env.CALENDLY_EVENT_URL) ? env.CALENDLY_EVENT_URL : null;
  const firstName = (c.name || "there").split(" ")[0];
  const html = [
    '<div style="font-family: Arial, sans-serif; max-width:560px; margin:0 auto; color:#111;">',
    emailHeaderHtml(),
    '<div style="padding:28px; background:#fff; font-size:14.5px; line-height:1.65;">',
    "<p>Hi " + escapeHtml(firstName) + ",</p>",
    "<p>Thanks for walking NRG AI through your business. Here is a quick recap of what we heard, so you can see we understood it before our team gets to work.</p>",
    heard ? '<h3 style="font-size:15px; margin:22px 0 8px; color:#0a0a0c;">What we heard</h3>' + heard : "",
    cats.length ? '<h3 style="font-size:15px; margin:22px 0 8px; color:#0a0a0c;">Where we would focus</h3><ul style="margin:0; padding-left:20px;">' + cats.map(function(x) { return "<li>" + escapeHtml(x) + "</li>"; }).join("") + "</ul>" : "",
    oqs.length ? '<h3 style="font-size:15px; margin:22px 0 8px; color:#0a0a0c;">Questions we will answer in our follow-up</h3><ul style="margin:0; padding-left:20px;">' + oqs.map(function(q) { return "<li>" + escapeHtml(q) + "</li>"; }).join("") + "</ul>" : "",
    '<h3 style="font-size:15px; margin:22px 0 8px; color:#0a0a0c;">What happens next</h3>',
    "<p>A member of the NRGTech team reviews the full conversation and follows up personally within 24 hours with a tailored plan, including scope, cost, and timeline.</p>",
    bookingUrl ? '<p style="margin:18px 0;"><a href="' + escapeHtml(bookingUrl) + '" style="display:inline-block; background:#4fa7b8; color:#06181b; font-weight:700; font-size:13.5px; padding:12px 22px; border-radius:980px; text-decoration:none;">Book a discovery call &rarr;</a></p>' : "",
    "<p>If anything here is off, or you want to add something, just reply to this email.</p>",
    "<p>&mdash; The NRGTech Team</p>",
    "</div>",
    emailFooterHtml(null),
    "</div>"
  ].join("");""")
rep("""      subject: "We've got your info — NRGTech",""",
"""      subject: "What we heard, " + (c.name || "there").split(" ")[0] + " — NRGTech",""")

# --- frontend: localStorage session, resume, send openQuestions on chat ------------
rep("""      var s = sessionStorage.getItem('nrgAiSession');
      if (!s) {
        s = (window.crypto && crypto.randomUUID) ? crypto.randomUUID().replace(/-/g, '') : ('s' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12));
        sessionStorage.setItem('nrgAiSession', s);
      }""",
"""      var s = localStorage.getItem('nrgAiSession');
      if (!s) {
        s = (window.crypto && crypto.randomUUID) ? crypto.randomUUID().replace(/-/g, '') : ('s' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12));
        localStorage.setItem('nrgAiSession', s);
      }""")
rep("body: JSON.stringify({ history: history, sessionId: sessionId, notes: toolNotes, segment:",
    "body: JSON.stringify({ history: history, sessionId: sessionId, notes: toolNotes, openQuestions: openQuestions, segment:")
rep("""  if (form) {
    form.addEventListener('submit', function(e) {
      e.preventDefault();
      if (stage !== 'chat') return;""",
"""  function tryResume() {
    var box = document.getElementById('aiResume');
    if (!box || !consentPanel || consentPanel.style.display === 'none') return;
    fetch('/api/nrg-ai/session?id=' + encodeURIComponent(sessionId), { cache: 'no-store' }).then(function(r) { return r.json(); }).then(function(s) {
      if (!s || !s.active || !s.history || s.history.length < 2) return;
      var whenEl = document.getElementById('aiResumeWhen');
      if (whenEl) { try { whenEl.textContent = new Date(s.updated_at).toLocaleDateString('en-CA', { month: 'long', day: 'numeric' }); } catch (e) {} }
      box.style.display = 'block';
      var yes = document.getElementById('aiResumeYes'), no = document.getElementById('aiResumeNo');
      if (yes) yes.addEventListener('click', function() {
        history = s.history.filter(function(m) { return m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string'; });
        toolNotes = Array.isArray(s.notes) ? s.notes : [];
        openQuestions = Array.isArray(s.openQuestions) ? s.openQuestions : [];
        consentPanel.style.display = 'none';
        chatWindow.style.display = 'block';
        history.forEach(function(m) { addMessage(m.role === 'user' ? 'user' : 'ai', m.content); });
        addMessage('ai', 'Welcome back. Pick up wherever you left off, or tell me what has changed.');
        stage = 'chat';
        setInputEnabled(true);
        inputEl.focus();
      });
      if (no) no.addEventListener('click', function() {
        try { localStorage.removeItem('nrgAiSession'); } catch (e) {}
        window.location.reload();
      });
    }).catch(function() {});
  }
  tryResume();

  if (form) {
    form.addEventListener('submit', function(e) {
      e.preventDefault();
      if (stage !== 'chat') return;""")
rep("""      <div class="ai-consent" id="aiConsent">
        <div class="ai-consent-row">""",
"""      <div class="ai-consent" id="aiConsent">
        <div id="aiResume" style="display:none; margin-bottom:18px; padding:14px 16px; border:1px solid var(--border); border-radius:12px; background:var(--bg-raised);">
          <p style="margin:0 0 10px; font-size:14px;">You have an unfinished assessment from <span id="aiResumeWhen">earlier</span>. Pick up where you left off?</p>
          <div style="display:flex; gap:10px; flex-wrap:wrap;"><button type="button" class="btn btn-primary" id="aiResumeYes">Continue &rarr;</button><button type="button" class="btn" id="aiResumeNo">Start fresh</button></div>
        </div>
        <div class="ai-consent-row">""")

open(W, "w", encoding="utf-8").write(src)
print("phase 3 patch applied")
