/* ---------- B4 Follow-up cadences (ONBOARD-B4, 2026-12-17; Andrade Phase 1 plan; generic) ----------
   The owner sets follow-up steps per lead type on app.nrgtech.ca/follow-ups (More → Follow-ups): day, email or text, wording, and per step
   "send by itself". Ships OFF. When on, every new web/portal lead starts a run for the client it lands on (B2's hook point in agLeadProcess);
   the first reply stays the existing drafted reply. On the 5-minute cron, a due step becomes a draft on Today for the agent holding the client
   (or goes out by itself when the owner made that step automatic), between 9 am and 7 pm Toronto time.
   A run STOPS on any reply (email in the agent's synced inbox, text, WhatsApp), a new inquiry (a new run starts), an opt-out (CASL), consent
   "none", the agent marking one of that client's drafts "handled", the client being archived, or the owner pressing Stop.
   Safety: a step waits while the previous step's draft is still waiting (drafts never pile up); an automatic EMAIL step is only sent by itself
   when NRG Agent can see replies (the agent's Outlook or Gmail is connected), otherwise it is drafted; an automatic TEXT needs the tenant's
   texting number. Implied consent = replies to the inquiry only: steps are sent as inquiry replies (CASL class inquiry_reply), never marketing.
   Setting: ag_tenants.settings_json.cadences = { on, seqs: { buyer|seller|lead: [ { day, channel, subject, body, auto } ] }, updated_at, updated_by }.
   Runs: ag_cadence_runs (steps snapshotted at the start, so later edits never change a run under way). */
const AG_CAD_TYPES = [["buyer", "Buyer leads"], ["seller", "Seller leads"], ["lead", "Other leads"]];
const AG_CAD_MAX_STEPS = 5;
const AG_CAD_DEFAULTS = {
  buyer: [
    { day: 1, channel: "text", subject: "", body: "Hi {first_name}, it's {agent_first_name}. I sent you an email about {property}. Would a quick call or a showing this week help?", auto: false },
    { day: 3, channel: "email", subject: "Following up on {property}", body: "Hi {first_name},\n\nI wanted to follow up on your inquiry about {property}. I'm happy to answer questions, send similar homes, or book a showing at a time that suits you.\n\nWhat would be most helpful?", auto: false },
    { day: 7, channel: "email", subject: "Still looking?", body: "Hi {first_name},\n\nJust checking in. Are you still looking, or has anything changed? If it's easier, reply with a good time and I'll call you.", auto: false }
  ],
  seller: [
    { day: 1, channel: "text", subject: "", body: "Hi {first_name}, it's {agent_first_name}. I sent you an email about your home. Would a quick call this week work?", auto: false },
    { day: 3, channel: "email", subject: "About your home", body: "Hi {first_name},\n\nFollowing up on your request. I can prepare a home evaluation with recent sales near you and walk you through it, with no obligation.\n\nWhen would be a good time to talk?", auto: false },
    { day: 7, channel: "email", subject: "Checking in", body: "Hi {first_name},\n\nJust checking in on your plans. If now isn't the right time, no problem: reply and let me know when to follow up.", auto: false }
  ],
  lead: [
    { day: 2, channel: "email", subject: "Following up", body: "Hi {first_name},\n\nI wanted to follow up on your message. How can I help?", auto: false },
    { day: 6, channel: "email", subject: "Checking in", body: "Hi {first_name},\n\nJust checking in. Reply any time and I'll get back to you.", auto: false }
  ]
};
let agCadReady = false;
async function agCadEnsure(env) {
  if (agCadReady) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS ag_cadence_runs (id INTEGER PRIMARY KEY AUTOINCREMENT, tenant_id INTEGER NOT NULL, user_id INTEGER NOT NULL, client_id INTEGER NOT NULL, seq TEXT NOT NULL, steps_json TEXT NOT NULL, step INTEGER NOT NULL DEFAULT 0, lead_source TEXT, property TEXT, started_at TEXT NOT NULL, next_due TEXT, approval_id INTEGER, status TEXT NOT NULL DEFAULT 'active', stop_reason TEXT, updated_at TEXT NOT NULL)").run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS ag_cadence_runs_due ON ag_cadence_runs (status, user_id, next_due)").run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS ag_cadence_runs_client ON ag_cadence_runs (client_id, status)").run();
  agCadReady = true;
}
function agCadCfg(tenant) {
  const s = agTenantSettings(tenant), c = s.cadences && typeof s.cadences === "object" ? s.cadences : {};
  const seqs = {};
  AG_CAD_TYPES.forEach(function(t) { seqs[t[0]] = Array.isArray(c.seqs && c.seqs[t[0]]) ? c.seqs[t[0]] : AG_CAD_DEFAULTS[t[0]]; });
  return { on: c.on === true, seqs: seqs, saved: !!c.seqs, updated_at: c.updated_at || null };
}
function agCadSeqFor(client) { const k = String(client.kind || "").toLowerCase(); return k === "buyer" || k === "seller" ? k : "lead"; }
function agCadAddDays(iso, days) { return new Date(new Date(iso).getTime() + days * 86400000).toISOString(); }
function agCadHourOk(env) { if (env.AG_FOLLOWUPS_ANY_HOUR === "1") return true; const h = parseInt(new Intl.DateTimeFormat("en-CA", { timeZone: AG_TZ, hour: "numeric", hourCycle: "h23" }).format(new Date()), 10); return h >= 9 && h < 19; }
function agCadFill(tpl, client, user, property) {
  const first = String(client.name || "").trim().split(/\s+/)[0] || "there", af = String(user.name || "").trim().split(/\s+/)[0] || "your agent";
  return String(tpl || "").replace(/\{first_name\}/g, first).replace(/\{agent_first_name\}/g, af).replace(/\{agent_name\}/g, user.name || af).replace(/\{property\}/g, property || "your inquiry");
}
/* agLeadProcess hook: start (or restart) a run for the client this lead landed on */
async function agCadenceEnroll(env, tenant, client, lead, info) {
  const cfg = agCadCfg(tenant);
  if (!cfg.on || !client || client.consent_type === "none") return null;
  await agCadEnsure(env);
  const now = agNow();
  await env.DB.prepare("UPDATE ag_cadence_runs SET status = 'stopped', stop_reason = 'wrote again (a new run started)', updated_at = ? WHERE client_id = ? AND status = 'active'").bind(now, client.id).run();
  const seq = agCadSeqFor(client), steps = (cfg.seqs[seq] || []).filter(function(s) { return s && s.body; });
  if (!steps.length) return null;
  const r = await env.DB.prepare("INSERT INTO ag_cadence_runs (tenant_id, user_id, client_id, seq, steps_json, step, lead_source, property, started_at, next_due, status, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)")
    .bind(tenant.id, client.user_id, client.id, seq, JSON.stringify(steps), 0, agClip(lead && lead.source, 120) || "website", agClip(info && info.property, 200) || null, now, agCadAddDays(now, Number(steps[0].day) || 1), "active", now).run();
  await agLog(env, client.user_id, "followups_started", "run " + r.meta.last_row_id + " · " + seq + " · " + steps.length + " steps");
  return r.meta.last_row_id;
}
/* why a run must stop now, or null */
async function agCadStopReason(env, tenant, run, client) {
  if (!client) return "client deleted";
  if (client.archived_at) return "client archived";
  if (client.consent_type === "none") return "consent set to none";
  const since = run.started_at;
  if (client.email) { const m = await env.DB.prepare("SELECT id FROM ag_mail WHERE user_id IN (SELECT id FROM ag_users WHERE tenant_id = ?) AND lower(from_email) = ? AND received_at > ? LIMIT 1").bind(tenant.id, String(client.email).toLowerCase(), since).first(); if (m) return "replied by email"; }
  const digits = client.phone ? agDigits(client.phone).slice(-10) : "";
  const sms = await env.DB.prepare("SELECT id FROM ag_sms WHERE direction = 'in' AND created_at > ? AND (client_id = ? OR (? <> '' AND substr(replace(replace(replace(from_number, '+', ''), '-', ''), ' ', ''), -10) = ?)) AND user_id IN (SELECT id FROM ag_users WHERE tenant_id = ?) LIMIT 1").bind(since, client.id, digits, digits, tenant.id).first();
  if (sms) return "replied by text";
  try { const wa = await env.DB.prepare("SELECT id FROM ag_wa WHERE tenant_id = ? AND direction = 'in' AND client_id = ? AND created_at > ? LIMIT 1").bind(tenant.id, client.id, since).first(); if (wa) return "replied on WhatsApp"; } catch (e) { /* no WhatsApp table yet */ }
  const handled = await env.DB.prepare("SELECT id FROM ag_approvals WHERE client_id = ? AND status = 'handled' AND updated_at > ? LIMIT 1").bind(client.id, since).first();
  if (handled) return "marked handled by the agent";
  if (typeof agCaslOptedOut === "function") {
    if (client.email && await agCaslOptedOut(env, tenant, "email", agCaslAddr("email", client.email))) return "opted out of emails";
    if (client.phone && await agCaslOptedOut(env, tenant, "sms", agCaslAddr("sms", client.phone))) return "opted out of texts";
  }
  return null;
}
async function agCadStop(env, run, reason) { await env.DB.prepare("UPDATE ag_cadence_runs SET status = 'stopped', stop_reason = ?, updated_at = ? WHERE id = ? AND status = 'active'").bind(reason, agNow(), run.id).run(); await agLog(env, run.user_id, "followups_stopped", "run " + run.id + " · " + reason); }
/* cron, every user's pass: that user's due steps */
async function agCadenceJob(env, tenant, user) {
  await agCadEnsure(env);
  const out = { drafted: 0, sent: 0, stopped: 0, waiting: 0 };
  const rows = ((await env.DB.prepare("SELECT * FROM ag_cadence_runs WHERE status = 'active' AND user_id = ? AND next_due <= ? ORDER BY next_due LIMIT 10").bind(user.id, agNow()).all()).results) || [];
  if (!rows.length) return out;
  const cfg = agCadCfg(tenant);
  for (let i = 0; i < rows.length; i++) {
    const run = rows[i];
    const client = await env.DB.prepare("SELECT * FROM ag_clients WHERE id = ?").bind(run.client_id).first();
    const why = await agCadStopReason(env, tenant, run, client);
    if (why) { await agCadStop(env, run, why); out.stopped++; continue; }
    if (!cfg.on) { out.waiting++; continue; } /* switched off: runs pause where they are */
    if (!agCadHourOk(env)) { out.waiting++; continue; }
    if (run.approval_id) { const prev = await env.DB.prepare("SELECT status FROM ag_approvals WHERE id = ?").bind(run.approval_id).first(); if (prev && (prev.status === "waiting" || prev.status === "sending")) { out.waiting++; continue; } }
    let steps = []; try { steps = JSON.parse(run.steps_json) || []; } catch (e) { steps = []; }
    const st = steps[run.step];
    if (!st) { await env.DB.prepare("UPDATE ag_cadence_runs SET status = 'done', updated_at = ? WHERE id = ?").bind(agNow(), run.id).run(); continue; }
    const email = client.email && !agPlaceholderEmail(client.email) && agEmailOk(String(client.email).toLowerCase()) ? client.email : null;
    const sms = st.channel === "text" && client.phone ? !!(await agSmsConn(env, tenant)) : false;
    const kind = st.channel === "text" ? (sms ? "text" : email ? "email" : null) : (email ? "email" : null);
    const now = agNow(), nextStep = run.step + 1, nextDue = steps[nextStep] ? agCadAddDays(run.started_at, Number(steps[nextStep].day) || (run.step + 2)) : null;
    if (!kind) { await env.DB.prepare("UPDATE ag_cadence_runs SET step = ?, next_due = ?, status = ?, updated_at = ? WHERE id = ?").bind(nextStep, nextDue, nextDue ? "active" : "done", now, run.id).run(); continue; } /* no way to reach them on that channel: skip the step */
    const body = agClip(agCadFill(st.body, client, user, run.property), kind === "text" ? 600 : 4000);
    const subject = kind === "email" ? agClip(agCadFill(st.subject || "Following up", client, user, run.property), 200) : null;
    const label = (AG_CAD_TYPES.find(function(t) { return t[0] === run.seq; }) || ["", "Lead"])[1].replace(/s$/, "").toLowerCase();
    const r = await env.DB.prepare("INSERT INTO ag_approvals (user_id, kind, to_addr, subject, body, context, client_id, lead_source, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)")
      .bind(user.id, kind, kind === "email" ? email : client.phone, subject, body, agClip("Follow-up " + nextStep + " of " + steps.length + " (day " + st.day + ") · " + label + " from " + (run.lead_source || "website") + (run.property ? " · " + run.property : "") + ". Stops by itself if they reply.", 600), client.id, run.lead_source || "website", "waiting", now, now).run();
    const aid = r.meta.last_row_id;
    await env.DB.prepare("UPDATE ag_cadence_runs SET step = ?, next_due = ?, approval_id = ?, status = ?, updated_at = ? WHERE id = ?").bind(nextStep, nextDue, aid, nextDue ? "active" : "done", now, run.id).run();
    let sent = false, note = "";
    if (st.auto === true) {
      let canAuto = true;
      if (kind === "email") { const via = typeof agMailVia === "function" ? await agMailVia(env, tenant, user) : { outlook: true }; canAuto = !!(via.outlook || via.gmail); if (!canAuto) note = " (drafted, not sent by itself: NRG Agent can't see replies without your Outlook or Gmail connected)"; }
      if (canAuto) { try { const s = await agApprovalSend(env, tenant, user, aid, true); sent = !!(s && s.ok); if (!sent) note = " (drafted: " + agClip(s && s.error, 120) + ")"; } catch (e) { note = " (drafted: " + agClip(String(e && e.message || e), 120) + ")"; } }
    }
    if (sent) out.sent++; else out.drafted++;
    await agLog(env, user.id, sent ? "followup_sent" : "followup_drafted", "run " + run.id + " step " + nextStep + " " + kind + note);
    if (!sent && typeof agPushUser === "function") { try { await agPushUser(env, user.id, { title: "Follow-up ready: " + client.name, body: "Step " + nextStep + " of " + steps.length + " is drafted on Today" + note + ".", url: "/?tab=today", tag: "followup-" + client.id, ttl: 12 * 3600 }); } catch (e) { /* push is best effort */ } }
  }
  return out;
}

/* ---------- B4 owner page: app.nrgtech.ca/follow-ups ---------- */
function agCadPageShell(title, inner) {
  return "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>" + agEsc(title) + " · NRG Agent</title><meta name=\"robots\" content=\"noindex\">" +
    "<style>:root{--ink:#13131a;--sub:#5f6470;--line:#e3e5ea;--bg:#f6f7f9;--teal:#1f7d90;--red:#c0392b}*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.5 Inter,-apple-system,Segoe UI,Arial,sans-serif}" +
    ".wrap{max-width:760px;margin:0 auto;padding:18px 16px 60px}a.back{color:var(--teal);text-decoration:none;font-size:14px}h1{font-size:22px;margin:10px 0 4px}h2{font-size:16px;margin:22px 0 8px}.sub{color:var(--sub);font-size:13px}" +
    ".card{background:#fff;border:1px solid var(--line);border-radius:14px;padding:14px;margin:10px 0}.step{border-top:1px solid var(--line);padding-top:10px;margin-top:10px}.step:first-of-type{border-top:0;margin-top:0;padding-top:0}" +
    ".row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}label{font-size:13px;color:var(--sub)}input[type=number]{width:70px}input,select,textarea{font:inherit;border:1px solid var(--line);border-radius:10px;padding:7px 9px;background:#fff;color:var(--ink)}textarea{width:100%;resize:vertical}input.subj{flex:1;min-width:200px}" +
    ".btn{font:inherit;border:1px solid var(--line);background:#fff;border-radius:980px;padding:8px 16px;cursor:pointer}.btn.pri{background:var(--teal);border-color:var(--teal);color:#fff}.note{padding:10px 12px;border-radius:10px;margin:10px 0;font-size:14px}.ok{background:#e8f5ef}.err{background:#fdecea}" +
    "table{width:100%;border-collapse:collapse;font-size:13px}td,th{text-align:left;padding:6px 4px;border-bottom:1px solid var(--line);vertical-align:top}.pill{display:inline-block;font-size:12px;border-radius:980px;padding:1px 8px;background:#eef0f3}.pill.on{background:#e2f3f6;color:var(--teal)}</style></head><body><div class=\"wrap\">" + inner + "</div></body></html>";
}
function agCadPageHtml(tenant, cfg, runs, notice) {
  const e = agEsc;
  const seqHtml = AG_CAD_TYPES.map(function(t) {
    const steps = (cfg.seqs[t[0]] || []).slice(0, AG_CAD_MAX_STEPS), rows = steps.concat(steps.length < AG_CAD_MAX_STEPS ? [{ day: "", channel: "email", subject: "", body: "", auto: false, blank: true }] : []);
    return "<div class=\"card\"><b>" + e(t[1]) + "</b>" + rows.map(function(s, i) {
      const p = "s_" + t[0] + "_" + i + "_";
      return "<div class=\"step\">" + (s.blank ? "<div class=\"sub\">Add a step (leave the message empty to skip)</div>" : "") + "<div class=\"row\"><label>Day <input type=\"number\" min=\"1\" max=\"60\" name=\"" + p + "day\" value=\"" + e(String(s.day)) + "\"></label>" +
        "<label>by <select name=\"" + p + "channel\"><option value=\"email\"" + (s.channel === "email" ? " selected" : "") + ">email</option><option value=\"text\"" + (s.channel === "text" ? " selected" : "") + ">text</option></select></label>" +
        "<input class=\"subj\" name=\"" + p + "subject\" placeholder=\"Subject (email steps only)\" value=\"" + e(s.subject || "") + "\">" +
        "<label><input type=\"checkbox\" name=\"" + p + "auto\" value=\"1\"" + (s.auto ? " checked" : "") + "> send by itself</label></div>" +
        "<textarea name=\"" + p + "body\" rows=\"" + (s.channel === "text" ? 3 : 5) + "\" placeholder=\"Message (leave empty to remove this step)\">" + e(s.body || "") + "</textarea></div>";
    }).join("") + "</div>";
  }).join("");
  const runRows = runs.map(function(r) {
    let n = 0; try { n = JSON.parse(r.steps_json).length; } catch (x) { n = 0; }
    return "<tr><td>" + e(r.client_name || ("#" + r.client_id)) + "<div class=\"sub\">" + e(r.agent_name || "") + "</div></td><td>" + e(r.seq) + "</td><td>" + Math.min(r.step, n) + " of " + n + "</td><td>" + (r.status === "active" ? "<span class=\"pill on\">active</span><div class=\"sub\">next " + e(String(r.next_due || "").slice(0, 10)) + "</div>" : "<span class=\"pill\">" + e(r.status) + "</span>" + (r.stop_reason ? "<div class=\"sub\">" + e(r.stop_reason) + "</div>" : "")) + "</td><td>" +
      (r.status === "active" ? "<form method=\"POST\" action=\"/follow-ups\"><input type=\"hidden\" name=\"action\" value=\"stop\"><input type=\"hidden\" name=\"run\" value=\"" + r.id + "\"><button class=\"btn\" type=\"submit\">Stop</button></form>" : "") + "</td></tr>";
  }).join("");
  return agCadPageShell("Follow-ups", "<a class=\"back\" href=\"/\">‹ Back to NRG Agent</a><h1>Follow-ups</h1>" +
    "<div class=\"sub\">After the first reply to a new lead, NRG Agent follows up on the days you set. Each step is a draft on Today for the agent who has the client, unless you tick \"send by itself\". It stops on its own when the person replies (email, text or WhatsApp), writes again, opts out, or when the agent marks their draft handled. Only replies about their inquiry, never marketing.</div>" +
    (notice ? "<div class=\"note " + (notice.ok ? "ok" : "err") + "\" role=\"status\">" + e(notice.text) + "</div>" : "") +
    "<form method=\"POST\" action=\"/follow-ups\"><input type=\"hidden\" name=\"action\" value=\"save\">" +
    "<div class=\"card\"><label style=\"display:flex;gap:10px;align-items:center;color:var(--ink);font-size:15px\"><input type=\"checkbox\" name=\"on\" value=\"1\"" + (cfg.on ? " checked" : "") + "> <b>Follow up on new leads</b></label><div class=\"sub\" style=\"margin-top:4px\">Off by default. Turning it on applies to leads that come in from now on. Steps go out between 9 am and 7 pm. A step waits while the previous draft is still on Today, so drafts never pile up. An email step sends by itself only when your Outlook or Gmail is connected (so a reply can stop it); otherwise it is drafted.</div></div>" +
    "<div class=\"sub\">Fill-ins: {first_name}, {agent_first_name}, {agent_name}, {property}.</div>" + seqHtml +
    "<div class=\"row\" style=\"margin-top:12px\"><button class=\"btn pri\" type=\"submit\">Save follow-ups</button>" + (cfg.saved ? "" : "<span class=\"sub\">These are the suggested steps; nothing is saved yet.</span>") + "</div></form>" +
    "<h2>Recent follow-ups</h2>" + (runRows ? "<div class=\"card\"><table><thead><tr><th>Client</th><th>Type</th><th>Step</th><th>Status</th><th></th></tr></thead><tbody>" + runRows + "</tbody></table></div>" : "<div class=\"sub\">None yet.</div>"));
}
async function agCadencePage(request, env, url) {
  if (!env.DB) return new Response("Not available right now.", { status: 503 });
  await agEnsureTables(env); await agCadEnsure(env);
  const html = function(s, st) { return new Response(s, { status: st || 200, headers: { "content-type": "text/html; charset=UTF-8", "cache-control": "no-store", "X-Robots-Tag": "noindex", "X-Frame-Options": "DENY", "Referrer-Policy": "same-origin" } }); };
  const user = await agSessionUser(request, env);
  if (!user) return Response.redirect(url.origin + "/", 302);
  const access = await agAccessFor(env, user, false);
  if (!access.allowed) return Response.redirect(url.origin + "/", 302);
  const tenant = await agTenantFor(env, user);
  if (!agIsOwner(tenant, user)) return html(agCadPageShell("Follow-ups", "<a class=\"back\" href=\"/\">‹ Back to NRG Agent</a><h1>Follow-ups</h1><div class=\"card\">Only the account owner sets follow-ups. Your follow-up drafts appear on Today.</div>"), 403);
  let notice = null;
  if (request.method === "POST") {
    if (request.headers.get("origin") && request.headers.get("origin") !== url.origin) return html("Forbidden.", 403);
    let form; try { form = await request.formData(); } catch (e) { form = new FormData(); }
    const action = String(form.get("action") || "");
    if (action === "stop") {
      const id = parseInt(form.get("run"), 10) || 0;
      const run = await env.DB.prepare("SELECT * FROM ag_cadence_runs WHERE id = ? AND tenant_id = ?").bind(id, tenant.id).first();
      if (run && run.status === "active") { await agCadStop(env, run, "stopped by " + (user.name || "the owner")); notice = { ok: true, text: "Stopped. No more follow-ups for that client from this run." }; }
      else notice = { ok: false, text: "That follow-up is not running." };
    } else if (action === "save") {
      const seqs = {}, problems = [];
      AG_CAD_TYPES.forEach(function(t) {
        const list = [];
        for (let i = 0; i <= AG_CAD_MAX_STEPS; i++) {
          const p = "s_" + t[0] + "_" + i + "_", body = String(form.get(p + "body") || "").trim();
          if (!body) continue;
          const day = parseInt(form.get(p + "day"), 10), channel = form.get(p + "channel") === "text" ? "text" : "email";
          if (!(day >= 1 && day <= 60)) { problems.push(t[1] + ": every step needs a day from 1 to 60."); continue; }
          list.push({ day: day, channel: channel, subject: channel === "email" ? agClip(String(form.get(p + "subject") || "").trim(), 200) || "Following up" : "", body: agClip(body, channel === "text" ? 600 : 4000), auto: form.get(p + "auto") === "1" });
        }
        list.sort(function(a, b) { return a.day - b.day; });
        for (let k = 1; k < list.length; k++) if (list[k].day === list[k - 1].day) problems.push(t[1] + ": two steps on day " + list[k].day + ".");
        seqs[t[0]] = list.slice(0, AG_CAD_MAX_STEPS);
      });
      if (problems.length) notice = { ok: false, text: problems.join(" ") + " Nothing was saved." };
      else {
        const ts = agTenantSettings(tenant), on = form.get("on") === "1";
        ts.cadences = { on: on, seqs: seqs, updated_at: agNow(), updated_by: user.id };
        await agTenantSettingsSave(env, tenant, ts);
        const autos = AG_CAD_TYPES.reduce(function(n, t) { return n + seqs[t[0]].filter(function(s) { return s.auto; }).length; }, 0);
        await agLog(env, user.id, "followups_saved", JSON.stringify({ on: on, steps: AG_CAD_TYPES.map(function(t) { return seqs[t[0]].length; }), auto: autos }));
        notice = { ok: true, text: "Saved. Follow-ups are " + (on ? "ON for new leads" + (autos ? " (" + autos + " step" + (autos === 1 ? "" : "s") + " send by itself)" : ", every step a draft") : "OFF") + "." };
      }
    }
  }
  const cfg = agCadCfg(await agTenantFor(env, user));
  const runs = ((await env.DB.prepare("SELECT r.*, c.name AS client_name, u.name AS agent_name FROM ag_cadence_runs r LEFT JOIN ag_clients c ON c.id = r.client_id LEFT JOIN ag_users u ON u.id = r.user_id WHERE r.tenant_id = ? ORDER BY r.id DESC LIMIT 25").bind(tenant.id).all()).results) || [];
  return html(agCadPageHtml(tenant, cfg, runs, notice));
}
