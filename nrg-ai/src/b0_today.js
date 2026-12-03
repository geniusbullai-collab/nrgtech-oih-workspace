/* NRG Agent Today v2 (P1 of the Today + Team program, plan 2026-12-03, Roozbeh confirmed the same day). Adds to the /api/today payload
   built by agTodayData: number tiles, ONE ranked "Needs you today" list (the predicate every badge and count reuses), today's schedule
   merging the calendar and ShowingTime, the pipeline strip, Active buyers, Closing soon (from the deal record) and Stay in touch.
   Every existing field stays, so older clients keep working. Model: the OIH admin Today (phases B–G): tone words Now / Today / When you can. */
const AG_TODAY_V2 = 2;
const AG_TODAY_QUIET_DAYS = 10, AG_TODAY_PAST_QUIET_DAYS = 90, AG_TODAY_LEAD_DAYS = 7, AG_TODAY_CLOSING_DAYS = 30;

function agTodayAgo(iso, nowMs) {
  const ms = new Date(iso || 0).getTime(); if (!ms) return "";
  const m = Math.max(0, Math.round(((nowMs || Date.now()) - ms) / 60000));
  if (m < 60) return m + " min"; if (m < 48 * 60) return Math.round(m / 60) + " h"; return Math.round(m / 1440) + " d";
}
function agTodayLocalTime(iso) { /* HH:MM in the agent's zone, for sorting next to calendar events */
  try { const p = {}; new Intl.DateTimeFormat("en-CA", { timeZone: AG_TZ, hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date(iso)).forEach(function(x) { p[x.type] = x.value; }); return (p.hour === "24" ? "00" : p.hour) + ":" + p.minute; } catch (e) { return ""; }
}
function agTodayLocalDate(iso) { try { return agLocalParts(new Date(iso)).date; } catch (e) { return ""; } }
function agTodayDateWord(date, local) {
  if (!date) return ""; if (date === local.date) return "today"; if (date === agAddDays(local.date, 1)) return "tomorrow";
  return new Date(date + "T12:00:00Z").toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "UTC" });
}
function agTodayCap(s) { s = String(s || ""); return s.charAt(0).toUpperCase() + s.slice(1); }

/* The ranked list. Red = needs the agent within the hour, amber = today, grey = when they can. Oldest first inside a tone. */
function agTodayNeeds(d, deals, local, nowMs) {
  const rows = [], tone = { red: 0, amber: 1, grey: 2 };
  const push = function(r) { r.rank = tone[r.tone] * 10 + (r.sub_rank || 0); delete r.sub_rank; rows.push(r); }; /* inside a tone: deadlines today, overdue to-dos and hand-overs, deadlines in 1–2 days, then today's mail; oldest first after that */
  (d.approvals || []).forEach(function(a) { push({ tone: "red", word: "Now", title: (a.kind === "email" ? "Email drafted for " : "Text drafted for ") + (a.client || a.to || "a client"), sub: agClip(a.context || a.subject || "", 90) || "Waiting for your tap", btn: "Send", action: { kind: "approval", id: a.id, to: a.client || a.to, mkind: a.kind }, at: a.at }); });
  (d.texts || []).forEach(function(t) { push({ tone: "red", word: "Now", title: "Text from " + (t.client || t.from), sub: agClip(t.body, 90), btn: "Reply", action: { kind: "texts" }, at: t.at }); });
  (d.whatsapp || []).forEach(function(w) { push({ tone: "red", word: "Now", title: "WhatsApp from " + (w.client || w.from), sub: agClip(w.body, 90), btn: "Reply", action: { kind: "whatsapp" }, at: w.at }); });
  (d.inbox || []).forEach(function(m) {
    if (!m.client_matter || !(m.urgency === "now" || m.urgency === "today")) return;
    push({ tone: m.urgency === "now" ? "red" : "amber", sub_rank: 3, word: m.urgency === "now" ? "Now" : "Today", title: "Email from " + (m.who || m.from_name || m.from_email), sub: agClip(m.what || m.subject, 90), btn: "Reply", action: { kind: "mail", id: m.id }, at: m.received_at });
  });
  (d.assigned || []).forEach(function(a) { push({ tone: "amber", sub_rank: 1, word: "New", title: "Handed to you: " + a.name, sub: "From " + (a.from || "your team"), btn: "Open", action: { kind: "client", id: a.id }, at: a.assigned_at || null }); });
  (deals || []).forEach(function(dl) {
    const n = dl.next; if (!n || n.diff == null || n.diff > 2) return;
    push({ tone: n.overdue ? "red" : "amber", sub_rank: n.overdue ? 0 : n.diff === 0 ? 0 : 2, word: n.overdue ? "Overdue" : n.diff === 0 ? "Today" : n.diff === 1 ? "Tomorrow" : "In 2 days", title: agTodayCap(n.line) + " · " + dl.short, sub: dl.client || agDealStatusLabel(dl.status), btn: "Open deal", action: { kind: "deal", id: dl.id }, at: null });
  });
  (d.overdue || []).forEach(function(t) { push({ tone: "amber", sub_rank: 1, word: "Since " + agTodayDateWord(t.due_date, local), title: t.title, sub: t.client || "To-do", btn: "Done", action: { kind: "task", id: t.id }, at: null }); });
  const fb = d.showings && d.showings.feedback_in ? d.showings.feedback_in : [];
  fb.forEach(function(s) { push({ tone: "grey", word: "When you can", title: "Showing feedback came in · " + agClip(s.address, 60), sub: (s.agent || "The showing agent") + (s.interest ? " · " + s.interest : ""), btn: "Open", action: { kind: "showings", id: s.id }, at: s.feedback_at || null }); });
  rows.sort(function(a, b) { return a.rank - b.rank || String(a.at || "9").localeCompare(String(b.at || "9")); });
  return rows.map(function(r) { delete r.rank; return r; });
}

async function agTodayV2(env, user, local, d) {
  const q = async function(sql, args) { const st = env.DB.prepare(sql); return ((await st.bind.apply(st, args).all()).results) || []; };
  const nowMs = Date.now(), SUBT = typeof agSubOnlySql === "function" ? agSubOnlySql("c") : "0";
  /* deals with a date coming up, and closings in 30 days */
  let dealRows = [];
  try { dealRows = await q("SELECT d.*, c.name AS client_name FROM ag_deals d LEFT JOIN ag_clients c ON c.id = d.client_id WHERE d.user_id = ? AND d.status NOT IN ('closed', 'dead') ORDER BY d.id DESC LIMIT 60", [user.id]); } catch (e) { dealRows = []; }
  const deals = dealRows.map(function(dl) { let n = null; try { n = agDealNext(dl, local); } catch (e) { n = null; } return { id: dl.id, status: dl.status, short: agDealShort(dl), address: dl.property_address || null, client: dl.client_name || null, client_id: dl.client_id || null, completion_date: dl.completion_date || null, price: dl.price || null, next: n }; });
  const closeTo = agAddDays(local.date, AG_TODAY_CLOSING_DAYS);
  const closings = deals.filter(function(dl) { return dl.completion_date && dl.completion_date >= local.date && dl.completion_date <= closeTo; }).sort(function(a, b) { return a.completion_date.localeCompare(b.completion_date); }).slice(0, 8)
    .map(function(dl) { return { id: dl.id, date: dl.completion_date, when: agTodayDateWord(dl.completion_date, local), client: dl.client, address: dl.address, status: dl.status, status_label: agDealStatusLabel(dl.status), next_line: dl.next ? dl.next.line : null }; });
  /* schedule: calendar events + today's ShowingTime showings, sorted by time */
  const schedule = (d.events || []).map(function(e) { return { start: e.all_day ? "" : e.start, all_day: !!e.all_day, title: e.subject, sub: (e.end ? "until " + e.end : "") + (e.end && e.location ? " · " : "") + (e.location || ""), kind: "event", link: e.link || null }; });
  ((d.showings && d.showings.showings) || []).forEach(function(s) { if (agTodayLocalDate(s.start_at) !== local.date || s.status === "cancelled") return; schedule.push({ start: agTodayLocalTime(s.start_at), all_day: false, title: "Showing · " + (s.address || "your listing"), sub: (s.agent ? s.agent + (s.brokerage ? ", " + s.brokerage : "") : "Showing agent") + " · ShowingTime", kind: "showing", id: s.id }); });
  schedule.sort(function(a, b) { return (a.all_day ? "" : a.start).localeCompare(b.all_day ? "" : b.start); });
  const nextUp = schedule.filter(function(s) { return !s.all_day && s.start >= local.time; })[0] || schedule[0] || null;
  /* pipeline: clients by stage, deals by status */
  let stages = [], dstat = [];
  try { stages = await q("SELECT COALESCE(NULLIF(TRIM(LOWER(c.stage)), ''), 'active') AS stage, COUNT(*) AS n FROM ag_clients c WHERE c.user_id = ? AND c.archived_at IS NULL AND c.kind != 'past client' AND NOT " + SUBT + " GROUP BY 1", [user.id]); } catch (e) { stages = []; }
  try { dstat = await q("SELECT status, COUNT(*) AS n FROM ag_deals WHERE user_id = ? GROUP BY status", [user.id]); } catch (e) { dstat = []; }
  const sc = {}; stages.forEach(function(r) { sc[r.stage] = r.n; }); const dc = {}; dstat.forEach(function(r) { dc[r.status] = r.n; });
  const pipeline = [{ key: "new", label: "New", n: sc["new"] || 0, go: "clients" }, { key: "active", label: "Active", n: (sc["active"] || 0) + (sc["nurture"] || 0), go: "clients" }, { key: "offer", label: "Offer", n: dc["offer"] || 0, go: "deals" }, { key: "conditional", label: "Conditional", n: dc["conditional"] || 0, go: "deals" }, { key: "firm", label: "Firm", n: dc["firm"] || 0, go: "deals" }, { key: "closed", label: "Closed", n: dc["closed"] || 0, go: "deals" }];
  /* Active buyers: buyer-side clients still looking, one status word each */
  let buyers = [];
  try { buyers = await q("SELECT c.id, c.name, c.kind, c.stage, c.areas, c.budget, c.details, c.last_contact_at, c.created_at FROM ag_clients c WHERE c.user_id = ? AND c.archived_at IS NULL AND NOT " + SUBT + " AND (c.kind IN ('buyer', 'buyer and seller', 'tenant', 'investor') OR (c.kind = 'lead' AND c.stage IN ('active', 'under contract'))) AND (c.stage IS NULL OR c.stage NOT IN ('closed', 'nurture')) ORDER BY COALESCE(c.last_contact_at, c.created_at) DESC LIMIT 40", [user.id]); } catch (e) { buyers = []; }
  const quietMs = AG_TODAY_QUIET_DAYS * 86400000;
  const buyerRows = buyers.map(function(c) {
    const first = String(c.name || "").toLowerCase().split(/\s+/)[0], quiet = nowMs - new Date(c.last_contact_at || c.created_at).getTime();
    const todayEv = first && first.length > 2 ? schedule.filter(function(s) { return (s.title + " " + s.sub).toLowerCase().indexOf(first) >= 0 && !s.all_day; })[0] : null;
    let word, tone = "grey";
    if (todayEv) { word = (todayEv.kind === "showing" ? "Showing today" : "Meeting today") + (todayEv.start ? " · " + todayEv.start : ""); tone = "green"; }
    else if (c.stage === "under contract") { word = "Under contract"; tone = "green"; }
    else if (/pre-?approv/i.test(String(c.details || "") + " " + String(c.budget || ""))) { word = "Pre-approved" + (c.areas ? " · " + agClip(c.areas, 24) : ""); }
    else if (quiet > quietMs) { word = "No touch " + Math.round(quiet / 86400000) + " days"; tone = "amber"; }
    else word = c.areas ? agClip(c.areas, 28) : (c.budget ? agClip(c.budget, 24) : "Active");
    return { id: c.id, name: c.name, word: word, tone: tone, sort: tone === "green" ? 0 : tone === "amber" ? 1 : 2 };
  }).sort(function(a, b) { return a.sort - b.sort; }).slice(0, 6).map(function(b) { delete b.sort; return b; });
  /* new leads in the last 7 days (not the FUB import, not subscribers) */
  let leads = { n: 0, uncontacted: 0 };
  try { const since = new Date(nowMs - AG_TODAY_LEAD_DAYS * 86400000).toISOString(); const r = await q("SELECT COUNT(*) AS n, SUM(CASE WHEN c.last_contact_at IS NULL THEN 1 ELSE 0 END) AS u FROM ag_clients c WHERE c.user_id = ? AND c.archived_at IS NULL AND NOT " + SUBT + " AND c.created_at >= ? AND (c.source IS NULL OR c.source <> 'fub')", [user.id, since]); leads = { n: (r[0] && r[0].n) || 0, uncontacted: (r[0] && r[0].u) || 0 }; } catch (e) { leads = { n: 0, uncontacted: 0 }; }
  /* stay in touch: occasions in 7 days + past clients quiet 90+ days */
  let occ = { items: [] }, pastQuiet = 0;
  try { occ = await agOccasions(env, user, 7, local); } catch (e) { occ = { items: [] }; }
  try { const r = await q("SELECT COUNT(*) AS n FROM ag_clients c WHERE c.user_id = ? AND c.archived_at IS NULL AND c.kind = 'past client' AND COALESCE(c.last_contact_at, c.created_at) < ?", [user.id, new Date(nowMs - AG_TODAY_PAST_QUIET_DAYS * 86400000).toISOString()]); pastQuiet = (r[0] && r[0].n) || 0; } catch (e) { pastQuiet = 0; }
  const occItems = (occ.items || []).slice(0, 12).map(function(o) { return { client_id: o.client_id, name: o.name, kind: o.kind, date: o.date, when: agTodayDateWord(o.date, local), years: o.years }; });
  const touch = { birthdays: occItems.filter(function(o) { return o.kind === "birthday"; }).length, anniversaries: occItems.filter(function(o) { return o.kind !== "birthday"; }).length, past_quiet: pastQuiet, items: occItems };
  /* the ranked list + tiles + summary */
  const needs = agTodayNeeds(d, deals, local, nowMs);
  const oldest = needs.map(function(r) { return r.at; }).filter(Boolean).sort()[0] || null, reds = needs.filter(function(r) { return r.tone === "red"; }).length, ambers = needs.filter(function(r) { return r.tone === "amber"; }).length;
  const tiles = {
    needs: { n: needs.length, sub: !needs.length ? "All clear" : reds ? reds + " urgent" + (oldest ? " · oldest " + agTodayAgo(oldest, nowMs) : "") : ambers ? ambers + " for today" : "When you can" },
    schedule: { n: schedule.length, sub: nextUp ? (nextUp.all_day ? "All day" : "Next " + nextUp.start) + " · " + agClip(nextUp.title, 26) : "Nothing booked" },
    leads: { n: leads.n, sub: leads.n ? leads.uncontacted + " not contacted" : "Last 7 days" },
    closings: { n: closings.length, sub: closings.length ? "Next: " + agTodayCap(closings[0].when) : "Next 30 days" }
  };
  const parts = [];
  if (needs.length) parts.push(needs.length + " thing" + (needs.length === 1 ? "" : "s") + " need" + (needs.length === 1 ? "s" : "") + " you");
  if (schedule.length) parts.push(schedule.length + " appointment" + (schedule.length === 1 ? "" : "s"));
  if ((d.today || []).length) parts.push(d.today.length + " to-do" + (d.today.length === 1 ? "" : "s") + " today");
  if ((d.followups || []).length) parts.push(d.followups.length + " waiting on a follow-up");
  const summary = parts.length ? agTodayCap(parts.join(", ")) + "." : "Nothing needs you right now. Tell me what's on your plate and I'll keep track of it.";
  return Object.assign(d, { v2: AG_TODAY_V2, summary_v1: d.summary, summary: summary, tiles: tiles, needs: needs, needs_count: needs.length, schedule: schedule, pipeline: pipeline, buyers: buyerRows, closings: closings, touch: touch, leads: leads });
}

/* ---------- P2: Team Today + Team view (2026-12-03) ----------
   The owner of a Team or Brokerage tenant switches Today to "Team": tiles, "Needs the team lead", agent performance for a period,
   everyone's schedule today, shared team facts. Members never get this payload (403). Speed to lead counts only replies sent from
   NRG Agent (drafted reply created -> sent); calls from a personal phone are invisible, and the tile says so. */
const AG_TEAM_PERIODS = ["week", "month", "quarter"];
const AG_TEAM_LEAD_WAIT_MIN = 15, AG_TEAM_LISTING_REVIEW_DAYS = 30, AG_TEAM_FACTS_MAX = 2000;
function agTeamPeriodStart(period, local) {
  const d = new Date(local.date + "T12:00:00Z");
  if (period === "week") { const dow = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - dow); }
  else if (period === "quarter") { d.setUTCMonth(Math.floor(d.getUTCMonth() / 3) * 3, 1); }
  else d.setUTCDate(1);
  return d.toISOString().slice(0, 10);
}
function agTeamPeriodLabel(period) { return period === "week" ? "This week" : period === "quarter" ? "This quarter" : "This month"; }
function agTodayMedian(arr) { if (!arr.length) return null; const a = arr.slice().sort(function(x, y) { return x - y; }); const m = Math.floor(a.length / 2); return a.length % 2 ? a[m] : Math.round((a[m - 1] + a[m]) / 2); }
function agTodayMinutesLabel(m) { if (m == null) return "—"; if (m < 60) return m + " min"; if (m < 1440) return Math.floor(m / 60) + " h " + String(m % 60).padStart(2, "0"); return Math.round(m / 1440) + " d"; }
function agTeamFacts(tenant) { try { return agClip(agTenantSettings(tenant).team_facts || "", AG_TEAM_FACTS_MAX); } catch (e) { return ""; } }

async function agTeamToday(env, user, tenant, local, period) {
  const q = async function(sql, args) { const st = env.DB.prepare(sql); return ((await st.bind.apply(st, args).all()).results) || []; };
  period = AG_TEAM_PERIODS.indexOf(period) >= 0 ? period : "month";
  const nowMs = Date.now(), SUBT = typeof agSubOnlySql === "function" ? agSubOnlySql("c") : "0";
  const members = await agTeamMembers(env, tenant.id);
  const ids = members.map(function(m) { return m.id; }), ph = ids.map(function() { return "?"; }).join(",");
  const byId = {}; members.forEach(function(m) { byId[m.id] = m; });
  const first = function(id) { return agTeamFirst(byId[id] || null); };
  const sinceDate = agTeamPeriodStart(period, local), since = new Date(sinceDate + "T05:00:00Z").toISOString(); /* local midnight, Toronto */
  const per = {}; ids.forEach(function(id) { per[id] = { id: id, name: byId[id].name || byId[id].email, email: byId[id].email, role: byId[id].role || "member", last_seen_at: byId[id].last_seen_at || null, me: id === user.id, new_leads: 0, not_contacted: 0, speed_min: null, showings: 0, under_contract: 0 }; });
  const speeds = {};
  try {
    const rows = await q("SELECT c.user_id, COUNT(*) AS n, SUM(CASE WHEN c.last_contact_at IS NULL THEN 1 ELSE 0 END) AS u FROM ag_clients c WHERE c.user_id IN (" + ph + ") AND c.archived_at IS NULL AND NOT " + SUBT + " AND (c.source IS NULL OR c.source <> 'fub') AND (c.created_at >= ? OR (c.assigned_at >= ? AND c.assigned_by IS NOT NULL AND c.assigned_by <> c.user_id)) GROUP BY c.user_id", ids.concat([since, since]));
    rows.forEach(function(r) { if (per[r.user_id]) { per[r.user_id].new_leads = r.n || 0; per[r.user_id].not_contacted = r.u || 0; } });
  } catch (e) { /* older schema */ }
  try {
    const rows = await q("SELECT user_id, created_at, sent_at FROM ag_approvals WHERE user_id IN (" + ph + ") AND status = 'sent' AND lead_source IS NOT NULL AND sent_at >= ?", ids.concat([since]));
    rows.forEach(function(r) { const m = Math.max(0, Math.round((new Date(r.sent_at).getTime() - new Date(r.created_at).getTime()) / 60000)); (speeds[r.user_id] = speeds[r.user_id] || []).push(m); });
    ids.forEach(function(id) { per[id].speed_min = agTodayMedian(speeds[id] || []); });
  } catch (e) { /* no approvals table */ }
  try { (await q("SELECT user_id, COUNT(*) AS n FROM ag_showings WHERE user_id IN (" + ph + ") AND status <> 'cancelled' AND start_at >= ? GROUP BY user_id", ids.concat([since]))).forEach(function(r) { if (per[r.user_id]) per[r.user_id].showings = r.n || 0; }); } catch (e) { /* no showings yet */ }
  try { (await q("SELECT user_id, COUNT(*) AS n FROM ag_deals WHERE user_id IN (" + ph + ") AND status IN ('conditional', 'firm') GROUP BY user_id", ids)).forEach(function(r) { if (per[r.user_id]) per[r.user_id].under_contract = r.n || 0; }); } catch (e) { /* no deals yet */ }
  const perf = ids.map(function(id) { return per[id]; });
  const allSpeeds = []; ids.forEach(function(id) { (speeds[id] || []).forEach(function(m) { allSpeeds.push(m); }); });
  const totals = { new_leads: perf.reduce(function(a, p) { return a + p.new_leads; }, 0), not_contacted: perf.reduce(function(a, p) { return a + p.not_contacted; }, 0), speed_min: agTodayMedian(allSpeeds), showings: perf.reduce(function(a, p) { return a + p.showings; }, 0), under_contract: perf.reduce(function(a, p) { return a + p.under_contract; }, 0) };
  perf.sort(function(a, b) { return (b.new_leads - a.new_leads) || (a.not_contacted - b.not_contacted) || ((a.speed_min == null ? 1e9 : a.speed_min) - (b.speed_min == null ? 1e9 : b.speed_min)); });
  /* needs the team lead */
  const needs = [], push = function(r) { needs.push(r); };
  let waiting = [];
  try { waiting = await q("SELECT c.id, c.name, c.created_at, c.user_id, c.assigned_at FROM ag_clients c WHERE c.user_id IN (" + ph + ") AND c.archived_at IS NULL AND c.last_contact_at IS NULL AND c.source = 'website' AND c.created_at >= ? ORDER BY c.created_at LIMIT 10", ids.concat([new Date(nowMs - 7 * 86400000).toISOString()])); } catch (e) { waiting = []; }
  const unassigned = waiting.filter(function(c) { return c.user_id === tenant.owner_user_id && !c.assigned_at; });
  waiting.slice(0, 4).forEach(function(c) {
    const min = Math.round((nowMs - new Date(c.created_at).getTime()) / 60000);
    push({ tone: min >= AG_TEAM_LEAD_WAIT_MIN ? "red" : "amber", word: "Waiting " + agTodayMinutesLabel(min), title: "Lead not replied to: " + c.name, sub: "Website lead · with " + (c.user_id === user.id ? "you" : first(c.user_id)), btn: c.user_id === user.id ? "Open" : "Nudge", action: c.user_id === user.id ? { kind: "client", id: c.id } : { kind: "nudge", user_id: c.user_id, text: "Website lead " + c.name + " has waited " + agTodayMinutesLabel(min) + " for a first reply." }, at: c.created_at });
  });
  let dealRows = [];
  try { dealRows = await q("SELECT d.*, c.name AS client_name FROM ag_deals d LEFT JOIN ag_clients c ON c.id = d.client_id WHERE d.tenant_id = ? AND d.status NOT IN ('closed', 'dead') ORDER BY d.id DESC LIMIT 120", [tenant.id]); } catch (e) { dealRows = []; }
  let closingN = 0, closingVol = 0; const closeTo = agAddDays(local.date, AG_TODAY_CLOSING_DAYS);
  dealRows.forEach(function(dl) {
    if (dl.completion_date && dl.completion_date >= local.date && dl.completion_date <= closeTo) { closingN += 1; closingVol += Number(dl.price) || 0; }
    let n = null; try { n = agDealNext(dl, local); } catch (e) { n = null; }
    if (!n || n.diff == null || n.diff > 2) return;
    const mine = dl.user_id === user.id, title = agTodayCap(n.line) + " · " + agDealShort(dl);
    push({ tone: n.overdue ? "red" : "amber", word: n.overdue ? "Overdue" : n.diff === 0 ? "Today" : n.diff === 1 ? "Tomorrow" : "In 2 days", title: title, sub: (dl.client_name || agDealStatusLabel(dl.status)) + " · " + (mine ? "you" : first(dl.user_id)), btn: mine ? "Open deal" : "Nudge", action: mine ? { kind: "deal", id: dl.id } : { kind: "nudge", user_id: dl.user_id, text: title + " (" + (dl.client_name || "deal") + ")." }, at: null });
  });
  let listings = [];
  try { listings = await q("SELECT l.id, l.address, l.listed_at, l.user_id FROM ag_seller_listings l WHERE l.tenant_id = ? AND l.status = 'active' AND l.listed_at IS NOT NULL AND l.listed_at <= ? ORDER BY l.listed_at LIMIT 6", [tenant.id, agAddDays(local.date, -AG_TEAM_LISTING_REVIEW_DAYS)]); } catch (e) { listings = []; }
  listings.forEach(function(l) {
    const days = Math.round((new Date(local.date + "T12:00:00Z").getTime() - new Date(String(l.listed_at).slice(0, 10) + "T12:00:00Z").getTime()) / 86400000);
    push({ tone: "amber", word: days + " days on market", title: "Listing without a price review · " + agClip(l.address, 60), sub: "Listed " + String(l.listed_at).slice(0, 10) + " · " + (l.user_id === user.id ? "you" : first(l.user_id)), btn: "Draft review", action: { kind: "chat", text: "Draft a short price review note for the sellers of " + l.address + ", " + days + " days on market: showings so far, feedback themes and whether a price change is worth discussing." }, at: null });
  });
  let handovers = [];
  try { handovers = await q("SELECT c.id, c.name, c.user_id, c.assigned_at FROM ag_clients c WHERE c.user_id IN (" + ph + ") AND c.assigned_by IS NOT NULL AND c.assigned_by <> c.user_id AND c.assigned_seen_at IS NULL AND c.assigned_at >= ? ORDER BY c.assigned_at LIMIT 6", ids.concat([new Date(nowMs - 7 * 86400000).toISOString()])); } catch (e) { handovers = []; }
  handovers.forEach(function(c) { push({ tone: "grey", word: "Since " + agTodayDateWord(String(c.assigned_at).slice(0, 10), local), title: "Handed-over client not opened yet: " + c.name, sub: "With " + first(c.user_id), btn: "Nudge", action: { kind: "nudge", user_id: c.user_id, text: c.name + " was handed to you and is still unopened on your Today." }, at: c.assigned_at }); });
  const toneRank = { red: 0, amber: 1, grey: 2 }, subRank = function(r) { return /^(Today|Overdue)$/.test(r.word) ? 0 : /^Waiting/.test(r.word) ? 1 : /^(Tomorrow|In 2 days)$/.test(r.word) ? 2 : /days on market/.test(r.word) ? 3 : 4; };
  needs.sort(function(a, b) { return (toneRank[a.tone] * 10 + subRank(a)) - (toneRank[b.tone] * 10 + subRank(b)) || String(a.at || "9").localeCompare(String(b.at || "9")); });
  /* everyone's schedule today */
  const schedule = [];
  for (let i = 0; i < members.length; i++) {
    const m = members[i], who = m.id === user.id ? "you" : first(m.id);
    try { if (await agConnectionGet(env, tenant, m, "microsoft")) (await agCalendarDay(env, tenant, m, local.date)).forEach(function(e) { schedule.push({ start: e.all_day ? "" : e.start, all_day: !!e.all_day, title: e.subject, sub: (e.location || "") , who: who, kind: "event" }); }); } catch (e) { /* that member's calendar is unreachable right now */ }
    try { if (typeof agGoogleCalendarDay === "function" && await agConnectionGet(env, tenant, m, "google")) (await agGoogleCalendarDay(env, tenant, m, local.date)).forEach(function(e) { schedule.push({ start: e.all_day ? "" : e.start, all_day: !!e.all_day, title: e.subject, sub: (e.location || ""), who: who, kind: "event" }); }); } catch (e) { /* same */ }
    try { if (typeof agShowTodayData === "function") ((await agShowTodayData(env, m, local)).showings || []).forEach(function(s) { if (agTodayLocalDate(s.start_at) !== local.date || s.status === "cancelled") return; schedule.push({ start: agTodayLocalTime(s.start_at), all_day: false, title: "Showing · " + (s.address || "listing"), sub: (s.agent || "Showing agent") + " · ShowingTime", who: who, kind: "showing" }); }); } catch (e) { /* no showings */ }
  }
  schedule.sort(function(a, b) { return (a.all_day ? "" : a.start).localeCompare(b.all_day ? "" : b.start); });
  let libCount = 0; try { libCount = ((await env.DB.prepare("SELECT COUNT(*) AS c FROM ag_library WHERE tenant_id = ?").bind(tenant.id).first()) || {}).c || 0; } catch (e) { libCount = 0; }
  const oldestWait = waiting.length ? Math.round((nowMs - new Date(waiting[0].created_at).getTime()) / 60000) : null;
  const tiles = {
    unassigned: { n: unassigned.length, sub: unassigned.length ? "Oldest " + agTodayMinutesLabel(Math.round((nowMs - new Date(unassigned[0].created_at).getTime()) / 60000)) + " · hand over from Clients" : (waiting.length ? waiting.length + " waiting with the team" : "Every lead is handed over") },
    speed: { n: totals.speed_min == null ? "—" : agTodayMinutesLabel(totals.speed_min), sub: "Median first reply from NRG Agent" },
    leads: { n: totals.new_leads, sub: totals.not_contacted + " not contacted" },
    closings: { n: closingN, sub: closingN ? "$" + Math.round(closingVol).toLocaleString("en-CA") + " volume" : "Next 30 days" }
  };
  const first_ = (user.name || "").split(" ")[0], hour = parseInt(local.time, 10);
  const parts = [];
  if (unassigned.length) parts.push(unassigned.length + " lead" + (unassigned.length === 1 ? "" : "s") + " not handed over");
  if (oldestWait != null && oldestWait >= AG_TEAM_LEAD_WAIT_MIN) parts.push("a lead waiting " + agTodayMinutesLabel(oldestWait));
  const dues = needs.filter(function(r) { return r.action && r.action.kind === "deal" || /due|irrevocable|closing/i.test(r.title); }).length;
  if (dues) parts.push(dues + " deal deadline" + (dues === 1 ? "" : "s") + " within 48 h");
  if (handovers.length) parts.push(handovers.length + " hand-over" + (handovers.length === 1 ? "" : "s") + " unopened");
  return { ok: true, team: true, v2: AG_TODAY_V2, scope: "team", period: period, period_label: agTeamPeriodLabel(period), period_from: sinceDate, date: local.date, weekday: local.weekday, team_size: members.length, owner: true,
    greeting: (hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening") + (first_ ? ", " + first_ : "") + ".",
    summary: "Your team: " + members.length + " agents. " + (parts.length ? agTodayCap(parts.join(", ")) + "." : "Nothing is waiting on you as the lead."),
    tiles: tiles, needs: needs, needs_count: needs.length, performance: perf, totals: totals, schedule: schedule, knowledge: { library_count: libCount, facts: agTeamFacts(tenant), can_edit: true } };
}

/* /api/team/nudge {user_id, text}: a push to a teammate from the owner (and a line in their chat), nothing else. */
async function agTeamNudge(env, user, tenant, b) {
  if (!agIsOwner(tenant, user)) return agJson({ ok: false, error: "Only the account owner can nudge a teammate." }, 403);
  const id = Number(b.user_id) || 0, text = agClip(b.text, 240);
  const m = id ? await env.DB.prepare("SELECT id, name, email FROM ag_users WHERE id = ? AND tenant_id = ?").bind(id, tenant.id).first() : null;
  if (!m) return agJson({ ok: false, error: "Not on your team." }, 404);
  if (!text) return agJson({ ok: false, error: "Write what you want them to see." }, 400);
  const from = agTeamFirst(user);
  let pushed = 0; try { pushed = await agPushUser(env, m.id, { title: "From " + from, body: text, url: "/?tab=today", tag: "nudge-" + Date.now(), urgency: "high", ttl: 6 * 3600 }); } catch (e) { pushed = 0; }
  try { await env.DB.prepare("INSERT INTO ag_messages (user_id, role, text, cards_json, created_at) VALUES (?,?,?,?,?)").bind(m.id, "assistant", "Note from " + from + " (your team lead): " + text, null, agNow()).run(); } catch (e) { /* chat line is best effort */ }
  await agLog(env, user.id, "team_nudge", m.email + " · " + text);
  return agJson({ ok: true, pushed: pushed, text: pushed ? "Sent to " + agTeamFirst(m) + " as a notification." : agTeamFirst(m) + " has notifications off; the note is in their chat." });
}
/* /api/setup/team/facts: GET for every member (read), POST for the owner (write). Shared facts go into every member's assistant prompt. */
async function agTeamFactsApi(request, env, user, tenant, b) {
  if (request.method === "GET") { let libCount = 0; try { libCount = ((await env.DB.prepare("SELECT COUNT(*) AS c FROM ag_library WHERE tenant_id = ?").bind(tenant.id).first()) || {}).c || 0; } catch (e) { libCount = 0; } const ts = agTenantSettings(tenant); return agJson({ ok: true, facts: agTeamFacts(tenant), library_count: libCount, can_edit: agIsOwner(tenant, user), updated_at: ts.team_facts_at || null }); }
  if (!agIsOwner(tenant, user)) return agJson({ ok: false, error: "Only the account owner can edit the team facts." }, 403);
  const text = agClip(String(b.text || "").replace(/\r/g, ""), AG_TEAM_FACTS_MAX);
  const ts = agTenantSettings(tenant); ts.team_facts = text; ts.team_facts_at = agNow(); ts.team_facts_by = user.email;
  await agTenantSettingsSave(env, tenant, ts);
  await agLog(env, user.id, "team_facts", text.length + " chars");
  return agJson({ ok: true, facts: text, text: text ? "Saved. Every teammate's assistant uses these facts from now on." : "Cleared." });
}
