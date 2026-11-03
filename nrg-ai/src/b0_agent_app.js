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
  { kind: "twilio", label: "Text messages (SMS)", scope: "tenant", stage: "beta" },
  { kind: "whatsapp", label: "WhatsApp Business", scope: "tenant", stage: "beta" }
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
  const tcols = (((await env.DB.prepare("PRAGMA table_info(ag_tasks)").all()).results) || []).map(function(c) { return c.name; });
  if (tcols.indexOf("reminded_at") < 0) await env.DB.prepare("ALTER TABLE ag_tasks ADD COLUMN reminded_at TEXT").run();
  /* seeded tenants (Ottawa Ideal Homes = 1): fixed ids, owner linked by email whenever the user row exists */
  for (let i = 0; i < AG_SEED_TENANTS.length; i++) {
    const t = AG_SEED_TENANTS[i], now = agNow();
    await env.DB.prepare("INSERT OR IGNORE INTO ag_tenants (id, slug, name, segment, settings_json, created_at, updated_at) VALUES (?,?,?,?,?,?,?)").bind(t.id, t.slug, t.name, t.segment, "{}", now, now).run();
    await env.DB.prepare("UPDATE ag_users SET tenant_id = ?, role = 'owner' WHERE email = ? AND tenant_id IS NULL").bind(t.id, t.owner_email).run();
    await env.DB.prepare("UPDATE ag_tenants SET owner_user_id = (SELECT id FROM ag_users WHERE email = ?) WHERE id = ? AND owner_user_id IS NULL").bind(t.owner_email, t.id).run();
  }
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
function agEmailOk(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e); }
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
async function agIsAllowed(env, email) {
  if (AG_ALWAYS_ALLOWED.indexOf(email) >= 0) return true;
  try {
    await ensureNrgAgentWaitlistTable(env);
    const r = await env.DB.prepare("SELECT status FROM nrg_agent_waitlist WHERE email = ?").bind(email).first();
    return !!(r && (r.status === "invited" || r.status === "converted"));
  } catch (e) { return false; }
}

async function agAuthStart(request, env) {
  let body = {}; try { body = await request.json(); } catch (e) { return agJson({ ok: false, error: "Invalid request." }, 400); }
  const email = agClip(body.email, 200).toLowerCase();
  if (!agEmailOk(email)) return agJson({ ok: false, error: "Enter a valid email address." }, 400);
  if (!(await agIsAllowed(env, email))) {
    return agJson({ ok: false, waitlist: true, error: "NRG Agent is in a private beta. Join the waitlist at nrgtech.ca/nrg-agent and we'll invite you as seats open." }, 403);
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
  await agLog(env, user.id, "signed_in", "tenant " + tenant.id);
  return agJson({ ok: true, user: agPublicUser(user, tenant) }, 200, { "set-cookie": "ag_session=" + token + "; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=" + (90 * 86400) });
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
    tenant: tenant ? { id: tenant.id, name: tenant.name, segment: tenant.segment, role: u.role || "member" } : null };
}
const AG_BRIEF_TIMES = ["off", "06:00", "06:30", "07:00", "07:30", "08:00", "08:30", "09:00"];
function agSettings(u) {
  let s = {}; try { s = u.settings_json ? JSON.parse(u.settings_json) : {}; } catch (e) { s = {}; }
  return { brief_time: AG_BRIEF_TIMES.indexOf(s.brief_time) >= 0 ? s.brief_time : "07:30" };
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
  return { kind: def.kind, label: def.label, scope: def.scope, stage: def.stage, status: row ? row.status : "not_connected", account: row ? row.account : null,
    connected_at: row ? row.connected_at : null, last_sync_at: row ? row.last_sync_at : null, error: row ? row.error : null };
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
    await env.DB.prepare("UPDATE ag_connections SET status = ?, account = ?, scopes = ?, cred_enc = ?, meta_json = ?, connected_at = ?, error = NULL, updated_at = ? WHERE id = ?")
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
  if (path === "/api/connections") return agJson({ ok: true, encryption: !!env.AG_TOKEN_KEY, tenant: { id: tenant.id, name: tenant.name, segment: tenant.segment, role: user.role || "member" }, connections: await agConnectionList(env, tenant, user) });
  const m = path.match(/^\/api\/connections\/([a-z]+)\/(disconnect|selftest)$/);
  if (!m || request.method !== "POST") return agJson({ ok: false, error: "Not found." }, 404);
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
const AG_JOB_MODEL = { brief: "claude-haiku-5-5" }; /* per-job model map: Haiku for everything in the background */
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
  const items = { date: local.date, weekday: local.weekday, overdue: d.overdue, today: d.today, upcoming: d.upcoming.slice(0, 5), waiting_on_follow_up: d.followups.map(function(c) { return { name: c.name, kind: c.kind, stage: c.stage, last_contact: c.last_contact_at || c.created_at }; }) };
  const empty = !d.overdue.length && !d.today.length && !d.followups.length;
  let text, usage = null;
  if (empty) text = "Nothing is due today and no one is waiting on a follow-up." + (d.upcoming.length ? " Next up: " + d.upcoming[0].title + " on " + d.upcoming[0].due_date + "." : " A good day to reach out to a past client or two.");
  else {
    const res = await callClaudeModel(env, AG_JOB_MODEL.brief,
      "You write the morning brief for " + (user.name || "a Canadian real estate agent") + ", sent by NRG Agent, their AI assistant. Plain text only, no markdown, no headings, no greeting, no sign-off. Three to seven short lines. Overdue items first, then today's to-dos in time order (each once, with its time when it has one), then the people waiting on a follow-up by name. End with one line suggesting the single best first action. Keep every name and time exactly as given; never invent anything. Canadian spelling.",
      [{ role: "user", content: "Today is " + local.weekday + " " + local.date + ".\n" + JSON.stringify(items) }], 500, { thinking: { type: "disabled" }, effort: "low" });
    text = agClip(res.text, 1500) || "Your to-dos for today are on the Today tab.";
    usage = res;
    await agJobUsage(env, user.id, "brief", res);
  }
  const now = agNow();
  await env.DB.prepare("INSERT INTO ag_messages (user_id, role, text, cards_json, created_at) VALUES (?,?,?,?,?)").bind(user.id, "assistant", agBriefHeading(local) + "\n" + text, null, now).run();
  await env.DB.prepare("UPDATE ag_users SET last_brief_date = ? WHERE id = ?").bind(local.date, user.id).run();
  user.last_brief_date = local.date;
  const parts = [];
  if (d.today.length) parts.push(d.today.length + " to-do" + (d.today.length === 1 ? "" : "s") + " today");
  if (d.overdue.length) parts.push(d.overdue.length + " overdue");
  if (d.followups.length) parts.push(d.followups.length + " follow-up" + (d.followups.length === 1 ? "" : "s") + " waiting");
  const pushed = await agPushUser(env, user.id, { title: "Your morning brief", body: parts.length ? parts.join(", ") + ". Tap to read it." : "A clear day. Tap for the brief.", url: "/", tag: "brief", ttl: 6 * 3600 });
  return { sent: true, pushed: pushed, ai: !empty, cost_usd: usage ? agCostUsd(AG_JOB_MODEL.brief, usage.usage) : 0 };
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
  for (let i = 0; i < users.length; i++) {
    const u = users[i]; out.users++;
    try { const r = await agJobReminders(env, u, local); out.reminders += r.due; out.pushes += r.pushed; } catch (e) { out.errors.push("reminders u" + u.id + ": " + String(e && e.message || e)); }
    try { const r = await agJobBrief(env, u, local, !!opts.force); if (r.sent) { out.briefs++; out.pushes += r.pushed; } } catch (e) { out.errors.push("brief u" + u.id + ": " + String(e && e.message || e)); }
  }
  if (!opts.onlyUserId) {
    const summary = JSON.stringify(out).slice(0, 1000);
    await env.DB.prepare("INSERT INTO ag_jobs (name, last_run_at, last_ok_at, last_error, last_result, runs) VALUES ('cron', ?, ?, ?, ?, 1) ON CONFLICT(name) DO UPDATE SET last_run_at = excluded.last_run_at, last_ok_at = COALESCE(excluded.last_ok_at, ag_jobs.last_ok_at), last_error = excluded.last_error, last_result = excluded.last_result, runs = ag_jobs.runs + 1")
      .bind(started, out.errors.length ? null : started, out.errors.length ? out.errors.join(" | ").slice(0, 500) : null, summary).run();
  }
  return out;
}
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
  { name: "add_note", description: "Save a note, optionally about a client (meeting notes, showing feedback, call notes). Also marks the client as contacted today when it records a conversation.", input_schema: { type: "object", properties: {
    text: { type: "string" }, client_name: { type: "string" }, was_contact: { type: "boolean", description: "true when the note records a conversation with the client" } }, required: ["text"], additionalProperties: false } },
  { name: "remember", description: "Remember a lasting preference or fact about the agent's business (writing style, brokerage, areas they cover, people they work with).", input_schema: { type: "object", properties: { text: { type: "string" } }, required: ["text"], additionalProperties: false } },
  { name: "draft_message", description: "Write an email, text or WhatsApp message for the agent to review and send themselves (sending from the app comes later).", input_schema: { type: "object", properties: {
    channel: { type: "string", description: "email, text or whatsapp" }, to: { type: "string" }, subject: { type: "string" }, body: { type: "string" } }, required: ["channel", "body"], additionalProperties: false } },
  { name: "land_transfer_tax", description: "Exact Ontario land transfer tax, with Toronto's municipal tax and first-time buyer rebates.", input_schema: { type: "object", properties: {
    price: { type: "number" }, province: { type: "string" }, toronto: { type: "boolean" }, first_time_buyer: { type: "boolean" } }, required: ["price"], additionalProperties: false } },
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
  if (name === "find_clients") {
    const q = agClip(input.query, 80);
    const rows = q
      ? ((await env.DB.prepare("SELECT * FROM ag_clients WHERE user_id = ? AND (name LIKE ? OR areas LIKE ? OR kind LIKE ? OR stage LIKE ? OR details LIKE ?) ORDER BY updated_at DESC LIMIT 20").bind(uid, "%" + q + "%", "%" + q + "%", "%" + q + "%", "%" + q + "%", "%" + q + "%").all()).results) || []
      : ((await env.DB.prepare("SELECT * FROM ag_clients WHERE user_id = ? ORDER BY updated_at DESC LIMIT 20").bind(uid).all()).results) || [];
    return { count: rows.length, clients: rows.map(function(c) { return { id: c.id, name: c.name, email: c.email, phone: c.phone, kind: c.kind, stage: c.stage, areas: c.areas, budget: c.budget, details: c.details, consent: c.consent_type, last_contact: c.last_contact_at }; }) };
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
    cards.push({ type: "draft", channel: agClip(input.channel, 20), to: agClip(input.to, 160), subject: agClip(input.subject, 200), body: agClip(input.body, 4000) });
    return { ok: true, shown_to_agent: true, reply_rule: "The draft is on screen as a card. Reply in one short sentence; do not repeat or quote any of the draft text." };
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
  return { error: "Unknown tool " + name };
}

function agFirstName(user) { const n = String(user.name || "").trim().split(/\s+/)[0]; return n && !/^journey$/i.test(n) ? n : ""; }
function agSystemPrompt(user, memory, local) {
  return "You are NRG Agent, the AI personal assistant of a Canadian real estate professional, made by NRGTech. You work for " + (user.name || "the agent") + (user.brokerage ? " (" + user.brokerage + ")" : "") + ".\n" +
    "Each of the agent's messages starts with an app note saying when it was sent; the latest one is now. Resolve relative dates (tomorrow, Friday, next week) to YYYY-MM-DD yourself, and double-check the weekday.\n\n" +
    "HOW TO WORK: the agent is on their phone between showings. Be brief: one to four short sentences, plain text, no markdown, no headings, no bullet symbols other than a dash. Act first, then confirm what you did in one short sentence. The app shows a card for every task, client, note, draft and calculation, and the card speaks for itself: when a card shows a number, a date, a name or a draft, your sentence says only what you did (for example 'Reminder set.' or 'The breakdown is on the card.') and never repeats the figure, the date, the amount or the wording. Never ask the agent for ids or other internal details; look things up with your tools. App notes in the agent's messages record what you actually did in your previous reply; trust them, never repeat an action that's already recorded, never claim an action that isn't, and never write app notes or bracketed action lists yourself. Write any requested draft right away, even without the recipient's address. Ask one short question only when you truly cannot act.\n" +
    "Use tools freely: create a to-do whenever something needs doing later, save every person they mention as a client with what you learned, remember lasting preferences. Add a note only when the agent reports something that happened (a meeting, a call, a showing, feedback); never a note that just restates a client record or a to-do you created. For any tax or mortgage number, always use the calculator tools and never compute it yourself.\n\n" +
    "WHAT RUNS ON ITS OWN: a morning brief at the time set in More (default 7:30) and a push reminder for every to-do that has a time, when notifications are on. You don't need a to-do to remind yourself to send those.\n" +
    "WHAT YOU CAN'T DO YET (this is the first version): you can't send emails, texts or WhatsApp messages, read their inbox or calendar, or search MLS®. When asked, say it's coming soon in one sentence and do the most useful thing now: draft the message for them to send, or create a to-do. Never claim you sent, booked or looked up something you didn't.\n\n" +
    "CANADIAN RULES: respect CASL (no promotional messages without consent; record consent when mentioned), PIPEDA privacy, provincial real estate rules (RECO and TRESA in Ontario) and FINTRAC duties. Never give legal, tax or mortgage advice; explain and suggest the client's lawyer, accountant or lender. Use Canadian spelling and CAD.\n\n" +
    "WRITING DRAFTS: write in the agent's voice: warm, professional, short. " + (agFirstName(user) ? "Sign off as " + agFirstName(user) + "." : "The agent's name isn't known yet, so end without a name.") + " Never invent names. No hype and no exclamation marks unless the agent writes that way." +
    (memory.length ? "\n\nWHAT YOU KNOW ABOUT THIS AGENT:\n" + memory.map(function(m) { return "- " + m; }).join("\n") : "");
}

async function agChat(request, env, user) {
  let body = {}; try { body = await request.json(); } catch (e) { return agJson({ ok: false, error: "Invalid request." }, 400); }
  const message = body.better === true ? AG_BETTER_TEXT : agClip(body.message, 4000);
  if (!message) return agJson({ ok: false, error: "Type a message first." }, 400);
  if (!env.ANTHROPIC_API_KEY) return agJson({ ok: false, error: "The assistant isn't configured yet." }, 503);
  const now = agNow();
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
  const cards = [];
  let result;
  try {
    const pick = agPickConfig(user, body, message);
    const cfgKey = pick.key, cfg = AG_CHAT_CONFIGS[cfgKey];
    /* routed turns run on the bigger model, which tends to re-verify and add extras; pin it to the request (not stored, so history stays byte-stable) */
    if (pick.why === "hard" || pick.why === "better") messages[messages.length - 1].content += "\n(App note: this request runs on a more capable model. Everything recorded in earlier app notes is already done and still on screen; do only what this message asks, and create no to-dos or notes unless the agent asks for them.)";
    result = await runClaudeToolLoop(env, cfg.model, agSystemPrompt(user, memory, agLocalParts()), messages, AG_TOOLS, function(name, input) { return agRunTool(env, user, name, input, cards); }, 1500, { cache: cfg.cache, thinking: cfg.thinking, effort: cfg.effort });
    result.cfgKey = cfgKey; result.model = cfg.model; result.routed = pick.why;
  } catch (e) {
    await agLog(env, user.id, "chat_error", String(e && e.message || e));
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
    if (c.type === "draft") return "wrote and showed a " + c.channel + " draft" + (c.to ? " to " + c.to : "") + " (it is still on screen; do not write it again unless asked)";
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
  const hour = parseInt(local.time, 10);
  const first = (user.name || "").split(" ")[0];
  const greet = (hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening") + (first ? ", " + first : "") + ".";
  const parts = [];
  if (today.length) parts.push(today.length + " to-do" + (today.length === 1 ? "" : "s") + " today");
  if (overdue.length) parts.push(overdue.length + " overdue");
  if (stale.length) parts.push(stale.length + " client" + (stale.length === 1 ? "" : "s") + " waiting on a follow-up");
  const map = function(t) { return agTaskCard(t, t.client); };
  return { ok: true, date: local.date, weekday: local.weekday, greeting: greet, summary: parts.length ? parts.join(", ") + "." : "Nothing due today. Tell me what's on your plate and I'll keep track of it.",
    overdue: overdue.map(map), today: today.map(map), upcoming: upcoming.map(map), undated: undated.map(map), followups: stale, client_count: counts.c };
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
  return agJson({ ok: true, client: c, notes: notes, tasks: tasks.map(function(t) { return agTaskCard(t, null); }) });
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
    e.waitUntil(self.registration.showNotification(d.title || "NRG Agent", { body: d.body || "", icon: "/icon-192.png", badge: "/icon-192.png", data: { url: d.url || "/" } }));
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
  if (path === "/manifest.webmanifest") return new Response(JSON.stringify(AG_MANIFEST), { headers: { "content-type": "application/manifest+json", "cache-control": "public, max-age=3600" } });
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
  if (path === "/api/auth/start" && request.method === "POST") return agAuthStart(request, env);
  if (path === "/api/auth/verify" && request.method === "POST") return agAuthVerify(request, env);
  const user = await agSessionUser(request, env);
  if (path === "/api/me") return user ? agJson({ ok: true, user: agPublicUser(user, await agTenantFor(env, user)) }) : agJson({ ok: false, signed_in: false }, 401);
  if (!user) return agJson({ ok: false, error: "Please sign in again.", signed_in: false }, 401);
  if (path === "/api/auth/logout" && request.method === "POST") {
    const m = /(?:^|;\s*)ag_session=([a-f0-9]{64})/.exec(request.headers.get("cookie") || "");
    if (m) await env.DB.prepare("DELETE FROM ag_sessions WHERE token_hash = ?").bind(await agSha256(m[1])).run();
    return agJson({ ok: true }, 200, { "set-cookie": "ag_session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0" });
  }
  ctx && ctx.waitUntil && ctx.waitUntil(env.DB.prepare("UPDATE ag_users SET last_seen_at = ? WHERE id = ?").bind(agNow(), user.id).run().catch(function() {}));
  if (path.indexOf("/api/connections") === 0) return agConnectionsApi(request, env, user, path);
  if (path.indexOf("/api/push/") === 0) return agPushApi(request, env, user, path);
  if (path === "/api/settings" && request.method === "POST") {
    let b = {}; try { b = await request.json(); } catch (e) { b = {}; }
    const cur = agSettings(user);
    if (AG_BRIEF_TIMES.indexOf(b.brief_time) >= 0) cur.brief_time = b.brief_time;
    await env.DB.prepare("UPDATE ag_users SET settings_json = ? WHERE id = ?").bind(JSON.stringify(cur), user.id).run();
    return agJson({ ok: true, settings: cur });
  }
  if (path === "/api/cron/run" && request.method === "POST" && user.email === "journey-test@nrgtech.ca") return agJson(Object.assign({ ok: true }, await agRunJobs(env, { onlyUserId: user.id, force: true })));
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
    await env.DB.prepare("UPDATE ag_users SET name = ?, brokerage = ? WHERE id = ?").bind(agClip(b.name, 120) || user.name, agClip(b.brokerage, 160) || null, user.id).run();
    return agJson({ ok: true });
  }
  return agJson({ ok: false, error: "Not found." }, 404);
}
