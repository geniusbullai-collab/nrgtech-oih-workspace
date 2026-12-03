#!/usr/bin/env python3
"""OIH admin redesign, phase B (2026-11-30): the "Today" page v1, a new admin panel (not yet the landing page).

Plan: OIH/Admin-Redesign/PLAN.md sections 2.2-2.4 (top bar, number cards, sections 1-3, 5, 7 without the HAI counter,
8 and 9), section 3 (what is reused), section 4 (phase B row) and section 5 (build rules). Ranking rule: UX spec
OIH/Admin-Redesign/ux/2026-11-29-phase-a-c-d-spec.md section N. Wording: OIH/Admin-Redesign/copy/2026-11-29-microcopy.md
Part 2 (t.* keys), every string in TD_T at the top of the page script. Approved look: previews/today-v2.html.
Left out on purpose (later phases): Active buyers (C), Closing soon (D), First email reply + HAI chats (G), sale prices,
GCI, goals, Deals, search and + New (H). Today becomes the landing page in phase E.

Needs phase K (_checks/patch_admin_redesign_k_nrg_tab.py, live in b0161dc2): the "N new NRG Agent documents" row reads
the count the K badge already shows (#nrgk-nav-badge, filled from /api/admin/nrg-agent/badge); Today makes no bridge
call of its own. Refuses without K.

Usage:
  python3 _checks/patch_admin_redesign_b_today.py <path/to/worker.js>            apply (idempotent)
  python3 _checks/patch_admin_redesign_b_today.py <path/to/worker.js> --remove   take it back out (original bytes)
  python3 _checks/patch_admin_redesign_b_today.py <path/to/worker.js> --check    exit 0 applied, 1 absent, 2 partial

Blocks sit between "ADMIN-REDESIGN-B:BEGIN <name>" / "...:END <name>" markers (// in JS, <!-- --> in HTML, /* */ in
CSS). Every line block is an insert; the one inline block (privacy-intro) swaps a phrase and keeps the old phrase in
this script, so --remove gives back the original bytes. Anchors must each occur exactly once.

Hunks:
  server         GET /api/admin/today: admin session only (401 otherwise). One D1 read of inquiries (statuses, the
                 needs-action rule, stages, sources), mailbox_messages (latest inbound per client-replied email),
                 haipa_drafts (pending), naiges_videos (waiting), Calendly (today), MY_LISTINGS + SimplyRETS
                 (edge-cached), WordPress posts (this week), Market Update (D1 app_state), Google + Meta ads (7 days),
                 FUB occasions (existing cache). Each source runs under its own timeout and fails on its own
                 ({ ok:false }); the page shows that section's empty or "couldn't load" state. The whole answer is
                 cached 60 s in D1 app_state "admin_today:v1" (never KV); ?fresh=1 (Try again) rebuilds it.
                 Also TODAY_ADMIN_JS, the page script (dictionary, render functions, loader).
  admin-js       ${TODAY_ADMIN_JS} injected into ADMIN_DASHBOARD_JS below phase K's script.
  activate       activatePanel('today') loads the page (re-fetches when the data is over 60 s old).
  nav            sidebar item "Today" at the top (the phone drawer is the sidebar).
  panel          the panel container; the script renders everything inside it.
  css            OIH kit only (white, #1D1D1F, #6E6E73, #F5F5F7, Inter, 980 px pills), 44 px targets on phone.
  routes         the route line.
  privacy-intro  (inline) Privacy Policy intro: "serving Ottawa, including Kanata, Nepean, Barrhaven and Orleans."
                 to match the new email footer. Gatineau is dropped, as in the footer.
Smoke: _checks/smoke_admin_today.cjs (wired from smoke.cjs; SKIPs when B is absent).
Preview: node _checks/preview/render_admin_today.cjs (SAMPLE DATA), shots in OIH/Admin-Redesign/previews/phase-b-today-*.png.
"""
import sys

TAG = "ADMIN-REDESIGN-B"
LATER_PHASES = ['ADMIN-REDESIGN-C:BEGIN', 'ADMIN-REDESIGN-D:BEGIN', 'ADMIN-REDESIGN-E:BEGIN', 'ADMIN-REDESIGN-F:BEGIN', 'ADMIN-REDESIGN-J:BEGIN', 'ADMIN-REDESIGN-G:BEGIN', 'INBOX-NEEDS-YOU:BEGIN', 'TODAY-BLOG-30D:BEGIN', 'ADMIN-REDESIGN-L:BEGIN']  # marker prefixes of phases stacked on this one (refuse --remove while present)

SERVER = r'''// --- Today page (OIH admin redesign phase B, 2026-11-30) -------------------------------------------------------
// One read-only route that gathers what the Today panel shows from data the admin already has. Each source has its
// own timeout and its own failure state, so one slow or broken source never breaks the page. The answer is cached
// 60 s in D1 app_state (never KV): the panel re-fetches on open and on visibilitychange, not on a timer.
const TODAY_CACHE_KEY = "admin_today:v1";
const TODAY_CACHE_TTL_S = 60;
const TODAY_SOURCE_TIMEOUT_MS = 8000;
const TODAY_REPLIED_MAX_ROWS = 3;
const TODAY_STAGE_OF = {
  new: "new", replied: "replied", report_sent: "replied", follow_up_sent: "replied", referred_lender: "replied", welcomed: "replied",
  meeting_booked: "meeting", showing_booked: "meeting", waiting_client: "waiting",
};

// Ottawa calendar boundaries (ms) for "now": today, this week (Monday), this month, this year, last month's key.
function todayZone(now) {
  const parts = {};
  for (const p of new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(new Date(now))) parts[p.type] = p.value;
  const y = Number(parts.year), m = Number(parts.month), d = Number(parts.day);
  const local = Date.UTC(y, m - 1, d, Number(parts.hour) % 24, Number(parts.minute), Number(parts.second));
  const offset = Math.round((local - now) / 60000) * 60000;
  const at = (yy, mm, dd) => Date.UTC(yy, mm, dd) - offset;
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const pm = m === 1 ? { y: y - 1, m: 12 } : { y, m: m - 1 };
  return {
    y, m, d, dayStart: at(y, m - 1, d), dayEnd: at(y, m - 1, d + 1), weekStart: at(y, m - 1, d - ((dow + 6) % 7)),
    monthStart: at(y, m - 1, 1), yearStart: at(y, 0, 1), daysLeftInMonth: lastDay - d,
    monthKey: y + "-" + String(m).padStart(2, "0"), prevMonthKey: pm.y + "-" + String(pm.m).padStart(2, "0"),
  };
}
function todayFirstName(name) { const f = String(name || "").trim().split(" ")[0]; return f || null; }
function todayTime(v) { const n = Number(v); if (Number.isFinite(n) && n > 0) return n; const t = Date.parse(v); return Number.isFinite(t) ? t : 0; }
// Runs one source with its own deadline; a throw or a timeout becomes { ok:false } for that section only.
function todaySafe(fn, ms) {
  let timer = null;
  const deadline = new Promise((res) => { timer = setTimeout(() => res({ ok: false, error: "timeout" }), ms); });
  return Promise.race([Promise.resolve().then(fn), deadline]).then(
    (v) => { clearTimeout(timer); return v && typeof v === "object" ? v : { ok: false, error: "error" }; },
    () => { clearTimeout(timer); return { ok: false, error: "error" }; }
  );
}

// Pure: inquiry rows -> number cards, stage strip, sources this month and the inquiry rows of "Needs you today"
// (ranks 1, 2, 4, 5, 6 of the UX rule; one inquiry in one row only, at its highest rank). "Waiting on you" counts
// exactly what the Inbox badge counts (handleAdminInboxNeedsAction): a waiting status, or a comparison stuck at
// "needs MLS PDFs" / "report ready". VOW registrations are sign-ups, not inquiries: never counted as new.
function todayInquiryView(rows, inbound, z, now) {
  const DAY = 86400000;
  const starts = { "7d": now - 7 * DAY, "30d": now - 30 * DAY, year: z.yearStart };
  const cards = { newCount: { "7d": 0, "30d": 0, year: 0 }, notReplied: { "7d": 0, "30d": 0, year: 0 }, waiting: { count: 0, oldestAt: null } };
  const stages = { new: 0, replied: 0, meeting: 0, waiting: 0, closedYear: 0 };
  const src = {};
  const g = { fresh: [], replied: [], ready: [], mls: [], other: [] };
  for (const r of rows || []) {
    const at = todayTime(r.created_at);
    const status = r.status || "new";
    const counted = r.category !== "vow_registration";
    if (counted) {
      for (const p of Object.keys(starts)) if (at >= starts[p]) { cards.newCount[p] += 1; if (status === "new") cards.notReplied[p] += 1; }
      if (at >= z.monthStart) { const c = r.category || "other"; src[c] = (src[c] || 0) + 1; }
    }
    if (status === "closed") { if (at >= z.yearStart) stages.closedYear += 1; continue; }
    if (status === "archived") continue;
    if (TODAY_STAGE_OF[status]) stages[TODAY_STAGE_OF[status]] += 1;
    let stage = null, homes = 0;
    if (r.category === "home_valuation_compare") {
      const d = cmpInquiryDetails(r) || {};
      stage = d.stage || null;
      homes = Array.isArray(d.homes) ? d.homes.length : 0;
    }
    const waiting = inquiryStatusNeedsAction(status) || stage === "awaiting_mls" || stage === "ready";
    if (waiting) { cards.waiting.count += 1; if (!cards.waiting.oldestAt || at < cards.waiting.oldestAt) cards.waiting.oldestAt = at; }
    const item = { id: r.id, name: r.name || r.email || null, email: String(r.email || "").trim().toLowerCase(), category: r.category || null, status, at, homes };
    if (status === "new") g.fresh.push(item);
    else if (status === "client_replied") g.replied.push(item);
    else if (status === "report_ready" || stage === "ready") g.ready.push(item);
    else if (status === "awaiting_mls" || stage === "awaiting_mls") g.mls.push(item);
    else if (waiting) g.other.push(item);
  }
  const needs = [];
  const refIds = [];
  if (g.fresh.length) {
    const cats = {};
    g.fresh.forEach((i) => { const c = i.category || "other"; cats[c] = (cats[c] || 0) + 1; });
    const list = Object.keys(cats).sort((a, b) => cats[b] - cats[a] || a.localeCompare(b));
    needs.push({ kind: "new", rank: 1, tone: "red", n: g.fresh.length, oldestAt: Math.min(...g.fresh.map((i) => i.at)), categories: list.slice(0, 3), moreCategories: Math.max(0, list.length - 3) });
  }
  const byClient = new Map();
  for (const i of g.replied) {
    const key = i.email || "id:" + i.id;
    const item = Object.assign({}, i, { replyAt: (i.email && inbound && inbound[i.email]) || null });
    const cur = byClient.get(key);
    if (!cur || (item.replyAt || item.at) > (cur.replyAt || cur.at)) byClient.set(key, item);
  }
  const clients = Array.from(byClient.values()).sort((a, b) => (a.replyAt || a.at) - (b.replyAt || b.at));
  if (clients.length > TODAY_REPLIED_MAX_ROWS) {
    const latest = clients[clients.length - 1];
    needs.push({ kind: "replied_group", rank: 2, tone: "red", n: clients.length, name: latest.name, replyAt: latest.replyAt || latest.at });
  } else {
    clients.forEach((c) => { needs.push({ kind: "replied", rank: 2, tone: "red", inquiryId: c.id, name: c.name, category: c.category, replyAt: c.replyAt }); refIds.push(c.id); });
  }
  g.ready.sort((a, b) => a.at - b.at).forEach((i) => { needs.push({ kind: "report", rank: 4, tone: "amber", inquiryId: i.id, name: i.name, homes: i.homes, at: i.at }); refIds.push(i.id); });
  g.mls.sort((a, b) => a.at - b.at).forEach((i) => { needs.push({ kind: "mls", rank: 5, tone: "amber", inquiryId: i.id, name: i.name, homes: i.homes, at: i.at }); refIds.push(i.id); });
  if (g.other.length) {
    const labels = [];
    g.other.forEach((i) => { const meta = INQUIRY_STATUS_META[i.status]; const l = meta ? meta.label : i.status; if (labels.indexOf(l) === -1) labels.push(l); });
    needs.push({ kind: "other", rank: 6, tone: "grey", n: g.other.length, statuses: labels });
  }
  const sources = Object.keys(src).map((c) => ({ category: c, n: src[c] })).sort((a, b) => b.n - a.n || a.category.localeCompare(b.category));
  return { cards, stages, sources, needs, refIds };
}

// Rank 7: HAIPA drafts (grouped when 2 or more) before the Video Studio script; oldest first inside each.
function todayWorkRows(haipa, video) {
  const out = [];
  if (haipa && haipa.ok && haipa.drafts && haipa.drafts.length) {
    const d = haipa.drafts[0];
    out.push({ kind: "haipa", rank: 7, tone: "grey", n: haipa.drafts.length, subject: d.subject || null, at: d.at });
  }
  if (video && video.ok && video.scripts && video.scripts.length) {
    const s = video.scripts[0];
    out.push({ kind: "video", rank: 7, tone: "grey", n: video.scripts.length, title: s.title || null, at: s.at });
  }
  return out;
}
// Stable sort by rank; within a rank the order each builder produced (its tie-break). "sort" lets the page slot in
// the NRG Agent row (rank 7, after HAIPA and Video Studio) without re-ranking.
function todayRankNeeds(rows) {
  return rows.map((r, i) => [r, i]).sort((a, b) => (a[0].rank - b[0].rank) || (a[1] - b[1])).map((p, i) => Object.assign({}, p[0], { sort: p[0].rank * 1000 + i }));
}

async function todayLoadInquiries(env, z, now) {
  if (!env.OIH_DB) return { ok: false, error: "not_configured" };
  let rows = null;
  for (const useFolder of [true, false]) {
    try {
      if (useFolder) await ensureInquiryFolderColumn(env);
      const sql = "SELECT id, category, name, email, status, created_at, CASE WHEN category = 'home_valuation_compare' THEN details_json END AS details_json FROM inquiries WHERE (status NOT IN ('closed', 'archived') OR created_at >= ?)" + (useFolder ? " AND " + INQUIRY_NOT_TEST_SQL : "") + " ORDER BY created_at DESC LIMIT 1500";
      rows = (await env.OIH_DB.prepare(sql).bind(z.yearStart).all()).results || [];
      break;
    } catch (err) { rows = null; }
  }
  if (!rows) return { ok: false, error: "error" };
  const emails = Array.from(new Set(rows.filter((r) => r.status === "client_replied" && r.email).map((r) => String(r.email).trim().toLowerCase()))).slice(0, 50);
  const inbound = {};
  if (emails.length) {
    try {
      const q = await env.OIH_DB.prepare("SELECT lower(counterpart_email) AS e, MAX(received_at) AS t FROM mailbox_messages WHERE direction = 'inbound' AND lower(counterpart_email) IN (" + emails.map(() => "?").join(", ") + ") GROUP BY lower(counterpart_email)").bind(...emails).all();
      for (const x of q.results || []) inbound[x.e] = todayTime(x.t) || null;
    } catch (err) { /* reply ages are optional */ }
  }
  const view = todayInquiryView(rows, inbound, z, now);
  // Full rows for the rows' buttons, so Reply / Review report / Add PDFs open the same sheet the Inbox opens.
  const inquiries = {};
  const ids = view.refIds.slice(0, 20);
  if (ids.length) {
    try {
      const q = await env.OIH_DB.prepare("SELECT * FROM inquiries WHERE id IN (" + ids.map(() => "?").join(", ") + ")").bind(...ids).all();
      for (const x of q.results || []) inquiries[x.id] = x;
    } catch (err) { /* buttons fall back to the Inbox */ }
  }
  return { ok: true, cards: view.cards, stages: view.stages, sources: view.sources, needs: view.needs, inquiries };
}
async function todayLoadHaipa(env) {
  if (!env.OIH_DB) return { ok: false, error: "not_configured" };
  await ensureHaipaDraftsTable(env);
  const r = await env.OIH_DB.prepare("SELECT id, type, subject, created_at FROM haipa_drafts WHERE status = 'pending' ORDER BY created_at ASC LIMIT 50").all();
  return { ok: true, drafts: (r.results || []).map((x) => ({ id: x.id, type: x.type, subject: x.subject || null, at: todayTime(x.created_at) })) };
}
async function todayLoadVideo(env) {
  if (!env.OIH_DB) return { ok: false, error: "not_configured" };
  const waiting = Object.keys(VS_STATUS_META).filter((k) => VS_STATUS_META[k].waiting);
  const r = await env.OIH_DB.prepare("SELECT id, title, status, created_at, updated_at FROM naiges_videos WHERE status IN (" + waiting.map(() => "?").join(", ") + ") ORDER BY updated_at ASC LIMIT 50").bind(...waiting).all();
  const list = (r.results || []).map((x) => ({ id: x.id, title: x.title || null, status: x.status, at: todayTime(x.updated_at) || todayTime(x.created_at) }));
  return { ok: true, waiting: list.length, scripts: list.filter((v) => v.status === "script_review") };
}
async function todayLoadSchedule(env, z) {
  if (!env.CALENDLY_TOKEN) return { ok: false, error: "not_configured" };
  const events = await fetchCalendlyEvents(env, { minTime: new Date(z.dayStart).toISOString(), maxTime: new Date(z.dayEnd).toISOString() });
  return { ok: true, events: (events || []).map((e) => ({ start: todayTime(e.startTime), name: e.name || "", client: e.inviteeName || "" })).filter((e) => e.start).sort((a, b) => a.start - b.start) };
}
async function todayLoadListings(env, now) {
  const DAY = 86400000;
  const out = await Promise.all(MY_LISTINGS.map(async (m) => {
    let live = null;
    try { live = await fetchMyListingLive(env, m.mlsId); } catch (err) { live = null; }
    const f = listingFacts(m, live);
    if (!f.isActive) return null;
    let days = live && live.daysOnMarket != null && Number.isFinite(Number(live.daysOnMarket)) ? Number(live.daysOnMarket) : null;
    if (days == null && live && live.listDate) { const t = Date.parse(live.listDate); if (Number.isFinite(t)) days = Math.max(0, Math.floor((now - t) / DAY)); }
    const comingSoon = (String(f.status || "") + " " + String(f.statusText || "")).toLowerCase().indexOf("coming") !== -1;
    return { address: m.address, area: m.neighbourhood || m.city || "", listingId: m.listingId || f.id || null, days: comingSoon ? null : days, comingSoon, down: !live };
  }));
  const items = out.filter(Boolean);
  return {
    ok: true, items: items.map((i) => ({ address: i.address, area: i.area, listingId: i.listingId, days: i.days, comingSoon: i.comingSoon })),
    feedDown: !env.SIMPLYRETS_API_KEY || items.some((i) => i.down), activeCount: items.length,
    over30: items.filter((i) => i.days != null && i.days >= 30).length, daysKnown: items.every((i) => i.comingSoon || i.days != null),
  };
}
async function todayLoadBlog(request, env, z) {
  const res = await handleAdminBlogPosts(request, env);
  if (!res.ok) return { ok: false, error: res.status === 409 ? "not_connected" : "error" };
  const d = await res.json();
  return { ok: true, n: (d.posts || []).filter((p) => p.status === "publish" && todayTime(p.date) >= z.weekStart).length, goal: null };
}
// The Market Update due now is last month's OREB figures: published once a record for that month (or later) is saved.
async function todayLoadMarketUpdate(env, z) {
  const cur = await loadMarketUpdate(env);
  if (cur && !cur.isDefault && String(cur.month || "") >= z.prevMonthKey) return { ok: true, state: "published", month: cur.month };
  return { ok: true, state: "none", month: z.prevMonthKey };
}
async function todayLoadAds(env) {
  const google = !!(env.GOOGLE_ADS_DEVELOPER_TOKEN && env.GOOGLE_ADS_CLIENT_ID && env.GOOGLE_ADS_REFRESH_TOKEN);
  const meta = !!metaConfigured(env);
  if (!google && !meta) return { ok: false, error: "not_configured" };
  let spend = 0, leads = 0;
  if (google) {
    const rows = await googleAdsQuery(env, "SELECT metrics.cost_micros, metrics.conversions FROM customer WHERE segments.date DURING LAST_7_DAYS");
    for (const r of rows || []) { spend += Number((r.metrics && r.metrics.costMicros) || 0) / 1e6; leads += Number((r.metrics && r.metrics.conversions) || 0); }
  }
  if (meta) {
    const ins = await metaGraph(env, "GET", env.META_AD_ACCOUNT_ID + "/insights", { fields: "spend,actions", date_preset: "last_7d" });
    const t = (ins && ins.data && ins.data[0]) || {};
    spend += Number(t.spend || 0);
    for (const a of t.actions || []) if (a.action_type === "lead") leads += Number(a.value || 0);
  }
  return { ok: true, spend: Math.round(spend), leads: Math.round(leads) };
}
async function todayLoadTouch(env, ctx, z) {
  if (!env.FUB_API_KEY) return { ok: false, error: "not_configured" };
  const d = await fubUpcomingOccasions(env, { withinDays: 31, ctx });
  const occ = (d && d.occasions) || [];
  return {
    ok: true, next7: occ.filter((o) => o.daysUntil <= 7).length,
    birthdaysWeek: occ.filter((o) => o.kind === "birthday" && o.daysUntil <= 6).length,
    anniversariesMonth: occ.filter((o) => o.kind === "anniversary" && o.daysUntil <= z.daysLeftInMonth).length,
  };
}

// GET /api/admin/today[?fresh=1]
async function handleAdminToday(request, env, ctx, opts) {
  const admin = await getAdminSessionUser(request, env);
  if (!admin) return jsonResponse({ error: "unauthorized" }, 401);
  const o = opts || {};
  const now = o.now || Date.now();
  const head = { firstName: todayFirstName(admin.name) };
  if (new URL(request.url).searchParams.get("fresh") !== "1") {
    const raw = await appStateGet(env, TODAY_CACHE_KEY);
    if (raw) {
      try { const hit = JSON.parse(raw); if (hit && hit.v === 1) return jsonResponse(Object.assign(hit, { cached: true, admin: head })); } catch (err) { /* rebuild below */ }
    }
  }
  const ms = o.timeoutMs || TODAY_SOURCE_TIMEOUT_MS;
  const z = todayZone(now);
  const [inq, haipa, video, schedule, listings, blog, mu, ads, touch] = await Promise.all([
    todaySafe(() => todayLoadInquiries(env, z, now), ms),
    todaySafe(() => todayLoadHaipa(env), ms),
    todaySafe(() => todayLoadVideo(env), ms),
    todaySafe(() => todayLoadSchedule(env, z), ms),
    todaySafe(() => todayLoadListings(env, now), ms),
    todaySafe(() => todayLoadBlog(request, env, z), ms),
    todaySafe(() => todayLoadMarketUpdate(env, z), ms),
    todaySafe(() => todayLoadAds(env), ms),
    todaySafe(() => todayLoadTouch(env, ctx, z), ms),
  ]);
  const body = {
    v: 1, ok: true, at: now,
    inquiries: inq.ok ? { ok: true, cards: inq.cards, stages: inq.stages, sources: inq.sources } : { ok: false, error: inq.error },
    needs: { ok: !!inq.ok, partial: !inq.ok || !haipa.ok || !video.ok, rows: todayRankNeeds((inq.ok ? inq.needs : []).concat(todayWorkRows(haipa, video))), inquiries: inq.ok ? inq.inquiries : {} },
    schedule, listings, touch,
    marketing: { blog, marketUpdate: mu, video: video.ok ? { ok: true, waiting: video.waiting } : { ok: false, error: video.error }, ads },
  };
  await appStateSet(env, TODAY_CACHE_KEY, JSON.stringify(body), { expirationTtl: TODAY_CACHE_TTL_S });
  return jsonResponse(Object.assign({}, body, { cached: false, admin: head }));
}

// Page script of the Today panel, injected into ADMIN_DASHBOARD_JS (inside its IIFE) below phase K's script. It uses
// activatePanel and openInquiryDetail from the dashboard and reads phase K's #nrgk-nav-badge; nothing else.
// Template-literal rules: no backslashes, backticks or dollar-brace in here.
const TODAY_ADMIN_JS = `
  // ---- Today (OIH admin redesign phase B) ----
  // Every string on the page, word for word from OIH/Admin-Redesign/copy/2026-11-29-microcopy.md (keys match).
  // The t.needs.nrg.* keys: microcopy file section "NRG Agent row (2026-11-30)", signed off by Content.
  var TD_T = {
    't.greet.morning': 'Good morning, {firstName}',
    't.greet.afternoon': 'Good afternoon, {firstName}',
    't.greet.evening': 'Good evening, {firstName}',
    't.greet.noname': 'Good morning',
    't.need.one': '1 thing needs you',
    't.need.other': '{n} things need you',
    't.need.zero': 'Nothing needs you right now',
    't.period.label': 'Period for the numbers',
    't.period.7d': '7 days',
    't.period.30d': '30 days',
    't.period.year': 'This year',
    't.sample': 'SAMPLE DATA',
    't.loading': 'Loading your day…',
    't.error': 'Today couldn’t load. Check your connection and try again.',
    't.retry': 'Try again',
    't.section_error': 'This part couldn’t load.',
    't.updated': 'Updated {time}',
    't.card.new.title': 'New inquiries · {period}',
    't.card.new.sub.other': '{n} not replied yet',
    't.card.new.sub.zero': 'All replied',
    't.card.new.sr': 'New inquiries in the last {period}: {n}. {m} not replied yet.',
    't.card.wait.title': 'Waiting on you',
    't.card.wait.sub': 'Oldest {age}',
    't.card.wait.sub.zero': 'All clear',
    't.card.occ.title': 'Birthdays & anniversaries',
    't.card.occ.sub': 'Next 7 days',
    't.card.occ.sub.zero': 'None in the next 7 days',
    't.card.listings.title': 'Active listings',
    't.card.listings.sub': '{n} on market 30+ days',
    't.card.listings.sub.zero': 'All under 30 days',
    't.needs.title': 'Needs you today',
    't.needs.link': 'All inquiries',
    't.tone.red': 'Urgent',
    't.tone.amber': 'Today',
    't.tone.grey': 'When you can',
    't.needs.new.title.one': '1 new inquiry not replied yet',
    't.needs.new.title.other': '{n} new inquiries not replied yet',
    't.needs.new.sub': 'Oldest {age} · {categories}',
    't.needs.new.cats_more': '+{k} more',
    't.needs.new.btn': 'Open Inbox',
    't.needs.replied.title': '{name} replied to your email',
    't.needs.replied.title.other': '{n} clients replied to your emails',
    't.needs.replied.sub': '{category} · {age} ago',
    't.needs.replied.sub.other': 'Latest: {name} · {age} ago',
    't.needs.replied.btn': 'Reply',
    't.needs.replied.btn.other': 'Open Inbox',
    't.needs.report.title.compare': 'Comparison report ready to send',
    't.needs.report.sub.compare': '{name} · {n} homes',
    't.needs.report.btn': 'Review report',
    't.needs.mlspdf.title': 'Comparison needs MLS® PDFs',
    't.needs.mlspdf.sub': '{name} · {n} homes · waiting {age}',
    't.needs.mlspdf.btn': 'Add PDFs',
    't.needs.haipa.title.one': 'HAIPA draft waiting for you',
    't.needs.haipa.title.other': '{n} HAIPA drafts waiting for you',
    't.needs.haipa.sub': '{subject} · drafted {age} ago',
    't.needs.haipa.btn': 'Review',
    't.needs.video.title': 'Video Studio script waiting for approval',
    't.needs.video.sub': '{videoTitle} · HAIPA drafted it',
    't.needs.video.btn': 'Review',
    't.needs.other.title': '{n} more inquiries waiting on you',
    't.needs.other.sub': '{statuses}',
    't.needs.other.btn': 'Open Inbox',
    't.needs.nrg.title.one': '1 new NRG Agent document',
    't.needs.nrg.title.other': '{n} new NRG Agent documents',
    't.needs.nrg.title.plus': '{n}+ new NRG Agent documents',
    't.needs.nrg.sub': 'New since you last opened the NRG Agent tab',
    't.needs.nrg.btn': 'Open NRG Agent',
    't.needs.more': 'Show {n} more',
    't.needs.empty.title': 'You’re all caught up.',
    't.needs.empty.sub': 'New inquiries and client replies will show up here.',
    't.sched.title': 'Today’s schedule',
    't.sched.link': 'Calendar',
    't.sched.row': '{eventType} · {client}',
    't.sched.source': 'From your Calendly bookings.',
    't.sched.empty.title': 'Nothing booked today.',
    't.sched.empty.sub': 'Bookings from your Calendly page show up here.',
    't.sched.error': 'Calendly couldn’t be reached. Your calendar is unchanged.',
    't.stage.title': 'Inquiries by stage',
    't.stage.link': 'Open Inbox',
    't.stage.new': 'New',
    't.stage.replied': 'Replied',
    't.stage.meeting': 'Meeting booked',
    't.stage.waiting': 'Waiting on client',
    't.stage.closed': 'Closed this year',
    't.stage.caption': 'Conditional and Firm aren’t tracked here yet.',
    't.stage.sr': '{n} inquiries {stage}',
    't.stage.empty': 'No inquiries yet. New ones land in your Inbox.',
    't.listings.title': 'My listings',
    't.listings.link': 'Sold Listings',
    't.listings.mls': 'MLS® {listingId}',
    't.listings.dom.one': '1 day',
    't.listings.dom.other': '{n} days',
    't.listings.review': '{n} days · price review',
    't.listings.coming': 'Coming soon',
    't.listings.empty.title': 'No active listings right now.',
    't.listings.empty.sub': 'Your listings on the site show up here.',
    't.listings.feed_down': 'Days on market are unavailable right now.',
    't.sources.title': 'Where leads came from',
    't.sources.period': 'This month',
    't.sources.cat.home_evaluation': 'Home Evaluation',
    't.sources.cat.home_valuation_compare': 'Home Comparison',
    't.sources.cat.live_chat': 'Live chat',
    't.sources.cat.listing_inquiry': 'Listing inquiries',
    't.sources.cat.listing_alert': 'Listing alerts',
    't.sources.cat.pre_approval_estimate': 'Pre-approval estimate',
    't.sources.cat.contact': 'Contact form',
    't.sources.cat.hai_report': 'HAI report requests',
    't.sources.cat.ideal_buyer_program': 'Ideal Buyer Program',
    't.sources.cat.ottawa_guide': 'Ottawa Guide',
    't.sources.cat.guide_download': 'Guide downloads',
    't.sources.cat.saved_homes': 'Saved homes',
    't.sources.top': 'Most inquiries came from {category} this month.',
    't.sources.empty': 'No new inquiries this month yet.',
    't.mkt.title': 'Marketing this week',
    't.mkt.link': 'Analytics',
    't.mkt.blog': 'Blog posts',
    't.mkt.blog_val': '{n} of {goal}',
    't.mkt.blog_val_nogoal': '{n} published',
    't.mkt.mu': '{Month} Market Update',
    't.mkt.mu.published': 'Published',
    't.mkt.mu.none': 'Not started',
    't.mkt.video': 'Video Studio',
    't.mkt.video_val': '{n} waiting',
    't.mkt.video_val_zero': 'Nothing waiting',
    't.mkt.ads': 'Ads · Google + Meta',
    't.mkt.ads_sub': 'Last 7 days',
    't.mkt.ads_val': '{spend} · {n} leads',
    't.mkt.ads_val_one': '{spend} · 1 lead',
    't.mkt.ads_off': 'No ads running',
    't.mkt.ads_err': 'Not available',
    't.touch.title': 'Stay in touch',
    't.touch.link': 'Occasions',
    't.touch.bday': 'Birthdays this week',
    't.touch.anniv': 'Home anniversaries this month',
    't.touch.past': 'Past clients not contacted in 90 days',
    't.touch.past_val': 'Later',
    't.touch.past_sub': 'Needs Follow Up Boss last-contact dates',
    't.touch.btn': 'Draft check-ins with HAIPA',
    't.touch.empty': 'No birthdays or home anniversaries coming up.',
    'age.now': 'just now',
    'age.min': '{n} min',
    'age.h': '{n} h',
    'age.day': '1 day',
    'age.days': '{n} days',
    'age.weeks': '{n} weeks'
  };
  var TD_TZ = 'America/Toronto';
  var TD_CAP_PHONE = 5, TD_CAP_DESK = 6, TD_STALE_MS = 60000;
  var TD_ALERT = '<svg class="td-ic" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 4.6v4.1" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="8" cy="11.2" r="1" fill="currentColor"/></svg>';
  var tdState = { data: null, loadedAt: 0, loading: false, failed: false, period: '7d', expanded: false, watching: false };

  function tdT(key, vars) {
    var s = TD_T[key];
    if (s == null) return '';
    if (vars) Object.keys(vars).forEach(function (k) { s = s.split('{' + k + '}').join(String(vars[k] == null ? '' : vars[k])); });
    return s;
  }
  function tdEsc(s) { return String(s == null ? '' : s).split('&').join('&amp;').split('<').join('&lt;').split('>').join('&gt;').split('"').join('&quot;').split("'").join('&#39;'); }
  function tdParts(ms) {
    var o = {};
    try { new Intl.DateTimeFormat('en-US', { timeZone: TD_TZ, hour: 'numeric', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(ms)).forEach(function (p) { o[p.type] = p.value; }); } catch (e) {}
    return o;
  }
  function tdHour(ms) { var h = parseInt(tdParts(ms).hour, 10); return isFinite(h) ? h % 24 : new Date(ms).getHours(); }
  // 12-hour clock without am/pm, as in the approved preview: 10:00, 1:30.
  function tdClock(ms) {
    var p = tdParts(ms), h = parseInt(p.hour, 10);
    if (!isFinite(h)) return '';
    h = h % 12; if (h === 0) h = 12;
    return h + ':' + (p.minute || '00');
  }
  function tdLongDate(ms) { try { return new Date(ms).toLocaleDateString('en-US', { timeZone: TD_TZ, weekday: 'long', month: 'long', day: 'numeric' }); } catch (e) { return new Date(ms).toDateString(); } }
  function tdMonthName(key) {
    var p = String(key || '').split('-'), y = parseInt(p[0], 10), m = parseInt(p[1], 10);
    if (!isFinite(y) || !isFinite(m)) return '';
    try { return new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString('en-US', { month: 'long', timeZone: 'UTC' }); } catch (e) { return ''; }
  }
  function tdAge(ms, now) {
    var min = Math.floor(Math.max(0, (now || Date.now()) - (ms || 0)) / 60000);
    if (min < 1) return tdT('age.now');
    if (min < 60) return tdT('age.min', { n: min });
    var h = Math.floor(min / 60);
    if (h < 24) return tdT('age.h', { n: h });
    var days = Math.floor(h / 24);
    if (days === 1) return tdT('age.day');
    if (days < 14) return tdT('age.days', { n: days });
    return tdT('age.weeks', { n: Math.floor(days / 7) });
  }
  function tdPeriodWord(p) { return p === 'year' ? tdT('t.period.year').toLowerCase() : tdT('t.period.' + p); }
  function tdCat(c) { return TD_T['t.sources.cat.' + c] || String(c || '').split('_').join(' '); }
  function tdMoney(n) { return '$' + Math.round(n || 0).toLocaleString('en-CA'); }
  function tdIsPhone() { try { return window.matchMedia('(max-width: 860px)').matches; } catch (e) { return false; } }
  function tdIsActive() { var p = document.querySelector('.admin-panel[data-panel-content="today"]'); return !!(p && p.classList.contains('active')); }

  // The NRG Agent row reuses the number phase K's badge already shows (one cached badge call serves both);
  // Today never calls NRG Agent itself.
  function tdNrgBadge() {
    var el = document.getElementById('nrgk-nav-badge');
    if (!el) return null;
    var t = String(el.textContent || '').trim();
    var n = parseInt(t, 10);
    return { n: isFinite(n) && n > 0 ? n : 0, plus: t.length > 0 && t.charAt(t.length - 1) === '+' };
  }
  function tdNeedsRows(d, nrg) {
    var rows = ((d && d.needs && d.needs.rows) || []).slice();
    if (nrg && nrg.n > 0) rows.push({ kind: 'nrg', rank: 7, tone: 'grey', n: nrg.n, plus: !!nrg.plus, sort: 7 * 1000 + 900 });
    rows.sort(function (a, b) { return (a.sort != null ? a.sort : a.rank * 1000) - (b.sort != null ? b.sort : b.rank * 1000); });
    return rows;
  }
  // Title, sub-line, button and action of one Needs-you row.
  function tdNeedText(r, now) {
    var k = r.kind;
    if (k === 'new') {
      var cats = (r.categories || []).map(tdCat).join(', ');
      if (r.moreCategories) cats += ', ' + tdT('t.needs.new.cats_more', { k: r.moreCategories });
      return { title: r.n === 1 ? tdT('t.needs.new.title.one') : tdT('t.needs.new.title.other', { n: r.n }), sub: tdT('t.needs.new.sub', { age: tdAge(r.oldestAt, now), categories: cats }), btn: tdT('t.needs.new.btn'), act: 'inbox' };
    }
    if (k === 'replied') return { title: tdT('t.needs.replied.title', { name: r.name || '' }), sub: r.replyAt ? tdT('t.needs.replied.sub', { category: tdCat(r.category), age: tdAge(r.replyAt, now) }) : tdCat(r.category), btn: tdT('t.needs.replied.btn'), act: 'inq:' + r.inquiryId };
    if (k === 'replied_group') return { title: tdT('t.needs.replied.title.other', { n: r.n }), sub: tdT('t.needs.replied.sub.other', { name: r.name || '', age: tdAge(r.replyAt, now) }), btn: tdT('t.needs.replied.btn.other'), act: 'inbox' };
    if (k === 'report') return { title: tdT('t.needs.report.title.compare'), sub: tdT('t.needs.report.sub.compare', { name: r.name || '', n: r.homes || 2 }), btn: tdT('t.needs.report.btn'), act: 'inq:' + r.inquiryId };
    if (k === 'mls') return { title: tdT('t.needs.mlspdf.title'), sub: tdT('t.needs.mlspdf.sub', { name: r.name || '', n: r.homes || 2, age: tdAge(r.at, now) }), btn: tdT('t.needs.mlspdf.btn'), act: 'inq:' + r.inquiryId };
    if (k === 'other') return { title: tdT('t.needs.other.title', { n: r.n }), sub: tdT('t.needs.other.sub', { statuses: (r.statuses || []).join(', ') }), btn: tdT('t.needs.other.btn'), act: 'inbox' };
    if (k === 'haipa') return { title: r.n === 1 ? tdT('t.needs.haipa.title.one') : tdT('t.needs.haipa.title.other', { n: r.n }), sub: r.subject ? tdT('t.needs.haipa.sub', { subject: r.subject, age: tdAge(r.at, now) }) : '', btn: tdT('t.needs.haipa.btn'), act: 'haipa' };
    if (k === 'video') return { title: tdT('t.needs.video.title'), sub: r.title ? tdT('t.needs.video.sub', { videoTitle: r.title }) : '', btn: tdT('t.needs.video.btn'), act: 'video' };
    if (k === 'nrg') return { title: r.plus ? tdT('t.needs.nrg.title.plus', { n: r.n }) : (r.n === 1 ? tdT('t.needs.nrg.title.one') : tdT('t.needs.nrg.title.other', { n: r.n })), sub: tdT('t.needs.nrg.sub'), btn: tdT('t.needs.nrg.btn'), act: 'nrg' };
    return null;
  }

  function tdLink(text, act) { return '<button type="button" class="td-link" data-td-act="' + act + '">' + tdEsc(text) + '</button>'; }
  function tdCard(cls, title, right, body) { return '<section class="td-card ' + cls + '"><div class="td-ch"><h2>' + tdEsc(title) + '</h2>' + (right || '') + '</div>' + body + '</section>'; }
  function tdEmpty(title, sub) { return '<div class="td-empty"><b>' + tdEsc(title) + '</b>' + (sub ? '<span>' + tdEsc(sub) + '</span>' : '') + '</div>'; }
  function tdSectionErr() { return '<p class="td-err">' + tdEsc(tdT('t.section_error')) + ' ' + tdLink(tdT('t.retry'), 'retry') + '</p>'; }

  function tdHeadHtml(d, rows, now) {
    var first = d.admin && d.admin.firstName, h = tdHour(now);
    var greet = !first ? tdT('t.greet.noname') : tdT(h >= 5 && h < 12 ? 't.greet.morning' : (h >= 12 && h < 17 ? 't.greet.afternoon' : 't.greet.evening'), { firstName: first });
    // When the inquiries could not be read, the count would be a guess: leave it out rather than say "Nothing needs you".
    var unknown = !rows.length && !!(d.needs && d.needs.ok === false);
    var need = rows.length === 0 ? tdT('t.need.zero') : (rows.length === 1 ? tdT('t.need.one') : tdT('t.need.other', { n: rows.length }));
    var period = ['7d', '30d', 'year'].map(function (p) { return '<button type="button" data-td-act="period:' + p + '" aria-pressed="' + (tdState.period === p ? 'true' : 'false') + '">' + tdEsc(tdT('t.period.' + p)) + '</button>'; }).join('');
    return '<div class="td-head"><div><h1 class="td-h1">' + tdEsc(greet) + '</h1><p class="td-date">' + tdEsc(tdLongDate(now)) + (unknown ? '' : ' · <strong>' + tdEsc(need) + '</strong>') + '</p></div>' +
      '<div class="td-head-r">' + (d.sample ? '<span class="td-sample">' + tdEsc(tdT('t.sample')) + '</span>' : '') +
      '<div class="td-period" role="group" aria-label="' + tdEsc(tdT('t.period.label')) + '">' + period + '</div></div></div>';
  }
  function tdKpi(label, value, sub, subCls, sr) {
    return '<div class="td-kpi" role="group"' + (sr ? ' aria-label="' + tdEsc(sr) + '"' : '') + '><span class="td-k">' + tdEsc(label) + '</span><b>' + tdEsc(value) + '</b>' + (sub ? '<span class="td-s' + (subCls ? ' ' + subCls : '') + '">' + sub + '</span>' : '') + '</div>';
  }
  // Only cards with data (PLAN 2.3): a source that failed or isn't connected drops its card.
  function tdCardsHtml(d, now) {
    var out = [], inq = d.inquiries || {}, p = tdState.period;
    if (inq.ok && inq.cards) {
      var n = (inq.cards.newCount || {})[p] || 0, m = (inq.cards.notReplied || {})[p] || 0, pw = tdPeriodWord(p);
      out.push(tdKpi(tdT('t.card.new.title', { period: pw }), String(n), m ? tdEsc(tdT('t.card.new.sub.other', { n: m })) : tdEsc(tdT('t.card.new.sub.zero')), m ? 'td-red' : '', tdT('t.card.new.sr', { period: pw, n: n, m: m })));
      var w = inq.cards.waiting || {};
      out.push(tdKpi(tdT('t.card.wait.title'), String(w.count || 0), w.count ? tdEsc(tdT('t.card.wait.sub', { age: tdAge(w.oldestAt, now) })) : tdEsc(tdT('t.card.wait.sub.zero')), ''));
    }
    var t = d.touch || {};
    if (t.ok) out.push(tdKpi(tdT('t.card.occ.title'), String(t.next7 || 0), tdEsc(t.next7 ? tdT('t.card.occ.sub') : tdT('t.card.occ.sub.zero')), ''));
    var l = d.listings || {};
    if (l.ok && l.activeCount) {
      var sub = l.over30 ? TD_ALERT + tdEsc(tdT('t.card.listings.sub', { n: l.over30 })) : (l.daysKnown && !l.feedDown ? tdEsc(tdT('t.card.listings.sub.zero')) : '');
      out.push(tdKpi(tdT('t.card.listings.title'), String(l.activeCount), sub, l.over30 ? 'td-warn' : ''));
    }
    if (!out.length) return '';
    return '<div class="td-kpis" style="--td-n:' + out.length + '">' + out.join('') + '</div>';
  }
  function tdNeedsHtml(d, rows, phone, now) {
    var needs = d.needs || {}, body = '';
    var cap = phone ? TD_CAP_PHONE : TD_CAP_DESK;
    var shown = tdState.expanded ? rows : rows.slice(0, cap);
    var TONE = { red: ['td-tone-r', 't.tone.red'], amber: ['td-tone-a', 't.tone.amber'], grey: ['td-tone-g', 't.tone.grey'] };
    shown.forEach(function (r) {
      var x = tdNeedText(r, now), tone = TONE[r.tone] || TONE.grey;
      if (!x) return;
      body += '<div class="td-need ' + tone[0] + '"><span class="td-lvl"><i aria-hidden="true"></i>' + tdEsc(tdT(tone[1])) + '</span>' +
        '<div class="td-t"><b>' + tdEsc(x.title) + '</b>' + (x.sub ? '<span>' + tdEsc(x.sub) + '</span>' : '') + '</div>' +
        '<button type="button" class="td-pill' + (r.tone === 'grey' ? ' td-ghost' : '') + '" data-td-act="' + tdEsc(x.act) + '">' + tdEsc(x.btn) + '</button></div>';
    });
    if (!rows.length && needs.ok !== false) body = tdEmpty(tdT('t.needs.empty.title'), tdT('t.needs.empty.sub'));
    if (rows.length > shown.length) body += '<button type="button" class="td-more" data-td-act="more">' + tdEsc(tdT('t.needs.more', { n: rows.length - shown.length })) + '</button>';
    if (needs.partial || needs.ok === false) body += tdSectionErr();
    return tdCard('td-needs', tdT('t.needs.title'), tdLink(tdT('t.needs.link'), 'inbox'), '<div class="td-needlist">' + body + '</div>');
  }
  function tdSchedHtml(d) {
    var s = d.schedule || {}, body;
    if (!s.ok) body = '<p class="td-err">' + tdEsc(tdT('t.sched.error')) + '</p>';
    else if (!(s.events || []).length) body = tdEmpty(tdT('t.sched.empty.title'), tdT('t.sched.empty.sub'));
    else {
      body = '<ol class="td-sched">' + s.events.map(function (e) {
        var title = e.client ? tdT('t.sched.row', { eventType: e.name, client: e.client }) : e.name;
        return '<li><time>' + tdEsc(tdClock(e.start)) + '</time><div class="td-t"><b>' + tdEsc(title) + '</b></div></li>';
      }).join('') + '</ol><p class="td-cap">' + tdEsc(tdT('t.sched.source')) + '</p>';
    }
    return tdCard('td-schedule', tdT('t.sched.title'), tdLink(tdT('t.sched.link'), 'calendar'), body);
  }
  function tdStagesHtml(d) {
    var inq = d.inquiries || {}, body;
    if (!inq.ok) body = tdSectionErr();
    else {
      var st = inq.stages || {};
      var tiles = [['new', 't.stage.new'], ['replied', 't.stage.replied'], ['meeting', 't.stage.meeting'], ['waiting', 't.stage.waiting'], ['closedYear', 't.stage.closed']];
      var total = tiles.reduce(function (a, t) { return a + (st[t[0]] || 0); }, 0);
      if (!total) body = '<p class="td-cap td-cap0">' + tdEsc(tdT('t.stage.empty')) + '</p>';
      else body = '<ul class="td-stages">' + tiles.map(function (t) {
        var n = st[t[0]] || 0, label = tdT(t[1]);
        return '<li aria-label="' + tdEsc(tdT('t.stage.sr', { n: n, stage: label.toLowerCase() })) + '"><b aria-hidden="true">' + n + '</b><span aria-hidden="true">' + tdEsc(label) + '</span></li>';
      }).join('') + '</ul><p class="td-cap">' + tdEsc(tdT('t.stage.caption')) + '</p>';
    }
    return tdCard('td-stage', tdT('t.stage.title'), tdLink(tdT('t.stage.link'), 'inbox'), body);
  }
  function tdListingsHtml(d) {
    var l = d.listings || {}, body;
    if (!l.ok) body = tdSectionErr();
    else if (!(l.items || []).length) body = tdEmpty(tdT('t.listings.empty.title'), tdT('t.listings.empty.sub'));
    else {
      body = (l.feedDown ? '<p class="td-cap td-cap0">' + tdEsc(tdT('t.listings.feed_down')) + '</p>' : '') + '<ul class="td-rows">' + l.items.map(function (i) {
        var right = '', cls = '';
        if (i.comingSoon) right = tdEsc(tdT('t.listings.coming'));
        else if (i.days != null && i.days >= 30) { right = TD_ALERT + tdEsc(tdT('t.listings.review', { n: i.days })); cls = ' td-warn'; }
        else if (i.days != null) { right = tdEsc(i.days === 1 ? tdT('t.listings.dom.one') : tdT('t.listings.dom.other', { n: i.days })); cls = ' td-ink'; }
        var addr = i.address + (i.area ? ', ' + i.area : '');
        return '<li><div class="td-t"><b>' + tdEsc(addr) + '</b>' + (i.listingId ? '<span class="td-mls">' + tdEsc(tdT('t.listings.mls', { listingId: i.listingId })) + '</span>' : '') + '</div>' + (right ? '<span class="td-v' + cls + '">' + right + '</span>' : '') + '</li>';
      }).join('') + '</ul>';
    }
    return tdCard('td-listings', tdT('t.listings.title'), tdLink(tdT('t.listings.link'), 'sold'), body);
  }
  function tdSourcesHtml(d) {
    var inq = d.inquiries || {}, body;
    if (!inq.ok) body = tdSectionErr();
    else {
      var src = inq.sources || [];
      if (!src.length) body = '<p class="td-cap td-cap0">' + tdEsc(tdT('t.sources.empty')) + '</p>';
      else {
        var max = src[0].n || 1;
        body = '<ul class="td-bars">' + src.map(function (s) {
          var pct = Math.max(4, Math.round((s.n / max) * 100));
          return '<li><span>' + tdEsc(tdCat(s.category)) + '</span><i aria-hidden="true"><span class="td-fill" style="width:' + pct + '%"></span></i><b>' + s.n + '</b></li>';
        }).join('') + '</ul><p class="td-top">' + tdEsc(tdT('t.sources.top', { category: tdCat(src[0].category) })) + '</p>';
      }
    }
    return tdCard('td-sources', tdT('t.sources.title'), '<span class="td-per">' + tdEsc(tdT('t.sources.period')) + '</span>', body);
  }
  function tdRow(label, value, opts) {
    var o = opts || {};
    return '<li' + (o.dim ? ' class="td-dim"' : '') + '><div class="td-t"><b>' + tdEsc(label) + '</b>' + (o.sub ? '<span>' + tdEsc(o.sub) + '</span>' : '') + '</div><span class="td-v' + (o.cls ? ' ' + o.cls : '') + '">' + value + '</span></li>';
  }
  function tdMktHtml(d) {
    var m = d.marketing || {}, err = tdEsc(tdT('t.mkt.ads_err')), rows = '';
    var b = m.blog || {};
    rows += tdRow(tdT('t.mkt.blog'), b.ok ? tdEsc(b.goal ? tdT('t.mkt.blog_val', { n: b.n || 0, goal: b.goal }) : tdT('t.mkt.blog_val_nogoal', { n: b.n || 0 })) : err, { cls: b.ok ? 'td-ink' : '' });
    var mu = m.marketUpdate || {};
    rows += tdRow(tdT('t.mkt.mu', { Month: tdMonthName(mu.month) }), mu.ok ? tdEsc(mu.state === 'published' ? tdT('t.mkt.mu.published') : tdT('t.mkt.mu.none')) : err, { cls: mu.ok ? 'td-ink' : '' });
    var v = m.video || {};
    rows += tdRow(tdT('t.mkt.video'), v.ok ? tdEsc(v.waiting ? tdT('t.mkt.video_val', { n: v.waiting }) : tdT('t.mkt.video_val_zero')) : err, { cls: v.ok ? 'td-ink' : '' });
    var a = m.ads || {}, av = err;
    if (a.ok) av = tdEsc(!a.spend && !a.leads ? tdT('t.mkt.ads_off') : (a.leads === 1 ? tdT('t.mkt.ads_val_one', { spend: tdMoney(a.spend) }) : tdT('t.mkt.ads_val', { spend: tdMoney(a.spend), n: a.leads || 0 })));
    rows += tdRow(tdT('t.mkt.ads'), av, { sub: tdT('t.mkt.ads_sub'), cls: a.ok ? 'td-ink' : '' });
    return tdCard('td-mkt', tdT('t.mkt.title'), tdLink(tdT('t.mkt.link'), 'analytics'), '<ul class="td-rows">' + rows + '</ul>');
  }
  function tdTouchHtml(d) {
    var t = d.touch || {}, body = '';
    if (!t.ok) body = tdSectionErr();
    else if (!t.birthdaysWeek && !t.anniversariesMonth) body = '<p class="td-cap td-cap0">' + tdEsc(tdT('t.touch.empty')) + '</p>';
    var rows = '';
    if (t.ok && (t.birthdaysWeek || t.anniversariesMonth)) {
      rows += tdRow(tdT('t.touch.bday'), String(t.birthdaysWeek || 0), { cls: 'td-ink' });
      rows += tdRow(tdT('t.touch.anniv'), String(t.anniversariesMonth || 0), { cls: 'td-ink' });
    }
    rows += tdRow(tdT('t.touch.past'), tdEsc(tdT('t.touch.past_val')), { sub: tdT('t.touch.past_sub'), dim: true });
    body += '<ul class="td-rows">' + rows + '</ul><button type="button" class="td-pill td-wide" data-td-act="touch">' + tdEsc(tdT('t.touch.btn')) + '</button>';
    return tdCard('td-touch', tdT('t.touch.title'), tdLink(tdT('t.touch.link'), 'occasions'), body);
  }
  // The whole page as one string, from the /api/admin/today answer (pure; the smoke test calls it with stubs).
  function tdPageHtml(d, opts) {
    var o = opts || {}, now = o.now || Date.now();
    var rows = tdNeedsRows(d, o.nrg);
    return '<div class="td">' + tdHeadHtml(d, rows, now) + tdCardsHtml(d, now) +
      '<div class="td-two">' + tdNeedsHtml(d, rows, !!o.phone, now) + tdSchedHtml(d) + '</div>' +
      tdStagesHtml(d) +
      '<div class="td-grid2">' + tdListingsHtml(d) + tdSourcesHtml(d) + '</div>' +
      '<div class="td-grid2">' + tdMktHtml(d) + tdTouchHtml(d) + '</div>' +
      (d.at ? '<p class="td-updated">' + tdEsc(tdT('t.updated', { time: tdClock(d.at) })) + '</p>' : '') + '</div>';
  }
  function tdRender() {
    var root = document.getElementById('td-root');
    if (!root) return;
    if (!tdState.data) {
      root.innerHTML = tdState.failed
        ? '<div class="td"><div class="td-fail"><p>' + tdEsc(tdT('t.error')) + '</p><button type="button" class="td-pill" data-td-act="retry">' + tdEsc(tdT('t.retry')) + '</button></div></div>'
        : '<div class="td"><div class="td-loading">' + tdEsc(tdT('t.loading')) + '</div></div>';
      return;
    }
    root.innerHTML = tdPageHtml(tdState.data, { now: Date.now(), nrg: tdNrgBadge(), phone: tdIsPhone() });
  }
  function tdLoad(fresh) {
    if (tdState.loading || !document.getElementById('td-root')) return null;
    tdState.loading = true;
    if (!tdState.data) tdRender();
    return fetch('/api/admin/today' + (fresh ? '?fresh=1' : ''))
      .then(function (r) { if (!r.ok) throw new Error('today ' + r.status); return r.json(); })
      .then(function (d) { if (!d || !d.ok) throw new Error('today'); tdState.data = d; tdState.loadedAt = Date.now(); tdState.failed = false; })
      .catch(function () { tdState.failed = true; })
      .then(function () { tdState.loading = false; tdRender(); });
  }
  // Re-render when phase K's badge number changes, so the NRG Agent row follows it.
  function tdWatchNrg() {
    if (tdState.watching || typeof MutationObserver === 'undefined') return;
    var el = document.getElementById('nrgk-nav-badge');
    if (!el) return;
    tdState.watching = true;
    new MutationObserver(function () { if (tdState.data && tdIsActive()) tdRender(); }).observe(el, { childList: true, characterData: true, subtree: true });
  }
  function todayOnOpen() {
    tdWatchNrg();
    if (!tdState.data || Date.now() - tdState.loadedAt > TD_STALE_MS) tdLoad(false);
    else tdRender();
  }
  function tdAct(a) {
    if (!a) return;
    if (a === 'retry') { tdLoad(true); return; }
    if (a === 'more') { tdState.expanded = true; tdRender(); return; }
    if (a.indexOf('period:') === 0) { tdState.period = a.slice(7); tdRender(); return; }
    if (a.indexOf('inq:') === 0) {
      var row = tdState.data && tdState.data.needs && tdState.data.needs.inquiries && tdState.data.needs.inquiries[a.slice(4)];
      if (row && typeof openInquiryDetail === 'function') { openInquiryDetail(row); return; }
      activatePanel('inbox');
      return;
    }
    var PANEL = { inbox: 'inbox', haipa: 'haipa', touch: 'haipa', video: 'videoStudio', nrg: 'nrgAgent', calendar: 'calendar', sold: 'soldListings', analytics: 'analytics', occasions: 'subscribers' };
    if (PANEL[a]) activatePanel(PANEL[a]);
  }
  (function tdInit() {
    var root = document.getElementById('td-root');
    if (!root) return;
    root.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('[data-td-act]') : null;
      if (b) tdAct(b.getAttribute('data-td-act'));
    });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible' && tdIsActive() && Date.now() - tdState.loadedAt > TD_STALE_MS) tdLoad(false);
    });
  })();
`;
'''

ADMIN_JS = "${TODAY_ADMIN_JS}\n"

ACTIVATE = "    if (name === 'today') todayOnOpen();\n"

NAV = '        <button class="admin-nav-item" type="button" data-panel="today">Today</button>\n'

PANEL = """      <div class="admin-panel" data-panel-content="today">
        <div id="td-root"></div>
      </div>
"""

CSS = """  .td { max-width:980px; margin:0 auto; display:flex; flex-direction:column; gap:20px; color:#1d1d1f; }
  .td-head { display:flex; align-items:flex-end; justify-content:space-between; gap:16px; flex-wrap:wrap; }
  .td-h1 { font-size:30px; font-weight:600; letter-spacing:-0.02em; margin:0; line-height:1.15; }
  .td-date { margin:4px 0 0 0; color:#6e6e73; font-size:15px; }
  .td-date strong { color:#1d1d1f; font-weight:600; }
  .td-head-r { display:flex; align-items:center; gap:10px; flex-wrap:wrap; }
  .td-sample { font-size:11.5px; font-weight:600; letter-spacing:0.04em; text-transform:uppercase; color:#8a6100; background:#fff3cd; border-radius:980px; padding:4px 10px; }
  .td-period { display:inline-flex; background:#ffffff; border:1px solid #ebebed; border-radius:980px; padding:3px; }
  .td-period button { border:none; background:none; border-radius:980px; padding:6px 14px; min-height:32px; font-family:inherit; font-size:13px; font-weight:500; color:#6e6e73; cursor:pointer; white-space:nowrap; }
  .td-period button[aria-pressed="true"] { background:#1d1d1f; color:#ffffff; }
  .td-kpis { display:grid; grid-template-columns:repeat(var(--td-n, 4), minmax(0, 1fr)); gap:10px; }
  .td-kpi { background:#ffffff; border:1px solid #ebebed; border-radius:14px; padding:14px 14px 12px; display:flex; flex-direction:column; gap:2px; min-width:0; }
  .td-kpi .td-k { font-size:12.5px; color:#6e6e73; font-weight:500; line-height:1.3; }
  .td-kpi b { font-size:22px; font-weight:600; letter-spacing:-0.02em; font-variant-numeric:tabular-nums; line-height:1.25; }
  .td-kpi .td-s { font-size:12px; color:#6e6e73; line-height:1.35; }
  .td-kpi .td-s.td-red { color:#b3261e; font-weight:600; }
  .td-kpi .td-s.td-warn, .td-v.td-warn { color:#8a6100; font-weight:600; }
  .td-ic { width:13px; height:13px; vertical-align:-2px; margin-right:4px; }
  .td-card { background:#ffffff; border:1px solid #ebebed; border-radius:14px; padding:18px 20px; min-width:0; }
  .td-ch { display:flex; align-items:center; justify-content:space-between; gap:10px; margin-bottom:8px; min-height:32px; }
  .td-ch h2 { font-size:17px; font-weight:600; margin:0; letter-spacing:-0.01em; color:#1d1d1f; }
  .td-per { font-size:13px; color:#6e6e73; white-space:nowrap; }
  .td-link { border:none; background:none; padding:6px 0; font-family:inherit; font-size:13px; color:#6e6e73; text-decoration:underline; text-underline-offset:3px; text-decoration-color:#d2d2d7; cursor:pointer; white-space:nowrap; }
  .td ul, .td ol { list-style:none; margin:0; padding:0; }
  .td-t { display:flex; flex-direction:column; min-width:0; }
  .td-t b { font-size:14.5px; font-weight:600; overflow-wrap:anywhere; }
  .td-t span { font-size:13px; color:#6e6e73; overflow-wrap:anywhere; }
  .td-two { display:grid; grid-template-columns:minmax(0, 1.6fr) minmax(0, 1fr); gap:16px; align-items:start; }
  .td-grid2 { display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:16px; }
  .td-need { display:grid; grid-template-columns:124px minmax(0, 1fr) auto; gap:4px 14px; align-items:center; padding:12px 0; border-top:1px solid #ebebed; }
  .td-need:first-child { border-top:none; padding-top:2px; }
  .td-lvl { display:flex; align-self:start; padding-top:3px; align-items:center; gap:6px; font-size:11.5px; font-weight:600; letter-spacing:0.04em; text-transform:uppercase; color:#6e6e73; white-space:nowrap; }
  .td-lvl i { width:8px; height:8px; border-radius:50%; background:#aeaeb2; flex:0 0 auto; }
  .td-tone-r .td-lvl { color:#b3261e; }
  .td-tone-r .td-lvl i { background:#b3261e; }
  .td-tone-a .td-lvl { color:#8a6100; }
  .td-tone-a .td-lvl i { background:#c9820a; }
  .td-pill { border:none; border-radius:980px; background:#1d1d1f; color:#ffffff; font-family:inherit; font-size:13px; font-weight:500; padding:9px 16px; cursor:pointer; white-space:nowrap; }
  .td-pill.td-ghost { background:#ffffff; color:#1d1d1f; border:1px solid #d2d2d7; }
  .td-pill.td-wide { margin-top:12px; width:100%; }
  .td-more { display:block; width:100%; margin-top:6px; min-height:40px; border:1px solid #d2d2d7; border-radius:980px; background:#ffffff; color:#1d1d1f; font-family:inherit; font-size:13px; font-weight:500; cursor:pointer; }
  .td-sched li { display:grid; grid-template-columns:44px minmax(0, 1fr); gap:10px; padding:10px 0; border-top:1px solid #ebebed; }
  .td-sched li:first-child { border-top:none; padding-top:2px; }
  .td-sched time { font-size:13.5px; font-weight:600; font-variant-numeric:tabular-nums; padding-top:1px; }
  .td-stages { display:grid; grid-template-columns:repeat(5, minmax(0, 1fr)); gap:6px; }
  .td-stages li { background:#f5f5f7; border-radius:10px; padding:12px 14px; display:flex; flex-direction:column; min-width:0; }
  .td-stages li:first-child { background:#1d1d1f; color:#ffffff; }
  .td-stages li:first-child span { color:rgba(255,255,255,0.75); }
  .td-stages b { font-size:22px; font-weight:600; font-variant-numeric:tabular-nums; }
  .td-stages span { font-size:12.5px; color:#6e6e73; overflow-wrap:anywhere; }
  .td-cap { margin:10px 0 0 0; font-size:12.5px; color:#6e6e73; }
  .td-cap.td-cap0 { margin-top:0; }
  .td-rows li { display:flex; justify-content:space-between; align-items:center; gap:12px; min-height:48px; padding:8px 0; border-top:1px solid #ebebed; }
  .td-rows li:first-child { border-top:none; }
  .td-v { font-size:13.5px; font-weight:500; color:#6e6e73; text-align:right; flex:0 1 auto; max-width:58%; }
  .td-v.td-ink { color:#1d1d1f; font-weight:600; }
  .td-rows li.td-dim .td-t b, .td-rows li.td-dim .td-v { color:#6e6e73; font-weight:500; }
  .td-t .td-mls { font-size:12px; font-variant-numeric:tabular-nums; }
  .td-bars li { display:grid; grid-template-columns:150px minmax(0, 1fr) 28px; align-items:center; gap:10px; padding:7px 0; font-size:13.5px; }
  .td-bars i { display:block; height:8px; border-radius:980px; background:#f5f5f7; overflow:hidden; }
  .td-bars .td-fill { display:block; height:100%; border-radius:980px; background:#1d1d1f; }
  .td-bars b { text-align:right; font-variant-numeric:tabular-nums; }
  .td-top { margin:8px 0 0 0; padding-top:10px; border-top:1px solid #ebebed; font-size:12.5px; color:#1d1d1f; }
  .td-empty { padding:4px 0; }
  .td-empty b { display:block; font-size:14.5px; font-weight:600; }
  .td-empty span { display:block; font-size:13px; color:#6e6e73; }
  .td-err { margin:6px 0 0 0; font-size:13px; color:#6e6e73; }
  .td-updated { margin:0; font-size:12px; color:#6e6e73; text-align:center; }
  .td-loading, .td-fail { background:#ffffff; border:1px solid #ebebed; border-radius:14px; padding:24px 20px; color:#3a3a3c; font-size:14px; }
  .td-fail p { margin:0 0 12px 0; }
  @media (max-width: 860px) {
    .td { gap:12px; }
    .td-head { flex-direction:column; align-items:stretch; gap:10px; }
    .td-h1 { font-size:24px; }
    .td-head-r { flex-direction:column; align-items:flex-start; gap:10px; }
    .td-head-r .td-period { align-self:stretch; display:flex; }
    .td-period button { flex:1 1 0; min-height:44px; padding:6px 8px; font-size:14px; }
    .td-kpis { grid-template-columns:repeat(2, minmax(0, 1fr)); gap:8px; }
    .td-kpi { padding:12px 14px; }
    .td-two, .td-grid2 { grid-template-columns:minmax(0, 1fr); gap:12px; }
    .td-card { padding:14px; }
    .td-need { grid-template-columns:minmax(0, 1fr); row-gap:6px; }
    .td-lvl { padding-top:0; }
    .td-need .td-pill { width:100%; min-height:44px; font-size:14px; margin-top:4px; }
    .td-link { min-height:44px; display:inline-flex; align-items:center; }
    .td-stages { gap:4px; }
    .td-stages li { padding:10px 4px; align-items:center; text-align:center; }
    .td-stages b { font-size:18px; }
    .td-stages span { font-size:11px; line-height:1.25; }
    .td-bars li { grid-template-columns:minmax(0, 118px) minmax(0, 1fr) 24px; font-size:13px; }
    .td-pill.td-wide, .td-more, .td-fail .td-pill { min-height:44px; font-size:14px; }
  }
"""

ROUTES = '    if (url.pathname === "/api/admin/today" && request.method === "GET") return handleAdminToday(request, env, ctx);\n'

# (name, kind, style, anchor key, content). kind: "above" / "below" the anchor's line(s). A key ending in a newline is
# whole lines and must start a line; any other key is a distinctive part of one line. Each must occur exactly once.
BLOCKS = [
    ("server", "above", "js", "// The sidebar badge: how many inquiries are still waiting on Narges. Counts a row when its status\n", SERVER),
    ("admin-js", "below", "js", "// ADMIN-REDESIGN-K:END admin-js\n", ADMIN_JS),
    ("activate", "below", "js", "  function activatePanel(name) {\n", ACTIVATE),
    ("nav", "above", "html", '<button class="admin-nav-item" type="button" data-panel="haipa">HAIPA<span class="admin-nav-badge" id="haipa-nav-badge"></span></button>', NAV),
    ("panel", "above", "html", '      <div class="admin-panel" data-panel-content="haipa">\n', PANEL),
    ("css", "above", "css", "  @media (max-width: 370px) {\n    .m-tab { font-size:10px; }\n", CSS),
    ("routes", "above", "js", '    if (url.pathname === "/api/admin/inbox/needs-action" && request.method === "GET") {\n', ROUTES),
]

# Inline swaps: (name, original phrase, new phrase). The new phrase sits between HTML-comment markers inside the
# Privacy Policy's first paragraph; --remove puts the original phrase back byte for byte.
PRIVACY_OLD = "serving Ottawa, Kanata, Nepean, Barrhaven, Orleans, and Gatineau."
PRIVACY_NEW = "serving Ottawa, including Kanata, Nepean, Barrhaven and Orl&eacute;ans."
INLINE = [("privacy-intro", PRIVACY_OLD, PRIVACY_NEW)]

REQUIRES = ["// ADMIN-REDESIGN-K:BEGIN admin-js\n", "// ADMIN-REDESIGN-K:BEGIN server\n", 'id="nrgk-nav-badge"']


def client_side_text():
    js = SERVER[SERVER.index("const TODAY_ADMIN_JS = `") + len("const TODAY_ADMIN_JS = `"):SERVER.rindex("`;")]
    return {"admin js": js, "activate": ACTIVATE, "nav": NAV, "panel": PANEL, "css": CSS, "privacy": PRIVACY_NEW}


def assert_template_safe():
    # Page scripts and page HTML/CSS live inside backtick templates: no backslash, backtick or dollar-brace.
    for name, text in client_side_text().items():
        for bad in ("\\", "`", "${"):
            assert bad not in text, f"{name}: contains {bad!r} (worker.js template-literal rule)"
    server_only = SERVER[: SERVER.index("const TODAY_ADMIN_JS = `")]
    assert "nrgkLoadPage" not in server_only and "nrgkUpstream" not in server_only, "Today must not call NRG Agent itself"


def markers(name, style, indent):
    if style == "html":
        return f"{indent}<!-- {TAG}:BEGIN {name} -->\n", f"{indent}<!-- {TAG}:END {name} -->\n"
    if style == "css":
        return f"{indent}/* {TAG}:BEGIN {name} */\n", f"{indent}/* {TAG}:END {name} */\n"
    return f"{indent}// {TAG}:BEGIN {name}\n", f"{indent}// {TAG}:END {name}\n"


def inline_markers(name):
    return f"<!-- {TAG}:BEGIN {name} -->", f"<!-- {TAG}:END {name} -->"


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
    b_mark, e_mark = inline_markers(name)
    b = s.find(b_mark)
    if b == -1:
        return None
    assert s.find(b_mark, b + 1) == -1, f"{name}: two BEGIN markers"
    e = s.find(e_mark, b)
    assert e != -1, f"{name}: BEGIN without END"
    return b, e + len(e_mark)


def anchor_span(s, key):
    """(line_start, line_end) of the one place `key` occurs; refuses a missing or duplicated anchor."""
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
    name, old, new = item
    n = s.count(old)
    assert n == 1, f"{name}: phrase found {n} times (expected 1): {old!r}"
    b, e = inline_markers(name)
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
        assert r in s, f"refusing: {r.strip()!r} is not in this file (apply phase K first)"
    s = remove(s)  # every run starts from the original bytes, so a re-run is exact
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
    # Phases stack (B, then C, then D) and the later ones edit lines inside the earlier ones' blocks: removing or
    # re-applying an earlier phase under a later one would leave the later phase broken (QA D1). Refuse with exit 3.
    on_top = [t.split(":")[0] for t in LATER_PHASES if t in s]
    if on_top and "--check" not in flags:
        if "--remove" in flags or status(s) != "applied":
            print(f"{TAG} refusing: {', '.join(on_top)} is applied on top of this phase; remove it first: {path}")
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
