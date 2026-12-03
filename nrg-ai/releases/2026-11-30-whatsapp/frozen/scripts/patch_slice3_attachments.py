#!/usr/bin/env python3
"""Slice 3: file attachments (PDF, images, docx/xlsx/pptx/text) for NRG AI in the admin panel,
plus the NRG AI Workspace: an Opus-powered internal assistant with inquiry/catalog/audit tools."""
import os, sys, re, json
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = os.path.join(ROOT, "src", "worker.js")
HELPERS = os.environ.get("NRGAI_FILE_HELPERS")
src = open(W, encoding="utf-8").read()
MARK = "/* NRG_AI_SLICE3 */"
if MARK in src: print("already applied"); sys.exit(0)
def rep(old, new, count=1):
    global src
    n = src.count(old)
    if n != count: raise SystemExit("anchor count %d != %d for: %s" % (n, count, old[:100]))
    src = src.replace(old, new)
helpers_js = open(HELPERS, encoding="utf-8").read()

WORKSPACE_PROMPT = """You are NRG AI in its internal mode: the AI account manager and operations assistant for NRGTech's own team (Narges and colleagues). You are talking to NRGTech staff, not to a client, so you may discuss prices, margins, catalog details, internal notes, and strategy openly.

What you do here:
- Prepare and refine client proposals, one-pagers, scopes of work, timelines, and follow-up emails, using NRGTech's real catalog prices and packages (fetch them with lookup_catalog; never invent a price).
- Read and analyze attached files: client documents, competitor proposals, RFPs, brand guides, spreadsheets, screenshots. Summarize, extract requirements, compare against NRGTech's offer, and draft responses.
- Look up inquiries with list_inquiries and get_inquiry to answer questions about a lead, draft their next email, or plan the demo call. Audit a prospect's website with audit_website when useful.
- Explain NRGTech's services, integrations, compliance rules, and positioning using the NRGTECH KNOWLEDGE below as the source of truth; say plainly when something is not covered.
- Handle long, multi-part tasks end to end: plan briefly, use tools as needed, then deliver the complete result in one message.

Style: plain text (the panel does not render markdown), short paragraphs, dashes for lists, no headers or bold. Be concrete and specific. When drafting client-facing text, keep it in NRGTech's voice: confident, plain-spoken, no hype, second person, and never quote a price to a client that the team has not confirmed. Client-facing drafts must not contain internal language."""

new_code = MARK + "\n" + helpers_js + r'''

async function ensureNrgAiAttachmentsTable(env) {
  try {
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS nrg_ai_attachments (id INTEGER PRIMARY KEY AUTOINCREMENT, proposal_id INTEGER, filename TEXT NOT NULL, kind TEXT NOT NULL, content_type TEXT, size INTEGER, r2_key TEXT, claude_file_id TEXT, text_extract TEXT, created_at TEXT NOT NULL, deleted_at TEXT)").run();
  } catch (e) {}
}

async function nrgAiUploadToClaudeFiles(env, blob, name) {
  const fd = new FormData();
  fd.append("file", blob, name);
  const res = await fetch("https://api.anthropic.com/v1/files", { method: "POST", headers: { "x-api-key": env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" }, body: fd });
  if (!res.ok) { let t = ""; try { t = (await res.text()).slice(0, 200); } catch (e) {} throw new Error("Files API " + res.status + " " + t); }
  const j = await res.json();
  if (!j || !j.id) throw new Error("Files API returned no id");
  return j.id;
}

async function handleNrgAiAdminUpload(request, env) {
  const json = function(obj, status) { return new Response(JSON.stringify(obj), { status: status || 200, headers: { "content-type": "application/json" } }); };
  if (!env.ANTHROPIC_API_KEY || !env.DB) return json({ ok: false, error: "Attachments are not configured." }, 503);
  let form;
  try { form = await request.formData(); } catch (e) { return json({ ok: false, error: "The upload did not arrive. Please try again." }, 400); }
  const file = form.get("file");
  if (!file || typeof file === "string") return json({ ok: false, error: "No file was attached." }, 400);
  const proposalId = /^\d+$/.test(String(form.get("proposal_id") || "")) ? parseInt(form.get("proposal_id"), 10) : null;
  const name = nrgAiFileCleanFileName(file.name);
  if (file.size > NRG_AI_FILE_UPLOAD_MAX_BYTES) return json({ ok: false, error: name + " is " + (file.size / 1048576).toFixed(1) + " MB. The limit is 30 MB." }, 413);
  const ext = ((name.match(/\.([a-z0-9]+)$/i) || [])[1] || "").toLowerCase();
  const mime = String(file.type || "").toLowerCase();
  const buf = new Uint8Array(await file.arrayBuffer());
  const imageType = nrgAiFileSniffImage(buf);
  let kind, claudeFileId = null, textExtract = null, storedType = mime || "application/octet-stream";
  try {
    if (mime === "application/pdf" || ext === "pdf") {
      if (!(buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46)) return json({ ok: false, error: name + " is not a valid PDF." }, 415);
      kind = "pdf"; storedType = "application/pdf";
      claudeFileId = await nrgAiUploadToClaudeFiles(env, new Blob([buf], { type: "application/pdf" }), name);
    } else if (imageType) {
      if (file.size > NRG_AI_FILE_IMAGE_MAX_BYTES) return json({ ok: false, error: name + " is over 5 MB. Please attach a smaller image." }, 413);
      kind = "image"; storedType = imageType;
      claudeFileId = await nrgAiUploadToClaudeFiles(env, new Blob([buf], { type: imageType }), name);
    } else {
      if (["doc", "xls", "ppt", "pages", "numbers", "key", "rtf", "odt", "ods", "odp", "zip"].indexOf(ext) !== -1) return json({ ok: false, error: "NRG AI can't read ." + ext + " files. Save it as PDF, .docx, .xlsx, .pptx or an image and attach again." }, 415);
      let text = null;
      if (ext === "docx") text = await nrgAiFileDocxText(buf);
      else if (ext === "xlsx") text = await nrgAiFileXlsxText(buf);
      else if (ext === "pptx") text = await nrgAiFilePptxText(buf);
      else if (["txt", "md", "csv", "tsv", "json", "html", "htm", "xml", "yaml", "yml"].indexOf(ext) !== -1 || mime.indexOf("text/") === 0 || mime === "application/json") text = nrgAiFileDecodeText(buf, ext);
      if (text === null) return json({ ok: false, error: "Unsupported file type" + (ext ? " ." + ext : "") + ". Attach PDF, images, .docx, .xlsx, .pptx, or text files." }, 415);
      kind = "text"; textExtract = String(text).slice(0, 400000);
      if (!textExtract.trim()) return json({ ok: false, error: name + " contains no readable text." }, 415);
    }
  } catch (e) {
    return json({ ok: false, error: "Could not process " + name + ": " + String(e && e.message || e).slice(0, 160) }, 500);
  }
  await ensureNrgAiAttachmentsTable(env);
  const createdAt = new Date().toISOString();
  let r2Key = null;
  if (env.FILES) {
    try { r2Key = "nrg-ai/attachments/" + createdAt.slice(0, 10) + "/" + crypto.randomUUID() + "/" + name; await env.FILES.put(r2Key, buf, { httpMetadata: { contentType: storedType } }); } catch (e) { r2Key = null; }
  }
  const ins = await env.DB.prepare("INSERT INTO nrg_ai_attachments (proposal_id, filename, kind, content_type, size, r2_key, claude_file_id, text_extract, created_at) VALUES (?,?,?,?,?,?,?,?,?)")
    .bind(proposalId, name, kind, storedType, file.size, r2Key, claudeFileId, textExtract, createdAt).run();
  const id = ins && ins.meta ? ins.meta.last_row_id : null;
  return json({ ok: true, id: id, name: name, kind: kind, size: file.size, chars: textExtract ? textExtract.length : null });
}

async function handleNrgAiAdminFileDownload(request, env, fileId) {
  if (!env.DB || !env.FILES) return new Response("Not available.", { status: 503 });
  let row = null;
  try { await ensureNrgAiAttachmentsTable(env); row = await env.DB.prepare("SELECT filename, content_type, r2_key FROM nrg_ai_attachments WHERE id = ?").bind(fileId).first(); } catch (e) {}
  if (!row || !row.r2_key) return new Response("Not found.", { status: 404 });
  const obj = await env.FILES.get(row.r2_key);
  if (!obj) return new Response("File not found in storage.", { status: 404 });
  return new Response(obj.body, { headers: { "content-type": row.content_type || "application/octet-stream", "content-disposition": 'inline; filename="' + String(row.filename || "file").replace(/"/g, "") + '"' } });
}

var NRG_AI_MAX_ATTACHMENTS_IN_CONTEXT = 6;
function nrgAiSanitizeHistoryWithAttachments(rawHistory, maxChars) {
  return (Array.isArray(rawHistory) ? rawHistory : [])
    .filter(function(m) { return m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string"; })
    .map(function(m) {
      const out = { role: m.role, content: m.content.slice(0, maxChars || 20000) };
      if (m.role === "user" && Array.isArray(m.attachments)) {
        out.attachments = m.attachments.filter(function(a) { return a && /^\d+$/.test(String(a.id)); }).map(function(a) { return { id: parseInt(a.id, 10), name: String(a.name || "file").slice(0, 180) }; }).slice(0, 10);
      }
      return out;
    }).slice(-40);
}
async function nrgAiBuildMessagesWithAttachments(env, history) {
  const ids = [];
  history.forEach(function(m) { (m.attachments || []).forEach(function(a) { if (ids.indexOf(a.id) === -1) ids.push(a.id); }); });
  const files = new Map();
  if (ids.length && env.DB) {
    try {
      await ensureNrgAiAttachmentsTable(env);
      const r = await env.DB.prepare("SELECT id, filename, kind, claude_file_id, text_extract FROM nrg_ai_attachments WHERE deleted_at IS NULL AND id IN (" + ids.map(function() { return "?"; }).join(",") + ")").bind.apply(null, ids)().all();
      ((r && r.results) || []).forEach(function(row) { files.set(row.id, row); });
    } catch (e) {}
  }
  let slots = NRG_AI_MAX_ATTACHMENTS_IN_CONTEXT;
  const keep = new Set();
  for (let i = history.length - 1; i >= 0; i--) {
    ((history[i].attachments || []).slice().reverse()).forEach(function(a) { if (files.has(a.id) && slots > 0) { keep.add(i + ":" + a.id); slots--; } });
  }
  return history.map(function(m, i) {
    if (m.role !== "user" || !(m.attachments || []).length) return { role: m.role, content: m.content };
    const blocks = [], notes = [];
    m.attachments.forEach(function(a) {
      const f = files.get(a.id);
      if (!f) { notes.push("[Attachment \"" + a.name + "\" is no longer available.]"); return; }
      if (!keep.has(i + ":" + a.id)) { notes.push("[Earlier attachment \"" + f.filename + "\" is not re-sent on this turn to save space; ask to attach it again if needed.]"); return; }
      if (f.kind === "image" && f.claude_file_id) blocks.push({ type: "image", source: { type: "file", file_id: f.claude_file_id } });
      else if (f.kind === "pdf" && f.claude_file_id) blocks.push({ type: "document", source: { type: "file", file_id: f.claude_file_id }, title: f.filename });
      else if (f.text_extract) blocks.push({ type: "text", text: "Attached file \"" + f.filename + "\" (extracted text):\n\n" + f.text_extract.slice(0, 150000) });
    });
    const names = m.attachments.map(function(a) { return a.name; }).join(", ");
    blocks.push({ type: "text", text: [m.content || "Please review the attached file(s).", names ? "(Attached: " + names + ")" : ""].concat(notes).filter(Boolean).join("\n\n") });
    return { role: "user", content: blocks };
  });
}

async function runClaudeToolLoop(env, model, systemPrompt, messages, tools, executor, maxTokens, opts) {
  const convo = messages.slice();
  const usage = { input: 0, output: 0 };
  let lastText = "", toolCalls = [];
  for (let round = 0; round < 8; round++) {
    const res = await callClaudeModel(env, model, systemPrompt, convo, maxTokens, Object.assign({ tools: tools }, opts || {}));
    if (res.usage) { usage.input += res.usage.input; usage.output += res.usage.output; }
    if (res.text) lastText = res.text;
    const uses = (res.content || []).filter(function(b) { return b.type === "tool_use"; });
    if (res.stopReason !== "tool_use" || !uses.length) return { text: lastText, truncated: res.truncated, refusal: res.refusal, usage: usage, toolCalls: toolCalls };
    const results = [];
    for (let i = 0; i < uses.length; i++) {
      const u = uses[i]; let out;
      try { out = await executor(u.name, u.input || {}); } catch (e) { out = { error: String(e && e.message || e) }; }
      toolCalls.push({ name: u.name, ok: !(out && out.error) });
      results.push({ type: "tool_result", tool_use_id: u.id, content: JSON.stringify(out).slice(0, 60000), is_error: !!(out && out.error) });
    }
    convo.push({ role: "assistant", content: res.content });
    convo.push({ role: "user", content: results });
  }
  return { text: lastText || "I ran out of steps before finishing. Please narrow the task and try again.", truncated: false, usage: usage, toolCalls: toolCalls };
}

const NRG_AI_WORKSPACE_PROMPT = ''' + json.dumps(WORKSPACE_PROMPT) + r''';
var NRG_AI_WORKSPACE_TOOLS = [
  { name: "lookup_catalog", description: "NRGTech's internal pricing catalog and tier packages WITH prices per segment (solo/team/brokerage). Search by free text, or fetch a package by id, or list a segment's packages.",
    input_schema: { type: "object", properties: { query: { type: "string" }, package_id: { type: "string" }, segment: { type: "string", description: "solo, team or brokerage" } }, additionalProperties: false } },
  { name: "list_inquiries", description: "List recent NRG AI inquiries (leads) with id, name, email, business, status, proposal phase and date. Optional free-text filter on name/email/business.",
    input_schema: { type: "object", properties: { query: { type: "string" }, limit: { type: "integer", description: "max rows, default 20" } }, additionalProperties: false } },
  { name: "get_inquiry", description: "Full detail of one inquiry by id: contact, internal assessment, recommended services with prices, client-facing proposal sections, versions, project stage, client selections, open questions, and the discovery transcript.",
    input_schema: { type: "object", properties: { id: { type: "integer" }, include_transcript: { type: "boolean", description: "default true" } }, required: ["id"], additionalProperties: false } },
  { name: "audit_website", description: "Fetch and analyze a public website: platform, HTTPS, mobile, PageSpeed, listing search, forms, analytics, SEO basics.",
    input_schema: { type: "object", properties: { url: { type: "string" } }, required: ["url"], additionalProperties: false } }
];
function nrgAiLookupCatalogInternal(input) {
  input = input || {};
  const q = String(input.query || "").toLowerCase().trim();
  const terms = q ? q.split(/[\s,\/]+/).filter(function(t) { return t.length > 2; }) : [];
  const out = {};
  const svc = function(s) { return { id: s.id, name: s.name, category: s.category, billing: s.type === "monthly" ? "monthly" : "one-time", price_solo: s.solo, price_team: s.team, price_brokerage: s.brokerage, note: s.note || "", pass_through: !!s.passthrough }; };
  if (terms.length) out.services = PRICING_CATALOG.services.filter(function(s) { const hay = (s.name + " " + s.category + " " + (s.note || "")).toLowerCase(); return terms.some(function(t) { return hay.indexOf(t) !== -1; }); }).slice(0, 20).map(svc);
  const tiers = PRICING_CATALOG.tiers.filter(function(t) { if (input.package_id) return t.id === input.package_id; if (input.segment) return t.segment === input.segment; return !terms.length; });
  if (tiers.length) out.packages = tiers.map(function(t) { return { id: t.id, name: t.name, segment: t.segment, tagline: t.tagline, setup_price: t.setup, monthly_price: t.monthly, includes: (t.services || []).map(function(id) { const s = pricingCatalogServiceById(id); return s ? s.name : id; }) }; });
  if (!out.services && !out.packages) out.message = "No match.";
  out.note = "Internal prices. Landing pages: first page free when bundled with other services. Downpayment is 50% of one-time total.";
  return out;
}
async function nrgAiToolListInquiries(env, input) {
  const q = String((input && input.query) || "").trim().toLowerCase();
  const limit = Math.min(50, Math.max(1, parseInt((input && input.limit) || 20, 10) || 20));
  const rows = await env.DB.prepare("SELECT p.id, p.created_at, p.contact_name, p.contact_email, p.business_name, p.business_type, p.project_stage, p.proposal_phase, COALESCE(s.status,'new') AS status FROM proposals p LEFT JOIN proposal_status s ON s.proposal_id = p.id ORDER BY p.id DESC LIMIT 200").all();
  let list = (rows && rows.results) || [];
  if (q) list = list.filter(function(r) { return [r.contact_name, r.contact_email, r.business_name].join(" ").toLowerCase().indexOf(q) !== -1; });
  return { inquiries: list.slice(0, limit).map(function(r) { return { id: r.id, created_at: r.created_at, name: r.contact_name, email: r.contact_email, business: r.business_name, segment: r.business_type, status: r.status, stage: r.project_stage || "draft", phase: r.proposal_phase || "initial" }; }) };
}
async function nrgAiToolGetInquiry(env, input) {
  const id = parseInt(input && input.id, 10);
  if (!id) return { error: "id required" };
  const row = await env.DB.prepare("SELECT p.*, COALESCE(s.status,'new') AS status FROM proposals p LEFT JOIN proposal_status s ON s.proposal_id = p.id WHERE p.id = ?").bind(id).first();
  if (!row) return { error: "No inquiry #" + id };
  let pj = null; try { pj = row.proposal_json ? JSON.parse(row.proposal_json) : null; } catch (e) {}
  let versions = [], events = [];
  try { versions = ((await env.DB.prepare("SELECT version_number, revision_notes, created_at FROM proposal_versions WHERE proposal_id = ? ORDER BY version_number").bind(id).all()).results || []).map(function(v) { return { version: v.version_number, created_at: v.created_at, notes: String(v.revision_notes || "").slice(0, 300) }; }); } catch (e) {}
  try { events = ((await env.DB.prepare("SELECT actor, event_type, description, created_at FROM project_events WHERE proposal_id = ? ORDER BY id").bind(id).all()).results || []); } catch (e) {}
  const selInitial = await latestClientSelection(env, id, "initial"), selFinal = await latestClientSelection(env, id, "final");
  const out = { id: id, created_at: row.created_at, status: row.status, stage: row.project_stage || "draft", phase: row.proposal_phase || "initial", final_sent_at: row.final_sent_at || null,
    contact: pj && pj.contact ? pj.contact : { name: row.contact_name, email: row.contact_email, business_name: row.business_name, business_type: row.business_type },
    executive_summary: pj && pj.executive_summary, next_steps: pj && pj.next_steps, urgency: pj && pj.urgency, budget_notes: pj && pj.budget_notes,
    lead_score: pj && pj.lead_score, information_gaps: pj && pj.information_gaps, open_questions: pj && pj.open_questions, tool_notes: pj && pj.tool_notes,
    recommended_services: pj && pj.recommended_services, client_proposal: pj && pj.client_proposal, versions: versions, events: events,
    client_selections: { initial: selInitial, final: selFinal } };
  if (!(input && input.include_transcript === false)) out.transcript = String(row.transcript || "").slice(0, 30000);
  return out;
}
async function nrgAiWorkspaceExecutor(env, name, input) {
  if (name === "lookup_catalog") return nrgAiLookupCatalogInternal(input);
  if (name === "list_inquiries") return nrgAiToolListInquiries(env, input);
  if (name === "get_inquiry") return nrgAiToolGetInquiry(env, input);
  if (name === "audit_website") return nrgAiAuditWebsite(env, input);
  return { error: "unknown tool " + name };
}

async function handleAdminNrgAiWorkspaceChat(request, env, session) {
  const json = function(obj, status) { return new Response(JSON.stringify(obj), { status: status || 200, headers: { "content-type": "application/json" } }); };
  if (!env.ANTHROPIC_API_KEY || !env.DB) return json({ error: "NRG AI is not available right now." }, 503);
  let body; try { body = await request.json(); } catch (e) { return json({ error: "Invalid request." }, 400); }
  const history = nrgAiSanitizeHistoryWithAttachments(body.history, 60000);
  if (!history.length) return json({ error: "Nothing to answer." }, 400);
  const inquiryId = /^\d+$/.test(String(body.inquiryId || "")) ? parseInt(body.inquiryId, 10) : null;
  const kbDocs = selectKbDocs(history);
  let system = NRG_AI_WORKSPACE_PROMPT + buildKbPromptText(kbDocs);
  if (inquiryId) {
    try { const inq = await nrgAiToolGetInquiry(env, { id: inquiryId, include_transcript: true }); system += "\n\nCURRENT INQUIRY CONTEXT (#" + inquiryId + "):\n" + JSON.stringify(inq).slice(0, 80000); } catch (e) {}
  }
  system += "\n\nToday's date: " + new Date().toISOString().slice(0, 10) + ". Team member: " + (session && session.username ? session.username : "NRGTech team") + ".";
  const messages = await nrgAiBuildMessagesWithAttachments(env, history);
  const started = Date.now();
  try {
    const res = await runClaudeToolLoop(env, "claude-opus-5", system, messages, NRG_AI_WORKSPACE_TOOLS, function(n, i) { return nrgAiWorkspaceExecutor(env, n, i); }, 16000, { effort: "high" });
    logNrgAiEvent(env, null, { eventType: "workspace_turn", latencyMs: Date.now() - started, meta: { tools: res.toolCalls, usage: res.usage, inquiryId: inquiryId, attachments: history.reduce(function(n, m) { return n + ((m.attachments || []).length); }, 0) } });
    return json({ reply: res.text || (res.refusal ? "I can't help with that particular request." : ""), toolCalls: res.toolCalls });
  } catch (e) {
    return json({ error: "NRG AI hit an error: " + String(e && e.message || e).slice(0, 200) }, 502);
  }
}

function renderAdminNrgAiWorkspacePage(session, inquiryId, inquiryLabel) {
  const body = `
    <div class="admin-header">
      <div><h1>NRG AI Workspace</h1><p>Your internal account manager: proposals, scopes, emails, document analysis, lead research. Attach PDFs, images, Word, Excel, PowerPoint or text files.${inquiryId ? ` Working on inquiry <b style="color:#4fa7b8;">#${escapeHtml(String(inquiryId))}${inquiryLabel ? " (" + escapeHtml(inquiryLabel) + ")" : ""}</b>. <a href="/admin/nrg-ai" style="color:#4fa7b8;">Clear</a>` : ""}</p></div>
      <div><button type="button" class="admin-btn" onclick="wsClear()">New conversation</button></div>
    </div>
    <div class="admin-card" style="padding:0; overflow:hidden;">
      <div id="wsMessages" style="max-height:62vh; min-height:320px; overflow-y:auto; padding:20px;"></div>
      <div class="revision-modal-footer" style="border-top:1px solid rgba(255,255,255,.08); flex-direction:column; align-items:stretch;">
        <div id="wsChips" style="display:flex; gap:8px; flex-wrap:wrap;"></div>
        <form id="wsForm" style="display:flex; gap:10px; width:100%; align-items:flex-end;">
          <label class="admin-btn" style="cursor:pointer; padding:10px 12px;" title="Attach files">&#128206;<input type="file" id="wsFile" multiple style="display:none;"></label>
          <textarea id="wsInput" rows="2" placeholder="Ask NRG AI anything about NRGTech's clients, proposals or documents… (Enter to send, Shift+Enter for a new line)" style="flex:1; min-width:0; background:#0a0a0c; border:1px solid rgba(255,255,255,.16); border-radius:14px; padding:11px 14px; color:#f5f5f7; font-family:inherit; font-size:13.5px; outline:none; resize:none; line-height:1.45; max-height:220px; overflow-y:auto;"></textarea>
          <button type="submit" class="admin-btn primary" id="wsSend">Send</button>
        </form>
        <div id="wsStatus" style="font-size:12px; color:#a1a1a6; min-height:16px;"></div>
      </div>
    </div>
    <script>
    (function(){
      var inquiryId = ${JSON.stringify(inquiryId ? String(inquiryId) : "")};
      var storeKey = 'nrgAiWorkspace:' + (inquiryId || 'general');
      var messagesEl = document.getElementById('wsMessages');
      var form = document.getElementById('wsForm');
      var input = document.getElementById('wsInput');
      var sendBtn = document.getElementById('wsSend');
      var fileInput = document.getElementById('wsFile');
      var chipsEl = document.getElementById('wsChips');
      var statusEl = document.getElementById('wsStatus');
      var history = [];
      var pending = [];
      try { history = JSON.parse(sessionStorage.getItem(storeKey) || '[]'); } catch (e) { history = []; }
      function save() { try { sessionStorage.setItem(storeKey, JSON.stringify(history.slice(-40))); } catch (e) {} }
      function addMsg(role, text, atts) {
        var div = document.createElement('div');
        div.className = 'revision-msg ' + (role === 'user' ? 'user' : 'ai');
        div.style.whiteSpace = 'pre-wrap';
        div.style.maxWidth = '92%';
        div.textContent = text + (atts && atts.length ? String.fromCharCode(10) + '(Attached: ' + atts.map(function(a){ return a.name; }).join(', ') + ')' : '');
        messagesEl.appendChild(div);
        messagesEl.scrollTop = messagesEl.scrollHeight;
        return div;
      }
      function renderChips() {
        chipsEl.innerHTML = '';
        pending.forEach(function(a, idx) {
          var chip = document.createElement('span');
          chip.style.cssText = 'display:inline-flex; align-items:center; gap:6px; padding:4px 10px; border-radius:980px; background:rgba(79,167,184,.15); color:#4fa7b8; font-size:12px;';
          chip.textContent = a.name + (a.uploading ? ' (uploading…)' : '');
          if (!a.uploading) {
            var x = document.createElement('button'); x.type = 'button'; x.textContent = '×'; x.style.cssText = 'background:none; border:none; color:#4fa7b8; cursor:pointer; font-size:14px; line-height:1;';
            x.addEventListener('click', function(){ pending.splice(idx, 1); renderChips(); });
            chip.appendChild(x);
          }
          chipsEl.appendChild(chip);
        });
      }
      fileInput.addEventListener('change', function(){
        var files = Array.prototype.slice.call(fileInput.files || []);
        fileInput.value = '';
        files.forEach(function(f){
          var entry = { name: f.name, uploading: true };
          pending.push(entry); renderChips();
          var fd = new FormData(); fd.append('file', f); if (inquiryId) fd.append('proposal_id', inquiryId);
          fetch('/api/admin/nrg-ai/upload', { method: 'POST', body: fd }).then(function(r){ return r.json(); }).then(function(d){
            if (d && d.ok) { entry.id = d.id; entry.name = d.name; entry.uploading = false; }
            else { pending.splice(pending.indexOf(entry), 1); statusEl.textContent = (d && d.error) || 'Upload failed.'; }
            renderChips();
          }).catch(function(){ pending.splice(pending.indexOf(entry), 1); renderChips(); statusEl.textContent = 'Upload failed.'; });
        });
      });
      if (!history.length) addMsg('ai', "Hi, I'm NRG AI. Give me a task: draft or rework a proposal, analyze an attached document, research a lead, or write the next email. I can look up the catalog with prices and read any inquiry.");
      else history.forEach(function(m){ addMsg(m.role === 'user' ? 'user' : 'ai', m.content, m.attachments); });
      window.wsClear = function(){ history = []; save(); messagesEl.innerHTML = ''; pending = []; renderChips(); addMsg('ai', 'New conversation. What do you need?'); };
      input.addEventListener('keydown', function(e){
        if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (typeof form.requestSubmit === 'function') form.requestSubmit(); else form.dispatchEvent(new Event('submit', { cancelable: true })); }
      });
      input.addEventListener('input', function(){ input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 220) + 'px'; });
      form.addEventListener('submit', function(e){
        e.preventDefault();
        var text = (input.value || '').trim();
        if (pending.some(function(a){ return a.uploading; })) { statusEl.textContent = 'Still uploading a file, one moment…'; return; }
        var atts = pending.filter(function(a){ return a.id; }).map(function(a){ return { id: a.id, name: a.name }; });
        if (!text && !atts.length) return;
        var msg = { role: 'user', content: text || 'Please review the attached file(s).' };
        if (atts.length) msg.attachments = atts;
        addMsg('user', msg.content, atts);
        history.push(msg); save();
        pending = []; renderChips();
        input.value = ''; input.style.height = 'auto';
        input.disabled = true; sendBtn.disabled = true;
        statusEl.textContent = 'NRG AI is working… complex tasks can take a minute or two.';
        var typing = addMsg('ai', '…');
        fetch('/api/admin/nrg-ai/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ history: history, inquiryId: inquiryId || undefined }) })
          .then(function(r){ return r.json(); })
          .then(function(d){
            typing.remove();
            if (d && typeof d.reply === 'string' && d.reply) { addMsg('ai', d.reply); history.push({ role: 'assistant', content: d.reply }); save(); statusEl.textContent = d.toolCalls && d.toolCalls.length ? 'Used: ' + d.toolCalls.map(function(t){ return t.name; }).join(', ') : ''; }
            else { addMsg('ai', (d && d.error) || 'Something went wrong. Please try again.'); statusEl.textContent = ''; }
          })
          .catch(function(){ typing.remove(); addMsg('ai', 'Something went wrong. Please try again.'); statusEl.textContent = ''; })
          .then(function(){ input.disabled = false; sendBtn.disabled = false; input.focus(); });
      });
    })();
    </script>`;
  return getAdminChrome("NRG AI Workspace — NRGTech Admin", "nrgai", session, body);
}

async function handleAdminNrgAiWorkspacePage(request, env, session) {
  const url = new URL(request.url);
  const inq = url.searchParams.get("inquiry");
  const inquiryId = inq && /^\d+$/.test(inq) ? parseInt(inq, 10) : null;
  let label = "";
  if (inquiryId && env.DB) { try { const r = await env.DB.prepare("SELECT contact_name, business_name FROM proposals WHERE id = ?").bind(inquiryId).first(); label = r ? [r.contact_name, r.business_name].filter(Boolean).join(", ") : ""; } catch (e) {} }
  return new Response(renderAdminNrgAiWorkspacePage(session, inquiryId, label), { headers: { "content-type": "text/html; charset=UTF-8", "cache-control": "no-store" } });
}

'''
rep("async function handleAdminRegenerateProposal(request, env, id) {", new_code + "async function handleAdminRegenerateProposal(request, env, id) {")

# ---------- routes + nav ----------
rep("""    { key: "subscribers", href: "/admin/subscribers", label: "Subscribers" },""",
"""    { key: "nrgai", href: "/admin/nrg-ai", label: "NRG AI" },
    { key: "subscribers", href: "/admin/subscribers", label: "Subscribers" },""")
rep("""      if (path === "/admin/subscribers") {""",
"""      if (path === "/admin/nrg-ai" || path === "/admin/nrg-ai/") {
        return handleAdminNrgAiWorkspacePage(request, env, session);
      }
      const nrgAiFileMatch = path.match(/^\\/admin\\/nrg-ai\\/files\\/(\\d+)$/);
      if (nrgAiFileMatch) return handleNrgAiAdminFileDownload(request, env, nrgAiFileMatch[1]);
      if (path === "/api/admin/nrg-ai/upload" && request.method === "POST") return handleNrgAiAdminUpload(request, env);
      if (path === "/api/admin/nrg-ai/chat" && request.method === "POST") return handleAdminNrgAiWorkspaceChat(request, env, session);

      if (path === "/admin/subscribers") {""")

# ---------- revision chat: attachments ----------
rep("""  const rawHistory = Array.isArray(body.history) ? body.history : [];
  const safeHistory = rawHistory
    .filter(function(m) { return m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string"; })
    .map(function(m) { return { role: m.role, content: m.content.slice(0, 20000) }; })
    .slice(-40);

  let contextBlock = "";""",
"""  const safeHistory = nrgAiSanitizeHistoryWithAttachments(body.history, 20000);
  const revisionMessages = await nrgAiBuildMessagesWithAttachments(env, safeHistory);

  let contextBlock = "";""")
rep("""    const result = await callClaudeModel(env, "claude-opus-5", NRG_AI_REVISION_CHAT_PROMPT + contextBlock, safeHistory, 4000, { effort: "high" });""",
    """    const result = await callClaudeModel(env, "claude-opus-5", NRG_AI_REVISION_CHAT_PROMPT + contextBlock + "\\n\\nThe team may attach files (documents, screenshots, spreadsheets); read them fully and use their content in the revision plan, quoting wording the team wants carried into the proposal.", revisionMessages, 6000, { effort: "high" });""")

# revision modal UI: attach button + chips (both initial markup and restored footer)
rep("""<form id="revisionForm"><textarea id="revisionInput" rows="1" placeholder="What should change? (Enter to send, Shift+Enter for a new line)"></textarea>""",
"""<form id="revisionForm"><label class="admin-btn" style="cursor:pointer; padding:10px 12px; flex:none;" title="Attach files">&#128206;<input type="file" class="revisionFile" multiple style="display:none;"></label><textarea id="revisionInput" rows="1" placeholder="What should change? (Enter to send, Shift+Enter for a new line)"></textarea>""")
rep("""          <form id="revisionForm">
            <textarea id="revisionInput" rows="1" placeholder="What should change? (Enter to send, Shift+Enter for a new line)"></textarea>""",
"""          <div id="revisionChips" style="display:flex; gap:8px; flex-wrap:wrap; width:100%;"></div>
          <form id="revisionForm">
            <label class="admin-btn" style="cursor:pointer; padding:10px 12px; flex:none;" title="Attach files">&#128206;<input type="file" class="revisionFile" multiple style="display:none;"></label>
            <textarea id="revisionInput" rows="1" placeholder="What should change? (Enter to send, Shift+Enter for a new line)"></textarea>""")
rep("""  .revision-modal-footer { padding: 16px 18px; border-top: 1px solid rgba(255,255,255,.08); display: flex; gap: 10px; }""",
    """  .revision-modal-footer { padding: 16px 18px; border-top: 1px solid rgba(255,255,255,.08); display: flex; gap: 10px; flex-wrap: wrap; }""")
rep("""      function addMsg(role, text) {
        var div = document.createElement('div');
        div.className = 'revision-msg ' + (role === 'user' ? 'user' : 'ai');
        div.textContent = text;
        messagesEl.appendChild(div);
        messagesEl.scrollTop = messagesEl.scrollHeight;
      }""",
"""      var pendingFiles = [];
      function addMsg(role, text, atts) {
        var div = document.createElement('div');
        div.className = 'revision-msg ' + (role === 'user' ? 'user' : 'ai');
        div.style.whiteSpace = 'pre-wrap';
        div.textContent = text + (atts && atts.length ? String.fromCharCode(10) + '(Attached: ' + atts.map(function(a){ return a.name; }).join(', ') + ')' : '');
        messagesEl.appendChild(div);
        messagesEl.scrollTop = messagesEl.scrollHeight;
      }
      function renderRevisionChips() {
        var el = document.getElementById('revisionChips');
        if (!el) return;
        el.innerHTML = '';
        pendingFiles.forEach(function(a, idx) {
          var chip = document.createElement('span');
          chip.style.cssText = 'display:inline-flex; align-items:center; gap:6px; padding:4px 10px; border-radius:980px; background:rgba(79,167,184,.15); color:#4fa7b8; font-size:12px;';
          chip.textContent = a.name + (a.uploading ? ' (uploading…)' : '');
          if (!a.uploading) { var x = document.createElement('button'); x.type = 'button'; x.textContent = '×'; x.style.cssText = 'background:none; border:none; color:#4fa7b8; cursor:pointer; font-size:14px; line-height:1;'; x.addEventListener('click', function(){ pendingFiles.splice(idx, 1); renderRevisionChips(); }); chip.appendChild(x); }
          el.appendChild(chip);
        });
      }
      function wireFileInput() {
        var fi = document.querySelector('.revisionFile');
        if (!fi || fi.getAttribute('data-wired')) return;
        fi.setAttribute('data-wired', '1');
        fi.addEventListener('change', function(){
          var files = Array.prototype.slice.call(fi.files || []); fi.value = '';
          files.forEach(function(f){
            var entry = { name: f.name, uploading: true }; pendingFiles.push(entry); renderRevisionChips();
            var fd = new FormData(); fd.append('file', f); fd.append('proposal_id', proposalId);
            fetch('/api/admin/nrg-ai/upload', { method: 'POST', body: fd }).then(function(r){ return r.json(); }).then(function(d){
              if (d && d.ok) { entry.id = d.id; entry.name = d.name; entry.uploading = false; } else { pendingFiles.splice(pendingFiles.indexOf(entry), 1); alert((d && d.error) || 'Upload failed.'); }
              renderRevisionChips();
            }).catch(function(){ pendingFiles.splice(pendingFiles.indexOf(entry), 1); renderRevisionChips(); alert('Upload failed.'); });
          });
        });
      }""")
rep("""        f.addEventListener('submit', function(e){
          e.preventDefault();
          var text = (i.value || '').trim();
          if (!text) return;
          addMsg('user', text);
          history.push({ role: 'user', content: text });
          i.value = '';
          i.style.height = 'auto';
          sendToServer();
        });""",
"""        wireFileInput();
        f.addEventListener('submit', function(e){
          e.preventDefault();
          var text = (i.value || '').trim();
          if (pendingFiles.some(function(a){ return a.uploading; })) { alert('Still uploading a file, one moment…'); return; }
          var atts = pendingFiles.filter(function(a){ return a.id; }).map(function(a){ return { id: a.id, name: a.name }; });
          if (!text && !atts.length) return;
          var msg = { role: 'user', content: text || 'Please review the attached file(s).' };
          if (atts.length) msg.attachments = atts;
          addMsg('user', msg.content, atts);
          history.push(msg);
          pendingFiles = []; renderRevisionChips();
          i.value = '';
          i.style.height = 'auto';
          sendToServer();
        });""")
# restored footer needs chips container too
rep("""      function restoreInputFooter() {
        footer.innerHTML = '<form id="revisionForm">""",
"""      function restoreInputFooter() {
        footer.innerHTML = '<div id="revisionChips" style="display:flex; gap:8px; flex-wrap:wrap; width:100%;"></div><form id="revisionForm">""")
# link from inquiry page to workspace
rep("""            <a href="/admin/proposals/${id}/document" target="_blank" class="admin-btn primary">View / Download PDF →</a>""",
"""            <a href="/admin/proposals/${id}/document" target="_blank" class="admin-btn primary">View / Download PDF →</a>
            <a href="/admin/nrg-ai?inquiry=${id}" class="admin-btn">Open in NRG AI Workspace</a>""")

open(W, "w", encoding="utf-8").write(src)
print("slice 3 applied")
