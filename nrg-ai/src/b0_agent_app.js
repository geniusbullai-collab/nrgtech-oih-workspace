/* NRG Agent app, Track B Phase 0 (started 2026-10-28). Served on app.nrgtech.ca by this same Worker (hostname routing).
   Source: nrg-ai/src/b0_agent_app.js + b0_agent_client.js, inserted by scripts/patch_b0_agent.py.
   Phase 0 = installable web app, email-code sign-in (beta gate = waitlist "invited"), chat with tools (tasks, clients, notes,
   drafts, Canadian calculators), Today, Clients. Connections (MLS, Outlook, Google, SMS, WhatsApp) come next. */
const AG_HOST = "app.nrgtech.ca";
const AG_TZ = "America/Toronto";
const AG_ALWAYS_ALLOWED = ["info@nrgtech.ca", "narges@ottawaidealhomes.ca", "journey-test@nrgtech.ca"];
/* Chat model configurations. "live" is what real users get; the others exist for cost/quality evaluation and can only be
   chosen by the internal test account (journey-test@nrgtech.ca). Prices: USD per million tokens (platform.claude.com pricing, 2026-10-29). */
const AG_CHAT_CONFIGS = {
  sonnet5: { model: "claude-sonnet-5", cache: false, thinking: { type: "disabled" } },
  sonnet55: { model: "claude-sonnet-5-5", cache: true, thinking: { type: "between_tools" }, effort: "low" },
  haiku55: { model: "claude-haiku-5-5", cache: true, thinking: { type: "disabled" }, effort: "medium" },
  haiku55low: { model: "claude-haiku-5-5", cache: true, thinking: { type: "disabled" }, effort: "low" }
};
const AG_LIVE_CONFIG = "haiku55";
/* Hard requests (long drafts, market write-ups, negotiation, analysis) and the "Try a better answer" retry run on this config instead. */
const AG_ESCALATE_CONFIG = "sonnet55";
/* Phase 1 step 1 (2026-11-03): tenants and connections. A tenant is one agent, team or brokerage; every user belongs to exactly one.
   Each tenant brings its own MLS® feed, CRM, phone number and (per user) mailbox as rows in ag_connections. Credentials are sealed
   with AES-GCM under the AG_TOKEN_KEY Worker secret. Ottawa Ideal Homes is tenant 1, configured as data (AG_SEED_TENANTS), not as code. */
const AG_CONNECTION_KINDS = [
  { kind: "simplyrets", label: "MLS® feed (SimplyRETS)", scope: "tenant", stage: "next" },
  { kind: "microsoft", label: "Outlook mail and calendar", scope: "user", stage: "next" },
  { kind: "google", label: "Google Calendar and Drive", scope: "user", stage: "next" },
  { kind: "fub", label: "Follow Up Boss", scope: "tenant", stage: "beta" },
  { kind: "website", label: "Website leads", scope: "tenant", stage: "beta" },
  { kind: "mailchimp", label: "Mailchimp", scope: "tenant", stage: "launch" },
  { kind: "twilio", label: "Text messages (SMS)", scope: "tenant", stage: "beta" },
  { kind: "whatsapp", label: "WhatsApp Business", scope: "tenant", stage: "beta" },
  { kind: "library", label: "Website document library", scope: "tenant", stage: "beta" }
];
const AG_SEED_TENANTS = [
  { id: 1, slug: "ottawa-ideal-homes", name: "Ottawa Ideal Homes", segment: "solo", owner_email: "narges@ottawaidealhomes.ca" }
];
const AG_HARD_RE = /\b(cma|comparative market|market (analysis|update|report|overview|conditions)|negotiat\w*|offer strategy|counter[- ]?offer|listing presentation|buyer presentation|newsletter|blog post|letter|proposal|analy[sz]e|compar(e|ison)|summari[sz]e|strategy|script|talking points|objection)\b/i;
const AG_BETTER_TEXT = "Please give me a better, more complete answer to my previous message. Do not redo anything the app notes say you already did; improve the wording or add what was missing.";
const AG_USD_CAD = 1.37;
const AG_ALERT_CAD = 10; /* email info@ once a month per agent when their AI spend passes this */
function agPickConfig(user, body, message) {
  if (user.email === "journey-test@nrgtech.ca" && AG_CHAT_CONFIGS[body.eval_config]) return { key: body.eval_config, why: "eval" };
  if (body.better === true) return { key: AG_ESCALATE_CONFIG, why: "better" };
  if (AG_HARD_RE.test(message) || message.length > 600) return { key: AG_ESCALATE_CONFIG, why: "hard" };
  return { key: AG_LIVE_CONFIG, why: null };
} /* switched from sonnet5 on 2026-11-03 after the cost benchmark (NRGTech-Offer-Proposal/nrg-agent-cost-report.html) */
const AG_PRICES = {
  "claude-sonnet-5": { in: 2, out: 10, cw: 2.5, cr: 0.2 }, "claude-sonnet-5-5": { in: 2, out: 10, cw: 2.5, cr: 0.1 },
  "claude-haiku-5-5": { in: 0.1, out: 0.5, cw: 0.125, cr: 0.01 }, "claude-opus-5": { in: 5, out: 25, cw: 6.25, cr: 0.5 }, "claude-opus-5-5": { in: 4, out: 20, cw: 5, cr: 0.2 }
};
function agCostUsd(model, u) {
  const p = AG_PRICES[model]; if (!p || !u) return null;
  return Math.round(((u.input || 0) * p.in + (u.output || 0) * p.out + (u.cacheWrite || 0) * p.cw + (u.cacheRead || 0) * p.cr) / 1e6 * 1e6) / 1e6;
}
let agTablesReady = false;

async function agEnsureTables(env) {
  if (agTablesReady) return;
  const stmts = [
    "CREATE TABLE IF NOT EXISTS ag_users (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL UNIQUE, name TEXT, segment TEXT, brokerage TEXT, settings_json TEXT, created_at TEXT NOT NULL, last_seen_at TEXT)",
    "CREATE TABLE IF NOT EXISTS ag_login_codes (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL, code_hash TEXT NOT NULL, expires_at TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, used_at TEXT, created_at TEXT NOT NULL)",
    "CREATE TABLE IF NOT EXISTS ag_sessions (token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, created_at TEXT NOT NULL, expires_at TEXT NOT NULL, user_agent TEXT)",
    "CREATE TABLE IF NOT EXISTS ag_messages (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, role TEXT NOT NULL, text TEXT, cards_json TEXT, created_at TEXT NOT NULL)",
    "CREATE TABLE IF NOT EXISTS ag_tasks (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, title TEXT NOT NULL, notes TEXT, due_date TEXT, due_time TEXT, client_id INTEGER, status TEXT NOT NULL DEFAULT 'open', source TEXT, created_at TEXT NOT NULL, done_at TEXT)",
    "CREATE TABLE IF NOT EXISTS ag_clients (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, name TEXT NOT NULL, email TEXT, phone TEXT, kind TEXT, stage TEXT, areas TEXT, budget TEXT, details TEXT, consent_type TEXT, consent_note TEXT, consent_at TEXT, last_contact_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)",
    "CREATE TABLE IF NOT EXISTS ag_notes (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, client_id INTEGER, text TEXT NOT NULL, created_at TEXT NOT NULL)",
    "CREATE TABLE IF NOT EXISTS ag_memory (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, text TEXT NOT NULL, created_at TEXT NOT NULL)",
    "CREATE TABLE IF NOT EXISTS ag_events (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, type TEXT NOT NULL, detail TEXT, created_at TEXT NOT NULL)",
    "CREATE TABLE IF NOT EXISTS ag_tenants (id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT UNIQUE, name TEXT NOT NULL, segment TEXT NOT NULL DEFAULT 'solo', owner_user_id INTEGER, settings_json TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)",
    "CREATE TABLE IF NOT EXISTS ag_connections (id INTEGER PRIMARY KEY AUTOINCREMENT, tenant_id INTEGER NOT NULL, user_id INTEGER, kind TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'not_connected', account TEXT, scopes TEXT, cred_enc TEXT, meta_json TEXT, connected_at TEXT, last_sync_at TEXT, error TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)",
    "CREATE UNIQUE INDEX IF NOT EXISTS ag_connections_key ON ag_connections (tenant_id, kind, COALESCE(user_id, 0))",
    "CREATE TABLE IF NOT EXISTS ag_push_subscriptions (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, endpoint TEXT NOT NULL UNIQUE, p256dh TEXT NOT NULL, auth TEXT NOT NULL, user_agent TEXT, created_at TEXT NOT NULL, last_ok_at TEXT, failures INTEGER NOT NULL DEFAULT 0)",
    "CREATE TABLE IF NOT EXISTS ag_jobs (name TEXT PRIMARY KEY, last_run_at TEXT, last_ok_at TEXT, last_error TEXT, last_result TEXT, runs INTEGER NOT NULL DEFAULT 0)",
    "CREATE TABLE IF NOT EXISTS ag_oauth_states (state TEXT PRIMARY KEY, user_id INTEGER NOT NULL, kind TEXT NOT NULL, created_at TEXT NOT NULL)",
    "CREATE TABLE IF NOT EXISTS ag_mail (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL, received_at TEXT NOT NULL, from_name TEXT, from_email TEXT, subject TEXT, preview TEXT, conversation_id TEXT, web_link TEXT, triage_json TEXT, urgency TEXT, client_matter INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'new', created_at TEXT NOT NULL, updated_at TEXT NOT NULL)",
    "CREATE INDEX IF NOT EXISTS ag_mail_user ON ag_mail (user_id, status, received_at)",
    "CREATE TABLE IF NOT EXISTS ag_approvals (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, kind TEXT NOT NULL, to_addr TEXT, subject TEXT, body TEXT, context TEXT, client_id INTEGER, lead_source TEXT, status TEXT NOT NULL DEFAULT 'waiting', auto INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, sent_at TEXT)",
    "CREATE INDEX IF NOT EXISTS ag_approvals_user ON ag_approvals (user_id, status, created_at)",
    "CREATE TABLE IF NOT EXISTS ag_sms (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL, client_id INTEGER, direction TEXT NOT NULL, from_number TEXT, to_number TEXT, body TEXT, status TEXT NOT NULL DEFAULT 'new', reply_to TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)",
    "CREATE INDEX IF NOT EXISTS ag_sms_user ON ag_sms (user_id, status, created_at)",
    "CREATE TABLE IF NOT EXISTS ag_listing_alerts (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, client_id INTEGER NOT NULL, mls TEXT NOT NULL, mls_id TEXT, address TEXT, price INTEGER, created_at TEXT NOT NULL, UNIQUE (client_id, mls))",
    "CREATE TABLE IF NOT EXISTS ag_documents (id INTEGER PRIMARY KEY AUTOINCREMENT, tenant_id INTEGER NOT NULL, user_id INTEGER NOT NULL, client_id INTEGER, kind TEXT, title TEXT NOT NULL, format TEXT NOT NULL, key TEXT NOT NULL, size INTEGER, spec_json TEXT, created_at TEXT NOT NULL)",
    "CREATE INDEX IF NOT EXISTS ag_documents_user ON ag_documents (user_id, id)",
    "CREATE TABLE IF NOT EXISTS ag_library (id INTEGER PRIMARY KEY AUTOINCREMENT, tenant_id INTEGER NOT NULL, user_id INTEGER NOT NULL, title TEXT NOT NULL, name TEXT NOT NULL, key TEXT NOT NULL, type TEXT, size INTEGER, category TEXT, created_at TEXT NOT NULL)",
    "CREATE INDEX IF NOT EXISTS ag_library_tenant ON ag_library (tenant_id, id)",
    "CREATE INDEX IF NOT EXISTS ag_tasks_user ON ag_tasks (user_id, status, due_date)",
    "CREATE INDEX IF NOT EXISTS ag_clients_user ON ag_clients (user_id, name)",
    "CREATE INDEX IF NOT EXISTS ag_messages_user ON ag_messages (user_id, id)"
  ];
  for (let i = 0; i < stmts.length; i++) await env.DB.prepare(stmts[i]).run();
  /* migrations: columns added after Phase 0 (checked by name, so this is safe to run on every isolate start) */
  const cols = (((await env.DB.prepare("PRAGMA table_info(ag_users)").all()).results) || []).map(function(c) { return c.name; });
  if (cols.indexOf("tenant_id") < 0) await env.DB.prepare("ALTER TABLE ag_users ADD COLUMN tenant_id INTEGER").run();
  if (cols.indexOf("role") < 0) await env.DB.prepare("ALTER TABLE ag_users ADD COLUMN role TEXT").run();
  if (cols.indexOf("last_brief_date") < 0) await env.DB.prepare("ALTER TABLE ag_users ADD COLUMN last_brief_date TEXT").run();
  if (cols.indexOf("last_wrap_date") < 0) await env.DB.prepare("ALTER TABLE ag_users ADD COLUMN last_wrap_date TEXT").run();
  if (cols.indexOf("access_json") < 0) await env.DB.prepare("ALTER TABLE ag_users ADD COLUMN access_json TEXT").run();
  if (cols.indexOf("sig_json") < 0) await env.DB.prepare("ALTER TABLE ag_users ADD COLUMN sig_json TEXT").run(); /* per-user email signature (2026-11-10) */
  const tcols = (((await env.DB.prepare("PRAGMA table_info(ag_tasks)").all()).results) || []).map(function(c) { return c.name; });
  if (tcols.indexOf("reminded_at") < 0) await env.DB.prepare("ALTER TABLE ag_tasks ADD COLUMN reminded_at TEXT").run();
  if (tcols.indexOf("mail_id") < 0) await env.DB.prepare("ALTER TABLE ag_tasks ADD COLUMN mail_id TEXT").run();
  const ccols = (((await env.DB.prepare("PRAGMA table_info(ag_clients)").all()).results) || []).map(function(c) { return c.name; });
  for (const col of [["fub_id", "INTEGER"], ["source", "TEXT"], ["tags", "TEXT"], ["fub_updated", "TEXT"], ["fub_json", "TEXT"]]) if (ccols.indexOf(col[0]) < 0) await env.DB.prepare("ALTER TABLE ag_clients ADD COLUMN " + col[0] + " " + col[1]).run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS ag_clients_fub ON ag_clients (user_id, fub_id)").run();
  /* seeded tenants (Ottawa Ideal Homes = 1): fixed ids, owner linked by email whenever the user row exists */
  for (let i = 0; i < AG_SEED_TENANTS.length; i++) {
    const t = AG_SEED_TENANTS[i], now = agNow();
    await env.DB.prepare("INSERT OR IGNORE INTO ag_tenants (id, slug, name, segment, settings_json, created_at, updated_at) VALUES (?,?,?,?,?,?,?)").bind(t.id, t.slug, t.name, t.segment, "{}", now, now).run();
    await env.DB.prepare("UPDATE ag_users SET tenant_id = ?, role = 'owner' WHERE email = ? AND tenant_id IS NULL").bind(t.id, t.owner_email).run();
    await env.DB.prepare("UPDATE ag_tenants SET owner_user_id = (SELECT id FROM ag_users WHERE email = ?) WHERE id = ? AND owner_user_id IS NULL").bind(t.owner_email, t.id).run();
  }
  try { await agBrandSeed(env); } catch (e) { /* the brand seed never blocks requests */ }
  try { await agLibrarySeed(env); } catch (e) { /* same for the OIH library link */ }
  agTablesReady = true;
}

function agJson(obj, status, headers) {
  return new Response(JSON.stringify(obj), { status: status || 200, headers: Object.assign({ "content-type": "application/json", "cache-control": "no-store" }, headers || {}) });
}
function agNow() { return new Date().toISOString(); }
async function agSha256(s) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(s)));
  return Array.from(new Uint8Array(buf)).map(function(b) { return b.toString(16).padStart(2, "0"); }).join("");
}
function agRandomHex(bytes) { const a = new Uint8Array(bytes); crypto.getRandomValues(a); return Array.from(a).map(function(b) { return b.toString(16).padStart(2, "0"); }).join(""); }
function agClip(v, n) { return String(v == null ? "" : v).trim().slice(0, n); }
function agEmailOk(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && !agPlaceholderEmail(e); }
/* Brief D (2026-11-09): kvCore (and a few CRMs) fill the email field with a placeholder such as 6478045602@kvleads.com. It is not a mailbox:
   never a client email, never a draft recipient, never a send. */
function agPlaceholderEmail(e) { return /@(kvleads\.com|kvcore\.com|placeholder\.(com|email)|[a-z0-9.-]+\.invalid)\s*$/i.test(String(e || "").trim()) || /^(no|none|na|n\/a|unknown)[-_.]?e?mail@/i.test(String(e || "").trim()); }
const AG_PLACEHOLDER_NOTE = "is a CRM placeholder (kvCore fills the email field with it), not a real mailbox. Ask for their email, or text them instead.";
function agLocalParts(d) {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: AG_TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false, weekday: "long" });
  const p = {}; f.formatToParts(d || new Date()).forEach(function(x) { p[x.type] = x.value; });
  return { date: p.year + "-" + p.month + "-" + p.day, time: (p.hour === "24" ? "00" : p.hour) + ":" + p.minute, weekday: p.weekday };
}
function agAddDays(dateStr, n) { const d = new Date(dateStr + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
async function agLog(env, userId, type, detail) {
  try { await env.DB.prepare("INSERT INTO ag_events (user_id, type, detail, created_at) VALUES (?,?,?,?)").bind(userId || null, type, agClip(detail, 1000), agNow()).run(); } catch (e) { /* logging never blocks */ }
}

/* ---------- auth: 6-digit code by email (works inside an installed app, unlike magic links on iPhone) ---------- */
/* ---------- access (go-live 2026-11-05): who may use the app, on which plan ----------
   internal (NRGTech + OIH), a paid NRG Agent tier (nrg_customers.agent_tier, from Stripe), a member of a tenant whose owner pays,
   a 14-day trial (nrg_agent_waitlist.status = trial, trial_ends), or a grandfathered invited/converted row. Everything else is blocked
   with a reason the client turns into a screen. The MLS® feed (search + alerts) belongs to Pro and up, trials and internal. */
const AG_PLAN_LABELS = { internal: "NRGTech", trial: "Free trial", invited: "Founding member", "solo-assist": "NRG Agent Assist", "solo-pro": "NRG Agent Pro", team: "NRG Agent Team", brokerage: "NRG Agent Brokerage" };
const AG_PLANS_WITH_MLS = ["internal", "trial", "invited", "solo-pro", "team", "brokerage"];
function agAccessShape(plan, reason, until, extra) {
  const allowed = !reason;
  return Object.assign({ allowed: allowed, plan: allowed ? plan : null, label: allowed ? (AG_PLAN_LABELS[plan] || plan) : null, reason: reason || null, until: until || null,
    mls: allowed && AG_PLANS_WITH_MLS.indexOf(plan) >= 0, checked_at: agNow() }, extra || {});
}
async function agAccess(env, email, depth) {
  email = String(email || "").toLowerCase();
  if (AG_ALWAYS_ALLOWED.indexOf(email) >= 0) return agAccessShape("internal");
  const now = agNow();
  let cust = null;
  try { await ensureNrgCustomersTable(env); cust = await env.DB.prepare("SELECT agent_tier, status, period_end, billing FROM nrg_customers WHERE email = ? AND agent_tier IS NOT NULL AND agent_tier <> '' AND status <> 'checkout_started' ORDER BY id DESC LIMIT 1").bind(email).first(); } catch (e) { cust = null; }
  if (cust) {
    if (cust.status === "canceled" && !(cust.period_end && cust.period_end > now)) return agAccessShape(null, "subscription_ended", cust.period_end, { plan_was: cust.agent_tier });
    return agAccessShape(cust.agent_tier, null, cust.status === "canceling" || cust.status === "canceled" ? cust.period_end : null, { billing: cust.billing || "monthly", status: cust.status, renews: cust.status === "active" || cust.status === "trialing" || cust.status === "past_due" });
  }
  /* a member of a tenant whose owner holds the plan (Team and Brokerage seats) */
  if (!depth) {
    try {
      const u = await env.DB.prepare("SELECT u.id, t.owner_user_id, o.email AS owner_email FROM ag_users u JOIN ag_tenants t ON t.id = u.tenant_id JOIN ag_users o ON o.id = t.owner_user_id WHERE u.email = ?").bind(email).first();
      if (u && u.owner_email && u.owner_email !== email) { const o = await agAccess(env, u.owner_email, 1); if (o.allowed && (o.plan === "team" || o.plan === "brokerage" || o.plan === "internal" || o.plan === "trial")) return agAccessShape(o.plan, null, o.until, { via_owner: u.owner_email, days_left: o.days_left || null }); }
    } catch (e) { /* no tenant yet */ }
  }
  let w = null;
  try { await ensureNrgAgentTrialColumns(env); w = await env.DB.prepare("SELECT status, trial_ends, plan FROM nrg_agent_waitlist WHERE email = ?").bind(email).first(); } catch (e) { w = null; }
  if (w && w.status === "trial") {
    if (w.trial_ends && w.trial_ends > now) return agAccessShape("trial", null, w.trial_ends, { days_left: Math.max(1, Math.ceil((new Date(w.trial_ends).getTime() - Date.now()) / 86400000)) });
    return agAccessShape(null, "trial_ended", w.trial_ends);
  }
  if (w && (w.status === "invited" || w.status === "converted" || w.status === "test")) return agAccessShape("invited");
  return agAccessShape(null, "no_account");
}
/* cached on ag_users.access_json for an hour; recheck=true after a payment or an admin change */
async function agAccessFor(env, user, recheck) {
  let a = null; try { a = user.access_json ? JSON.parse(user.access_json) : null; } catch (e) { a = null; }
  if (a && !recheck && a.checked_at && new Date(a.checked_at).getTime() > Date.now() - 3600 * 1000 && !(a.until && a.until < agNow() && a.allowed)) { user._access = a; return a; }
  a = await agAccess(env, user.email);
  user.access_json = JSON.stringify(a); user._access = a;
  try { await env.DB.prepare("UPDATE ag_users SET access_json = ? WHERE id = ?").bind(user.access_json, user.id).run(); } catch (e) { /* cache only */ }
  return a;
}
function agAccessPublic(a) {
  if (!a) return null;
  return { allowed: a.allowed, plan: a.plan, label: a.label, reason: a.reason, until: a.until, days_left: a.days_left || null, mls: !!a.mls, billing: a.billing || null, renews: !!a.renews, status: a.status || null, via_owner: a.via_owner || null,
    pricing_url: "https://nrgtech.ca/pricing?tab=agent", billing_url: "https://nrgtech.ca/billing", trial_url: "https://nrgtech.ca/nrg-agent#waitlist" };
}
async function agIsAllowed(env, email) { return (await agAccess(env, email)).allowed; }

async function agAuthStart(request, env) {
  let body = {}; try { body = await request.json(); } catch (e) { return agJson({ ok: false, error: "Invalid request." }, 400); }
  const email = agClip(body.email, 200).toLowerCase();
  if (!agEmailOk(email)) return agJson({ ok: false, error: "Enter a valid email address." }, 400);
  const access = await agAccess(env, email);
  if (!access.allowed) {
    const msg = access.reason === "trial_ended" ? "Your free trial has ended. Pick a plan at nrgtech.ca/nrg-agent and you're back in within minutes; everything you added is still here."
      : access.reason === "subscription_ended" ? "Your NRG Agent subscription has ended. Restart it at nrgtech.ca/nrg-agent and sign in again."
      : "We don't have an NRG Agent account for this email. Start the free " + OFFER_2027.terms.trialDays + "-day trial at nrgtech.ca/nrg-agent, no card needed.";
    return agJson({ ok: false, waitlist: true, reason: access.reason, error: msg }, 403);
  }
  const hourAgo = new Date(Date.now() - 3600 * 1000).toISOString();
  const recent = await env.DB.prepare("SELECT COUNT(*) AS c FROM ag_login_codes WHERE email = ? AND created_at > ?").bind(email, hourAgo).first();
  if (recent && recent.c >= 6) return agJson({ ok: false, error: "Too many codes requested. Try again in an hour." }, 429);
  const code = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
  await env.DB.prepare("INSERT INTO ag_login_codes (email, code_hash, expires_at, created_at) VALUES (?,?,?,?)")
    .bind(email, await agSha256(email + ":" + code), new Date(Date.now() + 10 * 60 * 1000).toISOString(), agNow()).run();
  if (email !== "journey-test@nrgtech.ca") {
    if (!env.RESEND_API_KEY) return agJson({ ok: false, error: "Email isn't configured. Please contact info@nrgtech.ca." }, 503);
    const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { "content-type": "application/json", "Authorization": "Bearer " + env.RESEND_API_KEY },
      body: JSON.stringify({ from: "NRG Agent <hello@send.nrgtech.ca>", to: [email], reply_to: "info@nrgtech.ca", subject: "Your NRG Agent sign-in code: " + code,
        html: "<div style=\"font-family:Inter,Arial,sans-serif;font-size:15px;color:#13131a;line-height:1.6\"><p>Your NRG Agent sign-in code is</p><p style=\"font-size:32px;font-weight:700;letter-spacing:6px;color:#1f7d90;margin:8px 0\">" + code + "</p><p>It expires in 10 minutes. If you didn't ask for it, you can ignore this email.</p><p style=\"color:#676a76\">NRG Agent by NRGTech</p></div>" }) });
    if (!r.ok) return agJson({ ok: false, error: "We couldn't send the code. Please try again." }, 502);
  }
  await agLog(env, null, "code_sent", email);
  return agJson({ ok: true });
}

async function agAuthVerify(request, env) {
  let body = {}; try { body = await request.json(); } catch (e) { return agJson({ ok: false, error: "Invalid request." }, 400); }
  const email = agClip(body.email, 200).toLowerCase();
  const code = agClip(body.code, 12).replace(/\D/g, "");
  if (!agEmailOk(email) || code.length !== 6) return agJson({ ok: false, error: "Enter the 6-digit code from the email." }, 400);
  const row = await env.DB.prepare("SELECT * FROM ag_login_codes WHERE email = ? AND used_at IS NULL ORDER BY id DESC LIMIT 1").bind(email).first();
  if (!row || row.expires_at < agNow()) return agJson({ ok: false, error: "That code has expired. Ask for a new one." }, 400);
  if (row.attempts >= 5) return agJson({ ok: false, error: "Too many tries. Ask for a new code." }, 429);
  if (row.code_hash !== await agSha256(email + ":" + code)) {
    await env.DB.prepare("UPDATE ag_login_codes SET attempts = attempts + 1 WHERE id = ?").bind(row.id).run();
    return agJson({ ok: false, error: "That code doesn't match. Check the latest email and try again." }, 400);
  }
  await env.DB.prepare("UPDATE ag_login_codes SET used_at = ? WHERE id = ?").bind(agNow(), row.id).run();
  let user = await env.DB.prepare("SELECT * FROM ag_users WHERE email = ?").bind(email).first();
  if (!user) {
    let name = null, segment = "solo", brokerage = null;
    try { const w = await env.DB.prepare("SELECT name, segment, company FROM nrg_agent_waitlist WHERE email = ?").bind(email).first(); if (w) { name = w.name; segment = w.segment || "solo"; brokerage = w.company; } } catch (e) { /* optional */ }
    if (!name && email === "narges@ottawaidealhomes.ca") { name = "Narges Shahsavarani"; brokerage = "Royal LePage Team Realty"; }
    await env.DB.prepare("INSERT INTO ag_users (email, name, segment, brokerage, settings_json, created_at) VALUES (?,?,?,?,?,?)").bind(email, name, segment, brokerage, "{}", agNow()).run();
    user = await env.DB.prepare("SELECT * FROM ag_users WHERE email = ?").bind(email).first();
  }
  const token = agRandomHex(32);
  await env.DB.prepare("INSERT INTO ag_sessions (token_hash, user_id, created_at, expires_at, user_agent) VALUES (?,?,?,?,?)")
    .bind(await agSha256(token), user.id, agNow(), new Date(Date.now() + 90 * 86400 * 1000).toISOString(), agClip(request.headers.get("user-agent"), 200)).run();
  const tenant = await agTenantFor(env, user);
  const access = await agAccessFor(env, user, true);
  await agLog(env, user.id, "signed_in", "tenant " + tenant.id + " plan " + (access.plan || access.reason));
  return agJson({ ok: true, user: agPublicUser(user, tenant), access: agAccessPublic(access) }, 200, { "set-cookie": "ag_session=" + token + "; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=" + (90 * 86400) });
}

async function agSessionUser(request, env) {
  const m = /(?:^|;\s*)ag_session=([a-f0-9]{64})/.exec(request.headers.get("cookie") || "");
  if (!m) return null;
  const s = await env.DB.prepare("SELECT s.expires_at, u.* FROM ag_sessions s JOIN ag_users u ON u.id = s.user_id WHERE s.token_hash = ?").bind(await agSha256(m[1])).first();
  if (!s || s.expires_at < agNow()) return null;
  if (!s.tenant_id) await agTenantFor(env, s); /* users from before Phase 1 get their tenant on first request */
  return s;
}
function agPublicUser(u, tenant) {
  return { id: u.id, email: u.email, name: u.name || "", segment: u.segment || "solo", brokerage: u.brokerage || "", settings: agSettings(u),
    tenant: tenant ? { id: tenant.id, name: tenant.name, segment: tenant.segment, role: u.role || "member" } : null, brand: agBrandPublic(tenant), signature: agSigGet(u).mode };
}
const AG_BRIEF_TIMES = ["off", "06:00", "06:30", "07:00", "07:30", "08:00", "08:30", "09:00"];
function agSettings(u) {
  let s = {}; try { s = u.settings_json ? JSON.parse(u.settings_json) : {}; } catch (e) { s = {}; }
  return { brief_time: AG_BRIEF_TIMES.indexOf(s.brief_time) >= 0 ? s.brief_time : "07:30", autopilot_after_hours: s.autopilot_after_hours === true, evening_wrap: s.evening_wrap !== false, setup_hidden: s.setup_hidden === true };
}
function agMinutes(hhmm) { const m = /^(\d{2}):(\d{2})$/.exec(hhmm || ""); return m ? parseInt(m[1], 10) * 60 + parseInt(m[2], 10) : null; }

/* ---------- tenants ---------- */
/* Returns the user's tenant, creating one when they have none: a seeded tenant when their email owns one, otherwise a tenant of their own. */
async function agTenantFor(env, user) {
  if (user.tenant_id) {
    const t = await env.DB.prepare("SELECT * FROM ag_tenants WHERE id = ?").bind(user.tenant_id).first();
    if (t) return t;
  }
  const now = agNow();
  const seed = AG_SEED_TENANTS.filter(function(s) { return s.owner_email === user.email; })[0];
  let id;
  if (seed) {
    id = seed.id;
    await env.DB.prepare("UPDATE ag_tenants SET owner_user_id = ?, updated_at = ? WHERE id = ? AND owner_user_id IS NULL").bind(user.id, now, id).run();
  } else {
    const r = await env.DB.prepare("INSERT INTO ag_tenants (slug, name, segment, owner_user_id, settings_json, created_at, updated_at) VALUES (?,?,?,?,?,?,?)")
      .bind(null, agClip(user.name, 120) || user.email, user.segment || "solo", user.id, "{}", now, now).run();
    id = r.meta.last_row_id;
  }
  await env.DB.prepare("UPDATE ag_users SET tenant_id = ?, role = 'owner' WHERE id = ?").bind(id, user.id).run();
  user.tenant_id = id; user.role = "owner";
  return await env.DB.prepare("SELECT * FROM ag_tenants WHERE id = ?").bind(id).first();
}

/* ---------- sealed credentials: AES-GCM under the AG_TOKEN_KEY secret (64 hex chars = raw key; anything else is hashed to one) ---------- */
let agKeyCache = null;
async function agTokenKey(env) {
  const src = String(env.AG_TOKEN_KEY || "").trim();
  if (!src) return null;
  if (agKeyCache && agKeyCache.src === src) return agKeyCache.key;
  const raw = /^[0-9a-f]{64}$/i.test(src) ? Uint8Array.from(src.match(/../g), function(h) { return parseInt(h, 16); }) : new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(src)));
  const key = await crypto.subtle.importKey("raw", raw, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
  agKeyCache = { src: src, key: key };
  return key;
}
function agB64(bytes) { let s = ""; for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return btoa(s); }
function agUnB64(s) { return Uint8Array.from(atob(s), function(c) { return c.charCodeAt(0); }); }
/* aad ties the sealed value to its row (tenant + kind + user), so a blob copied to another row will not open */
async function agSeal(env, obj, aad) {
  const key = await agTokenKey(env);
  if (!key) throw new Error("AG_TOKEN_KEY is not set");
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv, additionalData: new TextEncoder().encode(aad || "") }, key, new TextEncoder().encode(JSON.stringify(obj))));
  return "v1." + agB64(iv) + "." + agB64(ct);
}
async function agOpen(env, sealed, aad) {
  const key = await agTokenKey(env);
  if (!key) throw new Error("AG_TOKEN_KEY is not set");
  const p = String(sealed || "").split(".");
  if (p.length !== 3 || p[0] !== "v1") throw new Error("Unreadable sealed value");
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: agUnB64(p[1]), additionalData: new TextEncoder().encode(aad || "") }, key, agUnB64(p[2]));
  return JSON.parse(new TextDecoder().decode(pt));
}

/* ---------- connections (per tenant; mailbox kinds are per user inside the tenant) ---------- */
function agKindDef(kind) { return AG_CONNECTION_KINDS.filter(function(k) { return k.kind === kind; })[0] || null; }
function agConnAad(tenantId, kind, userId) { return "ag_connections:" + tenantId + ":" + kind + ":" + (userId || 0); }
function agConnOwner(def, user) { return def.scope === "user" ? user.id : null; }
async function agConnectionRow(env, tenantId, kind, userId) {
  return await env.DB.prepare("SELECT * FROM ag_connections WHERE tenant_id = ? AND kind = ? AND COALESCE(user_id, 0) = ?").bind(tenantId, kind, userId || 0).first();
}
function agConnectionPublic(def, row) {
  let meta = {}; try { meta = row && row.meta_json ? JSON.parse(row.meta_json) : {}; } catch (e) { meta = {}; }
  const preset = def.kind === "simplyrets" && meta.preset && AG_AREA_PRESETS[meta.preset] ? AG_AREA_PRESETS[meta.preset].label : null;
  const fubText = def.kind === "fub" && row ? (row.account || "Follow Up Boss") + " · " + (meta.imported || 0) + " contacts imported" + (meta.cursor && !meta.cursor.full_done ? " (first import running)" : "") : null;
  const smsText = def.kind === "twilio" && row ? "Your number: " + (meta.pretty || row.account) : null;
  const webText = def.kind === "website" && row ? "Leads from " + (meta.label || row.account) + " arrive here with a reply drafted" : null;
  const mcText = def.kind === "mailchimp" && row ? (meta.list_name ? "Audience \"" + meta.list_name + "\"" + (meta.member_count ? " · " + meta.member_count + " members" : "") + " · consent synced" : "Key saved, audience not chosen yet") : null;
  const msText = def.kind === "microsoft" && row ? row.account + (agDriveReady(row) ? " · mail, calendar, OneDrive" : " · reconnect to add OneDrive") : null;
  return { kind: def.kind, label: def.label, scope: def.scope, stage: def.stage, status: row ? row.status : "not_connected", account: row ? (def.kind === "simplyrets" ? (meta.site_label || "MLS® feed") + (preset ? " · " + preset : "") : def.kind === "fub" ? fubText : def.kind === "twilio" ? smsText : def.kind === "website" ? webText : def.kind === "microsoft" ? msText : def.kind === "mailchimp" ? mcText : row.account) : null,
    connected_at: row ? row.connected_at : null, last_sync_at: row ? row.last_sync_at : null, error: row ? row.error : null, managed: def.kind === "simplyrets" || def.kind === "fub" || def.kind === "twilio" || def.kind === "website" || def.kind === "mailchimp" };
}
/* Every kind the model knows, with this user's view of its status (tenant-wide rows plus their own mailbox rows). */
async function agConnectionList(env, tenant, user) {
  const rows = ((await env.DB.prepare("SELECT * FROM ag_connections WHERE tenant_id = ? AND (user_id IS NULL OR user_id = ?)").bind(tenant.id, user.id).all()).results) || [];
  return AG_CONNECTION_KINDS.map(function(def) {
    const row = rows.filter(function(r) { return r.kind === def.kind && (r.user_id || 0) === (agConnOwner(def, user) || 0); })[0] || null;
    return agConnectionPublic(def, row);
  });
}
/* Store (or replace) a connection's credentials. data = { credentials: object, account, scopes, meta, status } */
async function agConnectionSave(env, tenant, user, kind, data) {
  const def = agKindDef(kind);
  if (!def) throw new Error("Unknown connection kind " + kind);
  const owner = agConnOwner(def, user), now = agNow();
  const sealed = data.credentials ? await agSeal(env, data.credentials, agConnAad(tenant.id, kind, owner)) : null;
  const existing = await agConnectionRow(env, tenant.id, kind, owner);
  const status = data.status || "connected", account = agClip(data.account, 200) || null, scopes = agClip(data.scopes, 1000) || null, meta = data.meta ? JSON.stringify(data.meta) : null;
  if (existing) {
    await env.DB.prepare("UPDATE ag_connections SET status = ?, account = ?, scopes = ?, cred_enc = ?, meta_json = ?, connected_at = CASE WHEN status = 'connected' AND connected_at IS NOT NULL THEN connected_at ELSE ? END, error = NULL, updated_at = ? WHERE id = ?")
      .bind(status, account, scopes, sealed, meta, now, now, existing.id).run();
    return existing.id;
  }
  const r = await env.DB.prepare("INSERT INTO ag_connections (tenant_id, user_id, kind, status, account, scopes, cred_enc, meta_json, connected_at, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)")
    .bind(tenant.id, owner, kind, status, account, scopes, sealed, meta, now, now, now).run();
  return r.meta.last_row_id;
}
/* The connection with its credentials opened, or null when it is not connected. Callers refresh tokens and write back with agConnectionSave. */
async function agConnectionGet(env, tenant, user, kind) {
  const def = agKindDef(kind);
  if (!def) return null;
  const row = await agConnectionRow(env, tenant.id, kind, agConnOwner(def, user));
  if (!row || row.status !== "connected" || !row.cred_enc) return null;
  let credentials = null, meta = null;
  try { credentials = await agOpen(env, row.cred_enc, agConnAad(tenant.id, kind, row.user_id)); } catch (e) { await agConnectionError(env, row.id, "Stored credentials could not be read; reconnect."); return null; }
  try { meta = row.meta_json ? JSON.parse(row.meta_json) : null; } catch (e) { meta = null; }
  return { id: row.id, kind: kind, account: row.account, scopes: row.scopes, credentials: credentials, meta: meta, connected_at: row.connected_at, last_sync_at: row.last_sync_at };
}
async function agConnectionError(env, id, message) {
  await env.DB.prepare("UPDATE ag_connections SET status = 'error', error = ?, updated_at = ? WHERE id = ?").bind(agClip(message, 300), agNow(), id).run();
}
async function agConnectionTouch(env, id) {
  await env.DB.prepare("UPDATE ag_connections SET last_sync_at = ?, updated_at = ? WHERE id = ?").bind(agNow(), agNow(), id).run();
}
async function agConnectionDisconnect(env, tenant, user, kind) {
  const def = agKindDef(kind);
  if (!def) return false;
  const row = await agConnectionRow(env, tenant.id, kind, agConnOwner(def, user));
  if (!row) return false;
  await env.DB.prepare("UPDATE ag_connections SET status = 'disconnected', cred_enc = NULL, error = NULL, updated_at = ? WHERE id = ?").bind(agNow(), row.id).run();
  await agLog(env, user.id, "connection_disconnected", kind);
  return true;
}
/* GET /api/connections, POST /api/connections/<kind>/disconnect, and the test account's seal/unseal self-test (run live by the journey test). */
async function agConnectionsApi(request, env, user, path) {
  const tenant = await agTenantFor(env, user);
  if (path === "/api/connections") {
    const list = await agConnectionList(env, tenant, user), ts = agTenantSettings(tenant);
    list.forEach(function(c) { if (c.kind === "simplyrets" && c.status !== "connected" && ts.feed_request && !ts.feed_request.done_at) c.requested = { board: ts.feed_request.board, at: ts.feed_request.at }; });
    return agJson({ ok: true, encryption: !!env.AG_TOKEN_KEY, owner: agIsOwner(tenant, user), tenant: { id: tenant.id, name: tenant.name, segment: tenant.segment, role: user.role || "member" }, connections: list });
  }
  const m = path.match(/^\/api\/connections\/([a-z]+)\/(disconnect|selftest)$/);
  if (!m || request.method !== "POST") return agJson({ ok: false, error: "Not found." }, 404);
  if (m[2] === "disconnect" && agKindDef(m[1]) && agKindDef(m[1]).scope === "tenant" && !agIsOwner(tenant, user)) return agJson({ ok: false, error: "Only the account owner can disconnect this." }, 403);
  if (m[2] === "disconnect") return agJson({ ok: await agConnectionDisconnect(env, tenant, user, m[1]) });
  if (user.email !== "journey-test@nrgtech.ca") return agJson({ ok: false, error: "Not found." }, 404);
  const probe = { token: agRandomHex(16), at: agNow() };
  try {
    await agConnectionSave(env, tenant, user, m[1], { credentials: probe, account: "selftest", scopes: "none" });
    const back = await agConnectionGet(env, tenant, user, m[1]);
    const ok = !!(back && back.credentials && back.credentials.token === probe.token);
    const list = await agConnectionList(env, tenant, user);
    await agConnectionDisconnect(env, tenant, user, m[1]);
    await env.DB.prepare("DELETE FROM ag_connections WHERE tenant_id = ? AND kind = ? AND account = 'selftest'").bind(tenant.id, m[1]).run();
    return agJson({ ok: ok, roundtrip: ok, listed: list.filter(function(c) { return c.kind === m[1]; })[0] || null });
  } catch (e) { return agJson({ ok: false, error: String(e && e.message || e) }, 500); }
}

/* ---------- MLS® feed per tenant through SimplyRETS (Phase 1 step 4, 2026-11-04) ----------
   One sealed `simplyrets` connection per tenant (key + secret), set by NRGTech staff in Admin → Customers, with an area preset
   and a listing-page link template. Rules learned on the OIH site (memory project_near_search_areas, project_mls_number_display):
   `type=RES,CND` returns RES only, so "any" is two passes; townhouses live in both classes; detached vs semi is sub-type text;
   land is RES + UnimprovedLand; areas are MLS districts inside a measured map box; show listingId, link with mlsId. */
const AG_FEED_API = "https://api.simplyrets.com";
const AG_AREA_PRESETS = {
  /* bounds = the whole board region: the PropTx feed is province-wide, so searches with no area or free text stay inside it;
     region = every OREB listing carries a 4-digit numeric district ("9004 - Kanata - …"), which other boards' areas do not */
  ottawa: { label: "Ottawa (OREB)", query: { counties: "Ottawa" }, bounds: { north: 45.62, south: 44.93, west: -76.45, east: -75.15 }, region: "^\\d{4}\\b", areas: [
    { key: "ottawa", label: "Ottawa (whole region)", aliases: ["ottawa", "anywhere", "all", "ottawa area", "city of ottawa"], district: "^\\d{4}\\b", nameMatch: null, cityMatch: null, box: { north: 45.62, south: 44.93, west: -76.45, east: -75.15 } },
    { key: "kanata", label: "Kanata", aliases: ["kanata"], district: "^90\\d{2}\\b", box: { north: 45.45, south: 45.25, west: -76.04, east: -75.81 } },
    { key: "stittsville", label: "Stittsville", aliases: ["stittsville"], district: "^82(01|02|03|07|11)\\b", box: { north: 45.33, south: 45.18, west: -76.00, east: -75.85 } },
    { key: "barrhaven", label: "Barrhaven", aliases: ["barrhaven"], district: "^77\\d{2}\\b", box: { north: 45.32, south: 45.21, west: -75.81, east: -75.67 } },
    { key: "nepean", label: "Nepean", aliases: ["nepean"], district: "^7\\d{3}\\b", box: { north: 45.405, south: 45.215, west: -75.875, east: -75.655 } },
    { key: "orleans", label: "Orleans", aliases: ["orleans", "orléans"], district: "^(11\\d{2}|20\\d{2})\\b", cityMatch: "orleans", box: { north: 45.56, south: 45.31, west: -75.60, east: -75.26 } },
    { key: "manotick", label: "Manotick", aliases: ["manotick"], district: "^800[1-5]\\b", box: { north: 45.27, south: 45.14, west: -75.75, east: -75.60 } },
    { key: "downtown", label: "Centretown & Downtown", aliases: ["downtown", "centretown", "ottawa centre", "the glebe", "glebe", "sandy hill", "byward", "lower town", "golden triangle", "old ottawa south", "ottawa east"], district: "^4[0-5]\\d{2}\\b", box: { north: 45.45, south: 45.375, west: -75.765, east: -75.635 } },
    { key: "westboro", label: "Westboro & Hintonburg", aliases: ["westboro", "hintonburg", "wellington village", "hampton park", "mechanicsville"], nameMatch: "westboro|hintonburg|hampton park|mechanicsville|wellington village|tunney", box: { north: 45.425, south: 45.36, west: -75.79, east: -75.68 } }
  ] }
};
function agFeedPreset(meta) { return (meta && AG_AREA_PRESETS[meta.preset]) || null; }
function agFeedArea(preset, text) {
  if (!preset || !text) return null;
  const t = String(text).trim().toLowerCase().replace(/^(in|near|around)\s+/, "");
  return preset.areas.filter(function(a) { return a.aliases.indexOf(t) >= 0 || a.key === t; })[0] || null;
}
function agAreaTest(area) {
  if (!area || (!area.district && !area.nameMatch && !area.cityMatch)) return function() { return true; };
  const d = area.district ? new RegExp(area.district) : null, n = area.nameMatch ? new RegExp(area.nameMatch, "i") : null, c = area.cityMatch ? new RegExp(area.cityMatch, "i") : null;
  return function(l) { const mls = String(l.mls && l.mls.area || ""), city = String(l.address && l.address.city || ""); return (d && d.test(mls)) || (n && n.test(mls)) || (c && c.test(city + " " + mls)) || false; };
}
/* Which feed passes a property-type word needs (never ask for RES,CND together: SimplyRETS answers RES only). */
function agFeedPasses(type) {
  const t = String(type || "any").toLowerCase();
  if (/condo|apartment/.test(t)) return [{ type: "CND" }];
  if (/town|row/.test(t)) return [{ type: "RES", subtype: "Townhouse" }, { type: "CND", subtype: "Townhouse" }];
  if (/land|lot/.test(t)) return [{ type: "RES", subtype: "UnimprovedLand" }];
  if (/semi/.test(t)) return [{ type: "RES", subtype: "SingleFamilyResidence", textMatch: /semi/i }];
  if (/detached|house|single|bungalow/.test(t)) return [{ type: "RES", subtype: "SingleFamilyResidence", textMatch: /semi/.test(t) ? /semi/i : null, textExclude: /semi/i }];
  if (/multi|duplex|triplex/.test(t)) return [{ type: "RES", subtype: "Duplex" }, { type: "RES", subtype: "Triplex" }];
  if (/rent|lease/.test(t)) return [{ type: "RNT" }];
  return [{ type: "RES" }, { type: "CND" }];
}
/* This feed files some leases under RES/CND with the monthly rent as the list price; RNT is the proper rental type. */
function agFeedIsLease(p) {
  const pr = p.property || {}, price = Number(p.listPrice) || 0;
  if (pr.type === "RNT") return true;
  if (/lease|rent/i.test(String(p.transactionType || p.leaseType || pr.transactionType || ""))) return true;
  return price > 0 && price < 20000 && pr.subType !== "UnimprovedLand";
}
function agListingSimple(p, meta) {
  const pr = p.property || {}, ad = p.address || {}, mls = p.mls || {};
  const baths = (Number(pr.bathsFull) || 0) + (Number(pr.bathsHalf) || 0) * 0.5;
  const tpl = (meta && meta.listing_url) || "";
  return { mls: p.listingId || null, mlsId: p.mlsId != null ? String(p.mlsId) : null, address: ad.full || [ad.streetNumberText || ad.streetNumber, ad.streetName].filter(Boolean).join(" "), city: ad.city || null, area: mls.area || null,
    price: Number(p.listPrice) || null, beds: pr.bedrooms != null ? Number(pr.bedrooms) : null, baths: baths || null, sqft: Number(pr.area) || null, type: pr.subTypeText || pr.subType || pr.type || null,
    photo: (p.photos && p.photos[0]) || null, sold_price: p.sales && p.sales.closePrice != null ? Number(p.sales.closePrice) || null : null, sold_date: String((p.sales && p.sales.closeDate) || "").slice(0, 10) || null, listed: String(mls.originalEntryTimestamp || p.listDate || "").slice(0, 10) || null, updated: String(p.modified || "").slice(0, 10) || null, dom: mls.daysOnMarket != null ? Number(mls.daysOnMarket) : null, status: mls.status || null, status_text: mls.statusText || null, cls: pr.type || null, lease: agFeedIsLease(p),
    url: tpl && p.mlsId != null ? tpl.replace("{mlsId}", encodeURIComponent(String(p.mlsId))).replace("{mls}", encodeURIComponent(String(p.listingId || ""))) : null };
}
async function agFeedPage(creds, qs, budget) {
  for (let attempt = 0; attempt < 3; attempt++) {
    budget.spent++;
    let r;
    try { r = await fetch(AG_FEED_API + "/properties?" + qs.toString(), { headers: { "Authorization": "Basic " + btoa(creds.key + ":" + creds.secret), "Accept": "application/json" }, signal: AbortSignal.timeout(budget.timeoutMs || 9000) }); }
    catch (e) { if (attempt === 2 || budget.spent >= budget.max) throw new Error("The MLS® feed took too long to answer."); continue; }
    if (r.ok) return await r.json();
    if (r.status === 401 || r.status === 403) { const e = new Error("The MLS® feed refused the credentials."); e.status = r.status; throw e; }
    if (r.status < 500 && r.status !== 429) { const e = new Error("The MLS® feed rejected the search (HTTP " + r.status + ")."); e.status = r.status; throw e; }
    if (attempt === 2 || budget.spent >= budget.max) { const e = new Error("The MLS® feed is not answering right now (HTTP " + r.status + ")."); e.status = r.status; throw e; }
    await new Promise(function(res) { setTimeout(res, 250 * (attempt + 1)); });
  }
  return { };
}
/* The tenant's feed connection, or null. Credentials are opened only here. */
async function agFeedConn(env, tenant) { return await agConnectionGet(env, tenant, { id: null }, "simplyrets"); }
/* Search the tenant's feed. params: area, type, min_price, max_price, min_beds, min_baths, status (active|sold), max_results, sort (newest|price_asc|price_desc), days (listed within N days). */
async function agFeedSearch(env, tenant, params, conn) {
  conn = conn || await agFeedConn(env, tenant);
  if (!conn) return { error: "No MLS® feed is connected for this account yet." };
  const meta = conn.meta || {}, preset = agFeedPreset(meta);
  let area = agFeedArea(preset, params.area);
  const freeText = params.area && !area ? agClip(params.area, 80) : null;
  /* no named area (or free text): still stay inside the board's region when the preset defines one */
  if (!area && preset && preset.bounds) area = { key: "region", label: freeText ? freeText : preset.label, district: preset.region || null, nameMatch: null, cityMatch: null, box: preset.bounds };
  const passes = agFeedPasses(params.type);
  const maxResults = Math.min(Math.max(Number(params.max_results) || 8, 1), 20);
  const budget = { spent: 0, max: 8 }, pagesPerPass = area && area.box ? 3 : 2;
  const test = agAreaTest(area);
  const seen = {}, found = [];
  let truncated = false;
  const runPass = async function(pass) {
    for (let page = 0; page < pagesPerPass; page++) {
      if (budget.spent >= budget.max) { truncated = true; break; }
      const qs = new URLSearchParams();
      qs.set("limit", "100"); qs.set("offset", String(page * 100)); qs.set("status", params.status === "sold" ? "Closed" : "Active");
      qs.set("sort", params.sort === "price_asc" ? "listprice" : params.sort === "price_desc" ? "-listprice" : "-modified"); /* listDate is empty on this feed's active listings */
      if (preset && preset.query) Object.keys(preset.query).forEach(function(k) { qs.set(k, preset.query[k]); });
      qs.set("type", pass.type); if (pass.subtype) qs.set("subtype", pass.subtype);
      if (params.min_price) qs.set("minprice", String(Math.round(Number(params.min_price))));
      if (params.max_price) qs.set("maxprice", String(Math.round(Number(params.max_price))));
      if (params.min_beds) qs.set("minbeds", String(Math.round(Number(params.min_beds))));
      if (params.min_baths) qs.set("minbaths", String(Math.round(Number(params.min_baths))));
      if (freeText) qs.set("q", freeText);
      if (area && area.box) [[area.box.north, area.box.west], [area.box.north, area.box.east], [area.box.south, area.box.east], [area.box.south, area.box.west]].forEach(function(c) { qs.append("points", c[0] + "," + c[1]); });
      const rows = await agFeedPage(conn.credentials, qs, budget);
      const list = Array.isArray(rows) ? rows : [];
      list.forEach(function(p) {
        const key = String(p.mlsId || p.listingId);
        if (seen[key]) return;
        const txt = String(p.property && p.property.subTypeText || "");
        if (pass.textMatch && !pass.textMatch.test(txt)) return;
        if (pass.textExclude && pass.textExclude.test(txt)) return;
        if (!test(p)) return;
        if (pass.type && (p.property || {}).type !== pass.type) return; /* the feed's type filter is a loose class match: enforce it */
        if (pass.type !== "RNT" && params.type !== "rental" && agFeedIsLease(p)) return;
        const when = (p.mls && p.mls.originalEntryTimestamp) || p.listDate || p.modified; /* originalEntryTimestamp = the real listing date on this feed */
        if (params.days && (!when || new Date(when).getTime() < Date.now() - Number(params.days) * 86400 * 1000)) return;
        seen[key] = true; found.push(agListingSimple(p, meta));
      });
      if (list.length < 100) break;
      if (page === pagesPerPass - 1) truncated = true;
    }
  };
  await Promise.all(passes.map(runPass));
  if (params.sort === "price_asc") found.sort(function(a, b) { return (a.price || 0) - (b.price || 0); });
  else if (params.sort === "price_desc") found.sort(function(a, b) { return (b.price || 0) - (a.price || 0); });
  else found.sort(function(a, b) { return String(b.listed || b.updated || "").localeCompare(String(a.listed || a.updated || "")); });
  return { area: area ? area.label : (freeText || (preset ? preset.label : "the feed")), type: params.type || "any", total: found.length, truncated: truncated, listings: found.slice(0, maxResults), site: meta.site_label || null };
}
/* Admin → Customers: tenants with their feed status, and the form to set a tenant's SimplyRETS feed. */
async function agAdminTenantRows(env) {
  await agEnsureTables(env);
  const tenants = ((await env.DB.prepare("SELECT t.*, (SELECT COUNT(*) FROM ag_users u WHERE u.tenant_id = t.id) AS users, (SELECT email FROM ag_users o WHERE o.id = t.owner_user_id) AS owner_email FROM ag_tenants t ORDER BY t.id").all()).results) || [];
  const conns = ((await env.DB.prepare("SELECT tenant_id, kind, status, account, meta_json, last_sync_at, error FROM ag_connections WHERE user_id IS NULL").all()).results) || [];
  let leadEvents = []; try { leadEvents = ((await env.DB.prepare("SELECT user_id, type, detail, created_at FROM ag_events WHERE type IN ('lead_in','lead_refused') ORDER BY id DESC LIMIT 300").all()).results) || []; } catch (e) { leadEvents = []; }
  const out = tenants.map(function(t) {
    const feed = conns.filter(function(c) { return c.tenant_id === t.id && c.kind === "simplyrets"; })[0] || null;
    const fub = conns.filter(function(c) { return c.tenant_id === t.id && c.kind === "fub"; })[0] || null;
    let meta = {}; try { meta = feed && feed.meta_json ? JSON.parse(feed.meta_json) : {}; } catch (e) { meta = {}; }
    let fmeta = {}; try { fmeta = fub && fub.meta_json ? JSON.parse(fub.meta_json) : {}; } catch (e) { fmeta = {}; }
    let tset = {}; try { tset = t.settings_json ? JSON.parse(t.settings_json) : {}; } catch (e) { tset = {}; }
    return { id: t.id, name: t.name, segment: t.segment, owner_email: t.owner_email, users: t.users, feed_request: tset.feed_request && !tset.feed_request.done_at ? tset.feed_request : null, feed: feed ? { status: feed.status, account: feed.account, preset: meta.preset || null, listing_url: meta.listing_url || null, site_label: meta.site_label || null, last_sync_at: feed.last_sync_at, error: feed.error } : null,
      fub: fub ? { status: fub.status, account: fub.account, imported: fmeta.imported || 0, total: fmeta.total || null, mode: fmeta.stats ? fmeta.stats.mode : null, last_sync_at: fub.last_sync_at, error: fub.error } : null,
      sms: (function() { const r = conns.filter(function(c) { return c.tenant_id === t.id && c.kind === "twilio"; })[0]; if (!r) return null; let m = {}; try { m = r.meta_json ? JSON.parse(r.meta_json) : {}; } catch (e) { m = {}; } return { status: r.status, number: r.account, pretty: m.pretty || r.account, friendly: m.friendly || null }; })(),
      website: (function() { const r = conns.filter(function(c) { return c.tenant_id === t.id && c.kind === "website"; })[0]; if (!r) return null; let m = {}; try { m = r.meta_json ? JSON.parse(r.meta_json) : {}; } catch (e) { m = {}; }
        const lastIn = leadEvents.filter(function(e) { return e.type === "lead_in" && e.user_id === t.owner_user_id; })[0] || null;
        const lastRef = leadEvents.filter(function(e) { return e.type === "lead_refused" && new RegExp("tenant " + t.id + "$").test(e.detail || ""); })[0] || null;
        return { status: r.status, label: r.account, made_at: m.made_at || null, last_lead: lastIn ? { at: lastIn.created_at, detail: lastIn.detail } : null, last_refusal: lastRef ? { at: lastRef.created_at, detail: lastRef.detail } : null }; })(),
      mailchimp: (function() { const r = conns.filter(function(c) { return c.tenant_id === t.id && c.kind === "mailchimp"; })[0]; if (!r) return null; let m = {}; try { m = r.meta_json ? JSON.parse(r.meta_json) : {}; } catch (e) { m = {}; } return { status: r.status, dc: r.account, list_name: m.list_name || null, list_id: m.list_id || null, member_count: m.member_count || null, stats: m.stats || null, last_sync_at: r.last_sync_at, error: r.error }; })() };
  });
  const unknown = leadEvents.filter(function(e) { return e.type === "lead_refused" && !/tenant \d+$/.test(e.detail || ""); })[0] || null;
  if (unknown) out.lastRefused = unknown;
  return out;
}
/* One-time values (lead keys nrgl_…, Mailchimp audience ids, phone numbers) must copy exactly as stored: the .admin-badge class uppercases its
   text (that is how OIH's first lead key was pasted as NRGL_… and every lead 401'd for five days), so the notice overrides the transform and
   wraps each key/id in a selectable monospace <code>. */
function agAdminNoticeHtml(text) {
  const esc = function(v) { return String(v == null ? "" : v).replace(/[&<>"]/g, function(c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" }[c]; }); };
  return esc(text).replace(/(nrgl_[a-f0-9]{32}|\b[a-f0-9]{10}\b|\+1\d{10})/g, function(m) { return "<code style=\"text-transform:none;font-family:ui-monospace,Menlo,monospace;font-size:13px;letter-spacing:0;user-select:all;-webkit-user-select:all;background:#000;color:#fff;padding:2px 7px;border-radius:6px;\">" + m + "</code>"; });
}
function agAdminTenantsHtml(rows, notice) {
  const esc = agEsc;
  const presetOpts = function(cur) { return "<option value=\"\"" + (!cur ? " selected" : "") + ">No area preset (free-text areas only)</option>" + Object.keys(AG_AREA_PRESETS).map(function(k) { return "<option value=\"" + k + "\"" + (cur === k ? " selected" : "") + ">" + esc(AG_AREA_PRESETS[k].label) + "</option>"; }).join(""); };
  const body = rows.length ? rows.map(function(t) {
    const f = t.feed;
    const status = !f ? (t.feed_request ? "<span class=\"admin-badge lost\">REQUESTED " + esc(String(t.feed_request.at || "").slice(0, 10)) + "</span><div style=\"font-size:12px;color:#ffd60a;\">" + esc(t.feed_request.board) + (t.feed_request.notes ? " · " + esc(t.feed_request.notes) : "") + "</div>" : "<span class=\"admin-badge\">no feed</span>") : f.status === "connected" ? "<span class=\"admin-badge won\">connected</span>" : "<span class=\"admin-badge lost\">" + esc(f.status) + "</span>";
    return "<tr><td><b>" + esc(t.name) + "</b><div style=\"font-size:12px;color:#a1a1a6;\">#" + t.id + " · " + esc(t.segment) + " · " + t.users + " user" + (t.users === 1 ? "" : "s") + "</div></td><td>" + esc(t.owner_email || "—") + "</td>" +
      "<td>" + status + (f ? "<div style=\"font-size:12px;color:#a1a1a6;\">key …" + esc(String(f.account || "").slice(-4)) + (f.preset ? " · " + esc((AG_AREA_PRESETS[f.preset] || {}).label || f.preset) : "") + (f.error ? "<br>" + esc(f.error) : "") + "</div>" : "") + "</td>" +
      "<td><form method=\"POST\" action=\"/api/admin/agent/tenants/" + t.id + "/feed\" style=\"display:grid;gap:6px;min-width:300px;\">" +
      "<input name=\"key\" placeholder=\"SimplyRETS API key\" autocomplete=\"off\" style=\"background:#111;color:#f5f5f7;border:1px solid #333;border-radius:8px;padding:6px 8px;\">" +
      "<input name=\"secret\" type=\"password\" placeholder=\"SimplyRETS API secret\" autocomplete=\"new-password\" style=\"background:#111;color:#f5f5f7;border:1px solid #333;border-radius:8px;padding:6px 8px;\">" +
      "<select name=\"preset\" style=\"background:#111;color:#f5f5f7;border:1px solid #333;border-radius:8px;padding:6px 8px;\">" + presetOpts(f ? f.preset : (t.id === 1 ? "ottawa" : "")) + "</select>" +
      "<input name=\"listing_url\" placeholder=\"Listing page link, e.g. https://site.ca/search?mlsId={mlsId}\" value=\"" + esc(f && f.listing_url ? f.listing_url : (t.id === 1 ? "https://ottawaidealhomes.ca/search?mlsId={mlsId}" : "")) + "\" style=\"background:#111;color:#f5f5f7;border:1px solid #333;border-radius:8px;padding:6px 8px;\">" +
      "<input name=\"site_label\" placeholder=\"Site name shown on cards (optional)\" value=\"" + esc(f && f.site_label ? f.site_label : (t.id === 1 ? "ottawaidealhomes.ca" : "")) + "\" style=\"background:#111;color:#f5f5f7;border:1px solid #333;border-radius:8px;padding:6px 8px;\">" +
      "<div style=\"display:flex;gap:8px;flex-wrap:wrap;\"><button class=\"admin-btn primary\" type=\"submit\">" + (f ? "Replace feed" : "Connect feed") + "</button>" + (f ? "<button class=\"admin-btn\" type=\"submit\" name=\"remove\" value=\"1\" onclick=\"return confirm('Remove this tenant\\'s MLS feed?')\">Remove</button><a class=\"admin-btn\" href=\"/api/admin/agent/tenants/" + t.id + "/feed/test?area=Kanata&max_price=900000\" target=\"_blank\" rel=\"noopener\">Test feed ↗</a>" : "") + "</div>" +
      "<div style=\"font-size:11.5px;color:#a1a1a6;\">The key and secret are checked against SimplyRETS, then stored sealed. Leave them blank to change only the preset or links.</div></form></td>" +
      "<td><form method=\"POST\" action=\"/api/admin/agent/tenants/" + t.id + "/fub\" style=\"display:grid;gap:6px;min-width:220px;\">" +
      (t.fub ? "<div>" + (t.fub.status === "connected" ? "<span class=\"admin-badge won\">connected</span>" : "<span class=\"admin-badge lost\">" + esc(t.fub.status) + "</span>") + "<div style=\"font-size:12px;color:#a1a1a6;\">" + esc(t.fub.account || "") + " · " + t.fub.imported + (t.fub.total ? " of " + t.fub.total : "") + " contacts" + (t.fub.last_sync_at ? " · synced " + esc(String(t.fub.last_sync_at).slice(0, 16).replace("T", " ")) + " UTC" : "") + (t.fub.error ? "<br>" + esc(t.fub.error) : "") + "</div></div>" : "<span class=\"admin-badge\">not connected</span>") +
      "<input name=\"api_key\" type=\"password\" placeholder=\"Follow Up Boss API key\" autocomplete=\"new-password\" style=\"background:#111;color:#f5f5f7;border:1px solid #333;border-radius:8px;padding:6px 8px;\">" +
      "<div style=\"display:flex;gap:8px;flex-wrap:wrap;\"><button class=\"admin-btn primary\" type=\"submit\">" + (t.fub ? "Replace key" : "Connect") + "</button>" + (t.fub ? "<button class=\"admin-btn\" type=\"submit\" name=\"remove\" value=\"1\" onclick=\"return confirm('Disconnect Follow Up Boss for this tenant? Imported clients stay.')\">Remove</button><a class=\"admin-btn\" href=\"/api/admin/agent/tenants/" + t.id + "/fub/test\" target=\"_blank\" rel=\"noopener\">Sync now ↗</a>" : "") + "</div>" +
      "<div style=\"font-size:11.5px;color:#a1a1a6;\">Read-only import into the tenant owner's clients. FUB stays the system of record; nothing is written back.</div></form></td>" +
      "<td><form method=\"POST\" action=\"/api/admin/agent/tenants/" + t.id + "/sms\" style=\"display:grid;gap:6px;min-width:200px;\">" +
      (t.sms ? "<div><span class=\"admin-badge won\">" + esc(t.sms.pretty) + "</span><div style=\"font-size:12px;color:#a1a1a6;\">" + esc(t.sms.friendly || "") + "</div></div>" : "<span class=\"admin-badge\">no number</span>") +
      "<input name=\"number\" placeholder=\"+1 343 459 4450\" value=\"" + esc(t.sms ? t.sms.number : (t.id === 1 ? "+13434594450" : "")) + "\" style=\"background:#111;color:#f5f5f7;border:1px solid #333;border-radius:8px;padding:6px 8px;\">" +
      "<div style=\"display:flex;gap:8px;flex-wrap:wrap;\"><button class=\"admin-btn primary\" type=\"submit\">" + (t.sms ? "Change number" : "Set number") + "</button>" + (t.sms ? "<button class=\"admin-btn\" type=\"submit\" name=\"remove\" value=\"1\" onclick=\"return confirm('Remove this tenant\\'s text number?')\">Remove</button>" : "") + "</div>" +
      "<div style=\"font-size:11.5px;color:#a1a1a6;\">A number on the NRG Agent Twilio account. Checked with Twilio and its inbound webhook is pointed at the app.</div></form></td>" +
      "<td><form method=\"POST\" action=\"/api/admin/agent/tenants/" + t.id + "/website\" style=\"display:grid;gap:6px;min-width:200px;\">" +
      (t.website ? "<div><span class=\"admin-badge won\">key set</span><div style=\"font-size:12px;color:#a1a1a6;\">" + esc(t.website.label) + (t.website.made_at ? " · made " + esc(String(t.website.made_at).slice(0, 10)) : "") + "</div>" +
        "<div style=\"font-size:12px;color:" + (t.website.last_lead ? "#30d158" : "#a1a1a6") + ";\">" + (t.website.last_lead ? "Last lead " + esc(String(t.website.last_lead.at).slice(0, 16).replace("T", " ")) + " UTC · " + esc(agClip(t.website.last_lead.detail, 60)) : "No lead received yet") + "</div>" +
        (t.website.last_refusal ? "<div style=\"font-size:12px;color:#ffd60a;\">Last refusal " + esc(String(t.website.last_refusal.at).slice(0, 16).replace("T", " ")) + " UTC · " + esc(agClip(t.website.last_refusal.detail, 80)) + "</div>" : "") + "</div>" : "<span class=\"admin-badge\">no key</span>") +
      "<input name=\"label\" placeholder=\"Site name, e.g. ottawaidealhomes.ca\" value=\"" + esc(t.website ? t.website.label : (t.id === 1 ? "ottawaidealhomes.ca" : "")) + "\" style=\"background:#111;color:#f5f5f7;border:1px solid #333;border-radius:8px;padding:6px 8px;\">" +
      "<div style=\"display:flex;gap:8px;flex-wrap:wrap;\"><button class=\"admin-btn primary\" type=\"submit\" onclick=\"return confirm('" + (t.website ? "Rotate the key? The old one stops working at once." : "Make a lead key for this tenant?") + "')\">" + (t.website ? "Rotate key" : "Make lead key") + "</button>" + (t.website ? "<button class=\"admin-btn\" type=\"submit\" name=\"remove\" value=\"1\" onclick=\"return confirm('Remove the website lead key?')\">Remove</button>" : "") + "</div>" +
      "<div style=\"font-size:11.5px;color:#a1a1a6;\">The site posts each new lead to /api/leads/in with this key. Shown once; keep it in the site's secrets.</div></form></td>" +
      "<td><form method=\"POST\" action=\"/api/admin/agent/tenants/" + t.id + "/mailchimp\" style=\"display:grid;gap:6px;min-width:220px;\">" +
      (t.mailchimp ? "<div>" + (t.mailchimp.list_id ? "<span class=\"admin-badge won\">connected</span>" : "<span class=\"admin-badge\">audience?</span>") + "<div style=\"font-size:12px;color:#a1a1a6;\">" + esc(t.mailchimp.list_name || "no audience chosen") + (t.mailchimp.member_count ? " · " + t.mailchimp.member_count + " members" : "") + (t.mailchimp.stats ? "<br>last pass: " + t.mailchimp.stats.matched + " matched, " + t.mailchimp.stats.created + " added, " + t.mailchimp.stats.express + " express, " + t.mailchimp.stats.none + " unsubscribed" : "") + (t.mailchimp.error ? "<br>" + esc(t.mailchimp.error) : "") + "</div></div>" : "<span class=\"admin-badge\">not connected</span>") +
      "<input name=\"api_key\" type=\"password\" placeholder=\"Mailchimp API key (…-usNN)\" autocomplete=\"new-password\" style=\"background:#111;color:#f5f5f7;border:1px solid #333;border-radius:8px;padding:6px 8px;\">" +
      "<input name=\"list_id\" placeholder=\"Audience id (blank = the only one)\" value=\"" + esc(t.mailchimp && t.mailchimp.list_id ? t.mailchimp.list_id : "") + "\" style=\"background:#111;color:#f5f5f7;border:1px solid #333;border-radius:8px;padding:6px 8px;\">" +
      "<div style=\"display:flex;gap:8px;flex-wrap:wrap;\"><button class=\"admin-btn primary\" type=\"submit\">" + (t.mailchimp ? "Update" : "Connect") + "</button>" + (t.mailchimp ? "<button class=\"admin-btn\" type=\"submit\" name=\"remove\" value=\"1\" onclick=\"return confirm('Disconnect Mailchimp for this tenant? Consent records stay.')\">Remove</button><a class=\"admin-btn\" href=\"/api/admin/agent/tenants/" + t.id + "/mailchimp/test?full=1\" target=\"_blank\" rel=\"noopener\">Sync now ↗</a>" : "") + "</div>" +
      "<div style=\"font-size:11.5px;color:#a1a1a6;\">Read-only: subscribed = CASL express, unsubscribed = none, onto the owner's clients. Nothing is written to Mailchimp.</div></form></td></tr>";
  }).join("") : "<tr><td colspan=\"8\"><div class=\"admin-empty\">No NRG Agent tenants yet.</div></td></tr>";
  return "<div class=\"admin-card\" style=\"margin-top:18px;\"><h2 style=\"margin:0 0 4px;font-size:17px;\">NRG Agent tenants and MLS® feeds</h2><p style=\"margin:0 0 12px;color:#a1a1a6;font-size:13px;\">Every agent, team or brokerage on NRG Agent is a tenant with its own MLS® feed. Set the feed here when a customer's SimplyRETS access is live; the app's search_listings and listing alerts use it.</p>" +
    (notice ? "<div class=\"admin-badge " + (notice.ok ? "won" : "lost") + "\" style=\"display:inline-block;margin:0 0 12px;text-transform:none;letter-spacing:0;font-size:13px;font-weight:600;line-height:1.7;white-space:normal;max-width:100%;\">" + agAdminNoticeHtml(notice.text) + "</div>" : "") +
    (rows.lastRefused ? "<div style=\"font-size:12.5px;color:#ffd60a;margin:0 0 12px;\">Last refused lead: " + esc(String(rows.lastRefused.created_at).slice(0, 16).replace("T", " ")) + " UTC · " + esc(rows.lastRefused.detail) + "</div>" : "") +
    "<div class=\"admin-table-wrap\"><table class=\"admin-table\"><thead><tr><th>Tenant</th><th>Owner</th><th>MLS® feed</th><th>Set or change the feed</th><th>Follow Up Boss</th><th>Text number</th><th>Website leads</th><th>Mailchimp</th></tr></thead><tbody>" + body + "</tbody></table></div></div>";
}
/* Admin: run one real search on a tenant's feed (staff check after connecting it). JSON, never credentials. */
async function agAdminTestFeed(request, env, tenantId) {
  await agEnsureTables(env);
  const url = new URL(request.url);
  const tenant = await env.DB.prepare("SELECT * FROM ag_tenants WHERE id = ?").bind(tenantId).first();
  if (!tenant) return agJson({ ok: false, error: "No such tenant." }, 404);
  const params = { area: agClip(url.searchParams.get("area"), 80) || null, type: agClip(url.searchParams.get("type"), 20) || "any", max_price: Number(url.searchParams.get("max_price")) || null, min_price: Number(url.searchParams.get("min_price")) || null, min_beds: Number(url.searchParams.get("min_beds")) || null, days: Number(url.searchParams.get("days")) || null, max_results: Number(url.searchParams.get("max_results")) || 10, sort: agClip(url.searchParams.get("sort"), 12) || null };
  const started = Date.now();
  if (url.searchParams.get("raw") === "1") {
    try {
      const conn = await agFeedConn(env, tenant);
      if (!conn) return agJson({ ok: false, error: "No feed." }, 400);
      const qs = new URLSearchParams({ limit: "3", status: "Active" });
      if (params.area) qs.set("q", params.area);
      if (url.searchParams.get("type")) qs.set("type", url.searchParams.get("type"));
      if (url.searchParams.get("maxprice")) qs.set("maxprice", url.searchParams.get("maxprice"));
      const preset = agFeedPreset(conn.meta || {}); if (preset && preset.query) Object.keys(preset.query).forEach(function(k) { qs.set(k, preset.query[k]); });
      const rows = await agFeedPage(conn.credentials, qs, { spent: 0, max: 2 });
      return agJson({ ok: true, query: qs.toString(), raw: (Array.isArray(rows) ? rows : []).map(function(p) { const c = Object.assign({}, p); delete c.photos; if (c.remarks) c.remarks = String(c.remarks).slice(0, 120); return c; }) });
    } catch (e) { return agJson({ ok: false, error: agClip(String(e && e.message || e), 300) }, 502); }
  }
  try {
    const r = await agFeedSearch(env, tenant, params, null);
    if (r.error) return agJson({ ok: false, tenant: tenant.name, error: r.error }, 400);
    return agJson({ ok: true, tenant: tenant.name, ms: Date.now() - started, query: params, area: r.area, total: r.total, truncated: r.truncated, listings: r.listings });
  } catch (e) { return agJson({ ok: false, tenant: tenant.name, ms: Date.now() - started, error: agClip(String(e && e.message || e), 300) }, 502); }
}
async function agAdminSetFeed(request, env, tenantId) {
  await agEnsureTables(env);
  const back = function(ok, text) { return new Response(null, { status: 303, headers: { "Location": "/admin/customers?feed=" + (ok ? "ok" : "error") + "&msg=" + encodeURIComponent(text) } }); };
  const tenant = await env.DB.prepare("SELECT * FROM ag_tenants WHERE id = ?").bind(tenantId).first();
  if (!tenant) return back(false, "No such tenant.");
  let form; try { form = await request.formData(); } catch (e) { return back(false, "Bad form."); }
  const staff = { id: null };
  if (form.get("remove") === "1") {
    await env.DB.prepare("DELETE FROM ag_connections WHERE tenant_id = ? AND kind = 'simplyrets'").bind(tenant.id).run();
    return back(true, "Feed removed for " + tenant.name + ".");
  }
  const key = agClip(form.get("key"), 200), secret = agClip(form.get("secret"), 200), preset = agClip(form.get("preset"), 40), listingUrl = agClip(form.get("listing_url"), 300), siteLabel = agClip(form.get("site_label"), 80);
  if (preset && !AG_AREA_PRESETS[preset]) return back(false, "Unknown area preset.");
  if (listingUrl && !/^https:\/\//.test(listingUrl)) return back(false, "The listing link must start with https://");
  const existing = await agFeedConn(env, tenant);
  const meta = { vendor: "simplyrets", preset: preset || null, listing_url: listingUrl || null, site_label: siteLabel || null };
  if (!key && !secret) {
    if (!existing) return back(false, "Enter the SimplyRETS key and secret.");
    await agConnectionSave(env, tenant, staff, "simplyrets", { credentials: existing.credentials, account: existing.account, scopes: existing.scopes, meta: meta });
    return back(true, "Feed settings updated for " + tenant.name + ".");
  }
  if (!key || !secret) return back(false, "Enter both the key and the secret.");
  const r = await agFeedConnect(env, tenant, key, secret, meta);
  if (r.ok) { try { const ts = agTenantSettings(tenant); if (ts.feed_request) { ts.feed_request.done_at = agNow(); await agTenantSettingsSave(env, tenant, ts); } } catch (e) { /* cosmetic */ } }
  return back(r.ok, r.text);
}
async function agFeedConnect(env, tenant, key, secret, meta) {
  try { const probe = await agFeedPage({ key: key, secret: secret }, new URLSearchParams({ limit: "1" }), { spent: 0, max: 2 }); if (!Array.isArray(probe)) throw new Error("Unexpected answer from the feed."); }
  catch (e) { return { ok: false, text: "SimplyRETS did not accept these credentials: " + agClip(String(e && e.message || e), 120) }; }
  await agConnectionSave(env, tenant, { id: null }, "simplyrets", { credentials: { key: key, secret: secret }, account: key, scopes: "properties", meta: meta || { vendor: "simplyrets", preset: "ottawa", listing_url: null, site_label: null } });
  return { ok: true, text: "MLS® feed connected for " + tenant.name + "." };
}
function agTenantSettings(tenant) { let s = {}; try { s = tenant.settings_json ? JSON.parse(tenant.settings_json) : {}; } catch (e) { s = {}; } return s; }
async function agTenantSettingsSave(env, tenant, s) { tenant.settings_json = JSON.stringify(s); await env.DB.prepare("UPDATE ag_tenants SET settings_json = ?, updated_at = ? WHERE id = ?").bind(tenant.settings_json, agNow(), tenant.id).run(); }
async function agResend(env, to, subject, html, from) {
  if (!env.RESEND_API_KEY) return false;
  const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { "content-type": "application/json", "Authorization": "Bearer " + env.RESEND_API_KEY },
    body: JSON.stringify({ from: from || "NRG Agent <hello@send.nrgtech.ca>", to: [to], reply_to: "info@nrgtech.ca", subject: subject, html: html }) }).catch(function() { return null; });
  return !!(r && r.ok);
}

/* ---------- Set up (go-live step 1, 2026-11-05): the owner connects everything themselves ----------
   GET /api/setup = checklist; POST /api/setup/{fub,mailchimp,sms,website,feed,dismiss,team/invite,team/remove}; GET /api/setup/team. Owner only. */
function agIsOwner(tenant, user) { return !!(tenant && user && (tenant.owner_user_id === user.id || user.role === "owner")); }
/* A self-serve tenant starts as "solo"; once its owner pays for Team or Brokerage, the tenant follows the plan (seats, pricing labels). */
async function agTenantSegmentSync(env, tenant, access) {
  const want = access && (access.plan === "team" || access.plan === "brokerage") ? access.plan : null;
  if (want && tenant.segment !== want && tenant.id !== 1) { tenant.segment = want; await env.DB.prepare("UPDATE ag_tenants SET segment = ?, updated_at = ? WHERE id = ?").bind(want, agNow(), tenant.id).run(); }
  return tenant;
}
async function agSetupState(env, tenant, user, access) {
  await agTenantSegmentSync(env, tenant, access);
  const conns = await agConnectionList(env, tenant, user);
  const on = function(k) { const c = conns.filter(function(x) { return x.kind === k; })[0]; return !!(c && c.status === "connected"); };
  const ts = agTenantSettings(tenant);
  const clients = await env.DB.prepare("SELECT COUNT(*) AS c FROM ag_clients WHERE user_id = ?").bind(user.id).first();
  const push = await env.DB.prepare("SELECT COUNT(*) AS c FROM ag_push_subscriptions WHERE user_id = ?").bind(user.id).first();
  const members = await env.DB.prepare("SELECT COUNT(*) AS c FROM ag_users WHERE tenant_id = ?").bind(tenant.id).first();
  let libCount = 0; try { libCount = ((await env.DB.prepare("SELECT COUNT(*) AS c FROM ag_library WHERE tenant_id = ?").bind(tenant.id).first()) || {}).c || 0; } catch (e) { libCount = 0; }
  const seg = OFFER_2027.segments[tenant.segment] || OFFER_2027.segments.solo;
  const owner = agIsOwner(tenant, user), mls = !access || access.mls !== false;
  const items = [
    { key: "profile", label: "Your name and brokerage", why: "They go on every draft and in your morning brief.", done: !!(user.name && user.brokerage), go: "more" },
    { key: "notify", label: "Turn on notifications", why: "The 7:30 morning brief and reminders arrive as notifications.", done: (push && push.c) > 0, go: "more" },
    { key: "calendar", label: "Connect your mail and calendar", why: "Outlook or Google: your day on the Today tab, new mail sorted, replies drafted.", done: on("microsoft") || on("google"), go: "more" },
    { key: "signature", label: "Your email signature", why: "Added to every email NRG Agent sends from your mailbox: make one in your brand colours, or upload the one you have.", done: ["generated", "upload", "html", "none"].indexOf(agSigGet(user).mode) >= 0, go: "brand" },
    { key: "client", label: "Tell NRG Agent about a client", why: "Type it the way you'd say it; a record is created.", done: (clients && clients.c) > 0, go: "chat", prompt: "Met a new buyer at the open house: " },
    owner ? { key: "sms", label: "Get your texting number", why: "A local number clients can text; replies land on Today with a drafted answer.", done: on("twilio"), go: "setup:sms" } : null,
    owner ? { key: "crm", label: "Import your Follow Up Boss contacts", why: "Read-only import; your CRM stays the system of record.", done: on("fub"), go: "setup:fub", optional: true } : null,
    owner ? { key: "leads", label: "Send your website leads here", why: "New leads arrive with a first reply drafted; after 9 pm it can send itself.", done: on("website"), go: "setup:website", optional: true } : null,
    owner && mls ? { key: "mls", label: "Request your MLS® feed", why: "Listing search and alerts need your board's feed; we set it up within one business day.", done: on("simplyrets"), pending: !on("simplyrets") && !!(ts.feed_request && !ts.feed_request.done_at), go: "setup:feed" } : null,
    { key: "library", label: "Add your guides and forms", why: "Buyer guides, checklists, forms: NRG Agent finds and attaches them when you ask. Upload them, or connect your website's library.", done: libCount > 0 || on("library"), go: "library", optional: true },
    owner ? { key: "mailchimp", label: "Connect Mailchimp", why: "Keeps each client's email consent current.", done: on("mailchimp"), go: "setup:mailchimp", optional: true } : null,
    owner && seg.maxAgents > 1 ? { key: "team", label: "Invite your team", why: seg.seatsIncluded + " seats included on your plan.", done: (members && members.c) > 1, go: "setup:team" } : null
  ].filter(Boolean);
  const required = items.filter(function(i) { return !i.optional; });
  const done = items.filter(function(i) { return i.done; }).length;
  const settings = agSettings(user);
  return { ok: true, items: items, done: done, total: items.length, complete: required.every(function(i) { return i.done || i.pending; }), hidden: !!settings.setup_hidden, owner: owner, segment: tenant.segment, seats: { included: seg.seatsIncluded, max: seg.maxAgents, used: (members && members.c) || 1 } };
}
async function agSetupApi(request, env, user, path, url) {
  const tenant = await agTenantFor(env, user);
  const access = user._access || null;
  if (path === "/api/setup" && request.method === "GET") return agJson(await agSetupState(env, tenant, user, access));
  let b = {}; if (request.method === "POST") { try { b = await request.json(); } catch (e) { b = {}; } }
  if (path === "/api/setup/dismiss" && request.method === "POST") {
    const cur = agSettings(user); cur.setup_hidden = b.hidden !== false;
    await env.DB.prepare("UPDATE ag_users SET settings_json = ? WHERE id = ?").bind(JSON.stringify(cur), user.id).run();
    return agJson({ ok: true, hidden: cur.setup_hidden });
  }
  if (path === "/api/setup/team" && request.method === "GET") {
    const rows = ((await env.DB.prepare("SELECT id, email, name, role, last_seen_at, created_at FROM ag_users WHERE tenant_id = ? ORDER BY id").bind(tenant.id).all()).results) || [];
    return agJson({ ok: true, members: rows.map(function(r) { return { id: r.id, email: r.email, name: r.name || "", role: r.role || "member", last_seen_at: r.last_seen_at || null, me: r.id === user.id }; }) });
  }
  if (!agIsOwner(tenant, user)) return agJson({ ok: false, error: "Only the account owner can change connections." }, 403);
  if (request.method !== "POST") return agJson({ ok: false, error: "Not found." }, 404);
  if (path === "/api/setup/fub") { const r = await agFubConnect(env, tenant, b.api_key); await agLog(env, user.id, "setup_fub", r.ok ? "ok" : r.text); return agJson(r, r.ok ? 200 : 400); }
  if (path === "/api/setup/mailchimp") { const r = await agMcConnect(env, tenant, b.api_key, b.list_id); await agLog(env, user.id, "setup_mailchimp", r.ok ? "ok" : r.text); return agJson(r, r.ok || r.choose ? 200 : 400); }
  if (path === "/api/setup/sms") { const r = await agSmsBuy(env, tenant, b.area_code); return agJson(r, r.ok ? 200 : 400); }
  if (path === "/api/setup/library") { const r = await agLibraryConnect(env, tenant, b.url, b.key); await agLog(env, user.id, "setup_library", r.ok ? "ok " + r.count : r.text); return agJson(r, r.ok ? 200 : 400); }
  if (path === "/api/setup/website") { const r = await agWebsiteKeyMake(env, tenant, b.label); await agLog(env, user.id, "setup_website", r.label); return agJson(r); }
  if (path === "/api/setup/feed") {
    const key = agClip(b.key, 200), secret = agClip(b.secret, 200);
    if (key || secret) {
      if (!key || !secret) return agJson({ ok: false, text: "Enter both the SimplyRETS key and secret." }, 400);
      const r = await agFeedConnect(env, tenant, key, secret, { vendor: "simplyrets", preset: AG_AREA_PRESETS[b.preset] ? b.preset : "ottawa", listing_url: null, site_label: null });
      return agJson(r, r.ok ? 200 : 400);
    }
    const board = agClip(b.board, 80), notes = agClip(b.notes, 500);
    if (!board) return agJson({ ok: false, text: "Tell us which real estate board you belong to." }, 400);
    const ts = agTenantSettings(tenant);
    ts.feed_request = { board: board, notes: notes || null, at: agNow(), by: user.email };
    await agTenantSettingsSave(env, tenant, ts);
    await agLog(env, user.id, "feed_requested", board);
    const html = "<p><b>" + agEsc(user.name || user.email) + "</b> (" + agEsc(user.email) + ", " + agEsc(tenant.name) + ", tenant " + tenant.id + ") requested an MLS® feed.</p><p>Board: " + agEsc(board) + (notes ? "<br>Notes: " + agEsc(notes) : "") + (user.brokerage ? "<br>Brokerage: " + agEsc(user.brokerage) : "") + "</p><p>Set it up in nrgtech.ca/admin → Customers → NRG Agent tenants → MLS® feed.</p>";
    await agResend(env, env.NOTIFY_EMAIL || "info@nrgtech.ca", "MLS® feed request: " + (user.name || user.email) + " (" + board + ")", html, env.RESEND_FROM_INTERNAL || "NRG AI <ai@send.nrgtech.ca>");
    return agJson({ ok: true, text: "Request sent. NRGTech sets your feed up within one business day and emails you when listing search is on.", requested: ts.feed_request });
  }
  if (path === "/api/setup/team/invite") {
    const email = agClip(b.email, 200).toLowerCase(), name = agClip(b.name, 120);
    if (!agEmailOk(email)) return agJson({ ok: false, text: "Enter a valid email address." }, 400);
    await agTenantSegmentSync(env, tenant, access);
    const seg = OFFER_2027.segments[tenant.segment] || OFFER_2027.segments.solo;
    const count = await env.DB.prepare("SELECT COUNT(*) AS c FROM ag_users WHERE tenant_id = ?").bind(tenant.id).first();
    if (seg.maxAgents <= 1) return agJson({ ok: false, text: "Seats are part of the Team and Brokerage plans. Change plan at nrgtech.ca/billing and the invite button appears." }, 400);
    if (count.c >= seg.maxAgents) return agJson({ ok: false, text: "This plan holds up to " + seg.maxAgents + " agents. Email info@nrgtech.ca for more." }, 400);
    const existing = await env.DB.prepare("SELECT id, tenant_id FROM ag_users WHERE email = ?").bind(email).first();
    if (existing && existing.tenant_id && existing.tenant_id !== tenant.id) return agJson({ ok: false, text: "That email already has its own NRG Agent account. They can email info@nrgtech.ca to move it." }, 400);
    if (existing) await env.DB.prepare("UPDATE ag_users SET tenant_id = ?, role = 'member', name = COALESCE(name, ?), access_json = NULL WHERE id = ?").bind(tenant.id, name || null, existing.id).run();
    else await env.DB.prepare("INSERT INTO ag_users (email, name, segment, brokerage, settings_json, created_at, tenant_id, role) VALUES (?,?,?,?,?,?,?,?)").bind(email, name || null, tenant.segment, user.brokerage || null, "{}", agNow(), tenant.id, "member").run();
    const html = "<div style=\"font-family:Inter,Arial,sans-serif;font-size:15px;line-height:1.6;color:#13131a;max-width:560px\"><p>Hi " + agEsc(name.split(/\s+/)[0] || "there") + ",</p><p>" + agEsc(user.name || user.email) + " added you to <b>" + agEsc(tenant.name) + "</b> on NRG Agent, the real estate assistant that lives on your phone.</p>" +
      "<p><b>To start:</b> open <a href=\"https://app.nrgtech.ca\">app.nrgtech.ca</a>, enter this email address (" + agEsc(email) + "), and we send you a 6-digit code. On iPhone tap Share, then Add to Home Screen, and turn on notifications in More.</p>" +
      "<p>Then connect your own Outlook or Google calendar in More, and tell it about a client in Chat.</p><p style=\"color:#676a76\">NRG Agent by NRGTech · Ottawa</p></div>";
    const sent = email === "journey-test@nrgtech.ca" ? true : await agResend(env, email, (user.name || "Your team") + " added you to NRG Agent", html);
    await agLog(env, user.id, "team_invited", email);
    return agJson({ ok: true, text: "Added " + (name || email) + (sent ? " and emailed them their sign-in steps." : ". Tell them to sign in at app.nrgtech.ca with this email.") });
  }
  if (path === "/api/setup/team/remove") {
    const id = Number(b.user_id) || 0;
    if (!id || id === user.id) return agJson({ ok: false, text: "Pick a teammate to remove." }, 400);
    const row = await env.DB.prepare("SELECT id, email FROM ag_users WHERE id = ? AND tenant_id = ?").bind(id, tenant.id).first();
    if (!row) return agJson({ ok: false, text: "Not on your team." }, 404);
    await env.DB.prepare("DELETE FROM ag_sessions WHERE user_id = ?").bind(id).run();
    await env.DB.prepare("UPDATE ag_users SET tenant_id = NULL, role = NULL, access_json = NULL WHERE id = ?").bind(id).run();
    await agLog(env, user.id, "team_removed", row.email);
    return agJson({ ok: true, text: row.email + " removed. Their records stay with your account." });
  }
  return agJson({ ok: false, error: "Not found." }, 404);
}
/* Listing alerts: a buyer client's areas and budget (free text) become search criteria; new listings since yesterday are remembered per client. */
function agMoney(text) {
  const m = /(\$?\s*(\d+(?:[.,]\d+)?)\s*(k|m|million|thousand)?)/i.exec(String(text || "").replace(/,/g, ""));
  if (!m) return null;
  let n = parseFloat(m[2]); const u = (m[3] || "").toLowerCase();
  if (u === "k" || u === "thousand") n *= 1000; else if (u === "m" || u === "million") n *= 1000000; else if (n < 10) n *= 1000000; else if (n < 10000) n *= 1000;
  return Math.round(n);
}
function agClientCriteria(c, preset) {
  const budget = String(c.budget || ""), details = String(c.details || "");
  let min = null, max = null;
  const range = /(\$?\s*\d+(?:[.,]\d+)?\s*(?:k|m)?)\s*(?:-|–|to)\s*(\$?\s*\d+(?:[.,]\d+)?\s*(?:k|m)?)/i.exec(budget);
  if (range) { min = agMoney(range[1]); max = agMoney(range[2]); if (min && max && min > max) { const t = min; min = max; max = t; } }
  else if (/under|below|max|up to|<|less/i.test(budget)) max = agMoney(budget);
  else if (/over|above|min|from|\+|>/i.test(budget)) min = agMoney(budget);
  else max = agMoney(budget);
  const areas = String(c.areas || "").split(/,|;|\/|\band\b|\bor\b/i).map(function(a) { return a.trim(); }).filter(Boolean).map(function(a) { return agFeedArea(preset, a); }).filter(Boolean);
  const beds = /(\d)\s*\+?\s*(?:bed|br\b|bdrm)/i.exec(details + " " + budget);
  const type = /condo/i.test(details + " " + c.areas) ? "condo" : /town/i.test(details) ? "townhouse" : /detached|house|bungalow/i.test(details) ? "house" : "any";
  if (!max && !areas.length) return null;
  return { min_price: min, max_price: max, areas: areas, min_beds: beds ? Number(beds[1]) : null, type: type };
}
async function agJobListingAlerts(env, tenant, user, local) {
  const conn = await agFeedConn(env, tenant);
  if (!conn) return { connected: false, clients: 0, matches: [] };
  const preset = agFeedPreset(conn.meta || {});
  const clients = ((await env.DB.prepare("SELECT * FROM ag_clients WHERE user_id = ? AND (kind LIKE '%buyer%' OR kind = 'lead') AND (stage IS NULL OR stage NOT IN ('closed')) AND (areas IS NOT NULL OR budget IS NOT NULL) ORDER BY updated_at DESC LIMIT 8").bind(user.id).all()).results) || [];
  const matches = [];
  for (let i = 0; i < clients.length; i++) {
    const c = clients[i], crit = agClientCriteria(c, preset);
    if (!crit) continue;
    const fresh = [];
    const areaList = crit.areas.length ? crit.areas : [null];
    for (let a = 0; a < areaList.length && a < 3; a++) {
      let r; try { r = await agFeedSearch(env, tenant, { area: areaList[a] ? areaList[a].key : null, type: crit.type, min_price: crit.min_price, max_price: crit.max_price, min_beds: crit.min_beds, days: 1, max_results: 20 }, conn); } catch (e) { continue; }
      (r.listings || []).forEach(function(l) { if (!fresh.some(function(f) { return f.mls === l.mls; })) fresh.push(l); });
    }
    const newOnes = [];
    for (let j = 0; j < fresh.length; j++) {
      const l = fresh[j];
      const ins = await env.DB.prepare("INSERT OR IGNORE INTO ag_listing_alerts (user_id, client_id, mls, mls_id, address, price, created_at) VALUES (?,?,?,?,?,?,?)").bind(user.id, c.id, l.mls || l.mlsId, l.mlsId, l.address, l.price, agNow()).run();
      if (ins.meta && ins.meta.changes) newOnes.push(l);
    }
    if (newOnes.length) matches.push({ client_id: c.id, client: c.name, count: newOnes.length, listings: newOnes.slice(0, 5) });
  }
  if (matches.length) {
    const cards = matches.map(function(m) { return { type: "listings", title: "New for " + m.client + " · " + m.count, listings: m.listings, total: m.count, client_id: m.client_id }; });
    await env.DB.prepare("INSERT INTO ag_messages (user_id, role, text, cards_json, created_at) VALUES (?,?,?,?,?)").bind(user.id, "assistant", "New listings since yesterday that fit " + matches.map(function(m) { return m.client; }).join(", ") + ". Say the word and I'll draft a note to send them.", JSON.stringify(cards), agNow()).run();
    const total = matches.reduce(function(n, m) { return n + m.count; }, 0);
    await agPushUser(env, user.id, { title: total + " new listing" + (total === 1 ? "" : "s") + " for your buyers", body: matches.map(function(m) { return m.client + " " + m.count; }).join(" · "), url: "/", tag: "alerts", ttl: 6 * 3600 });
  }
  return { connected: true, clients: clients.length, matches: matches };
}

/* ---------- Website leads and the first reply (Phase 1 step 7, 2026-11-04) ----------
   A tenant's website (the OIH site, any NRGTech site, or a form tool) posts each new lead to POST /api/leads/in with the tenant's
   lead key (made by staff in Admin → Customers, shown once). The lead becomes a client + a to-do, Haiku drafts the first reply in
   the agent's voice, and the draft waits on Today for one tap. Autopilot (off by default, the owner's switch in More) sends the
   first reply itself only after 9 pm / before 8 am, the one exception the proposal allows. Never a marketing message. */
const AG_LEAD_MODEL = "claude-haiku-5-5";
async function agLeadKeyLookup(env, key) {
  key = String(key || "").trim().toLowerCase(); /* an uppercased or padded paste still works */
  if (!/^nrgl_[a-f0-9]{32}$/.test(key)) return null;
  const hash = await agSha256("lead:" + key);
  return await env.DB.prepare("SELECT c.*, t.owner_user_id, t.name AS tenant_name FROM ag_connections c JOIN ag_tenants t ON t.id = c.tenant_id WHERE c.kind = 'website' AND c.status = 'connected' AND c.scopes = ?").bind(hash).first();
}
function agAfterHours(local) { const m = agMinutes(local.time); return m >= 21 * 60 || m < 8 * 60; }
/* Haiku writes the first reply: short, warm, one question, no prices or promises. Returns { subject, body } or null. */
async function agDraftFirstReply(env, user, client, lead, kind) {
  try {
    const res = await callClaudeModel(env, AG_LEAD_MODEL,
      "You write the FIRST reply from " + (user.name || "a real estate agent") + (user.brokerage ? " (" + user.brokerage + ")" : "") + ", a Canadian real estate agent, to a new lead from their website. Reply with JSON only: {\"subject\": \"…\", \"body\": \"…\"}. The body is in the agent's own voice: warm, plain, no hype, no exclamation marks, Canadian spelling. Thank them, answer or acknowledge exactly what they asked, ask ONE short question that moves things forward (a time to talk, or the one detail you need), and sign off with the agent's first name" + (kind === "text" ? ". It is a TEXT MESSAGE: at most 300 characters, no subject needed (put \"\"), no greeting line breaks." : ". It is an EMAIL: 60 to 120 words, a short subject.") + " Never quote prices, valuations, rates or legal advice; never invent facts. If the lead is a home evaluation, say the report is on its way and offer a quick call to walk through it.",
      [{ role: "user", content: JSON.stringify({ lead_name: client.name, category: lead.category, source: lead.source, message: lead.message, details: lead.details, email: client.email, phone: client.phone }) }], 500, { thinking: { type: "disabled" }, effort: "low" });
    await agJobUsage(env, user.id, "lead_reply", res);
    const m = /\{[\s\S]*\}/.exec(res.text || ""); if (!m) return null;
    const j = JSON.parse(m[0]);
    return { subject: agClip(j.subject, 150), body: agClip(j.body, kind === "text" ? 320 : 2000) };
  } catch (e) { await agLog(env, user.id, "lead_reply_error", String(e && e.message || e)); return null; }
}
async function agLeadInbound(request, env) {
  const auth = request.headers.get("authorization") || "";
  const key = /^Bearer\s+(\S+)$/i.exec(auth) ? /^Bearer\s+(\S+)$/i.exec(auth)[1] : null;
  const conn = await agLeadKeyLookup(env, key);
  const keyTag = key ? String(key).trim().slice(0, 9) + "… (" + String(key).trim().length + " chars)" : "no key";
  const refuse = async function(status, reason, tenantId) { await agLog(env, null, "lead_refused", reason + " · " + keyTag + (tenantId ? " · tenant " + tenantId : "")); return agJson({ ok: false, error: reason }, status); };
  if (!conn) return refuse(401, "Unknown lead key.");
  let b = {}; try { b = await request.json(); } catch (e) { return refuse(400, "Send JSON.", conn.tenant_id); }
  const ownerId = conn.owner_user_id;
  if (!ownerId) return refuse(409, "Tenant has no owner.", conn.tenant_id);
  const user = await env.DB.prepare("SELECT * FROM ag_users WHERE id = ?").bind(ownerId).first();
  const lead = { category: agClip(b.category, 60) || "lead", source: agClip(b.source, 120) || (conn.meta && conn.meta.label) || conn.account || "website", message: agClip(b.message, 2000) || "", details: b.details && typeof b.details === "object" ? agClip(JSON.stringify(b.details), 1500) : agClip(b.details, 1500) || "", url: agClip(b.url, 300) || "", consent: b.consent === true, external_id: agClip(b.id, 60) || null };
  const tenant = await env.DB.prepare("SELECT * FROM ag_tenants WHERE id = ?").bind(conn.tenant_id).first();
  const out = await agLeadProcess(env, tenant, user, lead, { name: agClip(b.name, 120), email: agClip(b.email, 160).toLowerCase() || null, phone: agE164(b.phone) || agClip(b.phone, 40) || null });
  if (out.error) return refuse(400, out.error, conn.tenant_id);
  return agJson(Object.assign({ ok: true }, out));
}
/* The lead pipeline shared by the website webhook and portal emails: client, to-do, drafted first reply, push, autopilot. */
async function agLeadProcess(env, tenant, user, lead, contact) {
  const ownerId = user.id;
  const email = contact.email && !agPlaceholderEmail(contact.email) ? contact.email : null, phone = contact.phone || null, name = contact.name || (email ? email.split("@")[0] : phone ? "Lead " + agPrettyPhone(phone) : "New lead");
  if (!email && !phone) return { error: contact.email ? "A lead needs a real email or a phone; " + contact.email + " is a CRM placeholder." : "A lead needs an email or a phone." };
  const now = agNow(), local = agLocalParts();
  /* client: match by email, then phone; new ones are leads with the form's consent */
  let client = email ? await env.DB.prepare("SELECT * FROM ag_clients WHERE user_id = ? AND lower(email) = ?").bind(ownerId, email).first() : null;
  if (!client && phone && agDigits(phone).length === 10) client = await env.DB.prepare("SELECT * FROM ag_clients WHERE user_id = ? AND phone IS NOT NULL AND substr(replace(replace(replace(replace(replace(replace(phone, '-', ''), ' ', ''), '(', ''), ')', ''), '.', ''), '+', ''), -10) = ?").bind(ownerId, agDigits(phone)).first();
  const note = "Web lead " + local.date + " (" + lead.category + " via " + lead.source + ")" + (lead.message ? ": " + agClip(lead.message, 300) : "");
  if (client) {
    await env.DB.prepare("UPDATE ag_clients SET email = COALESCE(email, ?), phone = COALESCE(phone, ?), details = ?, consent_type = CASE WHEN ? = 1 AND COALESCE(consent_type, '') <> 'none' THEN 'express' ELSE consent_type END, consent_note = CASE WHEN ? = 1 AND COALESCE(consent_type, '') <> 'none' THEN ? ELSE consent_note END, consent_at = CASE WHEN ? = 1 AND COALESCE(consent_type, '') <> 'none' THEN ? ELSE consent_at END, last_contact_at = ?, updated_at = ? WHERE id = ?")
      .bind(email, phone, agClip((client.details ? client.details + "\n" : "") + note, 3000), lead.consent ? 1 : 0, lead.consent ? 1 : 0, "Ticked the consent box on the " + lead.source + " form", lead.consent ? 1 : 0, now, now, now, client.id).run();
    client = await env.DB.prepare("SELECT * FROM ag_clients WHERE id = ?").bind(client.id).first();
  } else {
    const r = await env.DB.prepare("INSERT INTO ag_clients (user_id, name, email, phone, kind, stage, details, consent_type, consent_note, consent_at, last_contact_at, created_at, updated_at, source) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
      .bind(ownerId, name, email, phone, /sell|evaluat|valuation/i.test(lead.category) ? "seller" : /buy|listing|alert|saved|pre_approval/i.test(lead.category) ? "buyer" : "lead", "new", note, lead.consent ? "express" : null, lead.consent ? "Ticked the consent box on the " + lead.source + " form" : "Inquiry via " + lead.source + " (implied consent to reply; no marketing consent recorded)", lead.consent ? now : null, now, now, now, lead.origin || "website").run();
    client = await env.DB.prepare("SELECT * FROM ag_clients WHERE id = ?").bind(r.meta.last_row_id).first();
  }
  await env.DB.prepare("INSERT INTO ag_tasks (user_id, title, notes, due_date, due_time, client_id, status, source, created_at) VALUES (?,?,?,?,?,?,?,?,?)")
    .bind(ownerId, "Reply to " + client.name + " (" + lead.category.replace(/_/g, " ") + " lead)", agClip(lead.message, 500) || null, local.date, null, client.id, "open", "lead", now).run();
  await agLog(env, ownerId, "lead_in", lead.source + " · " + client.name);
  /* the first reply: drafted now, sent by the agent's tap (or by autopilot after hours when the owner switched it on) */
  const kind = client.email ? "email" : "text";
  const canSend = kind === "email" ? !!(await agConnectionGet(env, tenant, user, "microsoft")) : !!(await agSmsConn(env, tenant));
  const draft = await agDraftFirstReply(env, user, client, lead, kind);
  let approvalId = null, autoSent = false;
  if (draft && draft.body) {
    const r = await env.DB.prepare("INSERT INTO ag_approvals (user_id, kind, to_addr, subject, body, context, client_id, lead_source, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)")
      .bind(ownerId, kind, kind === "email" ? client.email : client.phone, draft.subject || null, draft.body, agClip(lead.category.replace(/_/g, " ") + " lead from " + lead.source + (lead.message ? ": " + lead.message : ""), 600), client.id, lead.source, "waiting", now, now).run();
    approvalId = r.meta.last_row_id;
    const settings = agSettings(user);
    if (settings.autopilot_after_hours && agAfterHours(local) && canSend && client.consent_type !== "none") {
      try { await agApprovalSend(env, tenant, user, approvalId, true); autoSent = true; } catch (e) { await agLog(env, ownerId, "autopilot_error", String(e && e.message || e)); }
    }
  }
  await agPushUser(env, ownerId, { title: "New lead: " + client.name, body: autoSent ? "First reply sent on autopilot. " + agClip(lead.message, 80) : (approvalId ? "Reply drafted, tap to send. " : "") + agClip(lead.message || lead.category.replace(/_/g, " "), 100), url: "/?tab=today", tag: "lead-" + client.id, urgency: "high", ttl: 6 * 3600 });
  return { client_id: client.id, approval_id: approvalId, auto_sent: autoSent };
}
/* ---------- Portal lead emails (Phase 1 step 11, 2026-11-04): Realtor.ca and the other portals send leads by email; those become leads too ---------- */
const AG_PORTAL_RE = /@(?:[a-z0-9.-]*\.)?(realtor\.ca|zillow\.com|point2\.com|point2homes\.com|kijiji\.ca|rew\.ca|zolo\.ca|homes\.com|trulia\.com|ovlg\.com|realtor\.com)$/i;
const AG_PORTAL_SUBJECT_RE = /new (?:buyer |seller |property )?(?:lead|inquiry|enquiry)|lead from|requested? (?:more )?information|wants? to (?:see|view|book)|showing request|inquiry (?:about|on|for)|contact request/i;
function agIsPortalLead(m) {
  const addr = String(m.from && m.from.emailAddress && m.from.emailAddress.address || "").toLowerCase();
  return AG_PORTAL_RE.test(addr) || (/no-?reply|notification|leads?@|alerts?@/.test(addr) && AG_PORTAL_SUBJECT_RE.test(String(m.subject || "")));
}
/* Pulls the full email, has Haiku pull out who the lead is, then runs the lead pipeline. Returns true when a lead was made. */
async function agPortalLead(env, tenant, user, m) {
  let text = "";
  try { const full = await agGraph(env, tenant, user, "/me/messages/" + encodeURIComponent(m.id) + "?$select=body"); text = String(full.body && full.body.content || "").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim(); } catch (e) { text = String(m.bodyPreview || ""); }
  text = agClip(text, 6000);
  let lead = null;
  try {
    const res = await callClaudeModel(env, AG_LEAD_MODEL, "An email from a real estate portal (Realtor.ca, Zillow, Point2, Kijiji…) announces a new lead for a Canadian real estate agent. Pull out the lead's details. Reply with JSON only: {\"name\": \"\", \"email\": \"\", \"phone\": \"\", \"message\": \"what they wrote or asked, in their words\", \"property\": \"address or MLS® number they asked about, or empty\", \"category\": \"buyer|seller|renter|other\", \"is_lead\": true}. If the email is not actually a lead (a digest, a stats report, a marketing note), reply {\"is_lead\": false}. Never invent an email or phone: leave them empty when absent.",
      [{ role: "user", content: "From: " + (m.from.emailAddress.name || "") + " <" + m.from.emailAddress.address + ">\nSubject: " + (m.subject || "") + "\n\n" + text }], 400, { thinking: { type: "disabled" }, effort: "low" });
    await agJobUsage(env, user.id, "portal_lead", res);
    const j = /\{[\s\S]*\}/.exec(res.text || ""); lead = j ? JSON.parse(j[0]) : null;
  } catch (e) { await agLog(env, user.id, "portal_lead_error", String(e && e.message || e)); return false; }
  if (!lead || lead.is_lead === false) return false;
  const email = agClip(lead.email, 160).toLowerCase() || null, phone = agE164(lead.phone) || null;
  if (!email && !phone) return false;
  const portal = (AG_PORTAL_RE.exec(String(m.from.emailAddress.address || "").toLowerCase()) || [])[1] || agClip(m.from.emailAddress.name, 40) || "portal";
  const r = await agLeadProcess(env, tenant, user, { category: /sell/i.test(lead.category) ? "seller" : /rent/i.test(lead.category) ? "renter" : "buyer", source: portal.replace(/\.(ca|com)$/, "") + " email", origin: "portal", message: agClip((lead.property ? "About " + lead.property + ". " : "") + (lead.message || ""), 2000), details: "", url: m.webLink || "", consent: false, external_id: m.id }, { name: agClip(lead.name, 120) || null, email: email, phone: phone });
  return !r.error;
}
async function agApprovalList(env, user) {
  const rows = ((await env.DB.prepare("SELECT a.*, c.name AS client_name FROM ag_approvals a LEFT JOIN ag_clients c ON c.id = a.client_id WHERE a.user_id = ? AND a.status = 'waiting' ORDER BY a.created_at DESC LIMIT 20").bind(user.id).all()).results) || [];
  return rows.map(function(a) { return { id: a.id, kind: a.kind, to: a.to_addr, subject: a.subject, body: a.body, context: a.context, client_id: a.client_id, client: a.client_name, source: a.lead_source, at: a.created_at }; });
}
async function agApprovalSend(env, tenant, user, id, auto) {
  const a = await env.DB.prepare("SELECT * FROM ag_approvals WHERE id = ? AND user_id = ? AND status = 'waiting'").bind(id, user.id).first();
  if (!a) return { error: "That draft was already handled." };
  if (a.kind === "email" && agPlaceholderEmail(a.to_addr)) return { error: (a.to_addr || "That address") + " " + AG_PLACEHOLDER_NOTE };
  let r;
  if (a.kind === "email") r = await agMailSend(env, tenant, user, { to: a.to_addr, subject: a.subject || "Thanks for reaching out", body: a.body });
  else r = await agSmsSend(env, tenant, user, { to: a.to_addr, body: a.body });
  if (r.error) return r;
  await env.DB.prepare("UPDATE ag_approvals SET status = 'sent', auto = ?, sent_at = ?, updated_at = ? WHERE id = ?").bind(auto ? 1 : 0, agNow(), agNow(), id).run();
  await env.DB.prepare("UPDATE ag_tasks SET status = 'done', done_at = ? WHERE user_id = ? AND client_id = ? AND source = 'lead' AND status = 'open'").bind(agNow(), user.id, a.client_id).run();
  await agLog(env, user.id, auto ? "autopilot_sent" : "approval_sent", a.kind + " to " + a.to_addr);
  return { ok: true, kind: a.kind, to: a.to_addr, auto: !!auto };
}
async function agApprovalsApi(request, env, user, path) {
  const tenant = await agTenantFor(env, user);
  if (path === "/api/approvals") return agJson({ ok: true, approvals: await agApprovalList(env, user) });
  const m = path.match(/^\/api\/approvals\/(\d+)\/(send|dismiss)$/);
  if (!m || request.method !== "POST") return agJson({ ok: false, error: "Not found." }, 404);
  const id = parseInt(m[1], 10);
  if (m[2] === "dismiss") { await env.DB.prepare("UPDATE ag_approvals SET status = 'dismissed', updated_at = ? WHERE id = ? AND user_id = ? AND status = 'waiting'").bind(agNow(), id, user.id).run(); return agJson({ ok: true }); }
  try { const r = await agApprovalSend(env, tenant, user, id, false); return agJson(r.error ? { ok: false, error: r.error } : r, r.error ? 400 : 200); }
  catch (e) { return agJson({ ok: false, error: "Couldn't send: " + agClip(String(e && e.message || e), 200) }, 502); }
}
/* Admin: make (or rotate / remove) a tenant's website lead key. The key is shown once in the banner and stored only as a hash + sealed copy. */
async function agAdminSetWebsite(request, env, tenantId) {
  await agEnsureTables(env);
  const back = function(ok, text) { return new Response(null, { status: 303, headers: { "Location": "/admin/customers?feed=" + (ok ? "ok" : "error") + "&msg=" + encodeURIComponent(text) } }); };
  const tenant = await env.DB.prepare("SELECT * FROM ag_tenants WHERE id = ?").bind(tenantId).first();
  if (!tenant) return back(false, "No such tenant.");
  let form; try { form = await request.formData(); } catch (e) { return back(false, "Bad form."); }
  if (form.get("remove") === "1") { await env.DB.prepare("DELETE FROM ag_connections WHERE tenant_id = ? AND kind = 'website'").bind(tenant.id).run(); return back(true, "Website lead key removed for " + tenant.name + "."); }
  const r = await agWebsiteKeyMake(env, tenant, form.get("label"));
  return back(true, "Website lead key for " + tenant.name + " (copy it now, it is shown once): " + r.key + " · POST JSON to " + r.endpoint + " with header Authorization: Bearer <key>");
}
async function agWebsiteKeyMake(env, tenant, labelIn) {
  const label = agClip(labelIn, 80) || "website";
  const key = "nrgl_" + agRandomHex(16);
  await agConnectionSave(env, tenant, { id: null }, "website", { credentials: { key: key }, account: label, scopes: await agSha256("lead:" + key), meta: { label: label, endpoint: "https://" + AG_HOST + "/api/leads/in", made_at: agNow() } });
  return { ok: true, key: key, endpoint: "https://" + AG_HOST + "/api/leads/in", label: label };
}

/* ---------- Text messages through Twilio (Phase 1 step 6b, 2026-11-04) ----------
   NRGTech owns the Twilio account (secrets TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN on the Worker); each tenant gets its own number,
   set by staff in Admin → Customers, stored as a tenant-scoped `twilio` connection. Inbound texts arrive on the signed webhook,
   land in ag_sms for the tenant owner, and push. Outbound texts go out only when the agent taps Send on a draft, never as
   marketing, and never to a client whose consent is recorded as none (CASL). */
const AG_TWILIO_API = "https://api.twilio.com/2010-04-01";
function agTwilioReady(env) { return !!(env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN); }
function agTwilioAuth(env) { return "Basic " + btoa(env.TWILIO_ACCOUNT_SID + ":" + env.TWILIO_AUTH_TOKEN); }
async function agTwilioCall(env, path, form, method) {
  const r = await fetch(AG_TWILIO_API + "/Accounts/" + env.TWILIO_ACCOUNT_SID + path, { method: method || (form ? "POST" : "GET"), headers: Object.assign({ "Authorization": agTwilioAuth(env), "Accept": "application/json" }, form ? { "content-type": "application/x-www-form-urlencoded" } : {}), body: form ? new URLSearchParams(form).toString() : undefined, signal: AbortSignal.timeout(15000) });
  let d = {}; try { d = await r.json(); } catch (e) { d = {}; }
  if (!r.ok && r.status !== 204) { const err = new Error(agClip(d.message || ("Twilio HTTP " + r.status), 200)); err.status = r.status; throw err; }
  return d;
}
function agE164(v) { const d = String(v || "").replace(/\D/g, ""); return d.length === 10 ? "+1" + d : d.length === 11 && d[0] === "1" ? "+" + d : null; }
function agPrettyPhone(e164) { const d = String(e164 || "").replace(/\D/g, ""); return d.length === 11 ? "(" + d.slice(1, 4) + ") " + d.slice(4, 7) + "-" + d.slice(7) : e164; }
async function agSmsConn(env, tenant) { return await agConnectionGet(env, tenant, { id: null }, "twilio"); }
/* Twilio's request signature: base64(HMAC-SHA1(auth token, url + every POST param name+value sorted by name)). */
async function agTwilioSignatureOk(env, url, form, header) {
  if (!header || !env.TWILIO_AUTH_TOKEN) return false;
  const keys = []; form.forEach(function(v, k) { keys.push(k); }); keys.sort();
  let data = url; keys.forEach(function(k) { data += k + form.get(k); });
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(env.TWILIO_AUTH_TOKEN), { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  const sig = agB64(new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data))));
  if (sig.length !== header.length) return false;
  let diff = 0; for (let i = 0; i < sig.length; i++) diff |= sig.charCodeAt(i) ^ header.charCodeAt(i);
  return diff === 0;
}
/* Inbound text (Twilio → us). Finds the tenant by the number texted, the client by the sender's number (made as a lead when new). */
async function agSmsInbound(request, env, url) {
  if (!agTwilioReady(env)) return new Response("not configured", { status: 503 });
  let form; try { form = await request.formData(); } catch (e) { return new Response("bad request", { status: 400 }); }
  const publicUrl = "https://" + AG_HOST + url.pathname;
  if (!(await agTwilioSignatureOk(env, publicUrl, form, request.headers.get("x-twilio-signature")))) return new Response("forbidden", { status: 403 });
  const sid = agClip(form.get("MessageSid"), 64), from = agE164(form.get("From")), to = agE164(form.get("To"));
  let body = agClip(form.get("Body"), 1600);
  const media = parseInt(form.get("NumMedia") || "0", 10) || 0;
  if (media) body = (body ? body + " " : "") + "[" + media + " photo" + (media === 1 ? "" : "s") + " attached, see Twilio]";
  const twiml = new Response("<?xml version=\"1.0\" encoding=\"UTF-8\"?><Response></Response>", { headers: { "content-type": "text/xml" } });
  if (!sid || !from || !to) return twiml;
  const conn = await env.DB.prepare("SELECT c.*, t.owner_user_id FROM ag_connections c JOIN ag_tenants t ON t.id = c.tenant_id WHERE c.kind = 'twilio' AND c.status = 'connected' AND c.account = ?").bind(to).first();
  if (!conn || !conn.owner_user_id) { await agLog(env, null, "sms_unrouted", to); return twiml; }
  const userId = conn.owner_user_id, now = agNow();
  let client = await env.DB.prepare("SELECT * FROM ag_clients WHERE user_id = ? AND phone IS NOT NULL AND substr(replace(replace(replace(replace(replace(replace(phone, '-', ''), ' ', ''), '(', ''), ')', ''), '.', ''), '+', ''), -10) = ?").bind(userId, from.slice(-10)).first();
  if (!client) {
    const r = await env.DB.prepare("INSERT INTO ag_clients (user_id, name, phone, kind, stage, details, consent_note, created_at, updated_at, source) VALUES (?,?,?,?,?,?,?,?,?,?)")
      .bind(userId, "Text from " + agPrettyPhone(from), from, "lead", "new", "First texted " + agLocalParts().date + ". Ask who they are and fix the name.", "They texted first (implied consent to reply)", now, now, "sms").run();
    client = { id: r.meta.last_row_id, name: "Text from " + agPrettyPhone(from), phone: from };
  }
  await env.DB.prepare("INSERT OR IGNORE INTO ag_sms (id, user_id, client_id, direction, from_number, to_number, body, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)").bind(sid, userId, client.id, "in", from, to, body, "new", now, now).run();
  await env.DB.prepare("UPDATE ag_clients SET last_contact_at = ?, updated_at = ? WHERE id = ?").bind(now, now, client.id).run();
  await agPushUser(env, userId, { title: "Text from " + client.name, body: agClip(body, 120), url: "/?tab=today", tag: "sms-" + sid.slice(-10), urgency: "high", ttl: 3600 });
  await agLog(env, userId, "sms_in", client.name);
  return twiml;
}
async function agSmsList(env, user, status) {
  const rows = ((await env.DB.prepare("SELECT s.*, c.name AS client_name FROM ag_sms s LEFT JOIN ag_clients c ON c.id = s.client_id WHERE s.user_id = ? AND s.direction = 'in' AND s.status = ? ORDER BY s.created_at DESC LIMIT 30").bind(user.id, status || "new").all()).results) || [];
  return rows.map(function(r) { return { id: r.id, client_id: r.client_id, client: r.client_name || agPrettyPhone(r.from_number), from: r.from_number, body: r.body, status: r.status, at: r.created_at }; });
}
/* Outbound text, only from the agent's Send tap. CASL: never to a client whose consent is recorded as none. */
async function agSmsSend(env, tenant, user, input) {
  const conn = await agSmsConn(env, tenant);
  if (!conn) return { error: "Texting isn't set up for this account yet." };
  if (!agTwilioReady(env)) return { error: "Texting isn't configured on the server." };
  const body = agClip(input.body, 1600);
  if (!body) return { error: "The message is empty." };
  let client = null, to = null, replyTo = agClip(input.reply_to, 64) || null;
  if (replyTo) { const s = await env.DB.prepare("SELECT * FROM ag_sms WHERE id = ? AND user_id = ?").bind(replyTo, user.id).first(); if (!s) return { error: "That text isn't in your inbox any more." }; to = s.from_number; client = s.client_id ? await env.DB.prepare("SELECT * FROM ag_clients WHERE id = ?").bind(s.client_id).first() : null; }
  else if (input.client_id) { client = await env.DB.prepare("SELECT * FROM ag_clients WHERE id = ? AND user_id = ?").bind(Number(input.client_id), user.id).first(); to = client ? agE164(client.phone) : null; }
  else if (input.to) { to = agE164(input.to); if (to) client = await env.DB.prepare("SELECT * FROM ag_clients WHERE user_id = ? AND phone IS NOT NULL AND substr(replace(replace(replace(replace(replace(replace(phone, '-', ''), ' ', ''), '(', ''), ')', ''), '.', ''), '+', ''), -10) = ?").bind(user.id, to.slice(-10)).first(); }
  if (!to) return { error: "Add the client's mobile number first." };
  if (client && client.consent_type === "none") return { error: "This person's consent is recorded as none, so NRG Agent won't text them (CASL)." };
  const r = await agTwilioCall(env, "/Messages.json", { From: conn.account, To: to, Body: body });
  const now = agNow();
  await env.DB.prepare("INSERT OR IGNORE INTO ag_sms (id, user_id, client_id, direction, from_number, to_number, body, status, reply_to, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)").bind(r.sid || agRandomHex(8), user.id, client ? client.id : null, "out", conn.account, to, body, "sent", replyTo, now, now).run();
  if (replyTo) await env.DB.prepare("UPDATE ag_sms SET status = 'done', updated_at = ? WHERE id = ?").bind(now, replyTo).run();
  if (client) await env.DB.prepare("UPDATE ag_clients SET last_contact_at = ?, updated_at = ? WHERE id = ?").bind(now, now, client.id).run();
  await agLog(env, user.id, "sms_sent", client ? client.name : to);
  return { ok: true, to: to, client: client ? client.name : null, sid: r.sid || null };
}
async function agSmsApi(request, env, user, path) {
  const tenant = await agTenantFor(env, user);
  if (path === "/api/sms") return agJson({ ok: true, connected: !!(await agSmsConn(env, tenant)), texts: await agSmsList(env, user, "new") });
  if (request.method !== "POST") return agJson({ ok: false, error: "Not found." }, 404);
  if (path === "/api/sms/send") {
    let b = {}; try { b = await request.json(); } catch (e) { b = {}; }
    try { const r = await agSmsSend(env, tenant, user, b); return agJson(r.error ? { ok: false, error: r.error } : r, r.error ? 400 : 200); }
    catch (e) { return agJson({ ok: false, error: "Couldn't send: " + agClip(String(e && e.message || e), 200) }, 502); }
  }
  const m = path.match(/^\/api\/sms\/([A-Za-z0-9]+)\/status$/);
  if (m) {
    let b = {}; try { b = await request.json(); } catch (e) { b = {}; }
    await env.DB.prepare("UPDATE ag_sms SET status = ?, updated_at = ? WHERE id = ? AND user_id = ?").bind(b.status === "new" ? "new" : "done", agNow(), m[1], user.id).run();
    return agJson({ ok: true });
  }
  return agJson({ ok: false, error: "Not found." }, 404);
}
/* Admin: give a tenant one of the account's numbers (checked against Twilio) and point its inbound webhook at us. */
async function agAdminSetSms(request, env, tenantId) {
  await agEnsureTables(env);
  const back = function(ok, text) { return new Response(null, { status: 303, headers: { "Location": "/admin/customers?feed=" + (ok ? "ok" : "error") + "&msg=" + encodeURIComponent(text) } }); };
  const tenant = await env.DB.prepare("SELECT * FROM ag_tenants WHERE id = ?").bind(tenantId).first();
  if (!tenant) return back(false, "No such tenant.");
  let form; try { form = await request.formData(); } catch (e) { return back(false, "Bad form."); }
  if (form.get("remove") === "1") { await env.DB.prepare("DELETE FROM ag_connections WHERE tenant_id = ? AND kind = 'twilio'").bind(tenant.id).run(); return back(true, "Text number removed for " + tenant.name + "."); }
  const r = await agSmsAttach(env, tenant, form.get("number"));
  return back(r.ok, r.text);
}
async function agSmsAttach(env, tenant, numberIn) {
  const back = function(ok, text) { return { ok: ok, text: text }; };
  if (!agTwilioReady(env)) return back(false, "TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN are not set on the Worker yet.");
  const number = agE164(numberIn);
  if (!number) return back(false, "Enter the number as +1 followed by 10 digits.");
  let found;
  try { const d = await agTwilioCall(env, "/IncomingPhoneNumbers.json?PhoneNumber=" + encodeURIComponent(number)); found = (d.incoming_phone_numbers || [])[0]; } catch (e) { return back(false, "Twilio refused the lookup: " + agClip(String(e && e.message || e), 120)); }
  if (!found) return back(false, number + " is not a number on the NRG Agent Twilio account.");
  let hook = "webhook set";
  try { await agTwilioCall(env, "/IncomingPhoneNumbers/" + found.sid + ".json", { SmsUrl: "https://" + AG_HOST + "/api/sms/twilio", SmsMethod: "POST" }); } catch (e) { hook = "webhook NOT set (" + agClip(String(e && e.message || e), 80) + "); set it in the Twilio console"; }
  await agConnectionSave(env, tenant, { id: null }, "twilio", { credentials: { number: number, sid: found.sid }, account: number, scopes: "sms", meta: { number: number, pretty: agPrettyPhone(number), friendly: agClip(found.friendly_name, 80) || null, sid: found.sid } });
  return back(true, "Texting set for " + tenant.name + " on " + agPrettyPhone(number) + " (" + hook + ").");
}
/* Self-serve: buy a Canadian local number on the NRG Agent Twilio account (about US$1.15/month each) and point its webhook here. */
const AG_CA_AREA_CODES = ["613", "343", "416", "647", "437", "905", "289", "365", "519", "226", "548", "705", "249", "807", "514", "438", "450", "579", "819", "873", "604", "778", "236", "250", "403", "587", "825", "780", "306", "639", "204", "431", "902", "782", "506", "709"];
async function agSmsBuy(env, tenant, areaCodeIn) {
  if (!agTwilioReady(env)) return { ok: false, text: "Texting isn't available right now. Email info@nrgtech.ca and we set your number up." };
  const area = String(areaCodeIn || "").replace(/\D/g, "");
  if (AG_CA_AREA_CODES.indexOf(area) < 0) return { ok: false, text: "Pick a Canadian area code." };
  if (await agSmsConn(env, tenant)) return { ok: false, text: "This account already has a texting number." };
  let avail;
  try { avail = ((await agTwilioCall(env, "/AvailablePhoneNumbers/CA/Local.json?AreaCode=" + area + "&SmsEnabled=true&PageSize=5")).available_phone_numbers) || []; }
  catch (e) { return { ok: false, text: "Couldn't look up numbers: " + agClip(String(e && e.message || e), 120) }; }
  if (!avail.length) return { ok: false, text: "No " + area + " numbers are available right now. Try another area code." };
  let bought;
  try { bought = await agTwilioCall(env, "/IncomingPhoneNumbers.json", { PhoneNumber: avail[0].phone_number, SmsUrl: "https://" + AG_HOST + "/api/sms/twilio", SmsMethod: "POST", FriendlyName: agClip("NRG Agent - " + tenant.name, 60) }); }
  catch (e) { return { ok: false, text: "Twilio refused the purchase: " + agClip(String(e && e.message || e), 120) }; }
  const number = bought.phone_number;
  await agConnectionSave(env, tenant, { id: null }, "twilio", { credentials: { number: number, sid: bought.sid }, account: number, scopes: "sms", meta: { number: number, pretty: agPrettyPhone(number), friendly: agClip(bought.friendly_name, 80) || null, sid: bought.sid, bought_at: agNow() } });
  await agLog(env, null, "sms_number_bought", "tenant " + tenant.id + " " + number);
  return { ok: true, text: "Your texting number is " + agPrettyPhone(number) + ". Give it to clients; replies land on your Today tab.", number: number, pretty: agPrettyPhone(number) };
}

/* ---------- Showing routes and drive times through Google's Routes API (Phase 1 step 10, 2026-11-04) ----------
   Platform secret GOOGLE_MAPS_API_KEY (NRGTech's "NRG Agent" Google Cloud project, Routes API enabled, key restricted to it).
   Addresses go straight to the API (no geocoding step); the stop order is optimised; the card links to Google Maps for navigation. */
function agMapsReady(env) { return !!env.GOOGLE_MAPS_API_KEY; }
function agMapsLink(stops) { const enc = function(s) { return encodeURIComponent(s); }; return "https://www.google.com/maps/dir/?api=1&origin=" + enc(stops[0]) + "&destination=" + enc(stops[stops.length - 1]) + (stops.length > 2 ? "&waypoints=" + stops.slice(1, -1).map(enc).join("%7C") : "") + "&travelmode=driving"; }
function agMinutesOf(d) { const s = parseInt(String(d || "0s"), 10) || 0; return Math.round(s / 60); }
/* stops = addresses in the order given; the first is the start, the last the end unless round_trip. */
async function agPlanRoute(env, input) {
  const stops = (input.stops || []).map(function(s) { return agClip(s, 160); }).filter(Boolean).slice(0, 10);
  const start = agClip(input.start, 160) || null;
  if (stops.length + (start ? 1 : 0) < 2) return { error: "Give at least two places (a start and a stop)." };
  const all = start ? [start].concat(stops) : stops.slice();
  const roundTrip = input.round_trip === true && all.length >= 2;
  const origin = all[0], destination = roundTrip ? all[0] : all[all.length - 1];
  const middles = roundTrip ? all.slice(1) : all.slice(1, -1);
  const region = agClip(input.region, 40) || "Ottawa, ON";
  const addr = function(a) { return { address: /,\s*(on|ontario|qc|quebec|canada)\b/i.test(a) ? a : a + ", " + region }; };
  const body = { origin: addr(origin), destination: addr(destination), intermediates: middles.map(addr), travelMode: "DRIVE", routingPreference: "TRAFFIC_AWARE", optimizeWaypointOrder: middles.length > 1, languageCode: "en-CA", units: "METRIC" };
  if (input.depart_at && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(input.depart_at)) { const t = new Date(input.depart_at + (input.depart_at.length <= 16 ? ":00" + agTzOffset(input.depart_at.slice(0, 10)) : "")); if (t.getTime() > Date.now()) body.departureTime = t.toISOString(); }
  const r = await fetch("https://routes.googleapis.com/directions/v2:computeRoutes", { method: "POST", headers: { "content-type": "application/json", "X-Goog-Api-Key": env.GOOGLE_MAPS_API_KEY, "X-Goog-FieldMask": "routes.duration,routes.staticDuration,routes.distanceMeters,routes.optimizedIntermediateWaypointIndex,routes.legs.duration,routes.legs.distanceMeters" }, body: JSON.stringify(body), signal: AbortSignal.timeout(12000) });
  let d = {}; try { d = await r.json(); } catch (e) { d = {}; }
  if (!r.ok) throw new Error(agClip((d.error && d.error.message) || ("Routes API HTTP " + r.status), 200));
  const route = (d.routes || [])[0];
  if (!route) return { error: "No drivable route found between those places. Check the addresses." };
  const order = route.optimizedIntermediateWaypointIndex && route.optimizedIntermediateWaypointIndex.length ? route.optimizedIntermediateWaypointIndex.map(function(i) { return middles[i]; }) : middles;
  const ordered = [origin].concat(order).concat([destination]);
  const legs = (route.legs || []).map(function(l, i) { return { from: ordered[i], to: ordered[i + 1], minutes: agMinutesOf(l.duration), km: Math.round((Number(l.distanceMeters) || 0) / 100) / 10 }; });
  return { stops: ordered, legs: legs, total_minutes: agMinutesOf(route.duration), total_km: Math.round((Number(route.distanceMeters) || 0) / 100) / 10, traffic: !!route.staticDuration && route.staticDuration !== route.duration, link: agMapsLink(ordered), reordered: order.length > 1 && order.join("|") !== middles.join("|") };
}

/* ---------- Mailchimp, read-only audience sync (Phase 1 step 9, 2026-11-04) ----------
   Tenant-scoped `mailchimp` connection: API key (its "-usNN" suffix names the data centre) + one audience, set by staff in Admin → Customers.
   Members are mapped onto the tenant owner's clients by email: subscribed → CASL express (the newsletter opt-in is the record), unsubscribed
   or cleaned → none, pending → unknown. Subscribed members not yet in the app become clients of kind "subscriber" so a later email to them
   carries the right consent. Nothing is written back to Mailchimp. Every 6 hours (since_last_changed), on connect, and on Sync now. */
function agMcBase(key) { const m = /-([a-z]{2}\d+)$/.exec(String(key || "")); return m ? "https://" + m[1] + ".api.mailchimp.com/3.0" : null; }
async function agMcGet(creds, path) {
  const base = agMcBase(creds.api_key);
  if (!base) throw new Error("That doesn't look like a Mailchimp API key (it ends with -usNN).");
  const r = await fetch(base + path, { headers: { "Authorization": "Basic " + btoa("nrg:" + creds.api_key), "Accept": "application/json" }, signal: AbortSignal.timeout(20000) });
  let d = {}; try { d = await r.json(); } catch (e) { d = {}; }
  if (!r.ok) { const err = new Error(agClip(d.detail || d.title || ("Mailchimp HTTP " + r.status), 160)); err.status = r.status; throw err; }
  return d;
}
async function agMcConn(env, tenant) { return await agConnectionGet(env, tenant, { id: null }, "mailchimp"); }
/* One sync pass over the audience. */
async function agMcSync(env, tenant, opts) {
  opts = opts || {};
  const conn = await agMcConn(env, tenant);
  if (!conn) return { connected: false };
  const ownerId = tenant.owner_user_id;
  if (!ownerId) return { connected: true, error: "This tenant has no owner user yet." };
  const meta = conn.meta || {};
  if (!meta.list_id) return { connected: true, error: "No audience chosen yet." };
  /* Brief C (2026-11-09): one run at a time per tenant (the Connect pass and the cron walk once overlapped and inserted a member twice,
     160 ms apart), and every address is normalised and remembered for the run so case/whitespace variants cannot become two clients. */
  if (meta.running_since && new Date(meta.running_since).getTime() > Date.now() - 10 * 60000 && !opts.force) return { connected: true, skipped: "running", since: meta.running_since };
  meta.running_since = agNow();
  await agConnectionSave(env, tenant, { id: null }, "mailchimp", { credentials: conn.credentials, account: conn.account, scopes: conn.scopes, meta: meta });
  const stats = { matched: 0, created: 0, express: 0, none: 0, pending: 0, pages: 0, duplicates: 0, total: meta.member_count || null };
  const since = !opts.full && meta.last_changed_seen ? "&since_last_changed=" + encodeURIComponent(meta.last_changed_seen) : "";
  let offset = 0, newest = meta.last_changed_seen || null;
  const seen = new Set();
  try {
  for (let page = 0; page < (opts.maxPages || 6); page++) {
    const d = await agMcGet(conn.credentials, "/lists/" + meta.list_id + "/members?count=500&offset=" + offset + "&fields=total_items,members.email_address,members.status,members.merge_fields,members.timestamp_opt,members.last_changed,members.tags" + since);
    stats.pages++; stats.total = d.total_items != null ? d.total_items : stats.total;
    const members = d.members || [];
    for (let i = 0; i < members.length; i++) {
      const m = members[i], email = String(m.email_address || "").trim().toLowerCase();
      if (!email) continue;
      if (seen.has(email)) { stats.duplicates++; continue; }
      if (agPlaceholderEmail(email)) { stats.placeholders = (stats.placeholders || 0) + 1; continue; }
      seen.add(email);
      if (m.last_changed && (!newest || m.last_changed > newest)) newest = m.last_changed;
      const consent = m.status === "subscribed" ? "express" : (m.status === "unsubscribed" || m.status === "cleaned") ? "none" : null;
      const note = m.status === "subscribed" ? "Subscribed to the " + (meta.list_name || "newsletter") + " newsletter in Mailchimp" + (m.timestamp_opt ? " on " + String(m.timestamp_opt).slice(0, 10) : "") : m.status === "unsubscribed" ? "Unsubscribed from the Mailchimp newsletter" : m.status === "cleaned" ? "Email bounced in Mailchimp" : "Pending double opt-in in Mailchimp";
      const tags = (m.tags || []).map(function(t) { return t.name; }).filter(Boolean);
      const row = await env.DB.prepare("SELECT id, consent_type, tags FROM ag_clients WHERE user_id = ? AND lower(email) = ?").bind(ownerId, email).first();
      const now = agNow();
      if (row) {
        stats.matched++;
        /* none always wins (an unsubscribe is a withdrawal); express fills in only where nothing stronger is recorded */
        const newType = consent === "none" ? "none" : (consent === "express" && row.consent_type !== "express" && row.consent_type !== "none") ? "express" : null;
        const mergedTags = Array.from(new Set(String(row.tags || "").split(",").map(function(t) { return t.trim(); }).filter(Boolean).concat(m.status === "subscribed" ? ["Newsletter"] : []).concat(tags))).join(", ") || null;
        if (newType) await env.DB.prepare("UPDATE ag_clients SET consent_type = ?, consent_note = ?, consent_at = ?, tags = ?, updated_at = ? WHERE id = ?").bind(newType, note, now, mergedTags, now, row.id).run();
        else await env.DB.prepare("UPDATE ag_clients SET tags = ?, updated_at = ? WHERE id = ?").bind(mergedTags, now, row.id).run();
      } else if (m.status === "subscribed") {
        const mf = m.merge_fields || {}; const name = agClip([mf.FNAME, mf.LNAME].filter(Boolean).join(" "), 120) || email.split("@")[0];
        await env.DB.prepare("INSERT INTO ag_clients (user_id, name, email, phone, kind, stage, tags, consent_type, consent_note, consent_at, created_at, updated_at, source) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)")
          .bind(ownerId, name, email, agClip(mf.PHONE, 40) || null, "subscriber", "nurture", Array.from(new Set(["Newsletter"].concat(tags))).join(", "), "express", note, now, now, now, "mailchimp").run();
        stats.created++;
      }
      if (consent === "express") stats.express++; else if (consent === "none") stats.none++; else stats.pending++;
    }
    offset += members.length;
    if (members.length < 500) break;
  }
  } finally { delete meta.running_since; }
  meta.last_changed_seen = newest; meta.member_count = stats.total; meta.stats = Object.assign({ at: agNow() }, stats);
  await agConnectionSave(env, tenant, { id: null }, "mailchimp", { credentials: conn.credentials, account: conn.account, scopes: conn.scopes, meta: meta });
  await agConnectionTouch(env, conn.id);
  return Object.assign({ connected: true }, stats);
}
/* Admin: set the key (and audience), or remove; audiences are listed back when more than one exists. */
async function agAdminSetMailchimp(request, env, tenantId) {
  await agEnsureTables(env);
  const back = function(ok, text) { return new Response(null, { status: 303, headers: { "Location": "/admin/customers?feed=" + (ok ? "ok" : "error") + "&msg=" + encodeURIComponent(text) } }); };
  const tenant = await env.DB.prepare("SELECT * FROM ag_tenants WHERE id = ?").bind(tenantId).first();
  if (!tenant) return back(false, "No such tenant.");
  let form; try { form = await request.formData(); } catch (e) { return back(false, "Bad form."); }
  if (form.get("remove") === "1") { await env.DB.prepare("DELETE FROM ag_connections WHERE tenant_id = ? AND kind = 'mailchimp'").bind(tenant.id).run(); return back(true, "Mailchimp disconnected for " + tenant.name + " (clients and consent records stay)."); }
  const r = await agMcConnect(env, tenant, form.get("api_key"), form.get("list_id"));
  return back(r.ok, r.text + (r.lists ? " " + r.lists.map(function(l) { return l.name + " = " + l.id + " (" + l.members + " members)"; }).join("; ") : ""));
}
async function agMcConnect(env, tenant, apiKey, listIdIn) {
  const existing = await agMcConn(env, tenant);
  const key = agClip(apiKey, 120) || (existing ? existing.credentials.api_key : null);
  const listId = agClip(listIdIn, 40);
  if (!key) return { ok: false, text: "Enter the Mailchimp API key." };
  let lists;
  try { lists = (await agMcGet({ api_key: key }, "/lists?count=50&fields=lists.id,lists.name,lists.stats.member_count")).lists || []; }
  catch (e) { return { ok: false, text: "Mailchimp did not accept this key: " + agClip(String(e && e.message || e), 120) }; }
  if (!lists.length) return { ok: false, text: "That Mailchimp account has no audiences." };
  const chosen = listId ? lists.filter(function(l) { return l.id === listId; })[0] : (lists.length === 1 ? lists[0] : null);
  if (!chosen) {
    await agConnectionSave(env, tenant, { id: null }, "mailchimp", { credentials: { api_key: key }, account: agMcBase(key).replace(/^https:\/\//, "").split(".")[0], scopes: "lists:read", status: "connected", meta: Object.assign({}, existing ? existing.meta : {}, { vendor: "mailchimp", list_id: null, list_name: null }) });
    return { ok: false, choose: true, text: "Key accepted. This account has " + lists.length + " audiences; pick the one with your clients.", lists: lists.map(function(l) { return { id: l.id, name: l.name, members: (l.stats && l.stats.member_count) || 0 }; }) };
  }
  const back = function(ok, text) { return { ok: ok, text: text }; };
  await agConnectionSave(env, tenant, { id: null }, "mailchimp", { credentials: { api_key: key }, account: agMcBase(key).replace(/^https:\/\//, "").split(".")[0], scopes: "lists:read", meta: { vendor: "mailchimp", list_id: chosen.id, list_name: agClip(chosen.name, 80), member_count: (chosen.stats && chosen.stats.member_count) || null, last_changed_seen: null } });
  let first = "";
  /* one page here so the form answers quickly; the cron (every 6 h) and Sync now take the rest */
  try { const r = await agMcSync(env, tenant, { full: true, maxPages: 1 }); first = " First page: " + r.matched + " matched, " + r.created + " added, " + r.express + " express, " + r.none + " unsubscribed" + (r.total > 500 ? "; the remaining " + (r.total - 500) + " members follow within the hour" : "") + "."; } catch (e) { first = " First pass failed: " + agClip(String(e && e.message || e), 100); }
  return back(true, "Mailchimp connected for " + tenant.name + ": audience \"" + chosen.name + "\"." + first);
}
async function agAdminTestMailchimp(request, env, tenantId) {
  await agEnsureTables(env);
  const tenant = await env.DB.prepare("SELECT * FROM ag_tenants WHERE id = ?").bind(tenantId).first();
  if (!tenant) return agJson({ ok: false, error: "No such tenant." }, 404);
  const started = Date.now();
  try { const r = await agMcSync(env, tenant, { full: new URL(request.url).searchParams.get("full") === "1", maxPages: 6 }); return agJson(Object.assign({ ok: r.connected && !r.error, tenant: tenant.name, ms: Date.now() - started }, r)); }
  catch (e) { return agJson({ ok: false, tenant: tenant.name, ms: Date.now() - started, error: agClip(String(e && e.message || e), 300) }, 502); }
}

/* ---------- Follow Up Boss, read-only import (Phase 1 step 5, 2026-11-04) ----------
   One tenant-scoped `fub` connection (API key, set by staff in Admin → Customers). People are imported into the tenant owner's
   clients and refreshed incrementally (sort=-updated, newest first, stop at the last sync). FUB stays the system of record:
   its fields overwrite ours on every sync; what the agent typed in NRG Agent (details, areas, consent) is kept. No write-back. */
const AG_FUB_API = "https://api.followupboss.com/v1";
function agFubHeaders(creds) { return { "Authorization": "Basic " + btoa(String(creds.api_key) + ":"), "Accept": "application/json" }; }
async function agFubGet(creds, pathOrUrl) {
  const url = /^https:/.test(pathOrUrl) ? pathOrUrl : AG_FUB_API + pathOrUrl;
  const r = await fetch(url, { headers: agFubHeaders(creds), signal: AbortSignal.timeout(15000) });
  let d = {}; try { d = await r.json(); } catch (e) { d = {}; }
  if (!r.ok) { const err = new Error(r.status === 401 ? "Follow Up Boss refused the API key." : agClip((d.errorMessage || d.message || ("Follow Up Boss HTTP " + r.status)), 160)); err.status = r.status; throw err; }
  return d;
}
async function agFubConn(env, tenant) { return await agConnectionGet(env, tenant, { id: null }, "fub"); }
function agFubPrimary(list) { const a = (list || []).filter(function(e) { return e && e.value; }); return (a.filter(function(e) { return e.isPrimary; })[0] || a[0]) || null; }
/* Maps one FUB person to our client fields. areaPreset lets tags like "Kanata" become search areas for the alerts. */
function agFubShape(p, preset) {
  const email = agFubPrimary(p.emails), phone = agFubPrimary(p.phones);
  const tags = (p.tags || []).map(function(t) { return String(t); });
  const tagText = tags.join(" ").toLowerCase(), stageText = String(p.stage || "").toLowerCase();
  const stage = /under contract|pending|conditional|firm/.test(stageText) ? "under contract" : /closed|past client|sold/.test(stageText) ? "closed" : /nurture|sphere|cold|long[- ]?term/.test(stageText) ? "nurture" : /active|hot|warm|showing|prospect|client/.test(stageText) ? "active" : "new";
  let kind = /buyer/.test(tagText) && /seller/.test(tagText) ? "buyer and seller" : /buyer/.test(tagText) ? "buyer" : /seller|listing/.test(tagText) ? "seller" : /landlord/.test(tagText) ? "landlord" : /tenant|renter/.test(tagText) ? "tenant" : /investor/.test(tagText) ? "investor" : null;
  if (/past client/.test(stageText)) kind = "past client"; else if (/sphere/.test(stageText)) kind = kind || "sphere"; else kind = kind || "lead";
  const areas = preset ? tags.map(function(t) { return agFeedArea(preset, t); }).filter(Boolean).map(function(a) { return a.label; }) : [];
  const unsub = (p.emails || []).some(function(e) { return /unsub|opt/i.test(String(e.status || "")); });
  const consentTag = tags.filter(function(t) { return /casl|consent|express|opt(ed)?[- ]?in/i.test(t); })[0] || null;
  const extras = { stage: p.stage || null, source: p.source || null, assigned_to: p.assignedTo || null, price: p.price || null, tags: tags, address: (function() { const a = (p.addresses || [])[0]; return a ? [a.street, a.city, a.state, a.code].filter(Boolean).join(", ") : null; })(), created: p.created || null, last_activity: p.lastActivity || null, custom: {} };
  Object.keys(p).forEach(function(k) { if (/^custom/.test(k) && p[k] != null && p[k] !== "" && !(Array.isArray(p[k]) && !p[k].length)) extras.custom[k.replace(/^custom/, "")] = typeof p[k] === "object" ? JSON.stringify(p[k]) : String(p[k]); });
  /* Brief B (2026-11-09): FUB "price" is a budget only for people who are looking (lead, buyer, investor, tenant). For sphere, past clients,
     sellers and landlords it is usually the price of a listing they viewed or were sent (kvCore), so it becomes an "interest price" in the
     details and the CRM data, never a budget the drafts could quote. */
  const priceNum = Number(p.price) || 0, priceStr = priceNum > 0 ? "$" + priceNum.toLocaleString("en-CA") : null;
  const budgetKind = /buyer|lead|investor|tenant|renter/.test(kind);
  const budget = !priceStr ? null : budgetKind ? (priceNum >= 50000 ? priceStr : (/tenant|renter/.test(kind) ? priceStr + "/mo" : null)) : null;
  const interestNote = priceStr && !budgetKind && priceNum >= 50000 ? "Interested around " + priceStr + " (from FUB" + (p.source ? ", " + agClip(String(p.source), 40) : "") + ")" : null;
  if (interestNote) { extras.interest_price = priceStr; extras.price_meaning = "price of a listing they viewed or were sent, not a budget"; }
  return { fub_id: p.id, name: agClip(p.name || [p.firstName, p.lastName].filter(Boolean).join(" "), 120) || ("FUB contact " + p.id), email: email && !agPlaceholderEmail(email.value) ? agClip(email.value, 160).toLowerCase() : null, phone: phone ? agClip(phone.value, 40) : null,
    kind: kind, stage: stage, tags: tags.join(", ") || null, budget: budget, interest_note: interestNote, areas: areas.length ? areas.join(", ") : null,
    consent: unsub ? { type: "none", note: "Unsubscribed in Follow Up Boss" } : consentTag ? { type: "express", note: "Follow Up Boss tag: " + consentTag } : null,
    last_contact_at: p.lastActivity || null, updated: p.updated || null, extras: extras };
}
function agDigits(v) { return String(v || "").replace(/\D/g, "").slice(-10); }
/* Insert or update one client from FUB. Returns "created" | "updated". */
async function agFubUpsert(env, userId, c) {
  const now = agNow();
  let row = await env.DB.prepare("SELECT * FROM ag_clients WHERE user_id = ? AND fub_id = ?").bind(userId, c.fub_id).first();
  if (!row && c.email) row = await env.DB.prepare("SELECT * FROM ag_clients WHERE user_id = ? AND lower(email) = ? AND fub_id IS NULL").bind(userId, c.email).first();
  if (!row && c.phone && agDigits(c.phone).length === 10) row = await env.DB.prepare("SELECT * FROM ag_clients WHERE user_id = ? AND fub_id IS NULL AND phone IS NOT NULL AND substr(replace(replace(replace(replace(replace(replace(phone, '-', ''), ' ', ''), '(', ''), ')', ''), '.', ''), '+', ''), -10) = ?").bind(userId, agDigits(c.phone)).first();
  if (!row) row = await env.DB.prepare("SELECT * FROM ag_clients WHERE user_id = ? AND lower(name) = lower(?) AND fub_id IS NULL").bind(userId, c.name).first();
  const extras = JSON.stringify(c.extras).slice(0, 4000);
  if (row) {
    const consentType = c.consent && c.consent.type === "none" ? "none" : (row.consent_type || (c.consent ? c.consent.type : null));
    const consentNote = consentType !== row.consent_type ? (c.consent ? c.consent.note : row.consent_note) : row.consent_note;
    const consentAt = consentType !== row.consent_type ? now : row.consent_at;
    const last = c.last_contact_at && (!row.last_contact_at || c.last_contact_at > row.last_contact_at) ? c.last_contact_at : row.last_contact_at;
    const details = c.interest_note && !(row.details || "").includes("Interested around") ? ((row.details ? row.details + "\n" : "") + c.interest_note).slice(0, 4000) : row.details;
    await env.DB.prepare("UPDATE ag_clients SET fub_id = ?, source = 'fub', name = ?, email = COALESCE(?, email), phone = COALESCE(?, phone), kind = ?, stage = ?, tags = ?, budget = COALESCE(?, budget), areas = COALESCE(areas, ?), details = ?, consent_type = ?, consent_note = ?, consent_at = ?, last_contact_at = ?, fub_updated = ?, fub_json = ?, updated_at = ? WHERE id = ?")
      .bind(c.fub_id, c.name, c.email, c.phone, c.kind, c.stage, c.tags, c.budget, c.areas, details || null, consentType, consentNote || null, consentAt || null, last || null, c.updated, extras, now, row.id).run();
    return "updated";
  }
  await env.DB.prepare("INSERT INTO ag_clients (user_id, name, email, phone, kind, stage, areas, budget, details, consent_type, consent_note, consent_at, last_contact_at, created_at, updated_at, fub_id, source, tags, fub_updated, fub_json) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
    .bind(userId, c.name, c.email, c.phone, c.kind, c.stage, c.areas, c.budget, c.interest_note || null, c.consent ? c.consent.type : null, c.consent ? c.consent.note : "Imported from Follow Up Boss; no consent record there", c.consent ? now : null, c.last_contact_at, now, now, c.fub_id, "fub", c.tags, c.updated, extras).run();
  return "created";
}
/* One sync pass. First run walks the whole list (up to maxPages per pass, cursor kept in meta); later runs read newest-updated first and stop at the last sync. */
async function agFubSync(env, tenant, opts) {
  opts = opts || {};
  const conn = await agFubConn(env, tenant);
  if (!conn) return { connected: false };
  const ownerId = tenant.owner_user_id;
  if (!ownerId) return { connected: true, error: "This tenant has no owner user yet." };
  const meta = conn.meta || {}, cursor = meta.cursor || { full_done: false, next: null };
  /* one run at a time: a run that is still walking pages (or was cut off less than 12 minutes ago) is left alone */
  if (!opts.force && meta.running_since && new Date(meta.running_since).getTime() > Date.now() - 12 * 60 * 1000) return { connected: true, skipped: "running since " + meta.running_since };
  meta.running_since = agNow();
  const persist = async function() { await agConnectionSave(env, tenant, { id: null }, "fub", { credentials: conn.credentials, account: conn.account, scopes: conn.scopes, meta: meta }); };
  await persist();
  const preset = (function() { return null; })();
  let feedPreset = null; try { const f = await agFeedConn(env, tenant); feedPreset = f ? agFeedPreset(f.meta || {}) : null; } catch (e) { feedPreset = null; }
  const stats = { created: 0, updated: 0, pages: 0, total: meta.total || null, mode: cursor.full_done ? "incremental" : "full" };
  const since = cursor.full_done && conn.last_sync_at ? new Date(new Date(conn.last_sync_at).getTime() - 10 * 60 * 1000).toISOString() : null;
  let url = cursor.full_done ? (AG_FUB_API + "/people?limit=100&sort=-updated&fields=allFields") : (cursor.next || (AG_FUB_API + "/people?limit=100&sort=-created&fields=allFields"));
  const maxPages = opts.maxPages || (cursor.full_done ? 5 : 4);
  let stop = false;
  for (let page = 0; page < maxPages && url && !stop; page++) {
    const d = await agFubGet(conn.credentials, url);
    stats.pages++;
    if (d._metadata && d._metadata.total != null) stats.total = d._metadata.total;
    const people = d.people || [];
    for (let i = 0; i < people.length; i++) {
      const p = people[i];
      if (since && p.updated && p.updated < since) { stop = true; break; }
      const r = await agFubUpsert(env, ownerId, agFubShape(p, feedPreset || preset));
      stats[r]++;
    }
    url = (d._metadata && d._metadata.nextLink) || null;
    if (!cursor.full_done) { cursor.next = url; meta.cursor = cursor; meta.total = stats.total; meta.imported = (meta.imported || 0) + stats.created; await persist(); } /* a cut-off run resumes from here */
  }
  if (!cursor.full_done && !url) { cursor.full_done = true; cursor.next = null; meta.last_full_at = agNow(); }
  else if (!cursor.full_done && url) stats.mode = "full (continues next run)";
  meta.cursor = cursor; meta.total = stats.total; meta.stats = { created: stats.created, updated: stats.updated, at: agNow(), mode: stats.mode };
  const count = await env.DB.prepare("SELECT COUNT(*) AS c FROM ag_clients WHERE user_id = ? AND source = 'fub'").bind(ownerId).first();
  meta.imported = (count && count.c) || 0;
  delete meta.running_since;
  await persist();
  await agConnectionTouch(env, conn.id);
  stats.imported = meta.imported;
  return Object.assign({ connected: true }, stats);
}
/* Admin: set, test or remove a tenant's Follow Up Boss key. */
async function agAdminSetFub(request, env, tenantId) {
  await agEnsureTables(env);
  const back = function(ok, text) { return new Response(null, { status: 303, headers: { "Location": "/admin/customers?feed=" + (ok ? "ok" : "error") + "&msg=" + encodeURIComponent(text) } }); };
  const tenant = await env.DB.prepare("SELECT * FROM ag_tenants WHERE id = ?").bind(tenantId).first();
  if (!tenant) return back(false, "No such tenant.");
  let form; try { form = await request.formData(); } catch (e) { return back(false, "Bad form."); }
  if (form.get("remove") === "1") {
    await env.DB.prepare("DELETE FROM ag_connections WHERE tenant_id = ? AND kind = 'fub'").bind(tenant.id).run();
    return back(true, "Follow Up Boss disconnected for " + tenant.name + " (imported clients stay).");
  }
  const r = await agFubConnect(env, tenant, form.get("api_key"));
  return back(r.ok, r.text);
}
/* Shared by Admin → Customers and the owner's own Set up screen in the app. */
async function agFubConnect(env, tenant, apiKey) {
  const key = agClip(apiKey, 200);
  if (!key) return { ok: false, text: "Enter the Follow Up Boss API key." };
  let ident;
  try { ident = await agFubGet({ api_key: key }, "/identity"); } catch (e) { return { ok: false, text: "Follow Up Boss did not accept this key: " + agClip(String(e && e.message || e), 120) }; }
  const acct = ident.account || {};
  const domain = agClip(acct.domain || acct.name || ident.domain || "", 80) || null;
  const back = function(ok, text) { return { ok: ok, text: text, account: domain }; };
  await agConnectionSave(env, tenant, { id: null }, "fub", { credentials: { api_key: key }, account: domain || "Follow Up Boss", scopes: "people:read", meta: { vendor: "fub", domain: domain, account_name: agClip(acct.name, 120) || null, user: agClip(ident.name || (ident.user && ident.user.name), 120) || null, cursor: { full_done: false, next: null } } });
  return back(true, "Follow Up Boss connected for " + tenant.name + (domain ? " (" + domain + ")" : "") + ". The first import runs within 5 minutes.");
}
async function agAdminTestFub(request, env, tenantId) {
  await agEnsureTables(env);
  const tenant = await env.DB.prepare("SELECT * FROM ag_tenants WHERE id = ?").bind(tenantId).first();
  if (!tenant) return agJson({ ok: false, error: "No such tenant." }, 404);
  const started = Date.now();
  try {
    const r = await agFubSync(env, tenant, { maxPages: 3 });
    if (!r.connected) return agJson({ ok: false, tenant: tenant.name, error: "No Follow Up Boss connection." }, 400);
    const sample = ((await env.DB.prepare("SELECT name, kind, stage, consent_type, tags, budget, areas, last_contact_at FROM ag_clients WHERE user_id = ? AND source = 'fub' ORDER BY updated_at DESC LIMIT 5").bind(tenant.owner_user_id).all()).results) || [];
    return agJson(Object.assign({ ok: !r.error, tenant: tenant.name, ms: Date.now() - started, sample: sample }, r));
  } catch (e) { return agJson({ ok: false, tenant: tenant.name, ms: Date.now() - started, error: agClip(String(e && e.message || e), 300) }, 502); }
}

/* ---------- Microsoft 365 / Outlook through the Entra app "NRG Agent" (Phase 1 step 3, 2026-11-03) ----------
   Delegated OAuth (authority common: work, school and personal accounts). Tokens live sealed in ag_connections (kind microsoft,
   per user). Features: inbox triage by Haiku into cards + to-dos, reply/new email sent only when the agent taps Send, calendar read. */
const AG_MS = { authority: "https://login.microsoftonline.com/common/oauth2/v2.0", graph: "https://graph.microsoft.com/v1.0",
  scopes: "offline_access openid profile User.Read Mail.ReadWrite Mail.Send Calendars.ReadWrite Contacts.Read Files.Read.All" };
/* ---------- OneDrive through the same Microsoft connection (Phase 1 step 8, 2026-11-04) ----------
   Files.Read.All was added to the scopes on 2026-11-04; a user connected before that has a token without it and sees
   "reconnect to add OneDrive" until they tap Reconnect in More. Files ≤ 3 MB go out as real attachments, bigger ones as a view link. */
const AG_ATTACH_MAX = 3 * 1024 * 1024;
function agDriveReady(conn) { return !!(conn && /Files\.Read/.test(String(conn.scopes || ""))); }
async function agDriveSearch(env, tenant, user, query) {
  const q = agClip(query, 80).replace(/'/g, "''");
  const d = await agGraph(env, tenant, user, "/me/drive/root/search(q='" + encodeURIComponent(q) + "')?$top=8&$select=id,name,size,webUrl,lastModifiedDateTime,file,folder,parentReference");
  return (d.value || []).filter(function(f) { return !f.folder; }).map(function(f) { return { id: f.id, name: agClip(f.name, 160), size: Number(f.size) || 0, modified: String(f.lastModifiedDateTime || "").slice(0, 10), url: f.webUrl || null, folder: agClip(f.parentReference && f.parentReference.path ? String(f.parentReference.path).replace(/^\/drive\/root:\/?/, "") : "", 120) || null, type: agClip(f.file && f.file.mimeType, 80) || null }; });
}
/* Bytes of a file (Graph answers the content route with a redirect to a pre-authorised download link). */
async function agDriveContent(env, tenant, user, id) {
  let t = await agMsAccessToken(env, tenant, user, false);
  if (!t) throw new Error("Outlook isn't connected.");
  const r = await fetch(AG_MS.graph + "/me/drive/items/" + encodeURIComponent(id) + "/content", { headers: { "Authorization": "Bearer " + t.token }, redirect: "follow" });
  if (!r.ok) { const err = new Error("Couldn't read that file (HTTP " + r.status + ")."); err.status = r.status; throw err; }
  return new Uint8Array(await r.arrayBuffer());
}
async function agDriveLink(env, tenant, user, id) {
  const d = await agGraph(env, tenant, user, "/me/drive/items/" + encodeURIComponent(id) + "/createLink", "POST", { type: "view", scope: "anonymous" });
  return d.link && d.link.webUrl ? d.link.webUrl : null;
}
/* Resolves draft attachments: [{id, name}] -> { attachments: [graph fileAttachment], links: ["name: url"] } */
async function agAttachmentsFor(env, tenant, user, list) {
  const out = { attachments: [], links: [] };
  for (let i = 0; i < (list || []).length && i < 5; i++) {
    const a = list[i]; if (!a) continue;
    if (a.id && /^(lib|api):/.test(String(a.id))) { let c = null; try { c = await agLibContent(env, tenant, a.id); } catch (e) { out.links.push((a.name || a.id) + ": couldn't be fetched (" + agClip(String(e && e.message || e), 80) + ")"); continue; } if (c && c.size <= AG_ATTACH_MAX) out.attachments.push({ "@odata.type": "#microsoft.graph.fileAttachment", name: c.name, contentType: c.type, contentBytes: agB64(c.bytes) }); else if (c) out.links.push(c.title + ": too large to attach (" + Math.round(c.size / 1024) + " KB)"); else out.links.push((a.name || a.id) + ": not found in the library"); continue; }
    if (a.doc) { const d = await agDocAttachment(env, user, parseInt(a.doc, 10)); if (d && d.size <= AG_ATTACH_MAX) out.attachments.push({ "@odata.type": "#microsoft.graph.fileAttachment", name: d.name, contentType: d.contentType, contentBytes: agB64(d.bytes) }); else if (d) out.links.push(d.title + ": too large to attach (" + Math.round(d.size / 1024) + " KB)"); continue; }
    if (!a.id) continue;
    const meta = await agGraph(env, tenant, user, "/me/drive/items/" + encodeURIComponent(a.id) + "?$select=id,name,size,file");
    const name = agClip(meta.name || a.name, 160), size = Number(meta.size) || 0;
    if (size > 0 && size <= AG_ATTACH_MAX) { const bytes = await agDriveContent(env, tenant, user, a.id); out.attachments.push({ "@odata.type": "#microsoft.graph.fileAttachment", name: name, contentType: (meta.file && meta.file.mimeType) || "application/octet-stream", contentBytes: agB64(bytes) }); }
    else { const link = await agDriveLink(env, tenant, user, a.id); if (link) out.links.push(name + ": " + link); }
  }
  return out;
}
function agMsRedirect(url) { return url.origin + "/api/connect/microsoft/callback"; }
/* ---------- Google Calendar through the Google Cloud project "NRG Agent" (Phase 1 step 6, 2026-11-04) ----------
   Same shape as Microsoft: delegated OAuth, tokens sealed per user, refresh on use. The consent screen is in Testing until
   Google's review, so a refresh token stops working after 7 days: the row then flips to error and More shows Reconnect. */
const AG_GOOGLE = { auth: "https://accounts.google.com/o/oauth2/v2/auth", token: "https://oauth2.googleapis.com/token", api: "https://www.googleapis.com", scopes: "openid email https://www.googleapis.com/auth/calendar.events" };
function agGoogleRedirect(url) { return url.origin + "/api/connect/google/callback"; }
async function agGoogleToken(env, params) {
  const body = new URLSearchParams(Object.assign({ client_id: env.GOOGLE_OAUTH_CLIENT_ID, client_secret: env.GOOGLE_OAUTH_CLIENT_SECRET }, params));
  const r = await fetch(AG_GOOGLE.token, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: body.toString() });
  let d = {}; try { d = await r.json(); } catch (e) { d = {}; }
  if (!r.ok || !d.access_token) throw new Error(agClip(d.error_description || d.error || ("token HTTP " + r.status), 200));
  return d;
}
async function agGoogleAccessToken(env, tenant, user, force) {
  const c = await agConnectionGet(env, tenant, user, "google");
  if (!c || !c.credentials) return null;
  if (!force && Number(c.credentials.expires_at) > Date.now() + 60 * 1000 && c.credentials.access_token) return { token: c.credentials.access_token, conn: c };
  if (!c.credentials.refresh_token) { await agConnectionError(env, c.id, "Google sign-in expired. Reconnect Google in More."); return null; }
  try {
    const tok = await agGoogleToken(env, { grant_type: "refresh_token", refresh_token: c.credentials.refresh_token });
    const creds = { access_token: tok.access_token, refresh_token: tok.refresh_token || c.credentials.refresh_token, expires_at: Date.now() + (Number(tok.expires_in) || 3600) * 1000 };
    await agConnectionSave(env, tenant, user, "google", { credentials: creds, account: c.account, scopes: c.scopes, meta: c.meta });
    return { token: creds.access_token, conn: c };
  } catch (e) { await agConnectionError(env, c.id, "Google sign-in expired (test access lasts 7 days). Reconnect Google in More."); return null; }
}
async function agGoogleFetch(token, path, method, body, headers) {
  const r = await fetch(AG_GOOGLE.api + path, { method: method || "GET", headers: Object.assign({ "Authorization": "Bearer " + token, "content-type": "application/json" }, headers || {}), body: body ? JSON.stringify(body) : undefined });
  if (r.status === 204) return { ok: true };
  let d = {}; try { d = await r.json(); } catch (e) { d = {}; }
  if (!r.ok) { const err = new Error(agClip((d.error && (d.error.message || d.error)) || ("Google HTTP " + r.status), 200)); err.status = r.status; throw err; }
  return d;
}
async function agGoogle(env, tenant, user, path, method, body, headers) {
  let t = await agGoogleAccessToken(env, tenant, user, false);
  if (!t) throw new Error("Google isn't connected.");
  try { return await agGoogleFetch(t.token, path, method, body, headers); }
  catch (e) {
    if (e.status !== 401) throw e;
    t = await agGoogleAccessToken(env, tenant, user, true);
    if (!t) throw new Error("Google isn't connected.");
    return await agGoogleFetch(t.token, path, method, body, headers);
  }
}
/* "-05:00" / "-04:00" for a Toronto date, so the day's bounds are asked in local time. */
function agTzOffset(dateStr) {
  try {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: AG_TZ, timeZoneName: "longOffset" }).formatToParts(new Date(dateStr + "T12:00:00Z"));
    const tz = (parts.filter(function(p) { return p.type === "timeZoneName"; })[0] || {}).value || "";
    const m = /GMT([+-]\d{2}:\d{2})/.exec(tz);
    return m ? m[1] : "-05:00";
  } catch (e) { return "-05:00"; }
}
async function agGoogleCalendarDay(env, tenant, user, date) {
  const off = agTzOffset(date), next = agAddDays(date, 1);
  const qs = new URLSearchParams({ timeMin: date + "T00:00:00" + off, timeMax: next + "T00:00:00" + off, singleEvents: "true", orderBy: "startTime", timeZone: AG_TZ, maxResults: "25" });
  const d = await agGoogle(env, tenant, user, "/calendar/v3/calendars/primary/events?" + qs.toString());
  return (d.items || []).filter(function(e) { return e.status !== "cancelled"; }).map(function(e) {
    const allDay = !!(e.start && e.start.date && !e.start.dateTime);
    return { subject: agClip(e.summary, 160) || "(no title)", start: allDay ? "all day" : String(e.start && e.start.dateTime || "").slice(11, 16), end: allDay ? "" : String(e.end && e.end.dateTime || "").slice(11, 16), all_day: allDay, location: agClip(e.location, 120) || "", link: e.htmlLink || null, source: "google" };
  });
}
async function agConnectStart(env, user, url, kind) {
  if (kind !== "microsoft" && kind !== "google") return agJson({ ok: false, error: "That connection isn't available yet." }, 404);
  if (kind === "microsoft" && (!env.MS_CLIENT_ID || !env.MS_CLIENT_SECRET)) return agJson({ ok: false, error: "Microsoft sign-in isn't configured yet." }, 503);
  if (kind === "google" && (!env.GOOGLE_OAUTH_CLIENT_ID || !env.GOOGLE_OAUTH_CLIENT_SECRET)) return agJson({ ok: false, error: "Google sign-in isn't configured yet." }, 503);
  const state = agRandomHex(16);
  await env.DB.prepare("DELETE FROM ag_oauth_states WHERE created_at < ?").bind(new Date(Date.now() - 3600 * 1000).toISOString()).run();
  await env.DB.prepare("INSERT INTO ag_oauth_states (state, user_id, kind, created_at) VALUES (?,?,?,?)").bind(state, user.id, kind, agNow()).run();
  if (kind === "google") {
    const g = new URLSearchParams({ client_id: env.GOOGLE_OAUTH_CLIENT_ID, response_type: "code", redirect_uri: agGoogleRedirect(url), scope: AG_GOOGLE.scopes, state: state, access_type: "offline", prompt: "consent", include_granted_scopes: "true" });
    return Response.redirect(AG_GOOGLE.auth + "?" + g.toString(), 302);
  }
  const p = new URLSearchParams({ client_id: env.MS_CLIENT_ID, response_type: "code", redirect_uri: agMsRedirect(url), response_mode: "query", scope: AG_MS.scopes, state: state, prompt: "select_account" });
  return Response.redirect(AG_MS.authority + "/authorize?" + p.toString(), 302);
}
async function agMsToken(env, params) {
  const body = new URLSearchParams(Object.assign({ client_id: env.MS_CLIENT_ID, client_secret: env.MS_CLIENT_SECRET, scope: AG_MS.scopes }, params));
  const r = await fetch(AG_MS.authority + "/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: body.toString() });
  let d = {}; try { d = await r.json(); } catch (e) { d = {}; }
  if (!r.ok || !d.access_token) throw new Error(agClip(d.error_description || d.error || ("token HTTP " + r.status), 200));
  return d;
}
async function agConnectCallback(env, user, url, kind) {
  const back = function(q) { return Response.redirect(url.origin + "/?" + q, 302); };
  const fail = function(msg) { return back("connect_error=" + encodeURIComponent(msg)); };
  if (kind !== "microsoft" && kind !== "google") return fail("That connection isn't available yet.");
  if (!user) return fail("Please sign in to NRG Agent first, then connect again.");
  if (url.searchParams.get("error")) return fail(agClip(url.searchParams.get("error_description") || url.searchParams.get("error"), 200));
  const state = agClip(url.searchParams.get("state"), 64), code = url.searchParams.get("code");
  const row = state ? await env.DB.prepare("SELECT * FROM ag_oauth_states WHERE state = ?").bind(state).first() : null;
  if (row) await env.DB.prepare("DELETE FROM ag_oauth_states WHERE state = ?").bind(state).run();
  if (!row || row.user_id !== user.id || row.kind !== kind || !code || row.created_at < new Date(Date.now() - 15 * 60 * 1000).toISOString()) return fail("That sign-in link has expired. Try connecting again.");
  if (kind === "google") {
    try {
      const tok = await agGoogleToken(env, { grant_type: "authorization_code", code: code, redirect_uri: agGoogleRedirect(url) });
      const me = await agGoogleFetch(tok.access_token, "/oauth2/v3/userinfo");
      const account = agClip(me.email, 200).toLowerCase();
      const tenant = await agTenantFor(env, user);
      await agConnectionSave(env, tenant, user, "google", { credentials: { access_token: tok.access_token, refresh_token: tok.refresh_token || null, expires_at: Date.now() + (Number(tok.expires_in) || 3600) * 1000 }, account: account, scopes: tok.scope || AG_GOOGLE.scopes, meta: { name: me.name || null, sub: me.sub || null, refresh_token_issued: !!tok.refresh_token } });
      await agLog(env, user.id, "connected", "google " + account + (tok.refresh_token ? "" : " (no refresh token)"));
      return back("connected=google");
    } catch (e) {
      await agLog(env, user.id, "connect_error", "google " + String(e && e.message || e));
      return fail("Google didn't complete the connection (" + agClip(String(e && e.message || e), 120) + "). Try again.");
    }
  }
  try {
    const tok = await agMsToken(env, { grant_type: "authorization_code", code: code, redirect_uri: agMsRedirect(url) });
    const me = await agGraphFetch(tok.access_token, "/me?$select=displayName,mail,userPrincipalName,id");
    const account = agClip(me.mail || me.userPrincipalName, 200).toLowerCase();
    const tenant = await agTenantFor(env, user);
    await agConnectionSave(env, tenant, user, "microsoft", { credentials: { access_token: tok.access_token, refresh_token: tok.refresh_token || null, expires_at: Date.now() + (Number(tok.expires_in) || 3600) * 1000 }, account: account, scopes: tok.scope || AG_MS.scopes, meta: { name: me.displayName || null, ms_id: me.id || null } });
    await agLog(env, user.id, "connected", "microsoft " + account);
    return back("connected=microsoft");
  } catch (e) {
    await agLog(env, user.id, "connect_error", "microsoft " + String(e && e.message || e));
    return fail("Microsoft didn't complete the connection (" + agClip(String(e && e.message || e), 120) + "). Try again.");
  }
}
/* A valid access token for the user's mailbox, refreshed when within a minute of expiry (or on demand). Null when not connected. */
async function agMsAccessToken(env, tenant, user, force) {
  const c = await agConnectionGet(env, tenant, user, "microsoft");
  if (!c || !c.credentials) return null;
  if (!force && Number(c.credentials.expires_at) > Date.now() + 60 * 1000 && c.credentials.access_token) return { token: c.credentials.access_token, conn: c };
  if (!c.credentials.refresh_token) { await agConnectionError(env, c.id, "Microsoft sign-in expired. Reconnect Outlook in More."); return null; }
  try {
    const tok = await agMsToken(env, { grant_type: "refresh_token", refresh_token: c.credentials.refresh_token });
    const creds = { access_token: tok.access_token, refresh_token: tok.refresh_token || c.credentials.refresh_token, expires_at: Date.now() + (Number(tok.expires_in) || 3600) * 1000 };
    await agConnectionSave(env, tenant, user, "microsoft", { credentials: creds, account: c.account, scopes: c.scopes, meta: c.meta });
    return { token: creds.access_token, conn: c };
  } catch (e) { await agConnectionError(env, c.id, "Microsoft sign-in expired. Reconnect Outlook in More."); return null; }
}
async function agGraphFetch(token, path, method, body, headers) {
  const r = await fetch(AG_MS.graph + path, { method: method || "GET", headers: Object.assign({ "Authorization": "Bearer " + token, "content-type": "application/json" }, headers || {}), body: body ? JSON.stringify(body) : undefined });
  if (r.status === 202 || r.status === 204) return { ok: true };
  let d = {}; try { d = await r.json(); } catch (e) { d = {}; }
  if (!r.ok) { const err = new Error(agClip((d.error && d.error.message) || ("Microsoft Graph HTTP " + r.status), 200)); err.status = r.status; throw err; }
  return d;
}
async function agGraph(env, tenant, user, path, method, body, headers) {
  let t = await agMsAccessToken(env, tenant, user, false);
  if (!t) throw new Error("Outlook isn't connected.");
  try { return await agGraphFetch(t.token, path, method, body, headers); }
  catch (e) {
    if (e.status !== 401) throw e;
    t = await agMsAccessToken(env, tenant, user, true);
    if (!t) throw new Error("Outlook isn't connected.");
    return await agGraphFetch(t.token, path, method, body, headers);
  }
}
function agHtmlBody(text) { return "<div style=\"font-family:-apple-system,Segoe UI,Arial,sans-serif;font-size:15px;line-height:1.5\">" + agEsc(text).replace(/\r?\n/g, "<br>") + "</div>"; }
function agTriageParse(text) {
  const m = /\[[\s\S]*\]/.exec(String(text || ""));
  if (!m) return [];
  try { const a = JSON.parse(m[0]); return Array.isArray(a) ? a : []; } catch (e) { return []; }
}
/* One Haiku call over a batch of emails. Returns [] (and logs) when the call fails; the caller keeps those emails visible and retries later. */
async function agTriageCall(env, user, clients, brief) {
  try {
    const res = await callClaudeModel(env, AG_JOB_MODEL.triage,
      "You triage new inbox email for " + (user.name || "a Canadian real estate agent") + ", a real estate agent, on behalf of NRG Agent, their AI assistant. Reply with JSON only: an array with one object per email, in the same order, each {\"id\", \"who\" (the sender in a few words, e.g. \"Priya Shah, buyer client\" or \"Rogers, billing\"), \"what\" (one short line: what they want or say), \"urgency\" (\"now\" = needs the agent within the hour, \"today\", \"this week\" or \"none\"), \"next_step\" (one short imperative line for the agent, or \"\"), \"client_matter\" (true when it is from or about a client, lead, lawyer, lender, another agent, a showing or a transaction; false for newsletters, receipts, notifications, promotions, automated mail)}. Keep ids exactly. No markdown, no commentary.",
      [{ role: "user", content: "Known clients: " + JSON.stringify(clients.slice(0, 60).map(function(c) { return { name: c.name, email: c.email, kind: c.kind, stage: c.stage }; })) + "\nEmails: " + JSON.stringify(brief) }], 1200, { thinking: { type: "disabled" }, effort: "low" });
    const triage = agTriageParse(res.text);
    await agJobUsage(env, user.id, "triage", res);
    return triage.length ? triage : null;
  } catch (e) { await agLog(env, user.id, "triage_error", String(e && e.message || e)); return null; }
}
/* Emails whose triage failed earlier (pending flag, or filed as ignored within a minute of a triage error) get another go, up to 3 tries. */
async function agMailRetryTriage(env, user, clients) {
  const rows = ((await env.DB.prepare("SELECT m.* FROM ag_mail m WHERE m.user_id = ? AND m.created_at > ? AND (m.triage_json LIKE '%\"pending\":true%' OR (m.status = 'ignored' AND m.triage_json NOT LIKE '%\"tries\"%' AND EXISTS (SELECT 1 FROM ag_events e WHERE e.user_id = m.user_id AND e.type = 'triage_error' AND abs(julianday(e.created_at) - julianday(m.created_at)) < 0.002))) ORDER BY m.received_at DESC LIMIT 10").bind(user.id, new Date(Date.now() - 3 * 86400 * 1000).toISOString()).all()).results) || [];
  if (!rows.length) return 0;
  const todo = rows.filter(function(r) { let t = {}; try { t = JSON.parse(r.triage_json || "{}"); } catch (e) { t = {}; } return (t.tries || 0) < 3; });
  if (!todo.length) return 0;
  const brief = todo.map(function(r) { return { id: r.id, from: (r.from_name || "") + " <" + r.from_email + ">", subject: r.subject, received: r.received_at, preview: r.preview }; });
  const triage = await agTriageCall(env, user, clients, brief);
  const byId = {}; (triage || []).forEach(function(t) { if (t && t.id) byId[t.id] = t; });
  let fixed = 0;
  for (let i = 0; i < todo.length; i++) {
    const r = todo[i]; let old = {}; try { old = JSON.parse(r.triage_json || "{}"); } catch (e) { old = {}; }
    const t = byId[r.id];
    if (!t) { await env.DB.prepare("UPDATE ag_mail SET triage_json = ?, updated_at = ? WHERE id = ?").bind(JSON.stringify(Object.assign(old, { pending: true, tries: (old.tries || 0) + 1 })), agNow(), r.id).run(); continue; }
    const urgency = ["now", "today", "this week", "none"].indexOf(t.urgency) >= 0 ? t.urgency : "none";
    const matter = t.client_matter === true || clients.some(function(c) { return c.email && c.email.toLowerCase() === String(r.from_email || "").toLowerCase(); });
    const tri = { who: agClip(t.who || r.from_name || r.from_email, 80), what: agClip(t.what || r.subject, 200), next_step: agClip(t.next_step, 160), tries: (old.tries || 0) + 1 };
    await env.DB.prepare("UPDATE ag_mail SET triage_json = ?, urgency = ?, client_matter = ?, status = ?, updated_at = ? WHERE id = ?")
      .bind(JSON.stringify(tri), urgency, matter ? 1 : 0, matter ? "new" : "ignored", agNow(), r.id).run();
    /* the same follow-through a first-time triage does: a to-do for urgent client matters, a push when it needs them now */
    if (matter && (urgency === "now" || urgency === "today") && tri.next_step) {
      const dup = await env.DB.prepare("SELECT id FROM ag_tasks WHERE user_id = ? AND mail_id = ?").bind(user.id, r.id).first();
      if (!dup) { const c = clients.filter(function(x) { return x.email && x.email.toLowerCase() === String(r.from_email || "").toLowerCase(); })[0]; await env.DB.prepare("INSERT INTO ag_tasks (user_id, title, notes, due_date, due_time, client_id, status, source, mail_id, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)").bind(user.id, tri.next_step, "From the email \"" + agClip(r.subject, 120) + "\" (" + tri.who + ")", agLocalParts().date, null, c ? c.id : null, "open", "mail", r.id, agNow()).run(); }
    }
    if (matter && urgency === "now") await agPushUser(env, user.id, { title: "Email from " + tri.who, body: tri.what, url: "/?tab=today", tag: "mail-" + r.id.slice(-12), urgency: "high", ttl: 3600 });
    fixed++;
  }
  return fixed;
}
/* Pulls new inbox mail since the last sync (first time: the last 24 h), has Haiku triage it in one call, stores the result,
   makes a to-do for urgent client matters and pushes the ones that need the agent now. Returns counts. */
async function agMailSync(env, tenant, user, local) {
  const conn = await agConnectionGet(env, tenant, user, "microsoft");
  if (!conn) return { connected: false, fetched: 0, new: 0 };
  const since = new Date(new Date(conn.last_sync_at || (Date.now() - 24 * 3600 * 1000)).getTime() - 2 * 60 * 1000).toISOString().replace(/\.\d{3}Z$/, "Z");
  const data = await agGraph(env, tenant, user, "/me/mailFolders/inbox/messages?$filter=receivedDateTime ge " + since + "&$orderby=receivedDateTime desc&$top=25&$select=id,subject,from,receivedDateTime,bodyPreview,conversationId,webLink,importance,hasAttachments");
  const msgs = (data.value || []).filter(function(m) { const a = m.from && m.from.emailAddress && m.from.emailAddress.address; return a && a.toLowerCase() !== conn.account; });
  const known = {};
  if (msgs.length) {
    const st = env.DB.prepare("SELECT id FROM ag_mail WHERE user_id = ? AND id IN (" + msgs.map(function() { return "?"; }).join(",") + ")");
    (((await st.bind.apply(st, [user.id].concat(msgs.map(function(m) { return m.id; }))).all()).results) || []).forEach(function(r) { known[r.id] = true; });
  }
  const fresh = msgs.filter(function(m) { return !known[m.id]; });
  const out = { connected: true, fetched: msgs.length, new: fresh.length, todos: 0, pushed: 0, retried: 0 };
  const clients = ((await env.DB.prepare("SELECT id, name, email, kind, stage FROM ag_clients WHERE user_id = ? ORDER BY updated_at DESC LIMIT 200").bind(user.id).all()).results) || [];
  try { out.retried = await agMailRetryTriage(env, user, clients); } catch (e) { /* next sync */ }
  if (fresh.length) {
    const byEmail = {}; clients.forEach(function(c) { if (c.email) byEmail[c.email.toLowerCase()] = c; });
    const brief = fresh.map(function(m) { return { id: m.id, from: (m.from.emailAddress.name || "") + " <" + m.from.emailAddress.address + ">", subject: agClip(m.subject, 160), received: m.receivedDateTime, importance: m.importance, attachments: !!m.hasAttachments, preview: agClip(m.bodyPreview, 320) }; });
    const triage = await agTriageCall(env, user, clients, brief); /* null = the call failed: keep every email visible and retry later */
    const byId = {}; (triage || []).forEach(function(t) { if (t && t.id) byId[t.id] = t; });
    const now = agNow();
    for (let i = 0; i < fresh.length; i++) {
      const m = fresh[i], t = byId[m.id] || {}, addr = m.from.emailAddress.address.toLowerCase();
      if (agIsPortalLead(m)) {
        let made = false; try { made = await agPortalLead(env, tenant, user, m); } catch (e) { made = false; }
        if (made) { out.leads = (out.leads || 0) + 1; await env.DB.prepare("INSERT OR IGNORE INTO ag_mail (id, user_id, received_at, from_name, from_email, subject, preview, conversation_id, web_link, triage_json, urgency, client_matter, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(m.id, user.id, m.receivedDateTime, agClip(m.from.emailAddress.name, 120) || null, addr, agClip(m.subject, 200) || "(no subject)", agClip(m.bodyPreview, 320) || null, m.conversationId || null, m.webLink || null, JSON.stringify({ who: "Portal lead", what: "Turned into a lead with a drafted reply (see Waiting for you)", next_step: "" }), "now", 1, "done", agNow(), agNow()).run(); continue; }
      }
      const pending = !triage;
      const urgency = pending ? "today" : (["now", "today", "this week", "none"].indexOf(t.urgency) >= 0 ? t.urgency : "none");
      const matter = pending || t.client_matter === true || !!byEmail[addr];
      const tri = pending ? { who: agClip(m.from.emailAddress.name || addr, 80), what: agClip(m.subject, 200), next_step: "", pending: true, tries: 1 } : { who: agClip(t.who || m.from.emailAddress.name || addr, 80), what: agClip(t.what || m.subject, 200), next_step: agClip(t.next_step, 160) };
      await env.DB.prepare("INSERT OR IGNORE INTO ag_mail (id, user_id, received_at, from_name, from_email, subject, preview, conversation_id, web_link, triage_json, urgency, client_matter, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
        .bind(m.id, user.id, m.receivedDateTime, agClip(m.from.emailAddress.name, 120) || null, addr, agClip(m.subject, 200) || "(no subject)", agClip(m.bodyPreview, 320) || null, m.conversationId || null, m.webLink || null, JSON.stringify(tri), urgency, matter ? 1 : 0, matter ? "new" : "ignored", now, now).run();
      if (pending) continue; /* no to-do or push until a real triage says so */
      if (matter && (urgency === "now" || urgency === "today") && tri.next_step) {
        const dup = await env.DB.prepare("SELECT id FROM ag_tasks WHERE user_id = ? AND mail_id = ?").bind(user.id, m.id).first();
        if (!dup) {
          const c = byEmail[addr];
          await env.DB.prepare("INSERT INTO ag_tasks (user_id, title, notes, due_date, due_time, client_id, status, source, mail_id, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)")
            .bind(user.id, tri.next_step, "From the email \"" + agClip(m.subject, 120) + "\" (" + tri.who + ")", local.date, null, c ? c.id : null, "open", "mail", m.id, now).run();
          out.todos++;
        }
      }
      if (matter && urgency === "now" && out.pushed < 3) out.pushed += await agPushUser(env, user.id, { title: "Email from " + tri.who, body: tri.what, url: "/?tab=today", tag: "mail-" + m.id.slice(-12), urgency: "high", ttl: 3600 });
    }
  }
  await agConnectionTouch(env, conn.id);
  return out;
}
async function agMailList(env, user, status) {
  const rows = ((await env.DB.prepare("SELECT * FROM ag_mail WHERE user_id = ? AND status = ? ORDER BY CASE urgency WHEN 'now' THEN 0 WHEN 'today' THEN 1 WHEN 'this week' THEN 2 ELSE 3 END, received_at DESC LIMIT 30").bind(user.id, status || "new").all()).results) || [];
  return rows.map(function(r) { let t = {}; try { t = r.triage_json ? JSON.parse(r.triage_json) : {}; } catch (e) { t = {}; } return { id: r.id, received_at: r.received_at, from_name: r.from_name, from_email: r.from_email, subject: r.subject, preview: r.preview, who: t.who, what: t.pending ? "Not read yet (the triage will retry): " + (t.what || r.subject) : t.what, next_step: t.next_step, urgency: r.urgency, status: r.status, link: r.web_link, pending: !!t.pending }; });
}
/* Sends an email from the agent's own mailbox: a reply to an inbox message, or a new message. Only ever called by the Send tap. */
async function agMailSend(env, tenant, user, input) {
  let body = agClip(input.body, 8000), to = agClip(input.to, 200), subject = agClip(input.subject, 200) || "(no subject)", replyTo = agClip(input.reply_to, 300);
  if (!body) return { error: "The message is empty." };
  if (to && agPlaceholderEmail(to)) return { error: to + " " + AG_PLACEHOLDER_NOTE };
  let files = { attachments: [], links: [] };
  if (Array.isArray(input.attach) && input.attach.length) {
    try { files = await agAttachmentsFor(env, tenant, user, input.attach); } catch (e) { return { error: "Couldn't attach the file: " + agClip(String(e && e.message || e), 160) }; }
    if (files.links.length) body += "\n\n" + files.links.join("\n");
  }
  if (replyTo && files.attachments.length) {
    /* a reply with attachments goes as a new message to the sender (Graph's one-call reply takes no files) */
    const m = await env.DB.prepare("SELECT * FROM ag_mail WHERE id = ? AND user_id = ?").bind(replyTo, user.id).first();
    if (!m) return { error: "That email isn't in your triaged inbox any more." };
    to = m.from_email; subject = /^re:/i.test(m.subject || "") ? m.subject : "Re: " + (m.subject || ""); 
    await agGraph(env, tenant, user, "/me/sendMail", "POST", { message: { subject: subject, body: { contentType: "HTML", content: agMailHtml(tenant, user, body) }, toRecipients: [{ emailAddress: { address: to } }], attachments: files.attachments }, saveToSentItems: true });
    await env.DB.prepare("UPDATE ag_mail SET status = 'done', updated_at = ? WHERE id = ?").bind(agNow(), replyTo).run();
    await env.DB.prepare("UPDATE ag_clients SET last_contact_at = ?, updated_at = ? WHERE user_id = ? AND lower(email) = ?").bind(agNow(), agNow(), user.id, String(to).toLowerCase()).run();
    await agLog(env, user.id, "mail_sent", "reply with " + files.attachments.length + " file(s) to " + to);
    return { ok: true, to: to, replied: true, attachments: files.attachments.length };
  }
  if (replyTo) {
    const m = await env.DB.prepare("SELECT * FROM ag_mail WHERE id = ? AND user_id = ?").bind(replyTo, user.id).first();
    if (!m) return { error: "That email isn't in your triaged inbox any more." };
    await agGraph(env, tenant, user, "/me/messages/" + encodeURIComponent(replyTo) + "/reply", "POST", { comment: agMailHtml(tenant, user, body) });
    await env.DB.prepare("UPDATE ag_mail SET status = 'done', updated_at = ? WHERE id = ?").bind(agNow(), replyTo).run();
    await env.DB.prepare("UPDATE ag_clients SET last_contact_at = ?, updated_at = ? WHERE user_id = ? AND lower(email) = ?").bind(agNow(), agNow(), user.id, String(m.from_email || "").toLowerCase()).run();
    await agLog(env, user.id, "mail_sent", "reply to " + m.from_email);
    return { ok: true, to: m.from_email, replied: true };
  }
  if (!agEmailOk(to)) return { error: "Add the recipient's email address first." };
  await agGraph(env, tenant, user, "/me/sendMail", "POST", { message: Object.assign({ subject: subject, body: { contentType: "HTML", content: agMailHtml(tenant, user, body) }, toRecipients: [{ emailAddress: { address: to } }] }, files.attachments.length ? { attachments: files.attachments } : {}), saveToSentItems: true });
  await env.DB.prepare("UPDATE ag_clients SET last_contact_at = ?, updated_at = ? WHERE user_id = ? AND lower(email) = ?").bind(agNow(), agNow(), user.id, to.toLowerCase()).run();
  await agLog(env, user.id, "mail_sent", "new to " + to);
  return { ok: true, to: to, replied: false };
}
/* The agent's calendar for one Toronto day, times already in Toronto local time. */
async function agCalendarDay(env, tenant, user, date) {
  const next = agAddDays(date, 1);
  const d = await agGraph(env, tenant, user, "/me/calendarView?startDateTime=" + date + "T00:00:00&endDateTime=" + next + "T00:00:00&$select=subject,start,end,location,isAllDay,webLink,organizer&$orderby=start/dateTime&$top=25", "GET", null, { "Prefer": "outlook.timezone=\"" + AG_TZ + "\"" });
  return (d.value || []).map(function(e) { return { subject: agClip(e.subject, 160) || "(no title)", start: e.isAllDay ? "all day" : String(e.start && e.start.dateTime || "").slice(11, 16), end: e.isAllDay ? "" : String(e.end && e.end.dateTime || "").slice(11, 16), all_day: !!e.isAllDay, location: agClip(e.location && e.location.displayName, 120) || "", link: e.webLink || null }; });
}
async function agMailApi(request, env, user, path) {
  const tenant = await agTenantFor(env, user);
  if (path === "/api/mail") return agJson({ ok: true, connected: !!(await agConnectionGet(env, tenant, user, "microsoft")), mail: await agMailList(env, user, "new") });
  if (request.method !== "POST") return agJson({ ok: false, error: "Not found." }, 404);
  if (path === "/api/mail/sync") {
    try { return agJson(Object.assign({ ok: true }, await agMailSync(env, tenant, user, agLocalParts()))); }
    catch (e) { return agJson({ ok: false, error: agClip(String(e && e.message || e), 200) }, 502); }
  }
  if (path === "/api/mail/send") {
    let b = {}; try { b = await request.json(); } catch (e) { b = {}; }
    try { const r = await agMailSend(env, tenant, user, b); return agJson(r.error ? { ok: false, error: r.error } : r, r.error ? 400 : 200); }
    catch (e) { return agJson({ ok: false, error: "Couldn't send: " + agClip(String(e && e.message || e), 200) }, 502); }
  }
  const m = path.match(/^\/api\/mail\/(.+)\/status$/);
  if (m) {
    let b = {}; try { b = await request.json(); } catch (e) { b = {}; }
    const status = ["new", "done", "ignored"].indexOf(b.status) >= 0 ? b.status : "done";
    await env.DB.prepare("UPDATE ag_mail SET status = ?, updated_at = ? WHERE id = ? AND user_id = ?").bind(status, agNow(), decodeURIComponent(m[1]), user.id).run();
    return agJson({ ok: true, status: status });
  }
  return agJson({ ok: false, error: "Not found." }, 404);
}

/* ---------- Web Push (Phase 1 step 2, 2026-11-03): VAPID ES256 + RFC 8291 aes128gcm, WebCrypto only ----------
   Secrets: VAPID_PUBLIC_KEY = base64url of the 65-byte uncompressed P-256 point (also handed to the browser),
   VAPID_PRIVATE_KEY = base64url of the 32-byte private scalar. Both made by scripts/gen_vapid.mjs. */
/* AG_WEBPUSH_START */
const AG_PUSH_SUBJECT = "mailto:info@nrgtech.ca";
function agB64u(bytes) { return agB64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
function agUnB64u(s) { s = String(s || "").replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; return agUnB64(s); }
function agConcat(arrs) { let n = 0; arrs.forEach(function(a) { n += a.length; }); const out = new Uint8Array(n); let o = 0; arrs.forEach(function(a) { out.set(a, o); o += a.length; }); return out; }
async function agHkdf(salt, ikm, info, len) {
  const key = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: salt, info: info }, key, len * 8));
}
let agVapidCache = null;
async function agVapidKey(env) {
  const pub = String(env.VAPID_PUBLIC_KEY || "").trim(), priv = String(env.VAPID_PRIVATE_KEY || "").trim();
  if (!pub || !priv) return null;
  if (agVapidCache && agVapidCache.pub === pub) return agVapidCache;
  const raw = agUnB64u(pub);
  if (raw.length !== 65 || raw[0] !== 4) throw new Error("VAPID_PUBLIC_KEY must be a 65-byte uncompressed P-256 point");
  const jwk = { kty: "EC", crv: "P-256", x: agB64u(raw.slice(1, 33)), y: agB64u(raw.slice(33, 65)), d: priv, ext: true };
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  agVapidCache = { pub: pub, key: key };
  return agVapidCache;
}
/* Authorization header for one push endpoint: a 12-hour ES256 JWT whose audience is the push service's origin. */
async function agVapidAuth(env, endpoint) {
  const v = await agVapidKey(env);
  if (!v) throw new Error("VAPID keys are not set");
  const enc = new TextEncoder();
  const head = agB64u(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claims = agB64u(enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: AG_PUSH_SUBJECT })));
  const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, v.key, enc.encode(head + "." + claims)));
  return "vapid t=" + head + "." + claims + "." + agB64u(sig) + ", k=" + v.pub;
}
/* Encrypts one payload for one subscription (p256dh + auth from the browser): salt | rs | idlen | our public key | ciphertext. */
async function agPushEncrypt(sub, payloadText) {
  const ua = agUnB64u(sub.p256dh), auth = agUnB64u(sub.auth), enc = new TextEncoder();
  const uaKey = await crypto.subtle.importKey("raw", ua, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const pair = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPub = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, pair.privateKey, 256));
  const ikm = await agHkdf(auth, shared, agConcat([enc.encode("WebPush: info\0"), ua, asPub]), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await agHkdf(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await agHkdf(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 12);
  const aes = await crypto.subtle.importKey("raw", cek, { name: "AES-GCM" }, false, ["encrypt"]);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, aes, agConcat([enc.encode(payloadText), new Uint8Array([2])])));
  return agConcat([salt, new Uint8Array([0, 0, 16, 0]), new Uint8Array([asPub.length]), asPub, ct]);
}
/* Sends one notification. gone = the push service says the subscription no longer exists (caller deletes it). */
async function agPushSend(env, sub, payload) {
  const body = await agPushEncrypt(sub, JSON.stringify({ title: payload.title, body: payload.body, url: payload.url || "/", tag: payload.tag || null }));
  const r = await fetch(sub.endpoint, { method: "POST", body: body, headers: { "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", "TTL": String(payload.ttl || 86400), "Urgency": payload.urgency || "normal", "Authorization": await agVapidAuth(env, sub.endpoint) } });
  return { ok: r.ok, status: r.status, gone: r.status === 404 || r.status === 410 };
}
/* AG_WEBPUSH_END */

/* ---------- push subscriptions ---------- */
async function agPushSubscribe(request, env, user) {
  let b = {}; try { b = await request.json(); } catch (e) { return agJson({ ok: false, error: "Invalid request." }, 400); }
  const endpoint = agClip(b.endpoint, 1000), p256dh = agClip(b.keys && b.keys.p256dh, 200), auth = agClip(b.keys && b.keys.auth, 100);
  if (!/^https:\/\//.test(endpoint) || !p256dh || !auth) return agJson({ ok: false, error: "That subscription is incomplete." }, 400);
  const now = agNow();
  await env.DB.prepare("INSERT INTO ag_push_subscriptions (user_id, endpoint, p256dh, auth, user_agent, created_at, last_ok_at, failures) VALUES (?,?,?,?,?,?,NULL,0) ON CONFLICT(endpoint) DO UPDATE SET user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, user_agent = excluded.user_agent, failures = 0")
    .bind(user.id, endpoint, p256dh, auth, agClip(request.headers.get("user-agent"), 200), now).run();
  await agLog(env, user.id, "push_subscribed", new URL(endpoint).hostname);
  return agJson({ ok: true });
}
async function agPushUnsubscribe(request, env, user) {
  let b = {}; try { b = await request.json(); } catch (e) { b = {}; }
  const r = await env.DB.prepare("DELETE FROM ag_push_subscriptions WHERE user_id = ? AND endpoint = ?").bind(user.id, agClip(b.endpoint, 1000)).run();
  return agJson({ ok: true, removed: (r.meta && r.meta.changes) || 0 });
}
/* Sends one payload to every device of a user; drops subscriptions the push service says are gone. Returns how many were delivered. */
async function agPushUser(env, userId, payload) {
  const icon = await agPushIconFor(env, userId);
  if (icon) payload = Object.assign({}, payload, { icon: icon });
  const subs = ((await env.DB.prepare("SELECT * FROM ag_push_subscriptions WHERE user_id = ?").bind(userId).all()).results) || [];
  let sent = 0;
  for (let i = 0; i < subs.length; i++) {
    const sub = subs[i];
    try {
      const r = await agPushSend(env, sub, payload);
      if (r.ok) { sent++; await env.DB.prepare("UPDATE ag_push_subscriptions SET last_ok_at = ?, failures = 0 WHERE id = ?").bind(agNow(), sub.id).run(); }
      else if (r.gone) await env.DB.prepare("DELETE FROM ag_push_subscriptions WHERE id = ?").bind(sub.id).run();
      else await env.DB.prepare("UPDATE ag_push_subscriptions SET failures = failures + 1 WHERE id = ?").bind(sub.id).run();
    } catch (e) { await agLog(env, userId, "push_error", String(e && e.message || e)); await env.DB.prepare("UPDATE ag_push_subscriptions SET failures = failures + 1 WHERE id = ?").bind(sub.id).run(); }
  }
  await env.DB.prepare("DELETE FROM ag_push_subscriptions WHERE user_id = ? AND failures >= 5").bind(userId).run();
  return sent;
}
async function agPushApi(request, env, user, path) {
  if (path === "/api/push/key") {
    const c = await env.DB.prepare("SELECT COUNT(*) AS c FROM ag_push_subscriptions WHERE user_id = ?").bind(user.id).first();
    return agJson({ ok: true, key: (env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY) ? String(env.VAPID_PUBLIC_KEY).trim() : null, devices: (c && c.c) || 0 });
  }
  if (request.method !== "POST") return agJson({ ok: false, error: "Not found." }, 404);
  if (path === "/api/push/subscribe") return agPushSubscribe(request, env, user);
  if (path === "/api/push/unsubscribe") return agPushUnsubscribe(request, env, user);
  if (path === "/api/push/test") {
    const sent = await agPushUser(env, user.id, { title: "NRG Agent", body: "Notifications are on. You'll get your morning brief and reminders here.", url: "/", tag: "test", ttl: 600 });
    return agJson({ ok: sent > 0, sent: sent, error: sent ? null : "No device received it. Turn notifications on first." });
  }
  return agJson({ ok: false, error: "Not found." }, 404);
}

/* ---------- background jobs (cron every 5 minutes; state in D1, never KV) ---------- */
const AG_JOB_MODEL = { brief: "claude-haiku-5-5", triage: "claude-haiku-5-5", lead_reply: AG_LEAD_MODEL, portal_lead: AG_LEAD_MODEL, brand_kit: "claude-sonnet-5-5" /* = AG_BRAND_MODEL in b0_brand.js */, document: "claude-sonnet-5-5", cma: "claude-sonnet-5-5" }; /* per-job model map: Haiku for everything in the background; lead jobs metered too (they were unpriced until 2026-11-09) */
async function agJobUsage(env, userId, job, res) {
  const u = Object.assign({ job: job, model: AG_JOB_MODEL[job] }, res.usage || {});
  u.cost_usd = agCostUsd(AG_JOB_MODEL[job], res.usage);
  await agLog(env, userId, "job_usage", JSON.stringify(u));
}
/* Timed to-dos due today: one push at (or within the hour after) their time. Older ones, and ones written down after their time had passed, are marked quietly. */
async function agJobReminders(env, user, local) {
  const nowM = agMinutes(local.time);
  const rows = ((await env.DB.prepare("SELECT t.*, c.name AS client FROM ag_tasks t LEFT JOIN ag_clients c ON c.id = t.client_id WHERE t.user_id = ? AND t.status = 'open' AND t.due_date = ? AND t.due_time IS NOT NULL AND t.due_time <= ? AND t.reminded_at IS NULL").bind(user.id, local.date, local.time).all()).results) || [];
  let pushed = 0;
  for (let i = 0; i < rows.length; i++) {
    const t = rows[i], dueM = agMinutes(t.due_time);
    const made = agLocalParts(new Date(t.created_at));
    const late = dueM < nowM - 60 || (made.date === local.date && agMinutes(made.time) > dueM);
    await env.DB.prepare("UPDATE ag_tasks SET reminded_at = ? WHERE id = ?").bind(agNow(), t.id).run();
    if (late) continue;
    pushed += await agPushUser(env, user.id, { title: "Due now: " + t.title, body: (t.client ? t.client + " · " : "") + t.due_time + (t.notes ? " · " + agClip(t.notes, 80) : ""), url: "/", tag: "task-" + t.id, urgency: "high", ttl: 3600 });
  }
  return { due: rows.length, pushed: pushed };
}
function agBriefHeading(local) { const d = new Date(local.date + "T12:00:00Z"); return "Morning brief · " + local.weekday + " " + d.getUTCDate() + " " + d.toLocaleString("en-CA", { month: "long", timeZone: "UTC" }); }
/* The morning brief: what's due, overdue and waiting, written by Haiku from the Today data; saved to the chat and pushed. */
async function agJobBrief(env, user, local, force) {
  const settings = agSettings(user);
  if (settings.brief_time === "off" && !force) return { skipped: "off" };
  const at = agMinutes(settings.brief_time === "off" ? "07:30" : settings.brief_time), nowM = agMinutes(local.time);
  if (!force && (nowM < at || nowM >= at + 30 || user.last_brief_date === local.date)) return { skipped: "not now" };
  const d = await agTodayData(env, user, local);
  let alerts = { matches: [] };
  try { alerts = await agJobListingAlerts(env, await agTenantFor(env, user), user, local); } catch (e) { await agLog(env, user.id, "alerts_error", String(e && e.message || e)); }
  let occ = { items: [] };
  try { occ = await agOccasions(env, user, 7, local); } catch (e) { await agLog(env, user.id, "occasions_error", String(e && e.message || e)); }
  const occLine = agOccasionsLine(occ.items);
  const items = { date: local.date, weekday: local.weekday, appointments: d.events, new_listings_for_buyers: alerts.matches.map(function(m) { return { client: m.client, count: m.count, examples: m.listings.slice(0, 2).map(function(l) { return l.address + " $" + (l.price || 0).toLocaleString("en-CA"); }) }; }), overdue: d.overdue, today: d.today, upcoming: d.upcoming.slice(0, 5), waiting_on_follow_up: d.followups.map(function(c) { return { name: c.name, kind: c.kind, stage: c.stage, last_contact: c.last_contact_at || c.created_at }; }),
    inbox_to_look_at: d.inbox.slice(0, 8).map(function(m) { return { who: m.who, what: m.what, urgency: m.urgency, next_step: m.next_step }; }),
    texts_to_answer: (d.texts || []).slice(0, 6).map(function(t) { return { from: t.client, text: agClip(t.body, 120) }; }),
    replies_waiting_for_a_tap: (d.approvals || []).slice(0, 6).map(function(a) { return { to: a.client || a.to, about: agClip(a.context, 100) }; }),
    occasions_this_week: occ.items.map(function(o) { return { client: o.name, kind: o.kind, date: o.date, years: o.years }; }) };
  const empty = !d.overdue.length && !d.today.length && !d.followups.length && !d.events.length && !d.inbox.length && !alerts.matches.length && !(d.texts || []).length && !(d.approvals || []).length;
  let text, usage = null;
  if (empty) text = "Nothing is due today and no one is waiting on a follow-up." + (d.upcoming.length ? " Next up: " + d.upcoming[0].title + " on " + d.upcoming[0].due_date + "." : " A good day to reach out to a past client or two.");
  else {
    const res = await callClaudeModel(env, AG_JOB_MODEL.brief,
      "You write the morning brief for " + (user.name || "a Canadian real estate agent") + ", sent by NRG Agent, their AI assistant. Plain text only, no markdown, no headings, no greeting, no sign-off. Three to eight short lines. Today's appointments first (with times), then overdue items, then today's to-dos in time order (each once, with its time when it has one), then the people waiting on a follow-up by name, then the inbox emails worth a look (who and what, one line each), then new listings for buyers (client name and count). End with one line suggesting the single best first action. Keep every name and time exactly as given; never invent anything. Canadian spelling.",
      [{ role: "user", content: "Today is " + local.weekday + " " + local.date + ".\n" + JSON.stringify(items) }], 500, { thinking: { type: "disabled" }, effort: "low" });
    text = agClip(res.text, 1500) || "Your to-dos for today are on the Today tab.";
    usage = res;
    await agJobUsage(env, user.id, "brief", res);
  }
  if (occLine && text.indexOf("This week:") < 0) text += "\n" + occLine;
  const now = agNow();
  await env.DB.prepare("INSERT INTO ag_messages (user_id, role, text, cards_json, created_at) VALUES (?,?,?,?,?)").bind(user.id, "assistant", agBriefHeading(local) + "\n" + text, null, now).run();
  await env.DB.prepare("UPDATE ag_users SET last_brief_date = ? WHERE id = ?").bind(local.date, user.id).run();
  user.last_brief_date = local.date;
  const parts = [];
  if (d.today.length) parts.push(d.today.length + " to-do" + (d.today.length === 1 ? "" : "s") + " today");
  if (d.overdue.length) parts.push(d.overdue.length + " overdue");
  if (d.followups.length) parts.push(d.followups.length + " follow-up" + (d.followups.length === 1 ? "" : "s") + " waiting");
  if (d.events.length) parts.push(d.events.length + " appointment" + (d.events.length === 1 ? "" : "s"));
  if (d.inbox.length) parts.push(d.inbox.length + " email" + (d.inbox.length === 1 ? "" : "s"));
  if (occ.items.length) parts.push(occ.items.length + " occasion" + (occ.items.length === 1 ? "" : "s") + " this week");
  const pushed = await agPushUser(env, user.id, { title: "Your morning brief", body: parts.length ? parts.join(", ") + ". Tap to read it." : "A clear day. Tap for the brief.", url: "/", tag: "brief", ttl: 6 * 3600 });
  return { sent: true, pushed: pushed, ai: !empty, cost_usd: usage ? agCostUsd(AG_JOB_MODEL.brief, usage.usage) : 0 };
}
/* Evening wrap at 21:00 (Phase 1 step 12): what got done, what is still open, tomorrow's first appointment, replies waiting. Templated, no AI. */
async function agJobWrap(env, user, local, force) {
  const settings = agSettings(user);
  if (settings.evening_wrap === false && !force) return { skipped: "off" };
  const nowM = agMinutes(local.time);
  if (!force && (nowM < 21 * 60 || nowM >= 21 * 60 + 30 || user.last_wrap_date === local.date)) return { skipped: "not now" };
  const q = async function(sql, args) { const st = env.DB.prepare(sql); return ((await st.bind.apply(st, args).all()).results) || []; };
  const dayStart = new Date(local.date + "T00:00:00" + agTzOffset(local.date)).toISOString();
  const done = await q("SELECT title FROM ag_tasks WHERE user_id = ? AND status = 'done' AND done_at >= ? ORDER BY done_at DESC LIMIT 8", [user.id, dayStart]);
  const open = await q("SELECT title, due_date FROM ag_tasks WHERE user_id = ? AND status = 'open' AND due_date <= ? ORDER BY due_date LIMIT 8", [user.id, local.date]);
  const waiting = await q("SELECT COUNT(*) AS c FROM ag_approvals WHERE user_id = ? AND status = 'waiting'", [user.id]);
  const mail = await q("SELECT COUNT(*) AS c FROM ag_mail WHERE user_id = ? AND status = 'new' AND client_matter = 1", [user.id]);
  const texts = await q("SELECT COUNT(*) AS c FROM ag_sms WHERE user_id = ? AND direction = 'in' AND status = 'new'", [user.id]);
  const leads = await q("SELECT COUNT(*) AS c FROM ag_events WHERE user_id = ? AND type = 'lead_in' AND created_at >= ?", [user.id, dayStart]);
  let first = null;
  try { const tenant = await agTenantFor(env, user); const tomorrow = agAddDays(local.date, 1); let ev = []; if (await agConnectionGet(env, tenant, user, "microsoft")) ev = ev.concat(await agCalendarDay(env, tenant, user, tomorrow)); if (await agConnectionGet(env, tenant, user, "google")) ev = ev.concat(await agGoogleCalendarDay(env, tenant, user, tomorrow)); ev.sort(function(a, b) { return (a.all_day ? "" : a.start).localeCompare(b.all_day ? "" : b.start); }); first = ev[0] || null; } catch (e) { first = null; }
  const lines = [];
  lines.push(done.length ? "Done today: " + done.map(function(t) { return t.title; }).join("; ") + "." : "Nothing ticked off today.");
  if (open.length) lines.push("Still open: " + open.map(function(t) { return t.title + (t.due_date < local.date ? " (overdue)" : ""); }).join("; ") + ".");
  const w = (waiting[0] || {}).c || 0, mc = (mail[0] || {}).c || 0, tc = (texts[0] || {}).c || 0, lc = (leads[0] || {}).c || 0;
  const pend = [w ? w + " repl" + (w === 1 ? "y" : "ies") + " waiting for your tap" : null, mc ? mc + " email" + (mc === 1 ? "" : "s") + " unanswered" : null, tc ? tc + " text" + (tc === 1 ? "" : "s") + " unanswered" : null].filter(Boolean);
  if (pend.length) lines.push("Before tomorrow: " + pend.join(", ") + ".");
  if (lc) lines.push(lc + " new lead" + (lc === 1 ? "" : "s") + " came in today.");
  lines.push(first ? "Tomorrow starts with " + first.subject + (first.all_day ? " (all day)" : " at " + first.start) + (first.location ? ", " + first.location : "") + "." : "Nothing booked yet for tomorrow morning.");
  const text = "Evening wrap · " + local.weekday + "\n" + lines.join("\n");
  await env.DB.prepare("INSERT INTO ag_messages (user_id, role, text, cards_json, created_at) VALUES (?,?,?,?,?)").bind(user.id, "assistant", text, null, agNow()).run();
  await env.DB.prepare("UPDATE ag_users SET last_wrap_date = ? WHERE id = ?").bind(local.date, user.id).run();
  user.last_wrap_date = local.date;
  const pushed = await agPushUser(env, user.id, { title: "Evening wrap", body: (done.length + " done" + (open.length ? ", " + open.length + " still open" : "") + (pend.length ? ", " + pend.join(", ") : "")) + ".", url: "/", tag: "wrap", ttl: 4 * 3600 });
  return { sent: true, pushed: pushed };
}
/* Runs every job for every real user (or one user, for the test route). Each job is guarded on its own so one failure never stops the rest. */
async function agRunJobs(env, opts) {
  opts = opts || {};
  await agEnsureTables(env);
  const started = agNow(), local = agLocalParts();
  const out = { at: started, local: local.date + " " + local.time, users: 0, reminders: 0, briefs: 0, pushes: 0, errors: [] };
  const users = opts.onlyUserId
    ? [await env.DB.prepare("SELECT * FROM ag_users WHERE id = ?").bind(opts.onlyUserId).first()].filter(Boolean)
    : ((await env.DB.prepare("SELECT * FROM ag_users WHERE email <> 'journey-test@nrgtech.ca'").all()).results) || [];
  if (!opts.onlyUserId) { try { const r = await agJobTrialMail(env); if (r.sent) out.trial_mail = r.sent; } catch (e) { out.errors.push("trial_mail: " + String(e && e.message || e)); } }
  if (!opts.onlyUserId) { try { const r = await agJobPurge(env); if (r.purged) out.purged = r.purged; } catch (e) { out.errors.push("purge: " + String(e && e.message || e)); } }
  for (let i = 0; i < users.length; i++) {
    const u = users[i]; out.users++;
    try { if (!(await agAccessFor(env, u, false)).allowed) { out.blocked = (out.blocked || 0) + 1; continue; } } catch (e) { /* on doubt, keep serving */ }
    try { const r = await agJobReminders(env, u, local); out.reminders += r.due; out.pushes += r.pushed; } catch (e) { out.errors.push("reminders u" + u.id + ": " + String(e && e.message || e)); }
    try { const r = await agMailSync(env, await agTenantFor(env, u), u, local); if (r.connected) { out.mail = (out.mail || 0) + r.new; out.pushes += r.pushed || 0; } } catch (e) { out.errors.push("mail u" + u.id + ": " + String(e && e.message || e)); }
    try {
      const tn = await agTenantFor(env, u);
      if (tn.owner_user_id === u.id) {
        const mc = await agMcConn(env, tn);
        if (mc && mc.meta && mc.meta.list_id && (!mc.last_sync_at || new Date(mc.last_sync_at).getTime() < Date.now() - 6 * 3600 * 1000)) { const r = await agMcSync(env, tn, { full: !mc.last_sync_at }); if (r.connected && !r.error) out.mailchimp = (r.matched || 0) + (r.created || 0); }
        const fc = await agFubConn(env, tn);
        const due = fc && (!(fc.meta && fc.meta.cursor && fc.meta.cursor.full_done) || !fc.last_sync_at || new Date(fc.last_sync_at).getTime() < Date.now() - 30 * 60 * 1000);
        if (due || opts.force) { const r = await agFubSync(env, tn, {}); if (r.connected && !r.error) out.fub = (out.fub || 0) + r.created + r.updated; }
      }
    } catch (e) { out.errors.push("fub u" + u.id + ": " + String(e && e.message || e)); }
    try { const r = await agJobBrief(env, u, local, !!opts.force); if (r.sent) { out.briefs++; out.pushes += r.pushed; } } catch (e) { out.errors.push("brief u" + u.id + ": " + String(e && e.message || e)); }
    try { const r = await agJobWrap(env, u, local, !!opts.force); if (r.sent) { out.wraps = (out.wraps || 0) + 1; out.pushes += r.pushed; } } catch (e) { out.errors.push("wrap u" + u.id + ": " + String(e && e.message || e)); }
  }
  if (!opts.onlyUserId && out.errors.length) { try { await agAlert(env, "cron_errors", "cron errors: " + out.errors.length, "<p>The 5-minute job run at " + started + " hit " + out.errors.length + " error" + (out.errors.length === 1 ? "" : "s") + ":</p><ul>" + out.errors.map(function(e) { return "<li>" + agEsc(e) + "</li>"; }).join("") + "</ul>", 60); } catch (e) { /* alerting never breaks the run */ } }
  if (!opts.onlyUserId) { try { const usd = await agTodayUsd(env, null); if (usd >= AG_CAPS.platform_day_usd) await agAlert(env, "cost_platform", "AI spend today US$" + usd.toFixed(2) + " across all agents", "<p>Total chat + job spend since midnight UTC is US$" + usd.toFixed(2) + ", above the US$" + AG_CAPS.platform_day_usd + " daily watch line. Check the usage card in Admin → Customers for who is driving it.</p>", 24 * 60); } catch (e) { /* watch only */ } }
  if (!opts.onlyUserId) {
    const summary = JSON.stringify(out).slice(0, 1000);
    await env.DB.prepare("INSERT INTO ag_jobs (name, last_run_at, last_ok_at, last_error, last_result, runs) VALUES ('cron', ?, ?, ?, ?, 1) ON CONFLICT(name) DO UPDATE SET last_run_at = excluded.last_run_at, last_ok_at = COALESCE(excluded.last_ok_at, ag_jobs.last_ok_at), last_error = excluded.last_error, last_result = excluded.last_result, runs = ag_jobs.runs + 1")
      .bind(started, out.errors.length ? null : started, out.errors.length ? out.errors.join(" | ").slice(0, 500) : null, summary).run();
  }
  return out;
}
/* Trial reminder emails (go-live): "4 days left", "last day" and "ended" once each, tracked in nrg_agent_waitlist.reminder_json. Converted rows never get them. */
async function agJobTrialMail(env) {
  const out = { sent: 0 };
  if (!env.RESEND_API_KEY) return out;
  await ensureNrgAgentTrialColumns(env);
  const rows = ((await env.DB.prepare("SELECT id, email, name, trial_ends, reminder_json FROM nrg_agent_waitlist WHERE status = 'trial' AND trial_ends IS NOT NULL AND trial_ends > ? LIMIT 200").bind(new Date(Date.now() - 3 * 86400000).toISOString()).all()).results) || [];
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i]; let sent = {}; try { sent = r.reminder_json ? JSON.parse(r.reminder_json) : {}; } catch (e) { sent = {}; }
    const left = (new Date(r.trial_ends).getTime() - Date.now()) / 86400000;
    const key = left <= 0 ? "ended" : left <= 1 ? "last_day" : left <= 4 ? "four_days" : null;
    if (!key || sent[key]) continue;
    const first = String(r.name || "").split(/\s+/)[0] || "there", days = Math.max(1, Math.ceil(left));
    const subject = key === "ended" ? "Your NRG Agent trial has ended" : key === "last_day" ? "Last day of your NRG Agent trial" : days + " days left on your NRG Agent trial";
    const lead = key === "ended" ? "Your free trial ended today. Everything you added (clients, notes, to-dos, drafts) is kept for 30 days, and a plan brings it all back the moment you subscribe."
      : key === "last_day" ? "Your free trial ends today. Pick a plan now and nothing changes: same sign-in, same clients, same morning brief tomorrow."
      : "You have " + days + " days left on your free trial. Pick a plan before it ends and nothing changes: same sign-in, same clients, same morning brief.";
    const html = "<div style=\"font-family:Inter,Arial,sans-serif;font-size:15px;line-height:1.6;color:#13131a;max-width:560px\"><p>Hi " + agEsc(first) + ",</p><p>" + lead + "</p>" +
      "<p><a href=\"https://nrgtech.ca/pricing?tab=agent\" style=\"display:inline-block;background:#1f7d90;color:#fff;padding:10px 18px;border-radius:10px;text-decoration:none;font-weight:600\">See the plans</a></p>" +
      "<p>NRG Agent Assist from " + agMoneyShort(OFFER_2027.agentTiers[0].monthly) + "/month, NRG Agent Pro with your MLS® feed, Team and Brokerage for more than one agent. No contract, cancel any time.</p>" +
      "<p>Questions or something didn't work the way you expected? Reply to this email; a person answers.</p><p style=\"color:#676a76\">NRG Agent by NRGTech · Ottawa</p></div>";
    const resp = await fetch("https://api.resend.com/emails", { method: "POST", headers: { "content-type": "application/json", "Authorization": "Bearer " + env.RESEND_API_KEY },
      body: JSON.stringify({ from: env.RESEND_FROM_VISITOR || "NRGTech <hello@send.nrgtech.ca>", to: [r.email], reply_to: "info@nrgtech.ca", subject: subject, html: html }) }).catch(function() { return null; });
    if (resp && resp.ok) { sent[key] = agNow(); out.sent++; await env.DB.prepare("UPDATE nrg_agent_waitlist SET reminder_json = ? WHERE id = ?").bind(JSON.stringify(sent), r.id).run(); }
  }
  return out;
}
const AG_CAPS = { trial_day: 150, paid_day: 600, trial_usd: 5, support_day: 10, purge_days: 30, day_usd: 2, platform_day_usd: 25, cron_stale_s: 20 * 60, chat_errors_15m: 3 };
/* ---------- Reliability watch (go-live step 4): deduped alert emails + a public health endpoint for an external uptime monitor ---------- */
async function agAlert(env, key, subject, html, cooldownMin) {
  const name = "alert:" + key, now = agNow();
  const j = await env.DB.prepare("SELECT last_run_at FROM ag_jobs WHERE name = ?").bind(name).first();
  if (j && j.last_run_at && new Date(j.last_run_at).getTime() > Date.now() - (cooldownMin || 60) * 60000) return false;
  await env.DB.prepare("INSERT INTO ag_jobs (name, last_run_at, runs) VALUES (?, ?, 1) ON CONFLICT(name) DO UPDATE SET last_run_at = excluded.last_run_at, runs = ag_jobs.runs + 1").bind(name, now).run();
  await agLog(env, null, "alert", key + ": " + agClip(subject, 200));
  return await agResend(env, env.NOTIFY_EMAIL || "info@nrgtech.ca", "[NRG Agent] " + subject, html + "<p style=\"color:#676a76;font-size:13px\">Sent at most once per " + (cooldownMin || 60) + " min for this condition. Health: https://app.nrgtech.ca/api/health · Admin: https://nrgtech.ca/admin/customers</p>", env.RESEND_FROM_INTERNAL || "NRG AI <ai@send.nrgtech.ca>");
}
async function agTodayUsd(env, userId) {
  const since = agNow().slice(0, 10) + "T00:00:00.000Z";
  const r = userId
    ? await env.DB.prepare("SELECT COALESCE(SUM(json_extract(detail, '$.cost_usd')), 0) AS usd FROM ag_events WHERE user_id = ? AND type IN ('chat_usage','job_usage') AND created_at >= ?").bind(userId, since).first()
    : await env.DB.prepare("SELECT COALESCE(SUM(json_extract(detail, '$.cost_usd')), 0) AS usd FROM ag_events WHERE type IN ('chat_usage','job_usage') AND created_at >= ?").bind(since).first();
  return (r && Number(r.usd)) || 0;
}
async function agHealth(env) {
  const out = { ok: true, at: agNow(), build: typeof AG_BUILD === "string" ? AG_BUILD : null, db: false, cron_age_s: null, cron_error: null, chat_errors_15m: 0, problems: [] };
  try {
    const c = await env.DB.prepare("SELECT last_run_at, last_error FROM ag_jobs WHERE name = 'cron'").first();
    out.db = true;
    if (!c || !c.last_run_at) out.problems.push("cron has never run");
    else { out.cron_age_s = Math.round((Date.now() - new Date(c.last_run_at).getTime()) / 1000); if (out.cron_age_s > AG_CAPS.cron_stale_s) out.problems.push("cron stale " + out.cron_age_s + "s"); }
    if (c && c.last_error) out.cron_error = agClip(c.last_error, 200);
    const e = await env.DB.prepare("SELECT COUNT(*) AS c FROM ag_events WHERE type = 'chat_error' AND created_at >= ?").bind(new Date(Date.now() - 15 * 60000).toISOString()).first();
    out.chat_errors_15m = (e && e.c) || 0;
    if (out.chat_errors_15m >= AG_CAPS.chat_errors_15m) out.problems.push(out.chat_errors_15m + " chat errors in 15 min");
  } catch (err) { out.problems.push("db: " + agClip(String(err && err.message || err), 120)); }
  if (!env.ANTHROPIC_API_KEY) out.problems.push("ANTHROPIC_API_KEY missing");
  if (!env.AG_TOKEN_KEY) out.problems.push("AG_TOKEN_KEY missing");
  out.ok = out.problems.length === 0;
  return agJson(out, out.ok ? 200 : 503, { "cache-control": "no-store" });
}
/* ---------- Account (go-live step 3): export, delete, 30-day purge, support ---------- */
async function agAccountExport(env, user, tenant) {
  const rows = async function(sql, args) { const st = env.DB.prepare(sql); return ((await st.bind.apply(st, args).all()).results) || []; };
  const conns = (await agConnectionList(env, tenant, user)).filter(function(c) { return c.status === "connected"; }).map(function(c) { return { kind: c.kind, label: c.label, account: c.account, connected_at: c.connected_at, last_sync_at: c.last_sync_at }; });
  return {
    exported_at: agNow(), format: "NRG Agent export v1",
    profile: { email: user.email, name: user.name, brokerage: user.brokerage, segment: user.segment, created_at: user.created_at, settings: agSettings(user), role: user.role || "member" },
    tenant: { id: tenant.id, name: tenant.name, segment: tenant.segment },
    brand: agBrand(tenant), signature: agSigGet(user), documents: await agDocList(env, user, null, null),
    clients: await rows("SELECT * FROM ag_clients WHERE user_id = ? ORDER BY id", [user.id]),
    notes: await rows("SELECT id, client_id, text, created_at FROM ag_notes WHERE user_id = ? ORDER BY id", [user.id]),
    tasks: await rows("SELECT * FROM ag_tasks WHERE user_id = ? ORDER BY id", [user.id]),
    memory: await rows("SELECT id, text, created_at FROM ag_memory WHERE user_id = ? ORDER BY id", [user.id]),
    messages: await rows("SELECT id, role, text, created_at FROM ag_messages WHERE user_id = ? ORDER BY id", [user.id]),
    drafts: await rows("SELECT id, kind, to_addr, subject, body, status, created_at FROM ag_approvals WHERE user_id = ? ORDER BY id", [user.id]),
    texts: await rows("SELECT id, direction, from_number, to_number, body, status, created_at FROM ag_sms WHERE user_id = ? ORDER BY created_at", [user.id]),
    listing_alerts: await rows("SELECT * FROM ag_listing_alerts WHERE user_id = ? ORDER BY id", [user.id]),
    connections: conns
  };
}
async function agDeleteUserData(env, userId) {
  try { const t = await env.DB.prepare("SELECT tenant_id FROM ag_users WHERE id = ?").bind(userId).first(); if (t && t.tenant_id) await agDocPurge(env, "docs/" + t.tenant_id + "/" + userId + "/"); await env.DB.prepare("DELETE FROM ag_documents WHERE user_id = ?").bind(userId).run(); } catch (e) { /* files only */ }
  const tables = ["ag_clients", "ag_notes", "ag_tasks", "ag_memory", "ag_messages", "ag_approvals", "ag_sms", "ag_listing_alerts", "ag_mail", "ag_push_subscriptions", "ag_sessions", "ag_oauth_states"];
  for (let i = 0; i < tables.length; i++) { try { await env.DB.prepare("DELETE FROM " + tables[i] + " WHERE user_id = ?").bind(userId).run(); } catch (e) { /* table may not exist locally */ } }
  await env.DB.prepare("DELETE FROM ag_connections WHERE user_id = ?").bind(userId).run();
  await env.DB.prepare("DELETE FROM ag_events WHERE user_id = ? AND type <> 'chat_usage' AND type <> 'job_usage'").bind(userId).run(); /* usage totals stay for billing, anonymised by the user row going away */
}
/* Deletes an account. A member loses only their own data; an owner takes the tenant, its connections (Twilio number released, Stripe cancelled at period end) and every teammate with it. Internal accounts are never deleted here. */
async function agAccountDelete(env, user, tenant, reason) {
  if (AG_ALWAYS_ALLOWED.indexOf(user.email) >= 0) return { ok: false, text: "This is an NRGTech-managed account; email info@nrgtech.ca to close it." };
  const owner = agIsOwner(tenant, user), out = { ok: true, owner: owner, users: 0, number_released: false, subscription: null };
  const users = owner ? (((await env.DB.prepare("SELECT id, email FROM ag_users WHERE tenant_id = ?").bind(tenant.id).all()).results) || []) : [{ id: user.id, email: user.email }];
  if (owner) {
    try { const sms = await agSmsConn(env, tenant); if (sms && sms.credentials && sms.credentials.sid && agTwilioReady(env)) { await agTwilioCall(env, "/IncomingPhoneNumbers/" + sms.credentials.sid + ".json", null, "DELETE"); out.number_released = true; } } catch (e) { out.number_error = agClip(String(e && e.message || e), 120); }
    try {
      const cust = await env.DB.prepare("SELECT id, stripe_subscription_id, status FROM nrg_customers WHERE email = ? AND agent_tier IS NOT NULL AND status IN ('active','past_due','trialing') ORDER BY id DESC LIMIT 1").bind(user.email).first();
      if (cust && cust.stripe_subscription_id && env.STRIPE_SECRET_KEY) {
        const r = await a4Stripe(env, "POST", "subscriptions/" + cust.stripe_subscription_id, new URLSearchParams({ cancel_at_period_end: "true" }));
        out.subscription = r.ok ? "cancels at period end" : "cancel failed: " + agClip(JSON.stringify(r.data || {}), 120);
        await env.DB.prepare("UPDATE nrg_customers SET status = 'canceling', updated_at = ?, notes = COALESCE(notes, '') || ' account deleted by user' WHERE id = ?").bind(agNow(), cust.id).run();
      }
    } catch (e) { out.subscription = "cancel error: " + agClip(String(e && e.message || e), 120); }
    await env.DB.prepare("DELETE FROM ag_connections WHERE tenant_id = ?").bind(tenant.id).run();
    if (tenant.id !== 1) { try { out.brand_files = await agBrandFilesPurge(env, tenant.id); } catch (e) { out.brand_files = "purge error"; } try { await agDocPurge(env, "library/" + tenant.id + "/"); await env.DB.prepare("DELETE FROM ag_library WHERE tenant_id = ?").bind(tenant.id).run(); } catch (e) { /* files only */ } }
  }
  for (let i = 0; i < users.length; i++) {
    await agDeleteUserData(env, users[i].id);
    await env.DB.prepare("DELETE FROM ag_users WHERE id = ?").bind(users[i].id).run();
    try { await env.DB.prepare("UPDATE nrg_agent_waitlist SET status = 'removed', updated_at = ?, plan = NULL WHERE email = ? AND status <> 'test'").bind(agNow(), users[i].email).run(); } catch (e) { /* optional */ }
    out.users++;
  }
  if (owner && tenant.id !== 1) await env.DB.prepare("DELETE FROM ag_tenants WHERE id = ?").bind(tenant.id).run();
  await agLog(env, null, "account_deleted", JSON.stringify({ reason: reason || "user", owner: owner, tenant: tenant.id, users: out.users, email_hash: (await agSha256(user.email)).slice(0, 12) }));
  try { await agResend(env, env.NOTIFY_EMAIL || "info@nrgtech.ca", "NRG Agent account deleted (" + (reason || "by the user") + ")", "<p>" + agEsc(user.email) + " (" + agEsc(tenant.name) + ", tenant " + tenant.id + ") was deleted: " + out.users + " user" + (out.users === 1 ? "" : "s") + (out.number_released ? ", texting number released" : "") + (out.subscription ? ", Stripe: " + agEsc(out.subscription) : "") + ".</p>", env.RESEND_FROM_INTERNAL || "NRG AI <ai@send.nrgtech.ca>"); } catch (e) { /* notify only */ }
  return out;
}
/* Once a day: accounts whose trial or subscription ended more than 30 days ago are deleted, as the privacy policy says. */
async function agJobPurge(env) {
  const today = agNow().slice(0, 10);
  const j = await env.DB.prepare("SELECT last_run_at FROM ag_jobs WHERE name = 'purge'").first();
  if (j && String(j.last_run_at || "").slice(0, 10) === today) return { skipped: true };
  await env.DB.prepare("INSERT INTO ag_jobs (name, last_run_at, runs) VALUES ('purge', ?, 1) ON CONFLICT(name) DO UPDATE SET last_run_at = excluded.last_run_at, runs = ag_jobs.runs + 1").bind(agNow()).run();
  const cutoff = new Date(Date.now() - AG_CAPS.purge_days * 86400000).toISOString();
  const users = ((await env.DB.prepare("SELECT * FROM ag_users WHERE email <> 'journey-test@nrgtech.ca'").all()).results) || [];
  const out = { checked: users.length, purged: 0 };
  for (let i = 0; i < users.length; i++) {
    const u = users[i];
    if (AG_ALWAYS_ALLOWED.indexOf(u.email) >= 0) continue;
    let a; try { a = await agAccess(env, u.email); } catch (e) { continue; }
    if (a.allowed) continue;
    const ended = a.reason === "trial_ended" || a.reason === "subscription_ended" ? a.until : (a.reason === "no_account" ? (u.last_seen_at || u.created_at) : null);
    if (!ended || ended > cutoff) continue;
    const tenant = await agTenantFor(env, u);
    const r = await agAccountDelete(env, u, tenant, "purge after " + AG_CAPS.purge_days + " days");
    if (r.ok) out.purged++;
  }
  await env.DB.prepare("UPDATE ag_jobs SET last_ok_at = ?, last_result = ? WHERE name = 'purge'").bind(agNow(), JSON.stringify(out)).run();
  return out;
}
async function agAccountApi(request, env, user, path) {
  const tenant = await agTenantFor(env, user);
  if (path === "/api/account/export" && request.method === "GET") {
    const data = await agAccountExport(env, user, tenant);
    await agLog(env, user.id, "account_exported", String(data.clients.length) + " clients");
    return new Response(JSON.stringify(data, null, 2), { headers: { "content-type": "application/json", "content-disposition": "attachment; filename=\"nrg-agent-export-" + agNow().slice(0, 10) + ".json\"", "cache-control": "no-store" } });
  }
  let b = {}; if (request.method === "POST") { try { b = await request.json(); } catch (e) { b = {}; } }
  if (path === "/api/account/delete" && request.method === "POST") {
    if (String(b.confirm || "").trim().toLowerCase() !== user.email) return agJson({ ok: false, error: "Type your email address exactly to confirm." }, 400);
    const r = await agAccountDelete(env, user, tenant, "user");
    if (!r.ok) return agJson({ ok: false, error: r.text }, 400);
    return agJson({ ok: true, deleted: r.users, owner: r.owner, subscription: r.subscription }, 200, { "set-cookie": "ag_session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0" });
  }
  if (path === "/api/support" && request.method === "POST") {
    const text = agClip(b.message, 3000);
    if (!text || text.length < 5) return agJson({ ok: false, error: "Tell us what happened, in a sentence or two." }, 400);
    const n = await env.DB.prepare("SELECT COUNT(*) AS c FROM ag_events WHERE user_id = ? AND type = 'support' AND created_at >= ?").bind(user.id, agNow().slice(0, 10) + "T00:00:00.000Z").first();
    if (n && n.c >= AG_CAPS.support_day) return agJson({ ok: false, error: "That's enough for today; we have your earlier messages and will reply by email." }, 429);
    const access = user._access || {};
    const errs = ((await env.DB.prepare("SELECT type, detail, created_at FROM ag_events WHERE user_id = ? AND type LIKE '%error%' ORDER BY id DESC LIMIT 5").bind(user.id).all()).results) || [];
    const html = "<p><b>" + agEsc(user.name || user.email) + "</b> &lt;" + agEsc(user.email) + "&gt; wrote from NRG Agent:</p><blockquote style=\"border-left:3px solid #1f7d90;margin:0;padding:6px 12px;white-space:pre-wrap\">" + agEsc(text) + "</blockquote>" +
      "<p style=\"color:#676a76;font-size:13px\">Plan: " + agEsc(access.label || access.plan || "?") + " · tenant " + tenant.id + " (" + agEsc(tenant.name) + ") · " + agEsc(agClip(request.headers.get("user-agent"), 160)) + (errs.length ? "<br>Recent errors: " + errs.map(function(e) { return agEsc(e.type + " " + String(e.created_at).slice(0, 16) + " " + agClip(e.detail, 120)); }).join("; ") : "") + "</p><p style=\"color:#676a76;font-size:13px\">Reply to this email to answer them directly.</p>";
    const sent = await fetch("https://api.resend.com/emails", { method: "POST", headers: { "content-type": "application/json", "Authorization": "Bearer " + (env.RESEND_API_KEY || "") },
      body: JSON.stringify({ from: env.RESEND_FROM_INTERNAL || "NRG AI <ai@send.nrgtech.ca>", to: [env.NOTIFY_EMAIL || "info@nrgtech.ca"], reply_to: user.email, subject: "NRG Agent help: " + agClip(text.split(/\n/)[0], 60), html: html }) }).then(function(r) { return r.ok; }).catch(function() { return false; });
    await agLog(env, user.id, "support", agClip(text, 500));
    return agJson({ ok: true, sent: sent || !env.RESEND_API_KEY, text: "Sent. A person replies to " + user.email + ", usually within one business day." });
  }
  return agJson({ ok: false, error: "Not found." }, 404);
}
function agMoneyShort(n) { const x = Number(n) || 0; return "$" + x.toLocaleString("en-CA", { minimumFractionDigits: Math.abs(x % 1) > 0.001 ? 2 : 0, maximumFractionDigits: 2 }); }
/* Cron entry point (the Worker's scheduled handler, wired in by scripts/patch_b0_agent.py). Everything is caught: a failing job can never surface as an error. */
async function agScheduled(event, env) {
  if (!env.DB) return;
  try { await agRunJobs(env, {}); }
  catch (e) { try { await env.DB.prepare("INSERT INTO ag_jobs (name, last_run_at, last_error, runs) VALUES ('cron', ?, ?, 1) ON CONFLICT(name) DO UPDATE SET last_run_at = excluded.last_run_at, last_error = excluded.last_error, runs = ag_jobs.runs + 1").bind(agNow(), agClip(String(e && e.message || e), 500)).run(); } catch (e2) { /* nothing left to do */ } }
}

/* ---------- Canadian calculators (deterministic; the AI explains, never computes these itself) ---------- */
function agBrackets(price, brackets) {
  let tax = 0, prev = 0;
  for (let i = 0; i < brackets.length; i++) { const top = brackets[i][0], rate = brackets[i][1]; if (price > prev) tax += (Math.min(price, top) - prev) * rate; prev = top; }
  return Math.round(tax * 100) / 100;
}
const AG_ON_LTT = [[55000, 0.005], [250000, 0.01], [400000, 0.015], [2000000, 0.02], [Infinity, 0.025]];
const AG_TORONTO_MLTT = [[55000, 0.005], [250000, 0.01], [400000, 0.015], [2000000, 0.02], [3000000, 0.025], [4000000, 0.035], [5000000, 0.045], [10000000, 0.055], [20000000, 0.065], [Infinity, 0.075]];
function agLandTransferTax(input) {
  const price = Number(input.price) || 0;
  const provRaw = String(input.province || "ON").trim().toLowerCase();
  const prov = provRaw === "ontario" || provRaw === "on" || provRaw === "ont" || provRaw === "ont." ? "ON" : provRaw.toUpperCase();
  if (price <= 0) return { error: "Give the purchase price." };
  if (prov !== "ON") return { error: "Only Ontario (including Toronto) is built in so far. For other provinces, say so and offer to add a task to check with the client's lawyer." };
  const ftb = !!input.first_time_buyer;
  const provincial = agBrackets(price, AG_ON_LTT);
  const provRebate = ftb ? Math.min(4000, provincial) : 0;
  const rows = [["Ontario land transfer tax", provincial], ["First-time buyer refund (Ontario)", -provRebate]];
  let total = provincial - provRebate;
  if (input.toronto) {
    const muni = agBrackets(price, AG_TORONTO_MLTT);
    const muniRebate = ftb ? Math.min(4475, muni) : 0;
    rows.push(["Toronto municipal land transfer tax", muni], ["First-time buyer rebate (Toronto)", -muniRebate]);
    total += muni - muniRebate;
  }
  return { price: price, province: "ON", toronto: !!input.toronto, first_time_buyer: ftb, rows: rows.filter(function(r) { return r[1] !== 0; }), total: Math.round(total * 100) / 100,
    note: "Residential rates for a home with one or two single-family residences. An estimate; the buyer's lawyer confirms the final amount." };
}
function agMortgage(input) {
  const price = Number(input.price) || 0, rate = Number(input.rate) || 0;
  let down = Number(input.down_payment) || 0;
  if (!down && input.down_percent) down = price * Number(input.down_percent) / 100;
  const years = Number(input.amortization_years) || 25;
  if (price <= 0 || rate <= 0) return { error: "Give the price and the interest rate." };
  const minDown = price >= 1500000 ? price * 0.2 : Math.min(price, 500000) * 0.05 + Math.max(0, price - 500000) * 0.1;
  if (down < minDown) return { error: "The down payment is below the minimum of $" + Math.ceil(minDown).toLocaleString("en-CA") + " for this price.", minimum_down_payment: Math.ceil(minDown) };
  const pct = down / price * 100;
  let premiumRate = 0;
  if (pct < 20) premiumRate = pct < 10 ? 0.04 : (pct < 15 ? 0.031 : 0.028);
  const premium = Math.round((price - down) * premiumRate);
  const principal = price - down + premium;
  const pay = function(r) { const m = Math.pow(1 + r / 100 / 2, 1 / 6) - 1; const n = years * 12; return principal * m / (1 - Math.pow(1 + m, -n)); };
  const qualifying = Math.max(rate + 2, 5.25);
  const r2 = function(x) { return Math.round(x * 100) / 100; };
  return { price: price, down_payment: Math.round(down), down_percent: r2(pct), minimum_down_payment: Math.ceil(minDown), insurance_premium: premium, insurance_rate_percent: premiumRate * 100,
    mortgage_amount: Math.round(principal), rate_percent: rate, amortization_years: years, monthly_payment: r2(pay(rate)), stress_test_rate_percent: r2(qualifying), stress_test_monthly_payment: r2(pay(qualifying)),
    note: (premium ? "Mortgage default insurance is added to the mortgage; in Ontario, Quebec and Saskatchewan the provincial sales tax on the premium is paid at closing. " : "") + "30-year amortization is available on insured mortgages only for first-time buyers and new builds. Canadian fixed-rate mortgages compound semi-annually. An estimate; the lender confirms." };
}

/* ---------- chat tools ---------- */
const AG_TOOLS = [
  { name: "add_task", description: "Create a to-do for the agent. Use whenever they mention something to do later, or when a follow-up is implied.", input_schema: { type: "object", properties: {
    title: { type: "string" }, due_date: { type: "string", description: "YYYY-MM-DD in Toronto time, or omit" }, due_time: { type: "string", description: "HH:MM 24h, or omit" }, client_name: { type: "string" }, notes: { type: "string" } }, required: ["title"], additionalProperties: false } },
  { name: "list_tasks", description: "List the agent's to-dos.", input_schema: { type: "object", properties: { which: { type: "string", description: "today, overdue, upcoming, open or done" } }, additionalProperties: false } },
  { name: "update_task", description: "Change, reschedule, complete or delete a to-do. Identify it by id, or by words from its title (title_contains) when you don't have the id; never ask the agent for an id.", input_schema: { type: "object", properties: {
    id: { type: "integer" }, title_contains: { type: "string", description: "words from the to-do's title, e.g. 'Elm lender'" }, title: { type: "string", description: "new title" }, due_date: { type: "string" }, due_time: { type: "string" }, status: { type: "string", description: "open, done or deleted" } }, additionalProperties: false } },
  { name: "save_client", description: "Create or update a client or lead (matched by name or email). Record CASL consent when the agent mentions how the person agreed to be contacted.", input_schema: { type: "object", properties: {
    name: { type: "string" }, email: { type: "string" }, phone: { type: "string" }, kind: { type: "string", description: "buyer, seller, buyer and seller, landlord, tenant, past client, lead, other" },
    stage: { type: "string", description: "new, active, under contract, closed, nurture" }, areas: { type: "string" }, budget: { type: "string" }, details: { type: "string", description: "facts worth remembering about this person" },
    consent_type: { type: "string", description: "express, implied or none" }, consent_note: { type: "string", description: "how and when consent was given" } }, required: ["name"], additionalProperties: false } },
  { name: "find_clients", description: "Search the agent's clients by name, area, kind or stage. Empty query lists the most recent.", input_schema: { type: "object", properties: { query: { type: "string" } }, additionalProperties: false } },
  { name: "upcoming_occasions", description: "Birthdays and closing (home) anniversaries coming up across ALL the agent's clients, from the dates their CRM holds (Follow Up Boss custom fields). Use for any question like who has a birthday this week / this month, whose anniversary is coming, who to send a card to. Returns name, kind, date, how many years, and the CRM link.", input_schema: { type: "object", properties: { days: { type: "integer", description: "how many days ahead to look (default 7, max 366)" } }, additionalProperties: false } },
  { name: "add_note", description: "Save a note, optionally about a client (meeting notes, showing feedback, call notes). Also marks the client as contacted today when it records a conversation.", input_schema: { type: "object", properties: {
    text: { type: "string" }, client_name: { type: "string" }, was_contact: { type: "boolean", description: "true when the note records a conversation with the client" } }, required: ["text"], additionalProperties: false } },
  { name: "remember", description: "Remember a lasting preference or fact about the agent's business (writing style, brokerage, areas they cover, people they work with).", input_schema: { type: "object", properties: { text: { type: "string" } }, required: ["text"], additionalProperties: false } },
  { name: "draft_message", description: "Write an email, text or WhatsApp message for the agent to review. When Outlook is connected, an email draft gets a Send button that the agent taps (you never send). Set reply_to_mail_id when it answers an inbox email from check_inbox.", input_schema: { type: "object", properties: {
    channel: { type: "string", description: "email, text or whatsapp" }, to: { type: "string", description: "recipient's email address or mobile number when known" }, subject: { type: "string" }, body: { type: "string" }, reply_to_mail_id: { type: "string", description: "id of the inbox email this replies to" }, attach_document_ids: { type: "array", items: { type: "integer" }, description: "ids of documents made by create_document / cma_report / list_documents to attach (email only)" }, reply_to_sms_id: { type: "string", description: "id of the text message this replies to" }, attach_file_ids: { type: "array", items: { type: "string" }, description: "OneDrive file ids from find_files to attach (email only)" } }, required: ["channel", "body"], additionalProperties: false } },
  { name: "search_listings", description: "MLS® feed only: search active listings for the agent's area. Returns a card with MLS® numbers, prices, beds, baths and links. Use the client's criteria when they ask what's out there for someone.", input_schema: { type: "object", properties: {
    area: { type: "string", description: "neighbourhood or city, e.g. Kanata, Barrhaven, Orleans, Nepean, Stittsville, Manotick, downtown, Westboro; or a street/postal code as free text" }, type: { type: "string", description: "any, house, detached, semi, townhouse, condo, land, multi-family, rental" },
    min_price: { type: "number" }, max_price: { type: "number" }, min_beds: { type: "number" }, min_baths: { type: "number" }, status: { type: "string", description: "active (default) or sold" }, sort: { type: "string", description: "newest (default), price_asc or price_desc" }, days: { type: "number", description: "only listings from the last N days" }, max_results: { type: "number", description: "default 8, max 20" } }, additionalProperties: false } },
  { name: "plan_route", description: "Drive times and the best order for a run of showings or stops (Google Routes). Give the stops as addresses; the first is where they start unless start is set. Returns a card with the order, minutes per leg, the total and a Google Maps link.", input_schema: { type: "object", properties: {
    stops: { type: "array", items: { type: "string" }, description: "addresses in the order the agent mentioned them" }, start: { type: "string", description: "starting address, e.g. the office or home; omit to start at the first stop" }, round_trip: { type: "boolean", description: "end back at the start" }, depart_at: { type: "string", description: "YYYY-MM-DDTHH:MM Toronto time, for traffic; omit for now" }, region: { type: "string", description: "city/province appended to bare addresses, default Ottawa, ON" } }, required: ["stops"], additionalProperties: false } },
  { name: "find_files", description: "Search the agent's document library (guides, forms, checklists they uploaded or that their website holds) and their OneDrive when connected, by name or words. ALWAYS call this before saying a file isn't available. Returns files with ids you attach to an email draft with draft_message attach_file_ids.", input_schema: { type: "object", properties: { query: { type: "string" } }, required: ["query"], additionalProperties: false } },
  { name: "check_texts", description: "Texting only: list the new text messages waiting for the agent (who, what they wrote, id). Use it when they ask about texts.", input_schema: { type: "object", properties: { which: { type: "string", description: "new (default) or done" } }, additionalProperties: false } },
  { name: "check_inbox", description: "Outlook only: list the triaged inbox emails waiting for the agent (who, what, urgency, suggested next step, id). Use it when they ask about email, their inbox, or what someone wrote.", input_schema: { type: "object", properties: { which: { type: "string", description: "new (default) or done" }, refresh: { type: "boolean", description: "true to pull new mail first" } }, additionalProperties: false } },
  { name: "list_events", description: "The agent's calendar for one day (Toronto time), from Outlook and/or Google Calendar when connected.", input_schema: { type: "object", properties: { date: { type: "string", description: "YYYY-MM-DD; today when omitted" } }, additionalProperties: false } },
  { name: "land_transfer_tax", description: "Exact Ontario land transfer tax, with Toronto's municipal tax and first-time buyer rebates.", input_schema: { type: "object", properties: {
    price: { type: "number" }, province: { type: "string" }, toronto: { type: "boolean" }, first_time_buyer: { type: "boolean" } }, required: ["price"], additionalProperties: false } },
  { name: "create_document", description: "Write and build a branded document file for the agent (PDF, Word .docx, PowerPoint .pptx or HTML): reports, letters, buyer/seller guides, presentations, checklists, proposals, newsletters, listing feature sheets, market write-ups. NRGTech's writer model writes the content from the brief; the file shows as a card with Open/Download. Takes about a minute; never promise a document before calling this.", input_schema: { type: "object", properties: {
    title: { type: "string" }, kind: { type: "string", description: "report, letter, guide, presentation, checklist, proposal, newsletter, listing or other" }, format: { type: "string", description: "pdf (default), docx, pptx or html; use pptx when they ask for slides or a presentation" }, brief: { type: "string", description: "everything the document should contain or say, with the facts the agent gave" }, client_name: { type: "string", description: "the client it is for, when any" }, length: { type: "string", description: "short, medium (default) or long" } }, required: ["brief"], additionalProperties: false } },
  { name: "cma_report", description: "MLS® feed only: build a branded comparative market analysis (CMA) PDF for one property from live sold and active comparables in the agent's feed (suggested price range, stats, comps table, chart, photos, narrative). Needs the address; beds/type/area sharpen it. Takes about a minute.", input_schema: { type: "object", properties: {
    address: { type: "string" }, area: { type: "string", description: "neighbourhood or city for the comparables, e.g. Kanata, Barrhaven, Orleans, downtown" }, type: { type: "string", description: "any, house, detached, semi, townhouse, condo, land" }, beds: { type: "number" }, baths: { type: "number" }, sqft: { type: "number" }, months: { type: "number", description: "look-back for sold comparables, default 6" }, client_name: { type: "string" }, notes: { type: "string", description: "condition, upgrades, anything the agent said about the home" }, format: { type: "string", description: "pdf (default), docx or pptx" } }, required: ["address"], additionalProperties: false } },
  { name: "list_documents", description: "The documents NRG Agent has made for the agent (title, kind, format, client, id). Use it to find a document to attach or when they ask what documents exist.", input_schema: { type: "object", properties: { client_name: { type: "string" }, query: { type: "string" } }, additionalProperties: false } },
  { name: "create_brand_kit", description: "Make a complete brand kit for the agent's business (palette, fonts, vector mark, wordmark, voice, social bio, email signature design) with NRGTech's designer model; the result opens on the Brand page. Only after the agent has given the business name and some direction; owner only. Takes about a minute.", input_schema: { type: "object", properties: {
    business_name: { type: "string" }, tagline: { type: "string", description: "a tagline idea, if any" }, about: { type: "string", description: "what they do, who for, areas, what makes them different" }, style: { type: "string", description: "style words, e.g. warm, modern, luxury, minimal" }, colours: { type: "string", description: "colour wishes" }, avoid: { type: "string", description: "anything to avoid" } }, required: ["business_name"], additionalProperties: false } },
  { name: "mortgage_estimate", description: "Canadian mortgage estimate: minimum down payment, default insurance premium, monthly payment and stress-test payment.", input_schema: { type: "object", properties: {
    price: { type: "number" }, down_payment: { type: "number" }, down_percent: { type: "number" }, rate: { type: "number", description: "annual %" }, amortization_years: { type: "number" } }, required: ["price", "rate"], additionalProperties: false } }
];

async function agFindClient(env, userId, name) {
  if (!name) return null;
  const n = agClip(name, 120);
  return await env.DB.prepare("SELECT * FROM ag_clients WHERE user_id = ? AND (lower(name) = lower(?) OR lower(email) = lower(?)) ORDER BY updated_at DESC LIMIT 1").bind(userId, n, n).first()
    || await env.DB.prepare("SELECT * FROM ag_clients WHERE user_id = ? AND lower(name) LIKE lower(?) ORDER BY updated_at DESC LIMIT 1").bind(userId, "%" + n + "%").first();
}
function agTaskCard(t, clientName) { return { id: t.id, title: t.title, due_date: t.due_date, due_time: t.due_time, status: t.status, client: clientName || null }; }

/* Brief A (2026-11-09): birthdays and closing anniversaries across all clients, from fub_json.custom (ISO dates; the year is the birth/closing year).
   Month/day match in the next N days from the agent's local date; 29 Feb counts as 28 Feb in non-leap years. */
function agNextOccurrence(iso, fromDate) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || "").trim());
  if (!m) return null;
  const y0 = parseInt(m[1], 10), mo = parseInt(m[2], 10), d0 = parseInt(m[3], 10);
  if (!(mo >= 1 && mo <= 12 && d0 >= 1 && d0 <= 31) || y0 < 1900 || y0 > 2100) return null;
  const fromY = parseInt(fromDate.slice(0, 4), 10);
  for (let y = fromY; y <= fromY + 1; y++) {
    const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
    const day = mo === 2 && d0 === 29 && !leap ? 28 : d0;
    const cand = y + "-" + String(mo).padStart(2, "0") + "-" + String(day).padStart(2, "0");
    if (cand >= fromDate) return { date: cand, years: y - y0, days_until: Math.round((Date.parse(cand + "T12:00:00Z") - Date.parse(fromDate + "T12:00:00Z")) / 86400000) };
  }
  return null;
}
function agOccasionKind(key) {
  const k = String(key || "");
  if (/birth/i.test(k)) return "birthday";
  if (/clos/i.test(k) && /anniv/i.test(k)) return "closing anniversary";
  if (/anniv/i.test(k)) return k.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().trim();
  return null;
}
async function agOccasions(env, user, days, local) {
  const rows = ((await env.DB.prepare("SELECT id, name, fub_id, fub_json FROM ag_clients WHERE user_id = ? AND fub_json LIKE '%\"custom\"%'").bind(user.id).all()).results) || [];
  let domain = null; try { const fc = await agFubConn(env, await agTenantFor(env, user)); domain = fc && fc.meta ? fc.meta.domain : null; } catch (e) { domain = null; }
  const to = agAddDays(local.date, days), items = []; let scanned = 0;
  rows.forEach(function(c) {
    let custom = null; try { custom = (JSON.parse(c.fub_json || "{}") || {}).custom || null; } catch (e) { custom = null; }
    if (!custom) return;
    let any = false;
    Object.keys(custom).forEach(function(k) {
      const kind = agOccasionKind(k); if (!kind) return;
      const nxt = agNextOccurrence(custom[k], local.date); if (!nxt) return;
      any = true;
      if (nxt.date <= to) items.push({ client_id: c.id, name: c.name, kind: kind, date: nxt.date, days_until: nxt.days_until, years: nxt.years, original: String(custom[k]).slice(0, 10), link: domain && c.fub_id ? "https://" + domain + ".followupboss.com/2/people/view/" + c.fub_id : null });
    });
    if (any) scanned++;
  });
  items.sort(function(a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : a.name.localeCompare(b.name); });
  return { from: local.date, to: to, items: items, scanned: scanned };
}
function agOccasionsLine(items) {
  if (!items.length) return "";
  const groups = {};
  items.forEach(function(o) { (groups[o.kind] = groups[o.kind] || []).push(o); });
  const wd = function(date) { return new Date(date + "T12:00:00Z").toLocaleDateString("en-CA", { weekday: "short", timeZone: "UTC" }); };
  return "This week: " + Object.keys(groups).map(function(k) { const g = groups[k]; return g.length + " " + (g.length === 1 ? k : (k === "birthday" ? "birthdays" : k.replace(/y$/, "ies"))) + " (" + g.map(function(o) { return o.name + " " + wd(o.date) + (o.kind === "birthday" ? "" : ", " + o.years + " yr" + (o.years === 1 ? "" : "s")); }).join(", ") + ")"; }).join(", ") + ".";
}
async function agRunTool(env, user, name, input, cards) {
  const uid = user.id, now = agNow();
  if (name === "add_task") {
    const c = input.client_name ? await agFindClient(env, uid, input.client_name) : null;
    const due = /^\d{4}-\d{2}-\d{2}$/.test(input.due_date || "") ? input.due_date : null;
    const time = /^\d{2}:\d{2}$/.test(input.due_time || "") ? input.due_time : null;
    const r = await env.DB.prepare("INSERT INTO ag_tasks (user_id, title, notes, due_date, due_time, client_id, status, source, created_at) VALUES (?,?,?,?,?,?,?,?,?)")
      .bind(uid, agClip(input.title, 200), agClip(input.notes, 1000) || null, due, time, c ? c.id : null, "open", "chat", now).run();
    const t = { id: r.meta.last_row_id, title: agClip(input.title, 200), due_date: due, due_time: time, status: "open" };
    cards.push({ type: "task", task: agTaskCard(t, c ? c.name : null) });
    return { ok: true, task_id: t.id, linked_client: c ? c.name : null };
  }
  if (name === "list_tasks") {
    const today = agLocalParts().date;
    const which = input.which || "open";
    let sql = "SELECT t.*, c.name AS client FROM ag_tasks t LEFT JOIN ag_clients c ON c.id = t.client_id WHERE t.user_id = ? AND t.status = 'open'";
    const args = [uid];
    if (which === "today") { sql += " AND t.due_date = ?"; args.push(today); }
    else if (which === "overdue") { sql += " AND t.due_date < ?"; args.push(today); }
    else if (which === "upcoming") { sql += " AND t.due_date >= ?"; args.push(today); }
    else if (which === "done") { sql = "SELECT t.*, c.name AS client FROM ag_tasks t LEFT JOIN ag_clients c ON c.id = t.client_id WHERE t.user_id = ? AND t.status = 'done'"; }
    sql += " ORDER BY CASE WHEN t.due_date IS NULL THEN 1 ELSE 0 END, t.due_date, t.due_time LIMIT 40";
    const stmt = env.DB.prepare(sql);
    const rows = ((await stmt.bind.apply(stmt, args).all()).results) || [];
    cards.push({ type: "tasks", title: { today: "Due today", overdue: "Overdue", upcoming: "Coming up", done: "Done" }[which] || "Open to-dos", tasks: rows.map(function(t) { return agTaskCard(t, t.client); }) });
    return { today: today, count: rows.length, tasks: rows.map(function(t) { return { id: t.id, title: t.title, due_date: t.due_date, due_time: t.due_time, client: t.client }; }) };
  }
  if (name === "update_task") {
    let t = input.id ? await env.DB.prepare("SELECT * FROM ag_tasks WHERE id = ? AND user_id = ?").bind(input.id, uid).first() : null;
    if (!t && input.title_contains) {
      const words = agClip(input.title_contains, 120).toLowerCase().split(/\s+/).filter(function(w) { return w.length > 2; });
      const open = ((await env.DB.prepare("SELECT * FROM ag_tasks WHERE user_id = ? AND status = 'open' ORDER BY id DESC LIMIT 100").bind(uid).all()).results) || [];
      const scored = open.map(function(x) { const hay = (x.title + " " + (x.notes || "")).toLowerCase(); return { x: x, n: words.filter(function(w) { return hay.indexOf(w) >= 0; }).length }; }).filter(function(o) { return o.n > 0; }).sort(function(a, b) { return b.n - a.n; });
      if (scored.length > 1 && scored[0].n === scored[1].n) return { error: "More than one open to-do matches. Ask which one, naming them.", matches: scored.slice(0, 4).map(function(o) { return { id: o.x.id, title: o.x.title, due_date: o.x.due_date }; }) };
      t = scored.length ? scored[0].x : null;
    }
    if (!t) return { error: "No matching to-do. Use list_tasks to see the open ones." };
    if (input.status === "deleted") { await env.DB.prepare("DELETE FROM ag_tasks WHERE id = ?").bind(t.id).run(); return { ok: true, deleted: true }; }
    const title = input.title ? agClip(input.title, 200) : t.title;
    const due = input.due_date !== undefined ? (/^\d{4}-\d{2}-\d{2}$/.test(input.due_date || "") ? input.due_date : null) : t.due_date;
    const time = input.due_time !== undefined ? (/^\d{2}:\d{2}$/.test(input.due_time || "") ? input.due_time : null) : t.due_time;
    const status = input.status === "done" || input.status === "open" ? input.status : t.status;
    await env.DB.prepare("UPDATE ag_tasks SET title = ?, due_date = ?, due_time = ?, status = ?, done_at = ? WHERE id = ?").bind(title, due, time, status, status === "done" ? now : null, t.id).run();
    cards.push({ type: "task", task: agTaskCard({ id: t.id, title: title, due_date: due, due_time: time, status: status }, null) });
    return { ok: true };
  }
  if (name === "save_client") {
    const existing = (input.email && await agFindClient(env, uid, input.email)) || await agFindClient(env, uid, input.name);
    const f = {};
    ["name", "email", "phone", "kind", "stage", "areas", "budget", "consent_type", "consent_note"].forEach(function(k) { if (input[k] !== undefined && input[k] !== "") f[k] = agClip(input[k], k === "consent_note" ? 300 : 160); });
    if (f.consent_type) f.consent_at = now;
    let id;
    if (existing) {
      if (input.details) f.details = agClip((existing.details ? existing.details + "\n" : "") + input.details, 3000);
      const keys = Object.keys(f);
      if (keys.length) { const st = env.DB.prepare("UPDATE ag_clients SET " + keys.map(function(k) { return k + " = ?"; }).join(", ") + ", updated_at = ? WHERE id = ?"); await st.bind.apply(st, keys.map(function(k) { return f[k]; }).concat([now, existing.id])).run(); }
      id = existing.id;
    } else {
      const r = await env.DB.prepare("INSERT INTO ag_clients (user_id, name, email, phone, kind, stage, areas, budget, details, consent_type, consent_note, consent_at, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
        .bind(uid, f.name, f.email || null, f.phone || null, f.kind || "lead", f.stage || "new", f.areas || null, f.budget || null, agClip(input.details, 3000) || null, f.consent_type || null, f.consent_note || null, f.consent_at || null, now, now).run();
      id = r.meta.last_row_id;
    }
    const c = await env.DB.prepare("SELECT * FROM ag_clients WHERE id = ?").bind(id).first();
    cards.push({ type: "client", client: { id: c.id, name: c.name, kind: c.kind, stage: c.stage, areas: c.areas, budget: c.budget, consent: c.consent_type || "unknown" } });
    return { ok: true, client_id: id, created: !existing };
  }
  if (name === "upcoming_occasions") {
    const days = Math.min(366, Math.max(1, parseInt(input.days, 10) || 7));
    const r = await agOccasions(env, user, days, agLocalParts());
    return { days: days, from: r.from, to: r.to, count: r.items.length, occasions: r.items, clients_with_dates: r.scanned, note: r.items.length ? "Dates come from the agent's CRM; years = age for birthdays, years since closing for anniversaries." : (r.scanned ? "No birthday or anniversary falls in the next " + days + " days among the " + r.scanned + " clients whose CRM record has dates." : "No client record carries a birthday or anniversary date yet (they come from Follow Up Boss custom fields).") };
  }
  if (name === "find_clients") {
    const q = agClip(input.query, 80);
    const rows = q
      ? ((await env.DB.prepare("SELECT * FROM ag_clients WHERE user_id = ? AND (name LIKE ? OR areas LIKE ? OR kind LIKE ? OR stage LIKE ? OR details LIKE ?) ORDER BY updated_at DESC LIMIT 20").bind(uid, "%" + q + "%", "%" + q + "%", "%" + q + "%", "%" + q + "%", "%" + q + "%").all()).results) || []
      : ((await env.DB.prepare("SELECT * FROM ag_clients WHERE user_id = ? ORDER BY updated_at DESC LIMIT 20").bind(uid).all()).results) || [];
    return { count: rows.length, clients: rows.map(function(c) { let f = null; if (c.source === "fub") { try { f = c.fub_json ? JSON.parse(c.fub_json) : null; } catch (e) { f = null; } } return { id: c.id, name: c.name, email: c.email, phone: c.phone, kind: c.kind, stage: c.stage, areas: c.areas, budget: c.budget, details: c.details, consent: c.consent_type, last_contact: c.last_contact_at, source: c.source || "nrg agent", tags: c.tags || null, from_fub: f ? { stage: f.stage, source: f.source, assigned_to: f.assigned_to, address: f.address, custom: f.custom } : null }; }) };
  }
  if (name === "add_note") {
    const c = input.client_name ? await agFindClient(env, uid, input.client_name) : null;
    await env.DB.prepare("INSERT INTO ag_notes (user_id, client_id, text, created_at) VALUES (?,?,?,?)").bind(uid, c ? c.id : null, agClip(input.text, 4000), now).run();
    if (c && input.was_contact) await env.DB.prepare("UPDATE ag_clients SET last_contact_at = ?, updated_at = ? WHERE id = ?").bind(now, now, c.id).run();
    cards.push({ type: "note", text: agClip(input.text, 400), client: c ? c.name : null });
    return { ok: true, linked_client: c ? c.name : null };
  }
  if (name === "remember") {
    await env.DB.prepare("INSERT INTO ag_memory (user_id, text, created_at) VALUES (?,?,?)").bind(uid, agClip(input.text, 500), now).run();
    return { ok: true };
  }
  if (name === "draft_message") {
    const channel = agClip(input.channel, 20), to = agClip(input.to, 160), replyTo = agClip(input.reply_to_mail_id, 300), replySms = agClip(input.reply_to_sms_id, 64);
    const isText = channel === "text" || channel === "sms";
    if (channel === "email" && to && agPlaceholderEmail(to)) return { error: to + " " + AG_PLACEHOLDER_NOTE + " Tell the agent this in one line." };
    const canSend = (channel === "email" && !!user._outlook && (!!replyTo || agEmailOk(to))) || (isText && !!user._sms && (!!replySms || !!agE164(to)));
    let attach = [];
    if (channel === "email" && Array.isArray(input.attach_file_ids) && input.attach_file_ids.length) {
      for (let i = 0; i < input.attach_file_ids.length && i < 5; i++) { const fid = agClip(input.attach_file_ids[i], 200); const known = (user._files || []).filter(function(f) { return f.id === fid; })[0]; attach.push({ id: fid, name: known ? known.name : "file" }); }
    }
    if (channel === "email" && Array.isArray(input.attach_document_ids) && input.attach_document_ids.length) {
      for (let i = 0; i < input.attach_document_ids.length && i < 3; i++) { const did = parseInt(input.attach_document_ids[i], 10); const d = did ? await agDocRow(env, user, did) : null; if (d) attach.push({ doc: d.id, name: d.name }); }
    }
    cards.push({ type: "draft", channel: isText ? "text" : channel, to: to, subject: agClip(input.subject, 200), body: agClip(input.body, 4000), reply_to: replyTo || null, reply_to_sms: replySms || null, can_send: canSend, attach: attach });
    return { ok: true, shown_to_agent: true, reply_rule: "The draft is on screen as a card" + (canSend ? " with a Send button; say the agent can send it with a tap" : "") + ". Reply in one short sentence; do not repeat or quote any of the draft text." };
  }
  if (name === "search_listings") {
    if (user._access && !user._access.mls) return { error: "The MLS® feed isn't part of the " + (user._access.label || "current") + " plan. Moving to NRG Agent Pro at nrgtech.ca/billing adds it; tell the agent that in one line and offer to help another way." };
    if (!user._feed) return { error: "No MLS® feed is connected for this account yet. NRGTech connects it during onboarding." };
    let r; try { r = await agFeedSearch(env, user._tenant, input, null); } catch (e) { return { error: agClip(String(e && e.message || e), 200) }; }
    if (r.error) return r;
    cards.push({ type: "listings", title: (input.status === "sold" ? "Sold · " : "") + r.area + (input.type && input.type !== "any" ? " · " + input.type : ""), listings: r.listings, total: r.total, truncated: r.truncated, site: r.site });
    return { area: r.area, shown: r.listings.length, found: r.total + (r.truncated ? "+" : ""), listings: r.listings.map(function(l) { return { mls: l.mls, address: l.address, area: l.area, price: l.price, beds: l.beds, baths: l.baths, type: l.type, listed: l.listed, dom: l.dom }; }), reply_rule: "The listings are on screen as a card with prices and MLS® numbers. Reply in one or two short sentences (how many, anything notable) without repeating prices or MLS® numbers." };
  }
  if (name === "plan_route") {
    if (!agMapsReady(env)) return { error: "Route planning isn't switched on for the app yet (NRGTech adds the maps key)." };
    let r; try { r = await agPlanRoute(env, input); } catch (e) { return { error: agClip(String(e && e.message || e), 200) }; }
    if (r.error) return r;
    cards.push({ type: "route", stops: r.stops, legs: r.legs, total_minutes: r.total_minutes, total_km: r.total_km, link: r.link, reordered: r.reordered, traffic: r.traffic });
    return { stops_in_best_order: r.stops, legs: r.legs, total_minutes: r.total_minutes, total_km: r.total_km, reordered: r.reordered, reply_rule: "The route is on screen as a card with every time and the Maps link. Reply in one short sentence (whether the order changed, roughly how long the run is) without repeating the per-leg minutes." };
  }
  if (name === "find_files") {
    const tenant = user._tenant || await agTenantFor(env, user);
    const lib = await agLibSearch(env, tenant, input.query, { limit: 8 });
    let files = lib.files.map(function(f) { return { id: f.id, name: f.name, title: f.title, size: f.size, modified: f.created_at ? String(f.created_at).slice(0, 10) : null, folder: f.category || null, source: f.source, type: f.type }; });
    let driveNote = "";
    if (user._drive) { try { files = files.concat((await agDriveSearch(env, tenant, user, input.query)).map(function(f) { return Object.assign({ source: "OneDrive" }, f); })); } catch (e) { driveNote = e.status === 403 ? " OneDrive access is missing (Reconnect on the Outlook row in More)." : " OneDrive didn't answer: " + agClip(String(e && e.message || e), 100); } }
    else if (user._outlook) driveNote = " OneDrive isn't on the Outlook connection yet (Reconnect in More adds it).";
    user._files = (user._files || []).concat(files);
    cards.push({ type: "files", query: agClip(input.query, 80), files: files, sources: [lib.total ? "library" : null, lib.remote ? lib.remote.label : null, user._drive ? "OneDrive" : null].filter(Boolean) });
    if (!files.length) return { count: 0, searched: { library: lib.total, website: lib.remote ? lib.remote.count : null, onedrive: !!user._drive }, note: (lib.total || lib.remote ? "Nothing in the library matched." : "The library is empty: the agent adds guides and forms under More → Library, or connects their website's library.") + (lib.remote_error ? " Website library: " + lib.remote_error : "") + driveNote, reply_rule: "Say in one sentence that nothing matched and how to add files; never invent a file." };
    return { count: files.length, files: files.map(function(f) { return { id: f.id, name: f.name, title: f.title || f.name, source: f.source, size_kb: Math.round((f.size || 0) / 1024), modified: f.modified, folder: f.folder }; }), note: (lib.remote_error ? "Website library: " + lib.remote_error : "") + driveNote, reply_rule: "The files are on screen as a card. Reply in one short sentence; to send one, use draft_message with attach_file_ids (the id exactly as given)." };
  }
  if (name === "check_texts") {
    if (!user._sms) return { error: "Texting isn't set up for this account yet (NRGTech assigns the number)." };
    const rows = await agSmsList(env, user, input.which === "done" ? "done" : "new");
    cards.push({ type: "texts", title: input.which === "done" ? "Answered texts" : "Texts to answer", texts: rows.slice(0, 10) });
    return { count: rows.length, texts: rows.slice(0, 15).map(function(t) { return { id: t.id, from: t.client, number: t.from, text: t.body, at: t.at }; }), reply_rule: "The texts are on screen as a card. Reply in one short sentence; use draft_message with channel text and reply_to_sms_id when asked to answer one." };
  }
  if (name === "check_inbox") {
    if (!user._outlook) return { error: "Outlook isn't connected. The agent can connect it under More." };
    if (input.refresh) { try { await agMailSync(env, user._tenant, user, agLocalParts()); } catch (e) { /* show what we have */ } }
    const rows = await agMailList(env, user, input.which === "done" ? "done" : "new");
    cards.push({ type: "mail", title: input.which === "done" ? "Handled emails" : "Inbox to look at", mail: rows.slice(0, 10) });
    return { count: rows.length, emails: rows.slice(0, 15).map(function(m) { return { id: m.id, from: m.from_name || m.from_email, email: m.from_email, subject: m.subject, who: m.who, what: m.what, urgency: m.urgency, next_step: m.next_step, received: m.received_at }; }), reply_rule: "The emails are on screen as a card. Reply in one or two short sentences about what matters most; use draft_message with reply_to_mail_id when asked to reply." };
  }
  if (name === "list_events") {
    if (!user._outlook && !user._google) return { error: "No calendar is connected. The agent can connect Outlook or Google under More." };
    const date = /^\d{4}-\d{2}-\d{2}$/.test(input.date || "") ? input.date : agLocalParts().date;
    let events = [];
    if (user._outlook) events = events.concat(await agCalendarDay(env, user._tenant, user, date));
    if (user._google) events = events.concat(await agGoogleCalendarDay(env, user._tenant, user, date));
    events.sort(function(a, b) { return (a.all_day ? "" : a.start).localeCompare(b.all_day ? "" : b.start); });
    cards.push({ type: "events", date: date, events: events });
    return { date: date, count: events.length, events: events, reply_rule: "The appointments are on screen as a card. Reply in one short sentence without repeating times." };
  }
  if (name === "land_transfer_tax") {
    const r = agLandTransferTax(input);
    if (!r.error) { cards.push({ type: "calc", title: "Land transfer tax · $" + Math.round(r.price).toLocaleString("en-CA"), rows: r.rows.concat([["Total", r.total]]), note: r.note }); r.reply_rule = "Every figure above is on screen as a card. Reply in one short sentence with NO numbers in it (for example: The breakdown is on the card; their lawyer confirms the final amount.)."; }
    return r;
  }
  if (name === "mortgage_estimate") {
    const r = agMortgage(input);
    if (!r.error) { cards.push({ type: "calc", title: "Mortgage · $" + Math.round(r.price).toLocaleString("en-CA"), rows: [["Down payment (" + r.down_percent + "%)", r.down_payment], ["Default insurance", r.insurance_premium], ["Mortgage", r.mortgage_amount], ["Monthly at " + r.rate_percent + "%", r.monthly_payment], ["Stress test at " + r.stress_test_rate_percent + "%", r.stress_test_monthly_payment]], note: r.note }); r.reply_rule = "Every figure above is on screen as a card. Reply in one short sentence with NO numbers in it (for example: The estimate is on the card, with the stress test; their lender confirms the final terms.)."; }
    return r;
  }
  if (name === "create_document" || name === "cma_report") {
    const tenant = user._tenant || await agTenantFor(env, user);
    const r = name === "cma_report" ? await agCmaCreate(env, tenant, user, input) : await agDocCreate(env, tenant, user, input);
    if (r.error) return r;
    cards.push({ type: "document", doc: r.doc, stats: r.stats || null });
    return Object.assign({ ok: true, document_id: r.doc.id, title: r.doc.title, format: r.doc.format, size_kb: Math.round(r.doc.size / 1024) }, r.stats ? { comparables: r.comps, actives: r.actives, suggested_range: [r.stats.range_low, r.stats.range_high], median_sold: r.stats.median, avg_dom: r.stats.avg_dom } : {}, { reply_rule: "The document is on screen as a card with Open and Download buttons; the agent can also say 'email it to <name>' and you attach it with draft_message attach_document_ids. Reply in one or two short sentences; don't repeat its contents or numbers." });
  }
  if (name === "list_documents") {
    const c = input.client_name ? await agFindClient(env, uid, input.client_name) : null;
    const docs = await agDocList(env, user, c ? c.id : null, agClip(input.query, 80));
    cards.push({ type: "documents", title: c ? "Documents for " + c.name : input.query ? "Documents \u00b7 " + agClip(input.query, 40) : "Your documents", documents: docs.slice(0, 10) });
    return { count: docs.length, documents: docs.slice(0, 10).map(function(d) { return { id: d.id, title: d.title, kind: d.kind, format: d.format, client: d.client, made: d.created_at.slice(0, 10) }; }), reply_rule: "The list is on screen as a card. Reply in one short sentence." };
  }
  if (name === "create_brand_kit") {
    const tenant = user._tenant || await agTenantFor(env, user);
    if (!agIsOwner(tenant, user)) return { error: "Only the account owner can make the brand kit; tell the agent that in one line." };
    const r = await agBrandGenerate(env, tenant, user, input);
    if (r.error) return r;
    const b = r.brand, pal = Object.keys(b.colors).map(function(k) { return b.colors[k]; });
    cards.push({ type: "brand", name: b.name, tagline: b.tagline, palette: pal, fonts: b.fonts, mark_url: b.mark ? b.mark.url : null, rationale: b.kit ? b.kit.rationale : "" });
    return { ok: true, name: b.name, tagline: b.tagline, fonts: b.fonts.heading + " / " + b.fonts.body, reply_rule: "The kit is on screen as a card with an Open button to the Brand page, where the logo, icon and social images download. Reply in one or two short sentences; don't list the colours or fonts." };
  }
  return { error: "Unknown tool " + name };
}

function agFirstName(user) { const n = String(user.name || "").trim().split(/\s+/)[0]; return n && !/^journey$/i.test(n) ? n : ""; }
function agSystemPrompt(user, memory, local, env) {
  const outlook = !!user._outlook, feed = !!user._feed;
  return "You are NRG Agent, the AI personal assistant of a Canadian real estate professional, made by NRGTech. You work for " + (user.name || "the agent") + (user.brokerage ? " (" + user.brokerage + ")" : "") + ".\n" +
    "Each of the agent's messages starts with an app note saying when it was sent; the latest one is now. Resolve relative dates (tomorrow, Friday, next week) to YYYY-MM-DD yourself, and double-check the weekday.\n\n" +
    "HOW TO WORK: the agent is on their phone between showings. Be brief: one to four short sentences, plain text, no markdown, no headings, no bullet symbols other than a dash. Act first, then confirm what you did in one short sentence. The app shows a card for every task, client, note, draft and calculation, and the card speaks for itself: when a card shows a number, a date, a name or a draft, your sentence says only what you did (for example 'Reminder set.' or 'The breakdown is on the card.') and never repeats the figure, the date, the amount or the wording. Never ask the agent for ids or other internal details; look things up with your tools. App notes in the agent's messages record what you actually did in your previous reply; trust them, never repeat an action that's already recorded, never claim an action that isn't, and never write app notes or bracketed action lists yourself. Write any requested draft right away, even without the recipient's address. Ask one short question only when you truly cannot act.\n" +
    "Use tools freely: create a to-do whenever something needs doing later, save every person they mention as a client with what you learned, remember lasting preferences. Add a note only when the agent reports something that happened (a meeting, a call, a showing, feedback); never a note that just restates a client record or a to-do you created. For any tax or mortgage number, always use the calculator tools and never compute it yourself.\n\n" +
    "WHAT RUNS ON ITS OWN: a morning brief at the time set in More (default 7:30), an evening wrap at 9 pm, and a push reminder for every to-do that has a time, when notifications are on. You don't need a to-do to remind yourself to send those.\n" +
    (feed ? "MLS® FEED IS CONNECTED: search_listings searches live listings (areas: " + (user._feedAreas || "the agent's market") + "; types house/detached/semi/townhouse/condo/land). Every morning, new listings that fit each buyer client's saved areas and budget are matched for them. Show the MLS® number from the card; never invent listings or prices.\n" : "NO MLS® FEED YET: you can't search listings; say so in one sentence when asked and offer a to-do.\n") +
    (agMapsReady(env) ? "ROUTES: plan_route gives drive times and the best order for showings; use it whenever they mention several addresses to visit or ask how long a drive is.\n" : "") +
    "OCCASIONS: for any birthday or anniversary question (this week, this month, who to send a card to) call upcoming_occasions; the dates come from the agent's CRM. When it returns none, say so plainly instead of guessing.\n" +
    (user._mc ? "MAILCHIMP IS CONNECTED (read-only): clients tagged Newsletter are on the agent's Mailchimp audience; their CASL consent comes from that opt-in or unsubscribe.\n" : "") +
    (user._web ? "WEBSITE LEADS: new leads from the agent's website arrive on their own with a first reply already drafted and waiting on Today for the agent's tap; you never need to re-draft those unless asked.\n" : "") +
    (user._sms ? "TEXTING IS CONNECTED on " + (user._smsNumber || "the agent's number") + ": new texts show on Today and in check_texts; a text draft (channel text) gets a Send button and the agent sends with a tap. Texts are replies and one-to-one notes only, never marketing; never text anyone whose consent is none.\n" : "") +
    (user._google ? "GOOGLE CALENDAR IS CONNECTED (" + (user._googleAccount || "their Google account") + "): list_events includes it.\n" : "") +
    (user._fub ? "FOLLOW UP BOSS IS CONNECTED (read-only): clients marked from FUB are imported and refreshed from Follow Up Boss, which stays the system of record; anything you save on them lives only in NRG Agent and is never written back.\n" : "") +
    (outlook ? "OUTLOOK IS CONNECTED (" + (user._outlookAccount || "their mailbox") + "): new inbox mail is triaged for them every few minutes; check_inbox shows it, list_events shows their calendar" + (user._drive ? ", find_files searches their OneDrive and draft_message can attach those files" : "") + ". Email drafts you write with draft_message get a Send button; the agent sends with a tap and you never send anything yourself. Still no texts or WhatsApp yet: say so in one sentence when asked and draft or make a to-do instead.\n\n"
      : "WHAT YOU CAN'T DO YET: you can't send emails, texts or WhatsApp messages, or read their inbox or calendar. Outlook can be connected under More. When asked, say it's coming soon in one sentence and do the most useful thing now: draft the message for them to send, or create a to-do. Never claim you sent, booked or looked up something you didn't.\n\n") +
    "CANADIAN RULES: respect CASL (no promotional messages without consent; record consent when mentioned), PIPEDA privacy, provincial real estate rules (RECO and TRESA in Ontario) and FINTRAC duties. Never give legal, tax or mortgage advice; explain and suggest the client's lawyer, accountant or lender. Use Canadian spelling and CAD.\n\n" +
    "WRITING DRAFTS: write in the agent's voice: warm, professional, short. " + (agFirstName(user) ? "Sign off as " + agFirstName(user) + "." : "The agent's name isn't known yet, so end without a name.") + (agSigGet(user).mode !== "unset" && agSigGet(user).mode !== "none" ? " Their email signature block (title, brokerage, phone, logo) is added automatically to every email sent from NRG Agent, so never write contact details, a title or the brokerage under the name." : "") + " Never invent names. No hype and no exclamation marks unless the agent writes that way." +
    "\n\nFILES THE AGENT ALREADY HAS: find_files searches their document library (guides, forms, checklists they uploaded" + (user._libRemote ? ", and the " + user._libRemote + " on their website" : "") + ")" + (user._drive ? " and their OneDrive" : "") + ". When they ask to send a named file (the buyer guide, the seller checklist, a form), call find_files with the words they used, then draft_message with attach_file_ids. Never say a file isn't available before searching; never invent one." +
    "\n\nDOCUMENTS: create_document writes and builds branded files (PDF, Word, PowerPoint, HTML): reports, letters, guides, presentations, checklists, proposals, newsletters, feature sheets. Give it everything the agent said as the brief; ask at most one clarifying question first and only when the request is too vague to write. " + (feed ? "cma_report builds a comparative market analysis PDF for an address from live sold and active comparables in the MLS\u00ae feed (ask for the address; beds, type and area sharpen it). " : "Without an MLS\u00ae feed, cma_report can't run: offer a document from figures the agent supplies instead. ") + "Documents show as cards with Open and Download; to send one, draft_message with attach_document_ids (ids from the card or list_documents). Never claim a document exists before the tool returns." +
    "\n\nBRANDING: the Brand page (More → Brand and signature) holds the agent's logo, mark, colours, fonts, brand files and email signature" + (user._brand && user._brand.has_kit ? "; a brand kit already exists there" : "") + ". When they want a brand, logo, colours or a brand kit made, collect in ONE message what's missing from: business name, what makes them different (areas, clients, promise), three style words, colour wishes, anything to avoid; then call create_brand_kit (owner only; it takes about a minute and shows a card). To upload a logo or signature, or to change the app icon, point them to the Brand page; you can't upload files yourself." +
    (memory.length ? "\n\nWHAT YOU KNOW ABOUT THIS AGENT:\n" + memory.map(function(m) { return "- " + m; }).join("\n") : "");
}

async function agChat(request, env, user) {
  let body = {}; try { body = await request.json(); } catch (e) { return agJson({ ok: false, error: "Invalid request." }, 400); }
  const message = body.better === true ? AG_BETTER_TEXT : agClip(body.message, 4000);
  if (!message) return agJson({ ok: false, error: "Type a message first." }, 400);
  if (!env.ANTHROPIC_API_KEY) return agJson({ ok: false, error: "The assistant isn't configured yet." }, 503);
  const now = agNow();
  /* fair use (go-live step 3): trials get 150 messages a day and US$5 of AI in total; paid seats 600 a day. Stops a runaway or abusive account, never a working agent. */
  const access = user._access || await agAccessFor(env, user, false);
  if (access.plan !== "internal") {
    const dayCap = access.plan === "trial" ? AG_CAPS.trial_day : AG_CAPS.paid_day;
    const todayN = await env.DB.prepare("SELECT COUNT(*) AS c FROM ag_messages WHERE user_id = ? AND role = 'user' AND created_at >= ?").bind(user.id, now.slice(0, 10) + "T00:00:00.000Z").first();
    if (todayN && todayN.c >= dayCap) { await agLog(env, user.id, "cap_hit", "day " + dayCap); return agJson({ ok: false, cap: true, error: access.plan === "trial" ? "You've used today's " + dayCap + " trial messages. They reset at midnight, or pick a plan at nrgtech.ca/pricing for more." : "You've hit today's limit of " + dayCap + " messages. It resets at midnight; email info@nrgtech.ca if you need more." }, 429); }
    const todayUsd = await agTodayUsd(env, user.id);
    if (todayUsd >= AG_CAPS.day_usd) {
      await agLog(env, user.id, "cap_hit", "day usd " + todayUsd.toFixed(2));
      try { await agAlert(env, "cost_day:" + user.id, (user.name || user.email) + " hit the daily AI ceiling (US$" + todayUsd.toFixed(2) + ")", "<p>" + agEsc(user.email) + " (plan " + agEsc(access.label || access.plan || "?") + ") spent US$" + todayUsd.toFixed(2) + " today, above the US$" + AG_CAPS.day_usd + " per-agent daily ceiling. Chat is paused for them until midnight UTC. Normal use is a few cents a day; look at their last messages in Admin → Customers → usage.</p>", 24 * 60); } catch (e) { /* watch only */ }
      return agJson({ ok: false, cap: true, error: "NRG Agent has done an unusual amount of work for you today and is pausing until midnight. If this is normal for your day, email info@nrgtech.ca and we raise the limit." }, 429);
    }
    if (access.plan === "trial") {
      const spent = await env.DB.prepare("SELECT COALESCE(SUM(json_extract(detail, '$.cost_usd')), 0) AS usd FROM ag_events WHERE user_id = ? AND type = 'chat_usage'").bind(user.id).first();
      if (spent && Number(spent.usd) >= AG_CAPS.trial_usd) { await agLog(env, user.id, "cap_hit", "trial usd"); return agJson({ ok: false, cap: true, error: "Your trial has used its included AI allowance. Pick a plan at nrgtech.ca/pricing and you're back in minutes." }, 429); }
    }
  }
  await env.DB.prepare("INSERT INTO ag_messages (user_id, role, text, created_at) VALUES (?,?,?,?)").bind(user.id, "user", message, now).run();
  const hist = ((await env.DB.prepare("SELECT role, text, cards_json, created_at FROM ag_messages WHERE user_id = ? ORDER BY id DESC LIMIT 24").bind(user.id).all()).results || []).reverse();
  const messages = [];
  let pendingLog = "";
  hist.forEach(function(m, i) {
    const role = m.role === "assistant" ? "assistant" : "user";
    let text = m.text || "(done)";
    if (role === "assistant") pendingLog = agActionLog(m.cards_json);
    else {
      if (pendingLog) { text = pendingLog + "\n" + text; pendingLog = ""; }
      const l = agLocalParts(new Date(m.created_at)); /* fixed per message, so earlier turns never change and stay cached */
      text = "(App note: sent " + l.weekday + " " + l.date + " " + l.time + " Toronto time.)\n" + text;
    }
    if (messages.length && messages[messages.length - 1].role === role) messages[messages.length - 1].content += "\n" + text;
    else messages.push({ role: role, content: text });
  });
  while (messages.length && messages[0].role !== "user") messages.shift();
  const memory = (((await env.DB.prepare("SELECT text FROM ag_memory WHERE user_id = ? ORDER BY id DESC LIMIT 40").bind(user.id).all()).results) || []).map(function(r) { return r.text; }).reverse();
  user._tenant = await agTenantFor(env, user);
  user._brand = agBrandPublic(user._tenant);
  try { const lr = await agConnectionGet(env, user._tenant, { id: null }, "library"); user._libRemote = lr ? ((lr.meta && lr.meta.label) || "website library") : null; } catch (e) { user._libRemote = null; }
  try { const ms = await agConnectionGet(env, user._tenant, user, "microsoft"); user._outlook = !!ms; user._outlookAccount = ms ? ms.account : null; user._drive = agDriveReady(ms); } catch (e) { user._outlook = false; user._drive = false; }
  try { user._fub = !!(await agFubConn(env, user._tenant)); } catch (e) { user._fub = false; }
  try { const gc = await agConnectionGet(env, user._tenant, user, "google"); user._google = !!gc; user._googleAccount = gc ? gc.account : null; } catch (e) { user._google = false; }
  try { const sc = await agSmsConn(env, user._tenant); user._sms = !!sc; user._smsNumber = sc ? (sc.meta && sc.meta.pretty) || sc.account : null; } catch (e) { user._sms = false; }
  try { user._web = !!(await agConnectionGet(env, user._tenant, { id: null }, "website")); } catch (e) { user._web = false; }
  try { user._mc = !!(await agMcConn(env, user._tenant)); } catch (e) { user._mc = false; }
  try { const fd = await agFeedConn(env, user._tenant); user._feed = !!fd; const pr = fd ? agFeedPreset(fd.meta || {}) : null; user._feedAreas = pr ? pr.areas.map(function(a) { return a.label; }).join(", ") : null; } catch (e) { user._feed = false; }
  const cards = [];
  let result;
  try {
    const pick = agPickConfig(user, body, message);
    const cfgKey = pick.key, cfg = AG_CHAT_CONFIGS[cfgKey];
    /* routed turns run on the bigger model, which tends to re-verify and add extras; pin it to the request (not stored, so history stays byte-stable) */
    if (body.approval_id) {
      const ap = await env.DB.prepare("SELECT a.*, c.name AS client_name FROM ag_approvals a LEFT JOIN ag_clients c ON c.id = a.client_id WHERE a.id = ? AND a.user_id = ?").bind(Number(body.approval_id), user.id).first();
      if (ap) messages[messages.length - 1].content += "\n(App note: the agent wants to rework the drafted first reply to " + (ap.client_name || ap.to_addr) + " (" + ap.kind + " to " + ap.to_addr + "). Context: " + agClip(ap.context, 300) + " Current draft" + (ap.subject ? ", subject \"" + ap.subject + "\"" : "") + ": " + agClip(ap.body, 1200) + " Rewrite it as asked with draft_message, channel " + ap.kind + ", to " + ap.to_addr + ".)";
    }
    if (body.sms_id && user._sms) {
      const sm = await env.DB.prepare("SELECT s.*, c.name AS client_name FROM ag_sms s LEFT JOIN ag_clients c ON c.id = s.client_id WHERE s.id = ? AND s.user_id = ?").bind(agClip(body.sms_id, 64), user.id).first();
      if (sm) messages[messages.length - 1].content += "\n(App note: the agent tapped Reply on the text message with id " + sm.id + " from " + (sm.client_name || agPrettyPhone(sm.from_number)) + " (" + sm.from_number + "), which says: " + agClip(sm.body, 300) + " Write the reply with draft_message, channel text, reply_to_sms_id set to that id. Keep it short, like a text.)";
    }
    if (body.mail_id && user._outlook) {
      const mm = await env.DB.prepare("SELECT * FROM ag_mail WHERE id = ? AND user_id = ?").bind(agClip(body.mail_id, 300), user.id).first();
      if (mm) messages[messages.length - 1].content += "\n(App note: the agent tapped Reply on the inbox email with id " + mm.id + " from " + (mm.from_name || "") + " <" + mm.from_email + ">, subject \"" + mm.subject + "\". Its preview: " + agClip(mm.preview, 300) + " Write the reply with draft_message, channel email, reply_to_mail_id set to that id.)";
    }
    if (pick.why === "hard" || pick.why === "better") messages[messages.length - 1].content += "\n(App note: this request runs on a more capable model. Everything recorded in earlier app notes is already done and still on screen; do only what this message asks, and create no to-dos or notes unless the agent asks for them.)";
    result = await runClaudeToolLoop(env, cfg.model, agSystemPrompt(user, memory, agLocalParts(), env), messages, AG_TOOLS, function(name, input) { return agRunTool(env, user, name, input, cards); }, 1500, { cache: cfg.cache, thinking: cfg.thinking, effort: cfg.effort });
    result.cfgKey = cfgKey; result.model = cfg.model; result.routed = pick.why;
  } catch (e) {
    await agLog(env, user.id, "chat_error", String(e && e.message || e));
    try {
      const n = await env.DB.prepare("SELECT COUNT(*) AS c FROM ag_events WHERE type = 'chat_error' AND created_at >= ?").bind(new Date(Date.now() - 15 * 60000).toISOString()).first();
      if (n && n.c >= AG_CAPS.chat_errors_15m) await agAlert(env, "chat_errors", n.c + " chat errors in 15 minutes", "<p>The assistant failed " + n.c + " times in the last 15 minutes. Latest: " + agEsc(agClip(String(e && e.message || e), 300)) + "</p><p>Usual causes: Anthropic key or outage (check status.anthropic.com), or a tool throwing. Agents see \"I couldn't finish that just now\".</p>", 60);
    } catch (e2) { /* watch only */ }
    return agJson({ ok: false, error: "I couldn't finish that just now. Please try again in a moment." }, 502);
  }
  const reply = agClip(String(result.text || "").replace(/^\s*[(\[](?:App note|Actions (?:taken|done))[^)\]]*[)\]]\s*$/gim, "").trim() || "Done.", 6000);
  await env.DB.prepare("INSERT INTO ag_messages (user_id, role, text, cards_json, created_at) VALUES (?,?,?,?,?)").bind(user.id, "assistant", reply, cards.length ? JSON.stringify(cards) : null, agNow()).run();
  /* the action log goes back to the model on later turns, so it knows what it already did (prevents duplicate to-dos) */
  const usage = Object.assign({ config: result.cfgKey, model: result.model, routed: result.routed || null, rounds: result.rounds || null, tools: (result.toolCalls || []).map(function(t) { return t.name; }) }, result.usage || {});
  usage.cost_usd = agCostUsd(result.model, result.usage);
  await agLog(env, user.id, "chat_usage", JSON.stringify(usage));
  await agCostAlert(env, user);
  return agJson({ ok: true, reply: reply, cards: cards, config: result.cfgKey, routed: result.routed || null });
}

/* Monthly AI spend per agent, from the chat_usage events (SQLite JSON1 is available in D1). */
function agMonthStart() { return agNow().slice(0, 7) + "-01T00:00:00.000Z"; }
async function agMonthUsage(env, userId) {
  const r = await env.DB.prepare("SELECT SUM(CASE WHEN type = 'chat_usage' THEN 1 ELSE 0 END) AS turns, COALESCE(SUM(json_extract(detail, '$.cost_usd')), 0) AS usd, SUM(CASE WHEN json_extract(detail, '$.routed') = 'better' THEN 1 ELSE 0 END) AS better, SUM(CASE WHEN type = 'chat_usage' AND json_extract(detail, '$.config') <> ? THEN 1 ELSE 0 END) AS big FROM ag_events WHERE user_id = ? AND type IN ('chat_usage', 'job_usage') AND created_at >= ?").bind(AG_LIVE_CONFIG, userId, agMonthStart()).first();
  return { turns: (r && r.turns) || 0, usd: (r && Number(r.usd)) || 0, better: (r && r.better) || 0, big: (r && r.big) || 0 };
}
async function agCostAlert(env, user) {
  try {
    if (user.email === "journey-test@nrgtech.ca" || !env.RESEND_API_KEY) return;
    const u = await agMonthUsage(env, user.id);
    if (u.usd * AG_USD_CAD < AG_ALERT_CAD) return;
    const already = await env.DB.prepare("SELECT id FROM ag_events WHERE user_id = ? AND type = 'cost_alert' AND created_at >= ? LIMIT 1").bind(user.id, agMonthStart()).first();
    if (already) return;
    await agLog(env, user.id, "cost_alert", JSON.stringify({ turns: u.turns, usd: Math.round(u.usd * 100) / 100 }));
    await fetch("https://api.resend.com/emails", { method: "POST", headers: { "content-type": "application/json", "Authorization": "Bearer " + env.RESEND_API_KEY },
      body: JSON.stringify({ from: env.RESEND_FROM_INTERNAL || "NRG AI <ai@send.nrgtech.ca>", to: [env.NOTIFY_EMAIL || "info@nrgtech.ca"], reply_to: "info@nrgtech.ca",
        subject: "NRG Agent AI spend: " + (user.name || user.email) + " passed CA$" + AG_ALERT_CAD + " this month",
        html: "<p><b>" + agEsc(user.name || "") + "</b> (" + agEsc(user.email) + ") has used about CA$" + (u.usd * AG_USD_CAD).toFixed(2) + " of AI this month across " + u.turns + " messages (" + u.big + " on the bigger model, " + u.better + " better-answer retries).</p><p>Fair use in the terms is 1,500 messages a month per seat. See Admin → Customers → NRG Agent usage.</p>" }) });
  } catch (e) { /* never blocks a reply */ }
}
function agEsc(v) { return String(v == null ? "" : v).replace(/[&<>"]/g, function(c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" }[c]; }); }
/* Admin → Customers: this month's AI usage per agent (all app users except the internal test account). */
async function agAdminUsageRows(env) {
  await agEnsureTables(env);
  const rows = ((await env.DB.prepare("SELECT u.id, u.email, u.name, u.last_seen_at, SUM(CASE WHEN e.type = 'chat_usage' THEN 1 ELSE 0 END) AS turns, COALESCE(SUM(json_extract(e.detail, '$.cost_usd')), 0) AS usd, SUM(CASE WHEN json_extract(e.detail, '$.routed') = 'better' THEN 1 ELSE 0 END) AS better, SUM(CASE WHEN e.type = 'chat_usage' AND json_extract(e.detail, '$.config') <> ? THEN 1 ELSE 0 END) AS big FROM ag_users u LEFT JOIN ag_events e ON e.user_id = u.id AND e.type IN ('chat_usage', 'job_usage') AND e.created_at >= ? WHERE u.email <> 'journey-test@nrgtech.ca' GROUP BY u.id ORDER BY usd DESC, u.id").bind(AG_LIVE_CONFIG, agMonthStart()).all()).results) || [];
  return rows.map(function(r) { return { id: r.id, email: r.email, name: r.name, last_seen_at: r.last_seen_at, turns: r.turns || 0, usd: Number(r.usd) || 0, cad: Math.round((Number(r.usd) || 0) * AG_USD_CAD * 100) / 100, better: r.better || 0, big: r.big || 0 }; });
}

function agActionLog(cardsJson) {
  let cards = []; try { cards = cardsJson ? JSON.parse(cardsJson) : []; } catch (e) { cards = []; }
  const acts = cards.map(function(c) {
    if (c.type === "task") return (c.task.status === "done" ? "completed" : "saved") + " to-do #" + c.task.id + " \"" + c.task.title + "\"" + (c.task.due_date ? " due " + c.task.due_date + (c.task.due_time ? " " + c.task.due_time : "") : "");
    if (c.type === "client") return "saved client #" + c.client.id + " " + c.client.name;
    if (c.type === "note") return "saved a note" + (c.client ? " on " + c.client : "");
    if (c.type === "draft") return "wrote and showed a " + c.channel + " draft" + (c.to ? " to " + c.to : "") + (c.can_send ? " with a Send button" : "") + " (it is still on screen; do not write it again unless asked)";
    if (c.type === "mail") return "listed " + c.mail.length + " triaged inbox emails";
    if (c.type === "texts") return "listed " + c.texts.length + " text messages";
    if (c.type === "files") return "found " + c.files.length + " OneDrive files for \"" + c.query + "\"";
    if (c.type === "route") return "planned a route of " + c.stops.length + " stops, " + c.total_minutes + " minutes driving (card on screen)";
    if (c.type === "listings") return "showed " + c.listings.length + " listings (" + c.title + ")";
    if (c.type === "events") return "listed " + c.events.length + " calendar appointments for " + c.date;
    if (c.type === "calc") return "ran the " + c.title + " calculation and showed its card (do not run it again unless the inputs change)";
    if (c.type === "tasks") return "listed " + c.tasks.length + " to-dos";
    return null;
  }).filter(Boolean);
  return acts.length ? "(App note: in your previous reply you " + acts.join("; ") + ".)" : "";
}

async function agHistory(env, user) {
  const rows = ((await env.DB.prepare("SELECT id, role, text, cards_json, created_at FROM ag_messages WHERE user_id = ? ORDER BY id DESC LIMIT 60").bind(user.id).all()).results || []).reverse();
  return agJson({ ok: true, messages: rows.map(function(r) { let cards = []; try { cards = r.cards_json ? JSON.parse(r.cards_json) : []; } catch (e) { cards = []; } return { id: r.id, role: r.role, text: r.text, cards: cards, at: r.created_at }; }) });
}

async function agToday(env, user) { return agJson(await agTodayData(env, user, agLocalParts())); }
async function agTodayData(env, user, local) {
  const q = async function(sql, args) { const st = env.DB.prepare(sql); return ((await st.bind.apply(st, args).all()).results) || []; };
  const base = "SELECT t.*, c.name AS client FROM ag_tasks t LEFT JOIN ag_clients c ON c.id = t.client_id WHERE t.user_id = ? AND t.status = 'open' ";
  const overdue = await q(base + "AND t.due_date < ? ORDER BY t.due_date, t.due_time", [user.id, local.date]);
  const today = await q(base + "AND t.due_date = ? ORDER BY CASE WHEN t.due_time IS NULL THEN 1 ELSE 0 END, t.due_time", [user.id, local.date]);
  const upcoming = await q(base + "AND t.due_date > ? AND t.due_date <= ? ORDER BY t.due_date, t.due_time LIMIT 20", [user.id, local.date, agAddDays(local.date, 7)]);
  const undated = await q(base + "AND t.due_date IS NULL ORDER BY t.id DESC LIMIT 20", [user.id]);
  const stale = await q("SELECT id, name, kind, stage, last_contact_at, created_at FROM ag_clients WHERE user_id = ? AND (stage IS NULL OR stage NOT IN ('closed')) AND kind != 'past client' AND COALESCE(last_contact_at, created_at) < ? ORDER BY COALESCE(last_contact_at, created_at) LIMIT 8", [user.id, new Date(Date.now() - 10 * 86400 * 1000).toISOString()]);
  const counts = (await q("SELECT COUNT(*) AS c FROM ag_clients WHERE user_id = ?", [user.id]))[0] || { c: 0 };
  let events = [], inbox = [], texts = [], approvals = [], outlook = false, google = false, sms = false, calendarError = null;
  try {
    const tenant = await agTenantFor(env, user);
    outlook = !!(await agConnectionGet(env, tenant, user, "microsoft"));
    google = !!(await agConnectionGet(env, tenant, user, "google"));
    if (outlook) { inbox = await agMailList(env, user, "new"); try { events = events.concat(await agCalendarDay(env, tenant, user, local.date)); } catch (e) { calendarError = agClip(String(e && e.message || e), 160); } }
    if (google) { try { events = events.concat(await agGoogleCalendarDay(env, tenant, user, local.date)); } catch (e) { calendarError = (calendarError ? calendarError + " · " : "") + agClip(String(e && e.message || e), 160); } }
    sms = !!(await agSmsConn(env, tenant));
    if (sms) texts = await agSmsList(env, user, "new");
    approvals = await agApprovalList(env, user);
    events.sort(function(a, b) { return (a.all_day ? "" : a.start).localeCompare(b.all_day ? "" : b.start); });
  } catch (e) { outlook = false; google = false; }
  const hour = parseInt(local.time, 10);
  const first = (user.name || "").split(" ")[0];
  const greet = (hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening") + (first ? ", " + first : "") + ".";
  const parts = [];
  if (today.length) parts.push(today.length + " to-do" + (today.length === 1 ? "" : "s") + " today");
  if (overdue.length) parts.push(overdue.length + " overdue");
  if (stale.length) parts.push(stale.length + " client" + (stale.length === 1 ? "" : "s") + " waiting on a follow-up");
  if (events.length) parts.push(events.length + " appointment" + (events.length === 1 ? "" : "s"));
  if (inbox.length) parts.push(inbox.length + " email" + (inbox.length === 1 ? "" : "s") + " to look at");
  if (texts.length) parts.push(texts.length + " text" + (texts.length === 1 ? "" : "s") + " to answer");
  if (approvals.length) parts.push(approvals.length + " repl" + (approvals.length === 1 ? "y" : "ies") + " waiting for your tap");
  const map = function(t) { return agTaskCard(t, t.client); };
  return { ok: true, date: local.date, weekday: local.weekday, greeting: greet, summary: parts.length ? parts.join(", ") + "." : "Nothing due today. Tell me what's on your plate and I'll keep track of it.",
    overdue: overdue.map(map), today: today.map(map), upcoming: upcoming.map(map), undated: undated.map(map), followups: stale, client_count: counts.c,
    outlook: outlook, google: google, calendar: outlook || google, events: events, calendar_error: calendarError, inbox: inbox, sms: sms, texts: texts, approvals: approvals };
}

async function agClients(env, user, url) {
  const q = agClip(url.searchParams.get("q"), 80);
  const st = q ? env.DB.prepare("SELECT * FROM ag_clients WHERE user_id = ? AND (name LIKE ? OR areas LIKE ? OR kind LIKE ?) ORDER BY updated_at DESC LIMIT 200").bind(user.id, "%" + q + "%", "%" + q + "%", "%" + q + "%")
    : env.DB.prepare("SELECT * FROM ag_clients WHERE user_id = ? ORDER BY updated_at DESC LIMIT 200").bind(user.id);
  return agJson({ ok: true, clients: ((await st.all()).results) || [] });
}
async function agClientDetail(env, user, id) {
  const c = await env.DB.prepare("SELECT * FROM ag_clients WHERE id = ? AND user_id = ?").bind(id, user.id).first();
  if (!c) return agJson({ ok: false, error: "Not found." }, 404);
  const notes = ((await env.DB.prepare("SELECT text, created_at FROM ag_notes WHERE user_id = ? AND client_id = ? ORDER BY id DESC LIMIT 50").bind(user.id, id).all()).results) || [];
  const tasks = ((await env.DB.prepare("SELECT * FROM ag_tasks WHERE user_id = ? AND client_id = ? ORDER BY status, due_date LIMIT 50").bind(user.id, id).all()).results) || [];
  let fub = null;
  if (c.source === "fub") { try { fub = c.fub_json ? JSON.parse(c.fub_json) : {}; } catch (e) { fub = {}; } try { const fc = await agFubConn(env, await agTenantFor(env, user)); if (fc && fc.meta && fc.meta.domain && c.fub_id) fub.link = "https://" + fc.meta.domain + ".followupboss.com/2/people/view/" + c.fub_id; } catch (e) { /* no link */ } }
  delete c.fub_json;
  return agJson({ ok: true, client: c, notes: notes, tasks: tasks.map(function(t) { return agTaskCard(t, null); }), fub: fub, documents: await agDocList(env, user, id, null) });
}
async function agTaskAction(request, env, user, id) {
  let body = {}; try { body = await request.json(); } catch (e) { body = {}; }
  const t = await env.DB.prepare("SELECT * FROM ag_tasks WHERE id = ? AND user_id = ?").bind(id, user.id).first();
  if (!t) return agJson({ ok: false, error: "Not found." }, 404);
  const status = body.status === "open" ? "open" : "done";
  await env.DB.prepare("UPDATE ag_tasks SET status = ?, done_at = ? WHERE id = ?").bind(status, status === "done" ? agNow() : null, id).run();
  return agJson({ ok: true, status: status });
}

/* ---------- static app files ---------- */
function agPng(b64) { return new Response(Uint8Array.from(atob(b64), function(c) { return c.charCodeAt(0); }), { headers: { "content-type": "image/png", "cache-control": "public, max-age=604800" } }); }
const AG_MANIFEST = { name: "NRG Agent", short_name: "NRG Agent", description: "Your real estate PA, in your pocket.", start_url: "/", scope: "/", display: "standalone", background_color: "#f6f7f9", theme_color: "#f6f7f9",
  icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }] };
function agServiceWorker() {
  var self = globalThis;
  var SHELL = "nrg-agent-shell-v2";
  self.addEventListener("install", function(e) { e.waitUntil(self.caches.open(SHELL).then(function(c) { return c.addAll(["/", "/app.js", "/manifest.webmanifest", "/icon-192.png"]); })); self.skipWaiting(); });
  self.addEventListener("activate", function(e) { e.waitUntil(self.caches.keys().then(function(keys) { return Promise.all(keys.filter(function(k) { return k !== SHELL; }).map(function(k) { return self.caches.delete(k); })); })); self.clients.claim(); });
  self.addEventListener("fetch", function(e) {
    var url = new URL(e.request.url);
    if (e.request.method !== "GET" || url.pathname.indexOf("/api/") === 0) return;
    e.respondWith(fetch(e.request).then(function(r) { var copy = r.clone(); self.caches.open(SHELL).then(function(c) { c.put(e.request, copy); }); return r; }).catch(function() { return self.caches.match(e.request).then(function(m) { return m || self.caches.match("/"); }); }));
  });
  self.addEventListener("push", function(e) {
    var d = {}; try { d = e.data ? e.data.json() : {}; } catch (err) { d = { title: "NRG Agent", body: e.data ? e.data.text() : "" }; }
    e.waitUntil(self.registration.showNotification(d.title || "NRG Agent", { body: d.body || "", icon: d.icon || "/icon-192.png", badge: "/icon-192.png", data: { url: d.url || "/" } }));
  });
  self.addEventListener("notificationclick", function(e) { e.notification.close(); e.waitUntil(self.clients.openWindow((e.notification.data && e.notification.data.url) || "/")); });
  self.addEventListener("pushsubscriptionchange", function(e) {
    var key = e.oldSubscription && e.oldSubscription.options && e.oldSubscription.options.applicationServerKey;
    if (!key) return;
    e.waitUntil(self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }).then(function(sub) {
      return fetch("/api/push/subscribe", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify(sub.toJSON()) });
    }).catch(function() { /* the app re-subscribes from More on the next open */ }));
  });
}

/* Router for app.nrgtech.ca (and /__app on the local preview server). */
async function routeNrgAgentApp(request, env, ctx, url) {
  const path = url.pathname.replace(/^\/__app/, "") || "/";
  const html = function(s) { return new Response(s, { headers: { "content-type": "text/html; charset=UTF-8", "cache-control": "no-store", "X-Robots-Tag": "noindex", "X-Frame-Options": "DENY", "Referrer-Policy": "same-origin" } }); };
  if (path === "/manifest.webmanifest") return new Response(JSON.stringify(await agManifestFor(env, parseInt(url.searchParams.get("t") || "0", 10) || 0)), { headers: { "content-type": "application/manifest+json", "cache-control": "public, max-age=600" } });
  if (path.indexOf("/brand/") === 0 && request.method === "GET") return (await agBrandServe(env, path)) || Response.redirect(url.origin + "/", 302);
  if (path === "/sw.js") return new Response("(" + agServiceWorker.toString() + ")();", { headers: { "content-type": "application/javascript; charset=UTF-8", "cache-control": "no-cache" } });
  if (path === "/app.js") return new Response("(" + agentAppClient.toString() + ")();", { headers: { "content-type": "application/javascript; charset=UTF-8", "cache-control": "no-cache" } });
  if (path === "/icon-192.png") return agPng(AG_ICON_192_B64);
  if (path === "/icon-512.png") return agPng(AG_ICON_512_B64);
  if (path === "/apple-touch-icon.png" || path === "/icon-180.png") return agPng(AG_ICON_180_B64);
  if (path === "/robots.txt") return new Response("User-agent: *\nDisallow: /\n", { headers: { "content-type": "text/plain" } });
  if (path === "/" || path === "/index.html") return html(AG_APP_HTML);
  if (path.indexOf("/api/") !== 0) return Response.redirect(url.origin + "/", 302);
  if (!env.DB) return agJson({ ok: false, error: "Not available right now." }, 503);
  await agEnsureTables(env);
  const sameOrigin = request.method === "GET" || !request.headers.get("origin") || request.headers.get("origin") === url.origin;
  if (!sameOrigin) return agJson({ ok: false, error: "Forbidden." }, 403);
  if (path === "/api/health" && request.method === "GET") return agHealth(env);
  if (path === "/api/auth/start" && request.method === "POST") return agAuthStart(request, env);
  if (path === "/api/auth/verify" && request.method === "POST") return agAuthVerify(request, env);
  const user = await agSessionUser(request, env);
  if (path === "/api/sms/twilio" && request.method === "POST") return agSmsInbound(request, env, url);
  if (path === "/api/leads/in" && request.method === "POST") return agLeadInbound(request, env);
  const cb = path.match(/^\/api\/connect\/([a-z]+)\/callback$/);
  if (cb && request.method === "GET") return agConnectCallback(env, user, url, cb[1]);
  if (path === "/api/me") return user ? agJson({ ok: true, user: agPublicUser(user, await agTenantFor(env, user)), access: agAccessPublic(await agAccessFor(env, user, url.searchParams.get("recheck") === "1")) }) : agJson({ ok: false, signed_in: false }, 401);
  if (!user) return agJson({ ok: false, error: "Please sign in again.", signed_in: false }, 401);
  const access = await agAccessFor(env, user, false);
  if (!access.allowed && path !== "/api/auth/logout") return agJson({ ok: false, paywall: true, access: agAccessPublic(access), error: access.reason === "trial_ended" ? "Your free trial has ended." : access.reason === "subscription_ended" ? "Your subscription has ended." : "This account isn't active." }, 402);
  if (path === "/api/auth/logout" && request.method === "POST") {
    const m = /(?:^|;\s*)ag_session=([a-f0-9]{64})/.exec(request.headers.get("cookie") || "");
    if (m) await env.DB.prepare("DELETE FROM ag_sessions WHERE token_hash = ?").bind(await agSha256(m[1])).run();
    return agJson({ ok: true }, 200, { "set-cookie": "ag_session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0" });
  }
  ctx && ctx.waitUntil && ctx.waitUntil(env.DB.prepare("UPDATE ag_users SET last_seen_at = ? WHERE id = ?").bind(agNow(), user.id).run().catch(function() {}));
  if (path.indexOf("/api/connections") === 0) return agConnectionsApi(request, env, user, path);
  if (path === "/api/setup" || path.indexOf("/api/setup/") === 0) return agSetupApi(request, env, user, path, url);
  if (path.indexOf("/api/account/") === 0 || path === "/api/support") return agAccountApi(request, env, user, path);
  if (path.indexOf("/api/push/") === 0) return agPushApi(request, env, user, path);
  if (path === "/api/brand" || path.indexOf("/api/brand/") === 0 || path === "/api/signature" || path.indexOf("/api/signature/") === 0) return agBrandApi(request, env, user, path, url);
  if (path === "/api/documents" || path.indexOf("/api/documents/") === 0) { user._access = access; return agDocsApi(request, env, user, path, url); }
  if (path === "/api/library" || path.indexOf("/api/library/") === 0) { try { const ms = await agConnectionGet(env, await agTenantFor(env, user), user, "microsoft"); user._drive = agDriveReady(ms); } catch (e) { user._drive = false; } return agLibraryApi(request, env, user, path, url); }
  const cs = path.match(/^\/api\/connect\/([a-z]+)$/);
  if (cs && request.method === "GET") return agConnectStart(env, user, url, cs[1]);
  if (path === "/api/mail" || path.indexOf("/api/mail/") === 0) return agMailApi(request, env, user, path);
  if (path === "/api/sms" || path.indexOf("/api/sms/") === 0) return agSmsApi(request, env, user, path);
  if (path === "/api/approvals" || path.indexOf("/api/approvals/") === 0) return agApprovalsApi(request, env, user, path);
  if (path === "/api/fub/sync" && request.method === "POST") {
    try { const r = await agFubSync(env, await agTenantFor(env, user), { maxPages: 5 }); return agJson(Object.assign({ ok: r.connected && !r.error }, r)); }
    catch (e) { return agJson({ ok: false, error: agClip(String(e && e.message || e), 200) }, 502); }
  }
  if (path === "/api/settings" && request.method === "POST") {
    let b = {}; try { b = await request.json(); } catch (e) { b = {}; }
    const cur = agSettings(user);
    if (AG_BRIEF_TIMES.indexOf(b.brief_time) >= 0) cur.brief_time = b.brief_time;
    if (typeof b.autopilot_after_hours === "boolean") cur.autopilot_after_hours = b.autopilot_after_hours;
    if (typeof b.evening_wrap === "boolean") cur.evening_wrap = b.evening_wrap;
    await env.DB.prepare("UPDATE ag_users SET settings_json = ? WHERE id = ?").bind(JSON.stringify(cur), user.id).run();
    return agJson({ ok: true, settings: cur });
  }
  if (path === "/api/tools/run" && request.method === "POST" && user.email === "journey-test@nrgtech.ca") {
    let tb = {}; try { tb = await request.json(); } catch (e) { tb = {}; }
    if (!AG_TOOLS.some(function(t) { return t.name === tb.name; })) return agJson({ ok: false, error: "Unknown tool." }, 400);
    user._tenant = await agTenantFor(env, user); user._feed = await agFeedConn(env, user._tenant); user._fub = await agFubConn(env, user._tenant);
    return agJson({ ok: true, name: tb.name, result: await agRunTool(env, user, tb.name, tb.input || {}, []) });
  }
  if (path === "/api/cron/run" && request.method === "POST" && user.email === "journey-test@nrgtech.ca") {
    let cb = {}; try { cb = await request.clone().json(); } catch (e) { cb = {}; }
    if (cb.purge === true) { await env.DB.prepare("DELETE FROM ag_jobs WHERE name = 'purge'").run(); return agJson(Object.assign({ ok: true }, await agJobPurge(env))); }
    return agJson(Object.assign({ ok: true }, await agRunJobs(env, { onlyUserId: user.id, force: true })));
  }
  if (path === "/api/chat" && request.method === "POST") return agChat(request, env, user);
  if (path === "/api/chat/history") return agHistory(env, user);
  if (path === "/api/today") return agToday(env, user);
  if (path === "/api/clients") return agClients(env, user, url);
  const cm = path.match(/^\/api\/clients\/(\d+)$/);
  if (cm) return agClientDetail(env, user, parseInt(cm[1], 10));
  const tm = path.match(/^\/api\/tasks\/(\d+)$/);
  if (tm && request.method === "POST") return agTaskAction(request, env, user, parseInt(tm[1], 10));
  if (path === "/api/profile" && request.method === "POST") {
    let b = {}; try { b = await request.json(); } catch (e) { b = {}; }
    const newName = agClip(b.name, 120) || user.name;
    await env.DB.prepare("UPDATE ag_users SET name = ?, brokerage = ? WHERE id = ?").bind(newName, agClip(b.brokerage, 160) || null, user.id).run();
    /* a self-serve tenant is named after its owner until they give it a name of its own */
    if (newName) await env.DB.prepare("UPDATE ag_tenants SET name = ?, updated_at = ? WHERE owner_user_id = ? AND id = ? AND id <> 1 AND (name = ? OR name = ?)").bind(newName, agNow(), user.id, user.tenant_id || 0, user.email, user.name || "").run();
    return agJson({ ok: true });
  }
  return agJson({ ok: false, error: "Not found." }, 404);
}
