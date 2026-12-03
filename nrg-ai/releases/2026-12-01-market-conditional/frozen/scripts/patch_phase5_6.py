#!/usr/bin/env python3
"""Phase 5/6 (part): admin proposal-quality rating + site-wide 'Ask NRG AI' launcher with page context."""
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = os.path.join(ROOT, "src", "worker.js")
src = open(W, encoding="utf-8").read()
MARK = "/* NRG_AI_PHASE56 */"
if MARK in src: print("phase 5/6 already applied"); sys.exit(0)
def rep(old, new, count=1):
    global src
    n = src.count(old)
    if n != count: raise SystemExit("anchor count %d != %d for: %s" % (n, count, old[:100]))
    src = src.replace(old, new)

# --- ratings table -------------------------------------------------------------
rep("""  try { await env.DB.prepare("ALTER TABLE proposals ADD COLUMN open_questions TEXT").run(); } catch (e) {}""",
"""  try { await env.DB.prepare("CREATE TABLE IF NOT EXISTS nrg_ai_ratings (id INTEGER PRIMARY KEY AUTOINCREMENT, proposal_id INTEGER NOT NULL, rating INTEGER NOT NULL, note TEXT, created_at TEXT NOT NULL)").run(); } catch (e) {}
  try { await env.DB.prepare("ALTER TABLE proposals ADD COLUMN open_questions TEXT").run(); } catch (e) {}""")

# --- rating handler ----------------------------------------------------------------
rep("async function handleAdminAddNote(request, env, id) {",
MARK + """
async function handleAdminRateProposal(request, env, id) {
  let formData;
  try { formData = await request.formData(); } catch (e) { return Response.redirect("/admin/proposals/" + id, 303); }
  const rating = parseInt((formData.get("rating") || "0").toString(), 10);
  const note = (formData.get("note") || "").toString().trim().slice(0, 1000);
  if (rating >= 1 && rating <= 5 && env.DB) {
    try {
      await ensureNrgAiTables(env);
      await env.DB.prepare("INSERT INTO nrg_ai_ratings (proposal_id, rating, note, created_at) VALUES (?,?,?,?)")
        .bind(id, rating, note || null, new Date().toISOString()).run();
    } catch (e) {}
  }
  return new Response(null, { status: 303, headers: { "Location": "/admin/proposals/" + id + "#quality" } });
}

async function handleAdminAddNote(request, env, id) {""")
rep("""        const noteMatch = path.match(/^\\/api\\/admin\\/proposals\\/(\\d+)\\/notes$/);
        if (noteMatch) return handleAdminAddNote(request, env, noteMatch[1]);""",
"""        const noteMatch = path.match(/^\\/api\\/admin\\/proposals\\/(\\d+)\\/notes$/);
        if (noteMatch) return handleAdminAddNote(request, env, noteMatch[1]);

        const ratingMatch = path.match(/^\\/api\\/admin\\/proposals\\/(\\d+)\\/rating$/);
        if (ratingMatch) return handleAdminRateProposal(request, env, ratingMatch[1]);""")

# --- detail: load latest rating + render control --------------------------------------
rep("""  try {
    const vr = await env.DB.prepare("SELECT id, version_number, revision_notes, created_at FROM proposal_versions WHERE proposal_id = ? ORDER BY version_number DESC").bind(id).all();
    versions = (vr && vr.results) || [];
  } catch (e) {}
""",
"""  try {
    const vr = await env.DB.prepare("SELECT id, version_number, revision_notes, created_at FROM proposal_versions WHERE proposal_id = ? ORDER BY version_number DESC").bind(id).all();
    versions = (vr && vr.results) || [];
  } catch (e) {}
  let lastRating = null;
  try {
    await ensureNrgAiTables(env);
    lastRating = await env.DB.prepare("SELECT rating, note, created_at FROM nrg_ai_ratings WHERE proposal_id = ? ORDER BY id DESC LIMIT 1").bind(id).first();
  } catch (e) {}
""")
rep("""          ${Array.isArray(proposalJson.open_questions) && proposalJson.open_questions.length ? `<div style="margin-top:14px; padding:12px 14px; border:1px solid rgba(255,184,0,.45); border-radius:10px; background:rgba(255,184,0,.06);">""",
"""          <div id="quality" style="margin-top:14px; padding:12px 14px; border:1px solid rgba(255,255,255,.12); border-radius:10px;">
            <b style="font-size:13px;">Rate this assessment</b> <span style="font-size:12px; color:#a1a1a6;">(1 = useless, 5 = ready to quote from; helps tune NRG AI)</span>
            ${lastRating ? `<div style="font-size:12.5px; color:#4fa7b8; margin-top:6px;">Last rating: ${escapeHtml(String(lastRating.rating))}/5${lastRating.note ? " — " + escapeHtml(lastRating.note) : ""} <span style="color:#a1a1a6;">(${escapeHtml(String(lastRating.created_at).slice(0, 10))})</span></div>` : ""}
            <form method="POST" action="/api/admin/proposals/${id}/rating" style="display:flex; gap:8px; flex-wrap:wrap; align-items:center; margin-top:10px;">
              <div class="admin-field" style="margin:0;"><select name="rating" style="width:auto;"><option value="5">5</option><option value="4">4</option><option value="3" selected>3</option><option value="2">2</option><option value="1">1</option></select></div>
              <div class="admin-field" style="flex:1; min-width:200px; margin:0;"><input type="text" name="note" placeholder="What was wrong or missing? (optional)"></div>
              <button type="submit" class="admin-btn">Save rating</button>
            </form>
          </div>
          ${Array.isArray(proposalJson.open_questions) && proposalJson.open_questions.length ? `<div style="margin-top:14px; padding:12px 14px; border:1px solid rgba(255,184,0,.45); border-radius:10px; background:rgba(255,184,0,.06);">""")

# --- site-wide launcher ----------------------------------------------------------------
rep("""${bodyContent}
${FOOTER_HTML}
${HEADER_SCRIPT}
</body>
</html>`;""",
"""${bodyContent}
${FOOTER_HTML}
${HEADER_SCRIPT}
${String(title).indexOf("NRG AI") === 0 ? "" : NRG_AI_LAUNCHER_HTML}
</body>
</html>`;""")
rep("function getSharedChrome(title, description, bodyContent) {",
"""const NRG_AI_LAUNCHER_HTML = `<a id="nrgAiLauncher" href="/nrg-ai" aria-label="Ask NRG AI" style="position:fixed; right:18px; bottom:18px; z-index:9000; display:inline-flex; align-items:center; gap:8px; padding:12px 18px; border-radius:980px; background:#4fa7b8; color:#06181b; font-weight:700; font-size:14px; text-decoration:none; box-shadow:0 8px 24px rgba(0,0,0,.28); font-family:inherit;"><span style="display:inline-block; width:8px; height:8px; border-radius:50%; background:#06181b; opacity:.8;"></span>Ask NRG AI</a>
<script>(function(){var a=document.getElementById('nrgAiLauncher');if(!a)return;var p=window.location.pathname||'/';a.href='/nrg-ai?from='+encodeURIComponent(p);})();</script>`;

function getSharedChrome(title, description, bodyContent) {""")

# --- page context: ?from= -> frontend -> chat seed ----------------------------------------
rep("""  const aiEnabled = !!(env && env.ANTHROPIC_API_KEY);

  const mainContent = aiEnabled ? renderNrgAiChatContent(q, qSafe, segment, tier, customServiceIds, (env && env.CALENDLY_EVENT_URL) || "") : renderNrgAiFallbackContent(qSafe);""",
"""  const aiEnabled = !!(env && env.ANTHROPIC_API_KEY);
  const fromRaw = (url.searchParams.get("from") || "").trim();
  const fromPage = /^\\/[A-Za-z0-9\\-\\/]{0,80}$/.test(fromRaw) ? fromRaw : "";

  const mainContent = aiEnabled ? renderNrgAiChatContent(q, qSafe, segment, tier, customServiceIds, (env && env.CALENDLY_EVENT_URL) || "", fromPage) : renderNrgAiFallbackContent(qSafe);""")
rep("function renderNrgAiChatContent(q, qSafe, segment, tier, customServiceIds, bookingUrl) {",
    "function renderNrgAiChatContent(q, qSafe, segment, tier, customServiceIds, bookingUrl, fromPage) {\n  const fromPageJson = JSON.stringify(fromPage || \"\").replace(/</g, \"\\u003c\");")
rep("""  var initialCustomServices = ${customServicesJson};""",
"""  var initialCustomServices = ${customServicesJson};
  var initialFromPage = ${fromPageJson};""")
rep("body: JSON.stringify({ history: history, sessionId: sessionId, notes: toolNotes, openQuestions: openQuestions, segment: history.length ? undefined : initialSegment,",
    "body: JSON.stringify({ history: history, sessionId: sessionId, notes: toolNotes, openQuestions: openQuestions, fromPage: history.length ? undefined : initialFromPage, segment: history.length ? undefined : initialSegment,")
rep("""  const messages = safeHistory.length ? safeHistory : [
    { role: "user", content: seedMessage }
  ];""",
"""  const fromPageRaw = typeof body.fromPage === "string" ? body.fromPage : "";
  const fromPageLabel = { "/": "home page", "/platform": "Platform page", "/solutions": "Solutions page", "/solutions/solo-agents": "Solutions for solo agents page", "/solutions/growing-teams": "Solutions for growing teams page", "/solutions/brokerages": "Solutions for brokerages page", "/packages": "Packages page", "/case-studies": "Case Studies page", "/about": "About page", "/contact": "Contact page" }[fromPageRaw.replace(/\\/$/, "") || "/"] || (fromPageRaw.indexOf("/blog") === 0 ? "a blog post" : null);
  if (!safeHistory.length && fromPageLabel && !selectedTier && !rawCustomIds.length && !segment) {
    seedMessage = "(The visitor clicked \\"Ask NRG AI\\" from the " + fromPageLabel + " of nrgtech.ca. Greet them warmly in one short sentence, and if that page suggests a topic (for example Solutions for brokerages), you may acknowledge it lightly, then ask your first question.)";
  }
  const messages = safeHistory.length ? safeHistory : [
    { role: "user", content: seedMessage }
  ];""")

open(W, "w", encoding="utf-8").write(src)
print("phase 5/6 patch applied")
