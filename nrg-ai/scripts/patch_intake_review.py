#!/usr/bin/env python3
"""Intake form review flow: generate -> DRAFT (client can't see it) -> admin previews -> Confirm & Send (optional email).
Revise with NRG AI (chat + apply, with attachments), versions kept, revising returns the form to draft."""
import os, sys, json
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = os.path.join(ROOT, "src", "worker.js")
src = open(W, encoding="utf-8").read()
MARK = "/* NRG_AI_INTAKE_REVIEW */"
if MARK in src: print("already applied"); sys.exit(0)
def rep(old, new, count=1):
    global src
    n = src.count(old)
    if n != count: raise SystemExit("anchor count %d != %d for: %s" % (n, count, old[:100]))
    src = src.replace(old, new)

# ---------- schema ----------
rep('''    "CREATE INDEX IF NOT EXISTS idx_intake_form_files_proposal_id ON intake_form_files(proposal_id)"
  ];''',
'''    "CREATE INDEX IF NOT EXISTS idx_intake_form_files_proposal_id ON intake_form_files(proposal_id)",
    "ALTER TABLE intake_forms ADD COLUMN review_status TEXT",
    "ALTER TABLE intake_forms ADD COLUMN sent_at TEXT",
    "CREATE TABLE IF NOT EXISTS intake_form_versions (id INTEGER PRIMARY KEY AUTOINCREMENT, proposal_id INTEGER NOT NULL, version_number INTEGER NOT NULL, form_json TEXT NOT NULL, notes TEXT, created_at TEXT NOT NULL)"
  ];''')

CHAT_PROMPT = """You are NRG AI, helping NRGTech's team refine the PROJECT INTAKE FORM for a client before it is sent. The intake form collects everything the delivery team needs to start building (business details, brand assets, website content, MLS/board details, CRM and integrations, logins, compliance info, files). You are given the CURRENT INTAKE FORM JSON, the client's proposal (services they selected), and project context.

Work like this:
- Understand the requested changes, including long multi-part instructions: add, remove, merge, reorder or rename sections and questions, change question types (text, textarea, select with options, file upload), mark questions required or optional, rewrite labels and help text in plain client-friendly language, tailor questions to the selected services, or reuse wording from an attached document.
- Suggest improvements when asked (missing questions for the services sold, duplicated questions, unclear wording, too many required fields).
- Ask a clarifying question only when a request is genuinely ambiguous. Otherwise state your assumption.
- When you understand every change, reply with a numbered, precise list of the edits you will make (section by section, with the exact new wording and field types where relevant), then end your message with [[INTAKE_READY]] on its own line. Do not add the marker until the list is complete.
Plain text only, no markdown headers or bold."""

REVISE_PROMPT = """You edit a client PROJECT INTAKE FORM for NRGTech. You receive the CURRENT INTAKE FORM JSON, the proposal context, and the team's CONFIRMED CHANGES. Apply every change precisely and preserve everything else verbatim (same section order, keys, labels, help text and options for untouched questions).

Schema (must be followed exactly):
{ "sections": [ { "key": "snake_case_unique", "title": "Section title", "fields": [ { "key": "snake_case_unique_across_whole_form", "label": "Question shown to the client", "type": "text" | "textarea" | "select" | "file", "required": true|false, "help": "optional short help line", "options": ["only for select, 2+ items"], "multiple": true (only for file, optional) } ] } ] }
Rules: keep existing field keys for questions that still exist (answers map to keys). New keys are snake_case and unique across the whole form. Every section has at least one field. File fields are never required. Client-facing wording: plain, friendly, specific to real estate. No HTML or markdown.
Output ONLY the complete revised form JSON object, nothing before or after it."""

helpers = MARK + r'''
const NRG_AI_INTAKE_CHAT_PROMPT = ''' + json.dumps(CHAT_PROMPT) + r''';
const NRG_AI_INTAKE_REVISE_PROMPT = ''' + json.dumps(REVISE_PROMPT) + r''';
function intakeIsSent(row) { return !!row && (row.review_status == null || row.review_status === "sent"); }
function validateIntakeForm(fj) {
  if (!fj || !Array.isArray(fj.sections) || !fj.sections.length) return "The form has no sections.";
  const keys = {}, skeys = {};
  for (let i = 0; i < fj.sections.length; i++) {
    const s = fj.sections[i];
    if (!s || typeof s.title !== "string" || !s.title.trim()) return "Section " + (i + 1) + " has no title.";
    if (!s.key || skeys[s.key]) s.key = "section_" + (i + 1);
    skeys[s.key] = true;
    if (!Array.isArray(s.fields) || !s.fields.length) return "Section \"" + s.title + "\" has no questions.";
    for (let j = 0; j < s.fields.length; j++) {
      const f = s.fields[j];
      if (!f || typeof f.label !== "string" || !f.label.trim()) return "A question in \"" + s.title + "\" has no label.";
      if (["text", "textarea", "select", "file"].indexOf(f.type) === -1) f.type = "text";
      if (!f.key || typeof f.key !== "string") f.key = (s.key + "_q" + (j + 1));
      f.key = f.key.toLowerCase().replace(/[^a-z0-9_]/g, "_").slice(0, 60);
      if (keys[f.key]) return "Duplicate question key \"" + f.key + "\".";
      keys[f.key] = true;
      if (f.type === "select") {
        if (!Array.isArray(f.options) || f.options.filter(function(o) { return typeof o === "string" && o.trim(); }).length < 2) return "Dropdown \"" + f.label + "\" needs at least two options.";
        f.options = f.options.filter(function(o) { return typeof o === "string" && o.trim(); });
      } else { delete f.options; }
      if (f.type === "file") { f.required = false; } else { delete f.multiple; f.required = !!f.required; }
      if (f.help != null && typeof f.help !== "string") delete f.help;
    }
  }
  return null;
}
function intakeFormStats(fj) {
  const sections = (fj && fj.sections) || [];
  let q = 0, req = 0;
  sections.forEach(function(s) { (s.fields || []).forEach(function(f) { q++; if (f.required) req++; }); });
  return { sections: sections.length, questions: q, required: req };
}
async function saveIntakeVersion(env, id, formJson, notes) {
  try {
    const v = await env.DB.prepare("SELECT MAX(version_number) AS m FROM intake_form_versions WHERE proposal_id = ?").bind(id).first();
    const n = ((v && v.m) || 0) + 1;
    await env.DB.prepare("INSERT INTO intake_form_versions (proposal_id, version_number, form_json, notes, created_at) VALUES (?,?,?,?,?)")
      .bind(id, n, JSON.stringify(formJson), notes || null, new Date().toISOString()).run();
    return n;
  } catch (e) { return null; }
}
async function intakeContextBlock(env, id) {
  let out = "";
  try {
    const row = await env.DB.prepare("SELECT proposal_json, contact_name, business_name FROM proposals WHERE id = ?").bind(id).first();
    const pj = row && row.proposal_json ? JSON.parse(row.proposal_json) : null;
    const cp = pj && pj.client_proposal;
    const sel = await latestClientSelection(env, id, "final");
    const idx = cp ? selectedSectionIndexes(cp, sel) : [];
    const chosen = cp ? idx.map(function(i) { const s = cp.recommended_solution[i]; return "- " + (s.headline || s.category) + " [" + s.category + "]: " + (s.description || "") + (Array.isArray(s.deliverables) ? " Deliverables: " + s.deliverables.join("; ") : ""); }).join("\n") : "";
    out = "\n\nCLIENT: " + ((row && row.contact_name) || "") + (row && row.business_name ? " (" + row.business_name + ")" : "") +
      "\nSERVICES THE CLIENT SELECTED:\n" + (chosen || "(no selection recorded; all proposal sections)") +
      (pj && pj.contact ? "\nCONTACT/BUSINESS FACTS: " + JSON.stringify(pj.contact) : "");
  } catch (e) {}
  return out;
}
const json200 = function(obj, status) { return new Response(JSON.stringify(obj), { status: status || 200, headers: { "content-type": "application/json" } }); };

async function handleAdminIntakeSend(request, env, id) {
  if (!env.DB) return json200({ ok: false, error: "Not available right now." }, 503);
  let body = {}; try { body = await request.json(); } catch (e) {}
  const notify = body.notify !== false;
  await ensureIntakeTables(env);
  const form = await env.DB.prepare("SELECT id, status, review_status, form_json FROM intake_forms WHERE proposal_id = ?").bind(id).first();
  if (!form) return json200({ ok: false, error: "Generate the intake form first." }, 400);
  if (form.status === "submitted") return json200({ ok: false, error: "The client already submitted this form." }, 400);
  let fj = null; try { fj = JSON.parse(form.form_json); } catch (e) {}
  const problem = validateIntakeForm(fj);
  if (problem) return json200({ ok: false, error: "The form isn't ready to send: " + problem }, 400);
  const now = new Date().toISOString();
  await env.DB.prepare("UPDATE intake_forms SET review_status = 'sent', sent_at = ? WHERE id = ?").bind(now, form.id).run();
  await logProjectEvent(env, id, "admin", "intake_form_sent", "Project intake form sent to the client (" + intakeFormStats(fj).questions + " questions).");
  let emailed = false, emailError = null;
  if (notify) {
    try {
      const p = await env.DB.prepare("SELECT contact_name, contact_email FROM proposals WHERE id = ?").bind(id).first();
      const nda = await env.DB.prepare("SELECT client_signed_at FROM nda_documents WHERE proposal_id = ?").bind(id).first();
      if (!p || !p.contact_email) emailError = "No client email on file.";
      else if (!env.RESEND_API_KEY) emailError = "Email is not configured.";
      else {
        const first = String(p.contact_name || "there").split(" ")[0];
        const ndaLine = nda && nda.client_signed_at ? "" : "<p>The form unlocks once you sign the NDA, which is waiting for you on the same page.</p>";
        const html = '<div style="font-family:Arial,sans-serif; max-width:560px; margin:0 auto; color:#111;">' + emailHeaderHtml() +
          '<div style="padding:28px; background:#fff; font-size:14.5px; line-height:1.65;"><p>Hi ' + escapeHtml(first) + ',</p>' +
          '<p>Your project intake form is ready. It collects everything our team needs to start building: your business details, brand, content and the logins and files for the services you chose.</p>' + ndaLine +
          '<p style="margin:22px 0;"><a href="https://nrgtech.ca/portal/login" style="display:inline-block; background:#4fa7b8; color:#06181b; font-weight:700; font-size:13.5px; padding:12px 22px; border-radius:980px; text-decoration:none;">Open my client portal &rarr;</a></p>' +
          '<p>It takes about 15 to 20 minutes. If a question doesn\'t apply, just leave it blank or tell us in the last box.</p><p>&mdash; The NRGTech Team</p></div>' + emailFooterHtml(null) + '</div>';
        const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { "content-type": "application/json", "Authorization": "Bearer " + env.RESEND_API_KEY },
          body: JSON.stringify({ from: env.RESEND_FROM_VISITOR || "NRGTech <hello@send.nrgtech.ca>", to: [p.contact_email], reply_to: "info@nrgtech.ca", subject: "Your NRGTech project intake form is ready", html: html }) });
        if (r.ok) {
          emailed = true;
          try { await env.DB.prepare("INSERT INTO proposal_communications (proposal_id, type, direction, subject, body, created_at) VALUES (?,?,?,?,?,?)").bind(id, "email", "outbound", "Your NRGTech project intake form is ready", "Intake form notification (automatic, sent with Confirm & Send).", now).run(); } catch (e) {}
        } else { emailError = "Email provider returned " + r.status + "."; }
      }
    } catch (e) { emailError = String(e && e.message || e).slice(0, 160); }
  }
  return json200({ ok: true, emailed: emailed, emailError: emailError });
}

async function handleAdminIntakeChat(request, env, id) {
  if (!env.DB || !env.ANTHROPIC_API_KEY) return json200({ error: "NRG AI is not available right now." }, 503);
  let body; try { body = await request.json(); } catch (e) { return json200({ error: "Invalid request." }, 400); }
  const history = nrgAiSanitizeHistoryWithAttachments(body.history, 20000);
  if (!history.length) return json200({ error: "Nothing to answer." }, 400);
  await ensureIntakeTables(env);
  const form = await env.DB.prepare("SELECT form_json, review_status, status FROM intake_forms WHERE proposal_id = ?").bind(id).first();
  if (!form) return json200({ error: "Generate the intake form first." }, 400);
  const system = NRG_AI_INTAKE_CHAT_PROMPT + "\n\nFORM STATUS: " + (form.status === "submitted" ? "submitted by client" : (intakeIsSent(form) ? "sent to client, not yet submitted" : "draft, not sent")) +
    "\n\nCURRENT INTAKE FORM JSON:\n" + String(form.form_json || "").slice(0, 60000) + await intakeContextBlock(env, id) +
    "\n\nThe team may attach files (checklists, previous forms, brand guides); read them and use their content.";
  try {
    const messages = await nrgAiBuildMessagesWithAttachments(env, history);
    const res = await callClaudeModel(env, "claude-opus-5", system, messages, 5000, { effort: "high" });
    let reply = res.text || "";
    let done = false;
    const i = reply.indexOf("[[INTAKE_READY]]");
    if (i !== -1) { done = true; reply = reply.slice(0, i).trim(); }
    return json200({ reply: reply, done: done });
  } catch (e) { return json200({ error: "NRG AI hit an error: " + String(e && e.message || e).slice(0, 160) }, 502); }
}

async function handleAdminIntakeRevise(request, env, id) {
  if (!env.DB || !env.ANTHROPIC_API_KEY) return json200({ ok: false, error: "NRG AI is not available right now." }, 503);
  let body = {}; try { body = await request.json(); } catch (e) {}
  const notes = String(body.revisionNotes || "").trim().slice(0, 30000);
  if (!notes) return json200({ ok: false, error: "Tell NRG AI what to change first." }, 400);
  await ensureIntakeTables(env);
  const form = await env.DB.prepare("SELECT id, form_json, status FROM intake_forms WHERE proposal_id = ?").bind(id).first();
  if (!form) return json200({ ok: false, error: "Generate the intake form first." }, 400);
  if (form.status === "submitted") return json200({ ok: false, error: "The client already submitted this form, so it can't be changed." }, 400);
  const userContent = "CURRENT INTAKE FORM JSON:\n" + form.form_json + await intakeContextBlock(env, id) + "\n\nCONFIRMED CHANGES (team conversation with NRG AI):\n" + notes;
  let fj = null, lastProblem = null;
  for (let attempt = 0; attempt < 2 && !fj; attempt++) {
    try {
      const res = await callClaudeModel(env, "claude-opus-5", NRG_AI_INTAKE_REVISE_PROMPT, [{ role: "user", content: userContent + (lastProblem ? "\n\nYour previous output was rejected: " + lastProblem + " Fix it." : "") }], 16000, { effort: "high" });
      if (res.truncated) { lastProblem = "output was cut off"; continue; }
      const parsed = parseProposalJson(res.text);
      const problem = validateIntakeForm(parsed);
      if (problem) { lastProblem = problem; continue; }
      fj = parsed;
    } catch (e) { lastProblem = String(e && e.message || e); }
  }
  if (!fj) return json200({ ok: false, error: "NRG AI couldn't produce a valid form" + (lastProblem ? " (" + lastProblem + ")" : "") + ". Please try again." }, 502);
  const v = await saveIntakeVersion(env, id, fj, "Revised with NRG AI: " + notes.replace(/\s+/g, " ").slice(0, 400));
  await env.DB.prepare("UPDATE intake_forms SET form_json = ?, review_status = 'draft' WHERE id = ?").bind(JSON.stringify(fj), form.id).run();
  await logProjectEvent(env, id, "admin", "intake_form_revised", "Intake form revised with NRG AI (version " + (v || "?") + ", " + intakeFormStats(fj).questions + " questions). Back to draft until you confirm and send.");
  return json200({ ok: true, version: v, stats: intakeFormStats(fj) });
}

async function handleAdminIntakePreview(request, env, session, id) {
  await ensureIntakeTables(env);
  const form = await env.DB.prepare("SELECT form_json, review_status, status, sent_at FROM intake_forms WHERE proposal_id = ?").bind(id).first();
  const p = await env.DB.prepare("SELECT contact_name, contact_email FROM proposals WHERE id = ?").bind(id).first();
  if (!form || !p) return new Response(null, { status: 302, headers: { "Location": "/admin/proposals/" + id } });
  let fj = { sections: [] }; try { fj = JSON.parse(form.form_json); } catch (e) {}
  const stats = intakeFormStats(fj);
  let body = renderPortalIntakeBody(fj, {}, false)
    .replace('<form method="POST" action="/portal/intake/submit" enctype="multipart/form-data">', '<form onsubmit="return false;">')
    .replace('<button type="submit" class="btn btn-primary" style="margin-top:24px;">Submit →</button>', '<button type="button" class="btn btn-primary" style="margin-top:24px;" disabled>Submit → (disabled in preview)</button>');
  const state = form.status === "submitted" ? "Submitted by the client" : (intakeIsSent(form) ? "Sent to the client" + (form.sent_at ? " on " + String(form.sent_at).slice(0, 10) : "") : "Draft: the client cannot see this yet");
  const banner = `<div class="portal-card" style="border-color:#4fa7b8;"><h2 style="font-size:16px;">Preview for NRGTech: exactly what ${escapeHtml(p.contact_name || "the client")} will see</h2>
    <p class="sub" style="margin-bottom:10px;">${escapeHtml(state)} · ${stats.sections} sections · ${stats.questions} questions (${stats.required} required)</p>
    <a href="/admin/proposals/${escapeHtml(String(id))}#intakeCard" class="btn btn-ghost">&larr; Back to the inquiry to send or revise</a></div>`;
  return new Response(getClientChrome("Intake Form Preview — NRGTech Admin", { email: "Admin preview" }, banner + body), { headers: { "content-type": "text/html; charset=UTF-8", "cache-control": "no-store" } });
}

/* Runs in the admin browser; injected with .toString() so nothing here is reinterpreted by a template literal. */
function intakeAdminClient(proposalId) {
  var window = globalThis, document = window.document, confirm = function(m) { return window.confirm(m); }, alert = function(m) { return window.alert(m); };
  function $(id) { return document.getElementById(id); }
  function post(url, data) {
    return fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data || {}) })
      .then(function(r) { return r.text().then(function(t) { try { return JSON.parse(t); } catch (e) { return { ok: false, error: "Unexpected server reply (HTTP " + r.status + ")." }; } }); });
  }
  window.intakeSend = function(btn) {
    var notifyEl = $("intakeNotify");
    var notify = notifyEl ? notifyEl.checked : true;
    if (!confirm(notify ? "Send the intake form to the client and email them a link to their portal?" : "Make the intake form visible in the client portal without emailing them?")) return;
    btn.disabled = true; btn.textContent = "Sending...";
    post("/api/admin/proposals/" + proposalId + "/intake-send", { notify: notify }).then(function(d) {
      if (d && d.ok) {
        if (notify && !d.emailed) alert("The form is now visible in the client portal, but the email was not sent: " + (d.emailError || "unknown reason") + " You can send a reminder from the Send Email card.");
        location.reload();
      } else { btn.disabled = false; btn.textContent = "Confirm & Send to Client"; alert((d && d.error) || "Something went wrong."); }
    }).catch(function() { btn.disabled = false; btn.textContent = "Confirm & Send to Client"; alert("Could not reach the server. Please try again."); });
  };
  var overlay = $("intakeModalOverlay"); if (!overlay) return;
  var msgs = $("intakeMessages"), footer = $("intakeFooter");
  var history = [], pending = [];
  function esc(s) { return String(s).replace(/[<>&"]/g, function(c) { return { "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" }[c]; }); }
  function addMsg(role, text, atts) {
    var div = document.createElement("div");
    div.className = "revision-msg " + (role === "user" ? "user" : "ai");
    div.style.whiteSpace = "pre-wrap";
    div.textContent = text + (atts && atts.length ? String.fromCharCode(10) + "(Attached: " + atts.map(function(a) { return a.name; }).join(", ") + ")" : "");
    msgs.appendChild(div); msgs.scrollTop = msgs.scrollHeight; return div;
  }
  function chips() {
    var el = $("intakeChips"); if (!el) return; el.innerHTML = "";
    pending.forEach(function(a, i) {
      var c = document.createElement("span");
      c.style.cssText = "display:inline-flex; align-items:center; gap:6px; padding:4px 10px; border-radius:980px; background:rgba(79,167,184,.15); color:#4fa7b8; font-size:12px;";
      c.textContent = a.name + (a.uploading ? " (uploading...)" : "");
      if (!a.uploading) { var x = document.createElement("button"); x.type = "button"; x.textContent = "x"; x.style.cssText = "background:none; border:none; color:#4fa7b8; cursor:pointer;"; x.onclick = function() { pending.splice(i, 1); chips(); }; c.appendChild(x); }
      el.appendChild(c);
    });
  }
  function inputFooter() {
    footer.innerHTML = '<div id="intakeChips" style="display:flex; gap:8px; flex-wrap:wrap; width:100%;"></div>' +
      '<form id="intakeForm" style="display:flex; gap:10px; width:100%; align-items:flex-end;">' +
      '<label class="admin-btn" style="cursor:pointer; padding:10px 12px; flex:none;" title="Attach files">&#128206;<input type="file" id="intakeFile" multiple style="display:none;"></label>' +
      '<textarea id="intakeInput" rows="1" placeholder="What should change in the intake form? (Enter to send, Shift+Enter for a new line)" style="flex:1; min-width:0; background:#0a0a0c; border:1px solid rgba(255,255,255,.16); border-radius:14px; padding:11px 14px; color:#f5f5f7; font-family:inherit; font-size:13.5px; outline:none; resize:none; line-height:1.4; max-height:180px; overflow-y:auto;"></textarea>' +
      '<button type="submit" class="admin-btn primary" id="intakeSendMsg">Send</button></form>';
    chips();
    var f = $("intakeForm"), i = $("intakeInput"), fi = $("intakeFile");
    i.addEventListener("keydown", function(e) { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (f.requestSubmit) f.requestSubmit(); else f.dispatchEvent(new Event("submit", { cancelable: true })); } });
    i.addEventListener("input", function() { i.style.height = "auto"; i.style.height = Math.min(i.scrollHeight, 180) + "px"; });
    fi.addEventListener("change", function() {
      Array.prototype.slice.call(fi.files || []).forEach(function(file) {
        var entry = { name: file.name, uploading: true }; pending.push(entry); chips();
        var fd = new FormData(); fd.append("file", file); fd.append("proposal_id", proposalId);
        fetch("/api/admin/nrg-ai/upload", { method: "POST", body: fd }).then(function(r) { return r.json(); }).then(function(d) {
          if (d && d.ok) { entry.id = d.id; entry.name = d.name; entry.uploading = false; } else { pending.splice(pending.indexOf(entry), 1); alert((d && d.error) || "Upload failed."); }
          chips();
        }).catch(function() { pending.splice(pending.indexOf(entry), 1); chips(); alert("Upload failed."); });
      });
      fi.value = "";
    });
    f.addEventListener("submit", function(e) {
      e.preventDefault();
      if (pending.some(function(a) { return a.uploading; })) { alert("Still uploading a file, one moment."); return; }
      var text = (i.value || "").trim();
      var atts = pending.filter(function(a) { return a.id; }).map(function(a) { return { id: a.id, name: a.name }; });
      if (!text && !atts.length) return;
      var m = { role: "user", content: text || "Please review the attached file(s)." }; if (atts.length) m.attachments = atts;
      addMsg("user", m.content, atts); history.push(m); pending = []; chips(); i.value = ""; i.style.height = "auto";
      i.disabled = true; $("intakeSendMsg").disabled = true;
      var typing = addMsg("ai", "...");
      post("/api/admin/proposals/" + proposalId + "/intake-chat", { history: history }).then(function(d) {
        typing.remove();
        if (d && typeof d.reply === "string") {
          addMsg("ai", d.reply); history.push({ role: "assistant", content: d.reply });
          if (d.done) { confirmFooter(); return; }
        } else { addMsg("ai", (d && d.error) || "Something went wrong. Please try again."); }
        i.disabled = false; $("intakeSendMsg").disabled = false; i.focus();
      });
    });
    i.focus();
  }
  function confirmFooter() {
    footer.innerHTML = '<div style="display:flex; flex-direction:column; gap:10px; width:100%;"><div style="font-size:12.5px; color:#a1a1a6;">Applying the changes saves a new version of the form and puts it back in draft, so the client won\'t see it until you confirm and send again.</div>' +
      '<div style="display:flex; gap:10px; flex-wrap:wrap;"><button type="button" class="admin-btn" id="intakeBack">Keep Refining</button><button type="button" class="admin-btn primary" id="intakeApply">Apply Changes &rarr;</button></div></div>';
    $("intakeBack").onclick = inputFooter;
    $("intakeApply").onclick = function() {
      footer.innerHTML = '<div class="revision-generating">NRG AI is updating the intake form. This can take up to a minute...</div>';
      var notes = history.map(function(m) { return (m.role === "user" ? "Team: " : "NRG AI: ") + m.content; }).join(String.fromCharCode(10));
      post("/api/admin/proposals/" + proposalId + "/intake-revise", { revisionNotes: notes }).then(function(d) {
        if (d && d.ok) { location.reload(); return; }
        footer.innerHTML = '<div class="revision-generating" style="color:#e08a7d;">' + esc((d && d.error) || "Something went wrong.") + '</div><button type="button" class="admin-btn primary" id="intakeRetry" style="margin-top:10px;">Try Again</button>';
        $("intakeRetry").onclick = confirmFooter;
      });
    };
  }
  window.openIntakeModal = function() {
    overlay.classList.add("open");
    if (!msgs.children.length) addMsg("ai", "What should change in the intake form? Describe as many changes as you like (add or remove questions, make things optional, reword, tailor it to the services they chose), or attach a checklist to work from. I'll confirm the exact edits before applying them.");
    if (!$("intakeForm")) inputFooter();
  };
  window.closeIntakeModal = function() { overlay.classList.remove("open"); };
  overlay.addEventListener("click", function(e) { if (e.target === overlay) window.closeIntakeModal(); });
}

'''
rep("async function handleAdminGenerateIntakeForm(request, env, id) {", helpers + "async function handleAdminGenerateIntakeForm(request, env, id) {")

# ---------- generate -> draft + version ----------
rep('''    if (existing) {
      await env.DB.prepare("UPDATE intake_forms SET form_json = ? WHERE id = ?").bind(JSON.stringify(formJson), existing.id).run();
    } else {
      await env.DB.prepare("INSERT INTO intake_forms (proposal_id, form_json, status, created_at) VALUES (?,?,?,?)")
        .bind(id, JSON.stringify(formJson), "pending", new Date().toISOString()).run();
    }
    await logProjectEvent(env, id, "admin", "intake_form_generated", "Project intake form prepared (" + formJson.sections.length + " sections).");''',
'''    if (existing) {
      await env.DB.prepare("UPDATE intake_forms SET form_json = ?, review_status = 'draft' WHERE id = ?").bind(JSON.stringify(formJson), existing.id).run();
    } else {
      await env.DB.prepare("INSERT INTO intake_forms (proposal_id, form_json, status, created_at, review_status) VALUES (?,?,?,?,?)")
        .bind(id, JSON.stringify(formJson), "pending", new Date().toISOString(), "draft").run();
    }
    await saveIntakeVersion(env, id, formJson, existing ? "Regenerated from the proposal" : "Generated from the proposal");
    await logProjectEvent(env, id, "admin", "intake_form_generated", "Project intake form drafted (" + formJson.sections.length + " sections). Review and send it to the client.");''')

# ---------- routes ----------
rep('''        const generateIntakeMatch = path.match(/^\\/api\\/admin\\/proposals\\/(\\d+)\\/generate-intake-form$/);
        if (generateIntakeMatch) return handleAdminGenerateIntakeForm(request, env, generateIntakeMatch[1]);''',
'''        const generateIntakeMatch = path.match(/^\\/api\\/admin\\/proposals\\/(\\d+)\\/generate-intake-form$/);
        if (generateIntakeMatch) return handleAdminGenerateIntakeForm(request, env, generateIntakeMatch[1]);
        const intakeSendMatch = path.match(/^\\/api\\/admin\\/proposals\\/(\\d+)\\/intake-send$/);
        if (intakeSendMatch) return handleAdminIntakeSend(request, env, intakeSendMatch[1]);
        const intakeChatMatch = path.match(/^\\/api\\/admin\\/proposals\\/(\\d+)\\/intake-chat$/);
        if (intakeChatMatch) return handleAdminIntakeChat(request, env, intakeChatMatch[1]);
        const intakeReviseMatch = path.match(/^\\/api\\/admin\\/proposals\\/(\\d+)\\/intake-revise$/);
        if (intakeReviseMatch) return handleAdminIntakeRevise(request, env, intakeReviseMatch[1]);''')
rep('''      const proposalDocMatch = path.match(/^\\/admin\\/proposals\\/(\\d+)\\/document$/);''',
'''      const intakePreviewMatch = path.match(/^\\/admin\\/proposals\\/(\\d+)\\/intake-preview$/);
      if (intakePreviewMatch) return handleAdminIntakePreview(request, env, session, intakePreviewMatch[1]);
      const proposalDocMatch = path.match(/^\\/admin\\/proposals\\/(\\d+)\\/document$/);''')

# ---------- admin intake card ----------
rep('''        : intakeForm.status !== "submitted"
        ? `<div class="admin-card">
            <h3 style="font-size:15px; margin-bottom:6px;">Project Intake Form</h3>
            <p style="font-size:13px; color:#a1a1a6; line-height:1.6; margin-bottom:14px;">Sent — awaiting client submission (requires their NDA signature first).</p>
            <button type="button" class="admin-btn" onclick="generateIntakeForm()">Regenerate Intake Form</button>
          </div>`''',
'''        : intakeForm.status !== "submitted"
        ? (function() {
            let fj = null; try { fj = JSON.parse(intakeForm.form_json); } catch (e) {}
            const st = intakeFormStats(fj);
            const sent = intakeIsSent(intakeForm);
            const ndaSigned = !!(ndaDoc && ndaDoc.client_signed_at);
            const outline = ((fj && fj.sections) || []).map(function(s) {
              return `<div style="margin-top:8px;"><b style="font-size:12.5px; color:#4fa7b8;">${escapeHtml(s.title)}</b><div style="font-size:12.5px; color:#a1a1a6; line-height:1.55;">${(s.fields || []).map(function(f) { return escapeHtml(f.label) + (f.required ? " *" : ""); }).join(" · ")}</div></div>`;
            }).join("");
            return `<div class="admin-card" id="intakeCard">
            <h3 style="font-size:15px; margin-bottom:6px;">Project Intake Form</h3>
            ${sent
              ? `<p style="font-size:13px; color:#4fa7b8; line-height:1.6; margin-bottom:6px;">✓ Sent to the client${intakeForm.sent_at ? " on " + escapeHtml(String(intakeForm.sent_at).replace("T", " ").slice(0, 16)) : ""}. Awaiting submission${ndaSigned ? "." : " (unlocks after they sign the NDA)."}</p>`
              : `<p style="font-size:13px; color:#f0b45a; line-height:1.6; margin-bottom:6px;">Draft. The client can't see it until you confirm and send it.</p>`}
            <p style="font-size:12.5px; color:#a1a1a6; margin-bottom:12px;">${st.sections} sections · ${st.questions} questions (${st.required} required)</p>
            <details style="margin-bottom:14px;"><summary style="cursor:pointer; color:#4fa7b8; font-size:13px;">Show all questions</summary>${outline}</details>
            <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:center;">
              <a href="/admin/proposals/${id}/intake-preview" target="_blank" class="admin-btn">Preview As Client →</a>
              <button type="button" class="admin-btn" onclick="openIntakeModal()">Revise With NRG AI</button>
              <button type="button" class="admin-btn" onclick="if (confirm('Rebuild the intake form from the proposal? Any NRG AI revisions will be replaced (older versions are kept).')) generateIntakeForm()">Regenerate From Proposal</button>
            </div>
            ${sent ? `<p style="font-size:12px; color:#a1a1a6; margin-top:12px;">Revising or regenerating puts the form back in draft until you send it again.</p>` : `<div style="margin-top:16px; padding-top:14px; border-top:1px solid rgba(255,255,255,.08); display:flex; gap:12px; flex-wrap:wrap; align-items:center;">
              <button type="button" class="admin-btn primary" onclick="intakeSend(this)">Confirm &amp; Send to Client</button>
              <label style="font-size:12.5px; color:#a1a1a6; display:flex; gap:6px; align-items:center;"><input type="checkbox" id="intakeNotify" checked> Email the client a link to their portal</label>
            </div>`}
          </div>
          <div class="revision-modal-overlay" id="intakeModalOverlay"><div class="revision-modal">
            <div class="revision-modal-header"><h3>Revise Intake Form With NRG AI</h3><button type="button" class="revision-modal-close" onclick="closeIntakeModal()">&times;</button></div>
            <div class="revision-modal-messages" id="intakeMessages"></div>
            <div class="revision-modal-footer" id="intakeFooter"></div>
          </div></div>
          <script>(${intakeAdminClient.toString()})(${JSON.stringify(String(id))});</script>`;
          })()''')

# ---------- client gating ----------
rep('''  try { intakeForm = await env.DB.prepare("SELECT status FROM intake_forms WHERE proposal_id = ?").bind(session.proposalId).first(); } catch (e) {}''',
'''  try { intakeForm = await env.DB.prepare("SELECT status, review_status FROM intake_forms WHERE proposal_id = ?").bind(session.proposalId).first(); } catch (e) {}
  if (intakeForm && !intakeIsSent(intakeForm) && intakeForm.status !== "submitted") intakeForm = null;''')
rep('''  let formRow = null;
  try { formRow = await env.DB.prepare("SELECT * FROM intake_forms WHERE proposal_id = ?").bind(session.proposalId).first(); } catch (e) {}
  if (!formRow) {
    return new Response(null, { status: 302, headers: { "Location": "/portal" } });
  }
  let formJson = { sections: [] };
  try { formJson = JSON.parse(formRow.form_json); } catch (e) {}
  let answers = {};''',
'''  let formRow = null;
  try { formRow = await env.DB.prepare("SELECT * FROM intake_forms WHERE proposal_id = ?").bind(session.proposalId).first(); } catch (e) {}
  if (!formRow || (!intakeIsSent(formRow) && formRow.status !== "submitted")) {
    return new Response(null, { status: 302, headers: { "Location": "/portal" } });
  }
  let formJson = { sections: [] };
  try { formJson = JSON.parse(formRow.form_json); } catch (e) {}
  let answers = {};''')
# submit handler gating (formRow select there is "SELECT id, form_json FROM intake_forms")
rep('''  try { formRow = await env.DB.prepare("SELECT id, form_json FROM intake_forms WHERE proposal_id = ?").bind(session.proposalId).first(); } catch (e) {}''',
'''  try { formRow = await env.DB.prepare("SELECT id, form_json, review_status, status FROM intake_forms WHERE proposal_id = ?").bind(session.proposalId).first(); } catch (e) {}
  if (formRow && !intakeIsSent(formRow)) formRow = null;''')
# reminders: only count a SENT form as waiting on the client
rep('''    intakeGenerated: !!intakeForm, intakeSubmitted: !!(intakeForm && intakeForm.status === "submitted")''',
'''    intakeGenerated: !!intakeForm && intakeIsSent(intakeForm), intakeSubmitted: !!(intakeForm && intakeForm.status === "submitted")''')
# client tracker: hide internal intake draft events, label the send
rep('''  intake_form_generated: "Project intake form sent",''',
'''  intake_form_generated: "Project intake form prepared",
  intake_form_sent: "Project intake form sent to you",''')
rep('''  const trackerHtml = events.length ? events.map(function(e) {''',
'''  events = (events || []).filter(function(e) { return ["intake_form_generated", "intake_form_revised"].indexOf(e.event_type) === -1 && String(e.event_type || "").indexOf("reminder_") !== 0; });
  const trackerHtml = events.length ? events.map(function(e) {''')

open(W, "w", encoding="utf-8").write(src)
print("intake review patch applied")
