#!/usr/bin/env python3
"""Adds the trade-show prize draw to nrgtech-site: public /draw entry page + /api/draw/enter,
   admin Draw tab (entries, CSV, run the draw, NRG AI-drafted winner email, send),
   and prize-code redemption inside NRG AI.  Idempotent: re-running is a no-op.
   Usage: python3 scripts/patch_show_draw.py [path/to/worker.js]"""
import os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "..", "src", "worker.js")
SRC = os.path.abspath(SRC)
s = open(SRC, encoding="utf-8").read()
orig_len = len(s)

if "PRIZE_DRAW_TABLES_READY" in s:
    print("patch_show_draw: already applied, nothing to do")
    raise SystemExit(0)

# ----------------------------------------------------------------- 1. the feature block
BLOCK = r'''
/* ============================ Trade-show prize draw ============================
   Public entry form at /draw (QR code on the show flyer), entries in draw_entries,
   the draw itself + the winner's email draft in the admin panel, and a one-time
   prize code the winner redeems inside NRG AI. */

const DRAW_PACKAGE_NAME = "Agent Essentials";
const DRAW_EVENT_NAME = "Ottawa Real Estate Show";
const DRAW_EVENT_DATE = "October 22, 2026";
const DRAW_CLOSES_AT = "2026-10-23T03:59:00Z"; /* 11:59pm Ottawa time on show day */
const DRAW_DRAWN_ON = "October 23, 2026";
const DRAW_INCLUDES = [
  ["Custom website, designed and built", "Your brand, your pages, fast on every phone."],
  ["IDX / MLS&reg; listing search", "Live listings running on your own site."],
  ["CASL-compliant lead forms", "Consent captured properly, right at the source."],
  ["CRM set up and configured", "Built around how you actually work."],
  ["Automated email + SMS follow-up", "Nurture sequences, so no lead goes cold."],
  ["Managed hosting &amp; monitoring", "Security patching and health checks included."],
  ["Content &amp; data updates", "Two hours of changes every month."],
  ["Technical support", "A real team to email when something matters."]
];
const DRAW_MARKETING_CONSENT_TEXT = "Send me occasional emails from NRGTech about real estate marketing and technology. (optional)";

let PRIZE_DRAW_TABLES_READY = false;

async function ensurePrizeDrawTables(env) {
  if (PRIZE_DRAW_TABLES_READY) return;
  const statements = [
    "CREATE TABLE IF NOT EXISTS draw_entries (id INTEGER PRIMARY KEY AUTOINCREMENT, created_at TEXT NOT NULL, updated_at TEXT, name TEXT, email TEXT NOT NULL, brokerage TEXT, phone TEXT, note TEXT, marketing_consent INTEGER NOT NULL DEFAULT 0, consent_text TEXT, source TEXT, user_agent TEXT, status TEXT NOT NULL DEFAULT 'entered', prize_code TEXT, code_redeemed_at TEXT, redeemed_proposal_id INTEGER)",
    "CREATE UNIQUE INDEX IF NOT EXISTS idx_draw_entries_email ON draw_entries(email)",
    "CREATE TABLE IF NOT EXISTS draw_results (id INTEGER PRIMARY KEY AUTOINCREMENT, drawn_at TEXT NOT NULL, drawn_by TEXT, entry_count INTEGER, winner_entry_id INTEGER, runner_up_ids TEXT, prize_code TEXT, is_redraw INTEGER NOT NULL DEFAULT 0)",
    "CREATE TABLE IF NOT EXISTS draw_winner_emails (id INTEGER PRIMARY KEY AUTOINCREMENT, result_id INTEGER, entry_id INTEGER, subject TEXT, body_text TEXT, created_at TEXT NOT NULL, sent_at TEXT, sent_to TEXT)"
  ];
  for (const sql of statements) {
    try { await env.DB.prepare(sql).run(); } catch (e) {}
  }
  PRIZE_DRAW_TABLES_READY = true;
}

function drawEntriesClosed() {
  const closes = Date.parse(DRAW_CLOSES_AT);
  return isFinite(closes) ? Date.now() > closes : false;
}

function generatePrizeCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; /* no I/O/0/1 — these get read off a screen */
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  let out = "";
  for (let i = 0; i < bytes.length; i++) out += alphabet[bytes[i] % alphabet.length];
  return "NRG-SHOW-" + out;
}

function drawPickIndex(count) {
  if (count <= 0) return -1;
  const bytes = crypto.getRandomValues(new Uint32Array(1));
  return bytes[0] % count;
}

async function getLatestDrawResult(env) {
  try {
    return await env.DB.prepare("SELECT * FROM draw_results ORDER BY id DESC LIMIT 1").first();
  } catch (e) { return null; }
}

async function validatePrizeCode(env, code) {
  if (!code || !env || !env.DB) return null;
  try {
    await ensurePrizeDrawTables(env);
    return await env.DB.prepare("SELECT id, name, email, prize_code, code_redeemed_at FROM draw_entries WHERE prize_code = ? AND status = 'winner'").bind(code).first();
  } catch (e) { return null; }
}

async function redeemPrizeCode(env, code, proposalId) {
  if (!code || !env || !env.DB) return;
  try {
    const entry = await validatePrizeCode(env, code);
    if (!entry || entry.code_redeemed_at) return;
    await env.DB.prepare("UPDATE draw_entries SET code_redeemed_at = ?, redeemed_proposal_id = ? WHERE id = ?")
      .bind(new Date().toISOString(), proposalId || null, entry.id).run();
  } catch (e) {}
}

/* ---------- public entry page ---------- */

async function renderDrawPage(request, env) {
  const url = new URL(request.url);
  const fromRaw = (url.searchParams.get("from") || "").trim();
  const source = /^[A-Za-z0-9\-\/]{0,60}$/.test(fromRaw) && fromRaw ? fromRaw : "show-flyer";
  let closed = drawEntriesClosed();
  let result = null;
  if (env && env.DB) {
    try { await ensurePrizeDrawTables(env); result = await getLatestDrawResult(env); } catch (e) {}
  }
  if (result) closed = true;

  const includesHtml = DRAW_INCLUDES.map(function(item, i) {
    return `<li><span class="draw-n">${i + 1}</span><div><b>${item[0]}</b><i>${item[1]}</i></div></li>`;
  }).join("");

  const formHtml = closed
    ? `<div class="draw-closed">
        <h2>Entries are closed</h2>
        <p>${result ? "The draw has been made and the winner has been emailed. Thank you to everyone who entered." : "Entries for this draw closed when the " + escapeHtml(DRAW_EVENT_NAME) + " closed on " + escapeHtml(DRAW_EVENT_DATE) + "."}</p>
        <p>You can still get a plan built around your business — the NRG AI assessment is free and takes about two minutes.</p>
        <a href="/nrg-ai?from=/draw" class="btn btn-primary">Start the free assessment →</a>
      </div>`
    : `<form id="drawForm" class="draw-form" novalidate>
        <div class="draw-field">
          <label for="drawName">Your name <span class="req">(required)</span></label>
          <input type="text" id="drawName" name="name" autocomplete="name" maxlength="120" required>
        </div>
        <div class="draw-field">
          <label for="drawEmail">Email <span class="req">(required)</span></label>
          <input type="email" id="drawEmail" name="email" autocomplete="email" maxlength="160" required>
          <small>We need this to tell you if you win.</small>
        </div>
        <div class="draw-field">
          <label for="drawBrokerage">Brokerage <span class="opt">(optional)</span></label>
          <input type="text" id="drawBrokerage" name="brokerage" autocomplete="organization" maxlength="140">
        </div>
        <div class="draw-field">
          <label for="drawPhone">Phone <span class="opt">(optional)</span></label>
          <input type="tel" id="drawPhone" name="phone" autocomplete="tel" maxlength="40">
        </div>
        <div class="draw-field">
          <label for="drawNote">What would you want your website to do for you? <span class="opt">(optional)</span></label>
          <textarea id="drawNote" name="note" rows="3" maxlength="500"></textarea>
        </div>
        <label class="draw-consent"><input type="checkbox" id="drawMarketing"> <span>${DRAW_MARKETING_CONSENT_TEXT}</span></label>
        <div class="draw-hp"><label>Leave this empty<input type="text" id="drawCompanyUrl" tabindex="-1" autocomplete="off"></label></div>
        <button type="submit" id="drawSubmit" class="btn btn-primary draw-submit">Enter the draw →</button>
        <div id="drawMsg" class="draw-msg"></div>
        <p class="draw-terms">Entering adds your email to this draw only. We'll email you if you win, and you can unsubscribe
          from anything else at any time. One entry per person. Open to ${escapeHtml(DRAW_EVENT_NAME)} attendees, 19+.
          Entries close at the end of the show on ${escapeHtml(DRAW_EVENT_DATE)}; the winner is drawn on ${escapeHtml(DRAW_DRAWN_ON)}.
          See our <a href="/privacy">privacy policy</a>.</p>
      </form>`;

  const mainContent = `<section class="page-header">
  <div class="hero-aurora"></div>
  <div class="wrap page-header-inner">
    <div class="eyebrow page-header-eyebrow">${escapeHtml(DRAW_EVENT_NAME)} &middot; Booth 26</div>
    <h1>Win your whole online presence.</h1>
    <p class="lede">One winner takes the complete ${escapeHtml(DRAW_PACKAGE_NAME)} package from NRGTech — built, launched and looked after, free.</p>
  </div>
</section>

<section class="tight">
  <div class="wrap draw-layout">
    <div class="draw-col-form">
      <h2 class="draw-h2">${closed ? "This draw has closed" : "Enter the draw"}</h2>
      ${formHtml}
    </div>
    <div class="draw-col-prize">
      <div class="draw-prize-card">
        <div class="draw-prize-eyebrow">What the winner gets</div>
        <h3>${escapeHtml(DRAW_PACKAGE_NAME)}</h3>
        <ul class="draw-includes">${includesHtml}</ul>
        <p class="draw-prize-note">The full build and setup, plus your first three months of hosting, monitoring,
          updates and support. After that they continue at our standard monthly rate and you can stop any time.
          Third-party costs (MLS&reg; board feed, domain, CRM platform) are billed at cost with no markup.</p>
      </div>
    </div>
  </div>
</section>

<style>
.draw-layout{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,.95fr);gap:40px;align-items:start}
.draw-h2{font-size:26px;letter-spacing:-.02em;margin:0 0 18px}
.draw-form{display:flex;flex-direction:column;gap:16px}
.draw-field{display:flex;flex-direction:column;gap:7px}
.draw-field label{font-size:14px;font-weight:600;color:var(--text)}
.draw-field .req{color:var(--accent);font-weight:600}
.draw-field .opt{color:var(--text-muted);font-weight:500}
.draw-field input,.draw-field textarea{width:100%;background:var(--bg-raised);border:1px solid var(--border-strong);
 border-radius:var(--radius-md);padding:13px 15px;color:var(--text);font-family:inherit;font-size:16px}
.draw-field input:focus,.draw-field textarea:focus{outline:none;border-color:var(--accent)}
.draw-field small{color:var(--text-muted);font-size:13px}
.draw-field textarea{resize:vertical;min-height:84px}
.draw-consent{display:flex;gap:11px;align-items:flex-start;font-size:14px;color:var(--text-secondary);line-height:1.45;cursor:pointer}
.draw-consent input{margin-top:3px;flex:none;width:17px;height:17px;accent-color:var(--accent)}
.draw-hp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}
.draw-submit{align-self:flex-start;margin-top:4px}
.draw-msg{font-size:14.5px;line-height:1.5;display:none}
.draw-msg.error{display:block;color:#ff8f8f}
.draw-msg.success{display:block;color:var(--text);background:var(--accent-soft);border:1px solid var(--border-strong);
 border-radius:var(--radius-md);padding:16px 18px}
.draw-msg.success b{display:block;font-size:17px;margin-bottom:6px}
.draw-terms{font-size:12.5px;line-height:1.55;color:var(--text-muted);margin:0}
.draw-terms a{color:var(--text-secondary)}
.draw-closed{background:var(--surface);border:1px solid var(--border-strong);border-radius:var(--radius-lg);padding:28px}
.draw-closed h2{font-size:22px;margin:0 0 10px}
.draw-closed p{color:var(--text-secondary);line-height:1.6;margin:0 0 14px}
.draw-prize-card{background:var(--surface);border:1px solid var(--border-strong);border-radius:var(--radius-lg);padding:30px}
.draw-prize-eyebrow{font-family:var(--font-mono);font-size:12px;font-weight:600;letter-spacing:.18em;
 text-transform:uppercase;color:var(--accent)}
.draw-prize-card h3{font-size:27px;letter-spacing:-.025em;margin:10px 0 20px}
.draw-includes{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:14px}
.draw-includes li{display:flex;gap:13px;align-items:flex-start}
.draw-n{flex:none;width:25px;height:25px;border-radius:50%;background:var(--accent-soft);border:1px solid var(--border-strong);
 color:var(--accent);font-family:var(--font-mono);font-size:11.5px;font-weight:600;display:flex;align-items:center;justify-content:center}
.draw-includes b{display:block;font-size:15px;font-weight:700;letter-spacing:-.01em}
.draw-includes i{display:block;font-style:normal;font-size:13.5px;color:var(--text-muted);line-height:1.4;margin-top:2px}
.draw-prize-note{font-size:12.5px;line-height:1.6;color:var(--text-muted);margin:22px 0 0;padding-top:18px;border-top:1px solid var(--border)}
@media (max-width:900px){.draw-layout{grid-template-columns:1fr;gap:34px}
 .draw-col-prize{order:-1}.draw-prize-card{padding:24px}.draw-prize-card h3{font-size:23px}}
</style>

<script>
(function(){
  var form = document.getElementById('drawForm');
  if (!form) return;
  var btn = document.getElementById('drawSubmit');
  var msg = document.getElementById('drawMsg');
  form.addEventListener('submit', function(e){
    e.preventDefault();
    var name = (document.getElementById('drawName').value || '').trim();
    var email = (document.getElementById('drawEmail').value || '').trim();
    msg.className = 'draw-msg';
    msg.textContent = '';
    if (!name) { msg.className = 'draw-msg error'; msg.textContent = 'Please add your name.'; return; }
    if (!email || email.indexOf('@') < 1 || email.indexOf('.') < 0) {
      msg.className = 'draw-msg error'; msg.textContent = 'Please enter a valid email address.'; return;
    }
    btn.disabled = true;
    btn.textContent = 'Entering…';
    fetch('/api/draw/enter', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: name,
        email: email,
        brokerage: (document.getElementById('drawBrokerage').value || '').trim(),
        phone: (document.getElementById('drawPhone').value || '').trim(),
        note: (document.getElementById('drawNote').value || '').trim(),
        marketingConsent: !!document.getElementById('drawMarketing').checked,
        companyUrl: (document.getElementById('drawCompanyUrl').value || ''),
        source: SOURCE_TAG
      })
    }).then(function(res){ return res.json().then(function(data){ return { ok: res.ok, data: data }; }); })
      .then(function(result){
        btn.disabled = false;
        btn.textContent = 'Enter the draw →';
        if (result.ok) {
          form.querySelectorAll('.draw-field, .draw-consent, .draw-submit').forEach(function(el){ el.style.display = 'none'; });
          msg.className = 'draw-msg success';
          msg.innerHTML = '<b>' + (result.data.updated ? "You're already in — we updated your details." : "You're in the draw.") +
            '</b>We draw the winner on ' + DRAWN_ON + ' and email them within two business days. ' +
            'Want a plan for your business either way? <a href="/nrg-ai?from=/draw">Start the free 2-minute assessment →</a>';
        } else {
          msg.className = 'draw-msg error';
          msg.textContent = (result.data && result.data.error) || 'Something went wrong. Please try again.';
        }
      })
      .catch(function(){
        btn.disabled = false;
        btn.textContent = 'Enter the draw →';
        msg.className = 'draw-msg error';
        msg.textContent = 'Something went wrong. Please try again.';
      });
  });
})();
</script>`;

  const withVars = mainContent
    .replace("SOURCE_TAG", JSON.stringify(source).replace(/</g, "<"))
    .replace("DRAWN_ON", JSON.stringify(DRAW_DRAWN_ON).replace(/</g, "<"));

  return getSharedChrome(
    "Win a Website — " + DRAW_EVENT_NAME + " Draw — NRGTech",
    "Enter NRGTech's " + DRAW_EVENT_NAME + " draw for a complete " + DRAW_PACKAGE_NAME + " website package.",
    withVars
  );
}

async function handleDrawEnter(request, env) {
  let body;
  try { body = await request.json(); } catch (e) {
    return new Response(JSON.stringify({ error: "Invalid request." }), { status: 400, headers: { "content-type": "application/json" } });
  }

  /* honeypot: a real person never fills this in */
  if ((body.companyUrl || "").toString().trim()) {
    return new Response(JSON.stringify({ ok: true, updated: false }), { headers: { "content-type": "application/json" } });
  }

  const name = (body.name || "").toString().trim().slice(0, 120);
  const email = (body.email || "").toString().trim().toLowerCase().slice(0, 160);
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!name) {
    return new Response(JSON.stringify({ error: "Please add your name." }), { status: 400, headers: { "content-type": "application/json" } });
  }
  if (!email || !emailPattern.test(email)) {
    return new Response(JSON.stringify({ error: "Enter a valid email address." }), { status: 400, headers: { "content-type": "application/json" } });
  }
  if (!env.DB) {
    return new Response(JSON.stringify({ error: "Entries aren't available right now." }), { status: 503, headers: { "content-type": "application/json" } });
  }
  if (drawEntriesClosed()) {
    return new Response(JSON.stringify({ error: "Entries for this draw are closed." }), { status: 403, headers: { "content-type": "application/json" } });
  }

  const brokerage = (body.brokerage || "").toString().trim().slice(0, 140) || null;
  const phone = (body.phone || "").toString().trim().slice(0, 40) || null;
  const note = (body.note || "").toString().trim().slice(0, 500) || null;
  const marketingConsent = !!body.marketingConsent;
  const source = (body.source || "").toString().trim().slice(0, 60) || "show-flyer";
  const userAgent = (request.headers.get("user-agent") || "").slice(0, 200);
  const now = new Date().toISOString();

  try {
    await ensurePrizeDrawTables(env);
    const existing = await env.DB.prepare("SELECT id FROM draw_entries WHERE email = ?").bind(email).first();
    if (existing) {
      await env.DB.prepare("UPDATE draw_entries SET updated_at = ?, name = ?, brokerage = COALESCE(?, brokerage), phone = COALESCE(?, phone), note = COALESCE(?, note), marketing_consent = ? WHERE id = ?")
        .bind(now, name, brokerage, phone, note, marketingConsent ? 1 : 0, existing.id).run();
    } else {
      await env.DB.prepare("INSERT INTO draw_entries (created_at, updated_at, name, email, brokerage, phone, note, marketing_consent, consent_text, source, user_agent, status) VALUES (?,?,?,?,?,?,?,?,?,?,?,'entered')")
        .bind(now, now, name, email, brokerage, phone, note, marketingConsent ? 1 : 0,
          marketingConsent ? DRAW_MARKETING_CONSENT_TEXT : null, source, userAgent).run();
    }

    if (marketingConsent) {
      try {
        await env.DB.prepare("INSERT INTO subscribers (email, name, source, status, created_at) VALUES (?,?,?,?,?) ON CONFLICT(email) DO NOTHING")
          .bind(email, name, DRAW_EVENT_NAME + " draw (marketing opt-in)", "active", now).run();
      } catch (e) {}
    }

    return new Response(JSON.stringify({ ok: true, updated: !!existing }), { headers: { "content-type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: "Something went wrong. Please try again." }), { status: 500, headers: { "content-type": "application/json" } });
  }
}

/* ---------- admin ---------- */

function drawEntryStatusLabel(status) {
  if (status === "winner") return "Winner";
  if (status === "runner_up") return "Runner-up";
  return "Entered";
}

async function handleAdminDraw(request, env, session) {
  await ensurePrizeDrawTables(env);
  let entries = [], result = null, winner = null, runnerUps = [], draft = null;
  try {
    entries = (await env.DB.prepare("SELECT * FROM draw_entries ORDER BY id DESC").all()).results || [];
    result = await getLatestDrawResult(env);
    if (result) {
      if (result.winner_entry_id) {
        winner = await env.DB.prepare("SELECT * FROM draw_entries WHERE id = ?").bind(result.winner_entry_id).first();
      }
      const runnerIds = (result.runner_up_ids || "").split(",").filter(function(x) { return x; });
      for (const rid of runnerIds) {
        const r = await env.DB.prepare("SELECT * FROM draw_entries WHERE id = ?").bind(rid).first();
        if (r) runnerUps.push(r);
      }
      draft = await env.DB.prepare("SELECT * FROM draw_winner_emails WHERE result_id = ? ORDER BY id DESC LIMIT 1").bind(result.id).first();
    }
  } catch (e) {}

  const closed = drawEntriesClosed();
  const total = entries.length;
  const optIns = entries.filter(function(e) { return e.marketing_consent; }).length;

  const rows = entries.length ? entries.map(function(e) {
    return `<tr>
      <td>${escapeHtml(new Date(e.created_at).toLocaleString("en-CA", { dateStyle: "medium", timeStyle: "short" }))}</td>
      <td>${escapeHtml(e.name || "")}</td>
      <td>${escapeHtml(e.email || "")}</td>
      <td>${escapeHtml(e.brokerage || "—")}</td>
      <td>${escapeHtml(e.phone || "—")}</td>
      <td><span class="admin-badge draw-${escapeHtml(e.status || "entered")}">${escapeHtml(drawEntryStatusLabel(e.status))}</span></td>
    </tr>`;
  }).join("") : `<tr><td colspan="6"><div class="admin-empty">No entries yet. They'll appear here as people scan the flyer.</div></td></tr>`;

  const winnerPanel = result ? `<div class="admin-card">
      <h2 style="margin:0 0 4px;font-size:18px;">Winner</h2>
      <p class="admin-note">Drawn ${escapeHtml(new Date(result.drawn_at).toLocaleString("en-CA", { dateStyle: "medium", timeStyle: "short" }))} by ${escapeHtml(result.drawn_by || "admin")} from ${result.entry_count} entries.${result.is_redraw ? " (Re-draw.)" : ""}</p>
      <div class="draw-winner-box">
        <div><span>Name</span><b>${escapeHtml(winner ? (winner.name || "") : "—")}</b></div>
        <div><span>Email</span><b>${escapeHtml(winner ? (winner.email || "") : "—")}</b></div>
        <div><span>Brokerage</span><b>${escapeHtml(winner && winner.brokerage ? winner.brokerage : "—")}</b></div>
        <div><span>Prize code</span><b class="draw-code">${escapeHtml(result.prize_code || "—")}</b></div>
        <div><span>Code used</span><b>${winner && winner.code_redeemed_at ? escapeHtml(new Date(winner.code_redeemed_at).toLocaleString("en-CA", { dateStyle: "medium", timeStyle: "short" })) : "Not yet"}</b></div>
      </div>
      ${runnerUps.length ? `<p class="admin-note" style="margin-top:14px;">Runner-ups, in order, if the winner doesn't reply: ${runnerUps.map(function(r) { return escapeHtml((r.name || r.email) + " (" + r.email + ")"); }).join(", ")}</p>` : ""}
    </div>

    <div class="admin-card">
      <h2 style="margin:0 0 4px;font-size:18px;">Winner's email</h2>
      <p class="admin-note">NRG AI writes the draft. Read it, edit anything, then send — nothing goes out until you press Send.</p>
      <div class="admin-field" style="margin-top:14px;">
        <label for="drawSubject">Subject</label>
        <input type="text" id="drawSubject" value="${escapeHtml(draft ? (draft.subject || "") : "")}" placeholder="Drafted by NRG AI">
      </div>
      <div class="admin-field">
        <label for="drawBody">Message</label>
        <textarea id="drawBody" rows="16" placeholder="Click &quot;Draft with NRG AI&quot; to write this for you.">${escapeHtml(draft ? (draft.body_text || "") : "")}</textarea>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
        <button class="admin-btn" id="drawDraftBtn">Draft with NRG AI</button>
        <button class="admin-btn primary" id="drawSendBtn">Send to the winner</button>
        ${draft && draft.sent_at ? `<span class="admin-badge draw-winner">Sent ${escapeHtml(new Date(draft.sent_at).toLocaleString("en-CA", { dateStyle: "medium", timeStyle: "short" }))}</span>` : ""}
      </div>
      <div id="drawEmailMsg" class="admin-note" style="margin-top:12px;"></div>
    </div>` : "";

  const body = `<div class="admin-header">
    <h1>${escapeHtml(DRAW_EVENT_NAME)} draw</h1>
    <p>${escapeHtml(DRAW_PACKAGE_NAME)} package giveaway &middot; entries close at the end of ${escapeHtml(DRAW_EVENT_DATE)}.</p>
  </div>

  <div class="admin-stat-grid">
    <div class="admin-stat-card"><b>${total}</b><span>Entries</span></div>
    <div class="admin-stat-card"><b>${optIns}</b><span>Marketing opt-ins</span></div>
    <div class="admin-stat-card"><b>${closed ? "Closed" : "Open"}</b><span>Entry status</span></div>
    <div class="admin-stat-card"><b>${result ? "Done" : "Not yet"}</b><span>Draw</span></div>
  </div>

  <div class="admin-card">
    <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;justify-content:space-between;">
      <div>
        <h2 style="margin:0 0 4px;font-size:18px;">Run the draw</h2>
        <p class="admin-note" style="margin:0;">${result
          ? "The draw has already been made. Running it again is recorded as a re-draw."
          : (closed ? "Entries are closed — you're ready to draw." : "Entries are still open. You can draw early, but it will be recorded with the entries you have so far.")}</p>
      </div>
      <button class="admin-btn primary" id="drawRunBtn">${result ? "Draw again" : "Pick the winner"}</button>
    </div>
    <div id="drawRunMsg" class="admin-note" style="margin-top:12px;"></div>
  </div>

  ${winnerPanel}

  <div class="admin-card">
    <div style="display:flex;gap:10px;align-items:center;justify-content:space-between;margin-bottom:14px;">
      <h2 style="margin:0;font-size:18px;">Entries</h2>
      <a class="admin-btn" href="/admin/draw/export.csv">Export CSV</a>
    </div>
    <div class="admin-table-wrap">
      <table class="admin-table">
        <thead><tr><th>Entered</th><th>Name</th><th>Email</th><th>Brokerage</th><th>Phone</th><th>Status</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  </div>

  <style>
  .draw-winner-box{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:14px;margin-top:14px}
  .draw-winner-box div{background:#0a0a0c;border:1px solid rgba(255,255,255,.1);border-radius:12px;padding:12px 14px}
  .draw-winner-box span{display:block;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#86868b;margin-bottom:5px}
  .draw-winner-box b{font-size:15px;word-break:break-word}
  .draw-code{font-family:'IBM Plex Mono',monospace;color:#4fa7b8;letter-spacing:.04em}
  .admin-badge.draw-winner{background:rgba(79,167,184,.18);color:#63bccb}
  .admin-badge.draw-runner_up{background:rgba(124,140,224,.18);color:#9aa6e8}
  .admin-badge.draw-entered{background:rgba(255,255,255,.08);color:#c4c4c8}
  </style>

  <script>
  (function(){
    function post(url, payload, msgEl, done){
      msgEl.textContent = 'Working…';
      fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload || {}) })
        .then(function(res){ return res.json().then(function(d){ return { ok: res.ok, data: d }; }); })
        .then(function(r){
          if (r.ok) { done(r.data); }
          else { msgEl.textContent = (r.data && r.data.error) || 'Something went wrong.'; }
        })
        .catch(function(){ msgEl.textContent = 'Something went wrong.'; });
    }
    var runBtn = document.getElementById('drawRunBtn');
    if (runBtn) runBtn.addEventListener('click', function(){
      if (!confirm('Pick a winner at random from the current entries? This is recorded.')) return;
      post('/api/admin/draw/run', {}, document.getElementById('drawRunMsg'), function(){ location.reload(); });
    });
    var draftBtn = document.getElementById('drawDraftBtn');
    if (draftBtn) draftBtn.addEventListener('click', function(){
      post('/api/admin/draw/draft-email', {}, document.getElementById('drawEmailMsg'), function(d){
        document.getElementById('drawSubject').value = d.subject || '';
        document.getElementById('drawBody').value = d.body || '';
        document.getElementById('drawEmailMsg').textContent = 'Draft ready — read it over, edit anything, then send.';
      });
    });
    var sendBtn = document.getElementById('drawSendBtn');
    if (sendBtn) sendBtn.addEventListener('click', function(){
      var subject = (document.getElementById('drawSubject').value || '').trim();
      var bodyText = (document.getElementById('drawBody').value || '').trim();
      if (!subject || !bodyText) { document.getElementById('drawEmailMsg').textContent = 'Add a subject and a message first.'; return; }
      if (!confirm('Send this email to the winner now?')) return;
      post('/api/admin/draw/send', { subject: subject, body: bodyText }, document.getElementById('drawEmailMsg'), function(){ location.reload(); });
    });
  })();
  </script>`;

  return new Response(getAdminChrome("Draw — NRGTech Admin", "draw", session, body), {
    headers: { "content-type": "text/html; charset=UTF-8" }
  });
}

async function handleAdminDrawExportCsv(request, env) {
  await ensurePrizeDrawTables(env);
  let entries = [];
  try { entries = (await env.DB.prepare("SELECT * FROM draw_entries ORDER BY id ASC").all()).results || []; } catch (e) {}
  const cell = function(v) {
    const str = (v === null || v === undefined) ? "" : String(v);
    return '"' + str.replace(/"/g, '""') + '"';
  };
  const lines = ["Entered,Name,Email,Brokerage,Phone,Note,Marketing opt-in,Status,Prize code"];
  entries.forEach(function(e) {
    lines.push([e.created_at, e.name, e.email, e.brokerage, e.phone, e.note,
      e.marketing_consent ? "yes" : "no", drawEntryStatusLabel(e.status), e.prize_code].map(cell).join(","));
  });
  return new Response(lines.join("\n"), {
    headers: {
      "content-type": "text/csv; charset=UTF-8",
      "content-disposition": 'attachment; filename="nrgtech-draw-entries.csv"'
    }
  });
}

async function handleAdminDrawRun(request, env, session) {
  await ensurePrizeDrawTables(env);
  try {
    const all = (await env.DB.prepare("SELECT id, name, email FROM draw_entries ORDER BY id ASC").all()).results || [];
    if (!all.length) {
      return new Response(JSON.stringify({ error: "There are no entries to draw from yet." }), { status: 400, headers: { "content-type": "application/json" } });
    }
    const previous = await getLatestDrawResult(env);
    const pool = all.slice();
    const winnerIdx = drawPickIndex(pool.length);
    const winner = pool.splice(winnerIdx, 1)[0];
    const runnerUps = [];
    while (runnerUps.length < 2 && pool.length) {
      runnerUps.push(pool.splice(drawPickIndex(pool.length), 1)[0]);
    }
    const prizeCode = generatePrizeCode();
    const now = new Date().toISOString();

    await env.DB.prepare("UPDATE draw_entries SET status = 'entered', prize_code = NULL WHERE status <> 'entered'").run();
    await env.DB.prepare("UPDATE draw_entries SET status = 'winner', prize_code = ? WHERE id = ?").bind(prizeCode, winner.id).run();
    for (const r of runnerUps) {
      await env.DB.prepare("UPDATE draw_entries SET status = 'runner_up' WHERE id = ?").bind(r.id).run();
    }
    await env.DB.prepare("INSERT INTO draw_results (drawn_at, drawn_by, entry_count, winner_entry_id, runner_up_ids, prize_code, is_redraw) VALUES (?,?,?,?,?,?,?)")
      .bind(now, (session && session.username) || "admin", all.length, winner.id,
        runnerUps.map(function(r) { return r.id; }).join(","), prizeCode, previous ? 1 : 0).run();

    return new Response(JSON.stringify({ ok: true, winner: { name: winner.name, email: winner.email }, prizeCode: prizeCode }), { headers: { "content-type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: "Couldn't run the draw. Please try again." }), { status: 500, headers: { "content-type": "application/json" } });
  }
}

async function handleAdminDrawDraftEmail(request, env, session) {
  await ensurePrizeDrawTables(env);
  if (!env.ANTHROPIC_API_KEY) {
    return new Response(JSON.stringify({ error: "NRG AI isn't configured, so there's nothing to draft with." }), { status: 503, headers: { "content-type": "application/json" } });
  }
  const result = await getLatestDrawResult(env);
  if (!result || !result.winner_entry_id) {
    return new Response(JSON.stringify({ error: "Pick a winner first." }), { status: 400, headers: { "content-type": "application/json" } });
  }
  let winner = null;
  try { winner = await env.DB.prepare("SELECT * FROM draw_entries WHERE id = ?").bind(result.winner_entry_id).first(); } catch (e) {}
  if (!winner) {
    return new Response(JSON.stringify({ error: "Couldn't find the winner's entry." }), { status: 400, headers: { "content-type": "application/json" } });
  }

  const includesPlain = DRAW_INCLUDES.map(function(i) { return "- " + i[0].replace(/&reg;/g, "®").replace(/&amp;/g, "&") + ": " + i[1]; }).join("\n");
  const systemPrompt = "You write short, warm, plain-spoken emails for NRGTech, a Canadian company that builds websites, CRM, marketing and AI for real estate professionals. " +
    "NRGTech's voice is confident and direct, second person, no hype, no exclamation marks, no emoji, no marketing cliches. Canadian spelling. " +
    "ABSOLUTE RULES: never state or estimate any dollar figure or discount percentage; never invent facts, deadlines or features beyond what you are given; " +
    "never promise anything the brief does not state. Write the email body as plain text paragraphs separated by blank lines, no markdown, no subject line inside the body, " +
    "no placeholder brackets. Sign off as 'Narges Shahsavarani' then 'NRGTech' on the next line. " +
    "Reply with a JSON object only, shaped {\"subject\": \"...\", \"body\": \"...\"}, and nothing else.";
  const userPrompt = "Write the email telling this person they won our trade-show prize draw.\n\n" +
    "WINNER: " + (winner.name || "(no name given)") + (winner.brokerage ? " at " + winner.brokerage : "") + "\n" +
    "EVENT: the " + DRAW_EVENT_NAME + " on " + DRAW_EVENT_DATE + ", where they entered at the NRGTech booth\n" +
    (winner.note ? "WHAT THEY SAID THEY WANT FROM A WEBSITE: " + winner.note + "\n" : "") +
    "PRIZE: NRGTech's " + DRAW_PACKAGE_NAME + " package, free. It includes:\n" + includesPlain + "\n" +
    "Also included: the first three months of managed hosting, monitoring, content and data updates, and support. After those three months, " +
    "those ongoing services continue at NRGTech's standard monthly rate and can be cancelled at any time.\n" +
    "NOT included, and billed at cost with no markup: MLS® board feed fees, domain registration, and CRM platform fees. Anything outside the package is quoted separately.\n" +
    "THEIR CODE: " + result.prize_code + "\n" +
    "WHAT THEY DO NEXT: open https://nrgtech.ca/nrg-ai?code=" + result.prize_code + " and spend about two minutes on the free NRG AI assessment, which tells us enough to scope the build. " +
    "Then we book a short call and get started. The code is already tied to their email, so they don't need to do anything else with it.\n" +
    "TONE NOTE: this is good news, so be genuinely pleased for them, but keep it brief and concrete — about 150 to 200 words. " +
    "Mention they can reply to this email with any question.";

  try {
    const out = await callClaudeModel(env, "claude-sonnet-5", systemPrompt, [{ role: "user", content: userPrompt }], 1200, {});
    let parsed = null;
    const text = (out && out.text) || "";
    const start = text.indexOf("{"), end = text.lastIndexOf("}");
    if (start !== -1 && end > start) {
      try { parsed = JSON.parse(text.slice(start, end + 1)); } catch (e) {}
    }
    if (!parsed || !parsed.subject || !parsed.body) {
      return new Response(JSON.stringify({ error: "NRG AI's draft came back in an unexpected shape. Try again." }), { status: 502, headers: { "content-type": "application/json" } });
    }
    await env.DB.prepare("INSERT INTO draw_winner_emails (result_id, entry_id, subject, body_text, created_at) VALUES (?,?,?,?,?)")
      .bind(result.id, winner.id, String(parsed.subject).slice(0, 200), String(parsed.body).slice(0, 8000), new Date().toISOString()).run();
    return new Response(JSON.stringify({ ok: true, subject: parsed.subject, body: parsed.body }), { headers: { "content-type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: "Couldn't reach NRG AI just now. Try again in a moment." }), { status: 502, headers: { "content-type": "application/json" } });
  }
}

function drawWinnerEmailHtml(bodyText) {
  const paragraphs = String(bodyText).split(/\n\s*\n/).map(function(p) {
    return '<p style="margin:0 0 14px;font-size:14.5px;line-height:1.6;color:#111;">' + escapeHtml(p.trim()).replace(/\n/g, "<br>") + "</p>";
  }).join("");
  return '<div style="font-family: Arial, Helvetica, sans-serif; max-width:520px; margin:0 auto; background:#fff; color:#111;">' +
    emailHeaderHtml() +
    '<div style="padding:26px 24px 8px;">' + paragraphs + "</div>" +
    emailFooterHtml(null) +
    "</div>";
}

async function handleAdminDrawSendWinnerEmail(request, env, session) {
  await ensurePrizeDrawTables(env);
  let body;
  try { body = await request.json(); } catch (e) {
    return new Response(JSON.stringify({ error: "Invalid request." }), { status: 400, headers: { "content-type": "application/json" } });
  }
  const subject = (body.subject || "").toString().trim().slice(0, 200);
  const bodyText = (body.body || "").toString().trim().slice(0, 8000);
  if (!subject || !bodyText) {
    return new Response(JSON.stringify({ error: "Add a subject and a message first." }), { status: 400, headers: { "content-type": "application/json" } });
  }
  if (!env.RESEND_API_KEY) {
    return new Response(JSON.stringify({ error: "Email isn't configured on this worker." }), { status: 503, headers: { "content-type": "application/json" } });
  }
  const result = await getLatestDrawResult(env);
  if (!result || !result.winner_entry_id) {
    return new Response(JSON.stringify({ error: "Pick a winner first." }), { status: 400, headers: { "content-type": "application/json" } });
  }
  let winner = null;
  try { winner = await env.DB.prepare("SELECT * FROM draw_entries WHERE id = ?").bind(result.winner_entry_id).first(); } catch (e) {}
  if (!winner || !winner.email) {
    return new Response(JSON.stringify({ error: "The winner's entry has no email address." }), { status: 400, headers: { "content-type": "application/json" } });
  }

  try {
    const resp = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "content-type": "application/json", "Authorization": "Bearer " + env.RESEND_API_KEY },
      body: JSON.stringify({
        from: env.RESEND_FROM_VISITOR || "NRGTech <hello@send.nrgtech.ca>",
        to: [winner.email],
        reply_to: "info@nrgtech.ca",
        subject: subject,
        html: drawWinnerEmailHtml(bodyText)
      })
    });
    if (!resp.ok) {
      return new Response(JSON.stringify({ error: "The email service rejected the send. Try again." }), { status: 502, headers: { "content-type": "application/json" } });
    }
    const now = new Date().toISOString();
    await env.DB.prepare("INSERT INTO draw_winner_emails (result_id, entry_id, subject, body_text, created_at, sent_at, sent_to) VALUES (?,?,?,?,?,?,?)")
      .bind(result.id, winner.id, subject, bodyText, now, now, winner.email).run();
    return new Response(JSON.stringify({ ok: true, sentTo: winner.email }), { headers: { "content-type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: "Couldn't send the email. Try again." }), { status: 502, headers: { "content-type": "application/json" } });
  }
}
/* ========================== end trade-show prize draw ========================== */

'''

anchor = "function getAdminChrome(title, activeKey, session, bodyContent) {"
assert s.count(anchor) == 1, "getAdminChrome anchor not unique"
s = s.replace(anchor, BLOCK.lstrip("\n") + anchor)

# ----------------------------------------------------------------- 2. admin nav item
nav_old = '    { key: "subscribers", href: "/admin/subscribers", label: "Subscribers" },'
nav_new = nav_old + '\n    { key: "draw", href: "/admin/draw", label: "Draw" },'
assert s.count(nav_old) == 1, "admin nav anchor not unique"
s = s.replace(nav_old, nav_new)

# ----------------------------------------------------------------- 3. public routes
pub_old = '''    if (path === "/platform" || path === "/platform/") {'''
pub_new = '''    if (path === "/draw" || path === "/draw/") {
      return new Response(await renderDrawPage(request, env), {
        headers: { "content-type": "text/html; charset=UTF-8" }
      });
    }

    if (path === "/api/draw/enter" && request.method === "POST") {
      return handleDrawEnter(request, env);
    }

''' + pub_old
assert s.count(pub_old) == 1, "platform route anchor not unique"
s = s.replace(pub_old, pub_new)

# ----------------------------------------------------------------- 4. admin routes
adm_old = '''      if (path === "/admin/account") {'''
adm_new = '''      if (path === "/admin/draw" || path === "/admin/draw/") {
        return handleAdminDraw(request, env, session);
      }
      if (path === "/admin/draw/export.csv") {
        return handleAdminDrawExportCsv(request, env);
      }
''' + adm_old
assert s.count(adm_old) == 1, "admin account route anchor not unique"
s = s.replace(adm_old, adm_new)

api_old = '''        if (path === "/api/admin/account/invite") return handleAdminInviteTeamMember(request, env, session);'''
api_new = api_old + '''

        if (path === "/api/admin/draw/run") return handleAdminDrawRun(request, env, session);
        if (path === "/api/admin/draw/draft-email") return handleAdminDrawDraftEmail(request, env, session);
        if (path === "/api/admin/draw/send") return handleAdminDrawSendWinnerEmail(request, env, session);'''
assert s.count(api_old) == 1, "admin invite api anchor not unique"
s = s.replace(api_old, api_new)

# ----------------------------------------------------------------- 5. NRG AI prize code
page_old = """function renderNrgAiPage(request, env) {"""
page_new = """async function renderNrgAiPage(request, env) {"""
assert s.count(page_old) == 1
s = s.replace(page_old, page_new)

code_old = """  const aiEnabled = !!(env && env.ANTHROPIC_API_KEY);
  const fromRaw = (url.searchParams.get("from") || "").trim();"""
code_new = """  const aiEnabled = !!(env && env.ANTHROPIC_API_KEY);
  const codeRaw = (url.searchParams.get("code") || "").trim().toUpperCase();
  const codeValid = /^NRG-SHOW-[A-Z0-9]{4,12}$/.test(codeRaw) ? await validatePrizeCode(env, codeRaw) : null;
  const prizeCode = codeValid ? codeRaw : "";
  const prizeWinnerName = codeValid ? (codeValid.name || "") : "";
  const fromRaw = (url.searchParams.get("from") || "").trim();"""
assert s.count(code_old) == 1
s = s.replace(code_old, code_new)

call_old = """  const mainContent = aiEnabled ? renderNrgAiChatContent(q, qSafe, segment, tier, customServiceIds, (env && env.CALENDLY_EVENT_URL) || "", fromPage) : renderNrgAiFallbackContent(qSafe);"""
call_new = """  const mainContent = aiEnabled ? renderNrgAiChatContent(q, qSafe, segment, tier, customServiceIds, (env && env.CALENDLY_EVENT_URL) || "", fromPage, prizeCode, prizeWinnerName) : renderNrgAiFallbackContent(qSafe);"""
assert s.count(call_old) == 1
s = s.replace(call_old, call_new)

content_old = """function renderNrgAiChatContent(q, qSafe, segment, tier, customServiceIds, bookingUrl, fromPage) {
  const fromPageJson = JSON.stringify(fromPage || "").replace(/</g, "\\u003c");"""
content_new = """function renderNrgAiChatContent(q, qSafe, segment, tier, customServiceIds, bookingUrl, fromPage, prizeCode, prizeWinnerName) {
  const fromPageJson = JSON.stringify(fromPage || "").replace(/</g, "\\u003c");
  const prizeCodeJson = JSON.stringify(prizeCode || "").replace(/</g, "\\u003c");
  const prizeBanner = prizeCode ? `<div class="wrap"><div class="draw-prize-banner">
    <b>${escapeHtml(prizeWinnerName ? prizeWinnerName.split(" ")[0] + ", you won." : "You won.")}</b>
    <span>Your ${escapeHtml(DRAW_PACKAGE_NAME)} package from the ${escapeHtml(DRAW_EVENT_NAME)} draw is covered. Answer a few questions below and the team will scope your build.</span>
    <code>${escapeHtml(prizeCode)}</code>
  </div></div>
  <style>.draw-prize-banner{margin:0 0 22px;background:var(--accent-soft);border:1px solid var(--border-strong);
   border-radius:var(--radius-lg);padding:20px 22px;display:flex;flex-direction:column;gap:7px}
  .draw-prize-banner b{font-size:19px;letter-spacing:-.02em}
  .draw-prize-banner span{color:var(--text-secondary);font-size:14.5px;line-height:1.55}
  .draw-prize-banner code{font-family:var(--font-mono);font-size:13px;color:var(--accent);letter-spacing:.06em}</style>` : "";"""
assert s.count(content_old) == 1
s = s.replace(content_old, content_new)

initial_old = """  var initialFromPage = ${fromPageJson};"""
initial_new = """  var initialFromPage = ${fromPageJson};
  var initialPrizeCode = ${prizeCodeJson};"""
assert s.count(initial_old) == 1
s = s.replace(initial_old, initial_new)

finalize_old = """      body: JSON.stringify({ history: history, sessionId: sessionId, openQuestions: openQuestions, notes: toolNotes, marketingConsent: !!(consentMarketing && consentMarketing.checked) })"""
finalize_new = """      body: JSON.stringify({ history: history, sessionId: sessionId, openQuestions: openQuestions, notes: toolNotes, marketingConsent: !!(consentMarketing && consentMarketing.checked), prizeCode: initialPrizeCode })"""
assert s.count(finalize_old) == 1
s = s.replace(finalize_old, finalize_new)

route_old = """      return new Response(renderNrgAiPage(request, env), {"""
route_new = """      return new Response(await renderNrgAiPage(request, env), {"""
assert s.count(route_old) == 1
s = s.replace(route_old, route_new)

# banner into the NRG AI hero section
hero_old = """  return `<section class="hero">
  <div class="hero-aurora"></div>
  <div class="wrap hero-inner">
    <div class="eyebrow hero-eyebrow">NRG AI</div>"""
hero_new = """  return `<section class="hero">
  <div class="hero-aurora"></div>
  ${prizeBanner}
  <div class="wrap hero-inner">
    <div class="eyebrow hero-eyebrow">NRG AI</div>"""
# this markup also appears in renderNrgAiFallbackContent, so only touch the copy that
# follows the prizeBanner we just declared inside renderNrgAiChatContent
_from = s.index("const prizeBanner = prizeCode ?")
_at = s.index(hero_old, _from)
s = s[:_at] + hero_new + s[_at + len(hero_old):]

# redeem the code once the proposal row exists
redeem_old = """      proposalId = preProposalId || (insertResult && insertResult.meta ? insertResult.meta.last_row_id : null);"""
redeem_new = redeem_old + """
      if (proposalId && typeof body.prizeCode === "string" && body.prizeCode) {
        try { await redeemPrizeCode(env, body.prizeCode.trim().toUpperCase(), proposalId); } catch (e) {}
      }"""
assert s.count(redeem_old) == 1
s = s.replace(redeem_old, redeem_new)

open(SRC, "w", encoding="utf-8").write(s)
print("patch_show_draw: applied (+%d bytes) -> %s" % (len(s) - orig_len, SRC))
