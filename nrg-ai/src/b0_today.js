/* NRG Agent Today v2 (P1 of the Today + Team program, plan 2026-12-03, Roozbeh confirmed the same day). Adds to the /api/today payload
   built by agTodayData: number tiles, ONE ranked "Needs you today" list (the predicate every badge and count reuses), today's schedule
   merging the calendar and ShowingTime, the pipeline strip, Active buyers, Closing soon (from the deal record) and Stay in touch.
   Every existing field stays, so older clients keep working. Model: the OIH admin Today (phases B–G): tone words Now / Today / When you can. */
const AG_TODAY_V2 = 2;
/* "Not replied to": no drafted reply for this client was ever sent, and nothing went out after the lead arrived (intake stamps last_contact_at
   at creation because the lead contacted us; a Send, an inbox reply or a text moves it later). One predicate for the Needs lists, the team
   numbers and the routing sweep. */
function agNoReplySql(alias) { const c = alias || "c"; return "(NOT EXISTS (SELECT 1 FROM ag_approvals a WHERE a.client_id = " + c + ".id AND a.status = 'sent') AND (" + c + ".last_contact_at IS NULL OR " + c + ".last_contact_at <= COALESCE(" + c + ".routed_at, " + c + ".created_at)))"; }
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
  /* 2026-12-07: every row carries the ids the Today sheet needs (approval, text, WhatsApp, to-do, client) so a tap on the row opens it in full */
  (d.approvals || []).forEach(function(a) { const lead = a.lead && a.lead.listing ? a.lead : null, line = lead ? [lead.request, lead.listing.address ? lead.listing.address + (lead.listing.city ? ", " + lead.listing.city : "") : null, lead.listing.mls ? "MLS® " + lead.listing.mls : null].filter(Boolean).join(" · ") : ""; push({ tone: "red", word: "Now", title: (a.kind === "email" ? "Email drafted for " : "Text drafted for ") + (a.client || a.to || "a client"), sub: agClip(line || a.context || a.subject || "", 90) || "Waiting for your tap", btn: "Send", action: { kind: "approval", id: a.id, to: a.client || a.to, mkind: a.kind, client_id: a.client_id || null }, at: a.at }); });
  (d.texts || []).forEach(function(t) { push({ tone: "red", word: "Now", title: "Text from " + (t.client || t.from), sub: agClip(t.body, 90), btn: "Reply", action: { kind: "texts", id: t.id, client_id: t.client_id || null }, at: t.at }); });
  (d.whatsapp || []).forEach(function(w) { push({ tone: "red", word: "Now", title: "WhatsApp from " + (w.client || w.from), sub: agClip(w.body, 90), btn: "Reply", action: { kind: "whatsapp", id: w.id, client_id: w.client_id || null }, at: w.at }); });
  const draftedMail = {}; (d.approvals || []).forEach(function(a) { if (a.mail_id) draftedMail[a.mail_id] = true; }); /* 2026-12-09: an email with a drafted reply waiting shows once, as the draft */
  (d.inbox || []).forEach(function(m) {
    if (!m.client_matter || !(m.urgency === "now" || m.urgency === "today") || draftedMail[m.id]) return;
    push({ tone: m.urgency === "now" ? "red" : "amber", sub_rank: 3, word: m.urgency === "now" ? "Now" : "Today", title: "Email from " + (m.who || m.from_name || m.from_email), sub: agClip(m.what || m.subject, 90), btn: "Reply", action: { kind: "mail", id: m.id }, at: m.received_at });
  });
  (d.assigned || []).forEach(function(a) { push({ tone: "amber", sub_rank: 1, word: "New", title: "Handed to you: " + a.name, sub: "From " + (a.from || "your team"), btn: "Open", action: { kind: "client", id: a.id }, at: a.assigned_at || null }); });
  (deals || []).forEach(function(dl) {
    const n = dl.next; if (!n || n.diff == null || n.diff > 2) return;
    push({ tone: n.overdue ? "red" : "amber", sub_rank: n.overdue ? 0 : n.diff === 0 ? 0 : 2, word: n.overdue ? "Overdue" : n.diff === 0 ? "Today" : n.diff === 1 ? "Tomorrow" : "In 2 days", title: agTodayCap(n.line) + " · " + dl.short, sub: dl.client || agDealStatusLabel(dl.status), btn: "Open deal", action: { kind: "deal", id: dl.id }, at: null });
  });
  (d.overdue || []).forEach(function(t) { push({ tone: "amber", sub_rank: 1, word: "Since " + agTodayDateWord(t.due_date, local), title: t.title, sub: t.client || "To-do", btn: "Done", action: { kind: "task", id: t.id, client_id: t.client_id || null }, at: null }); });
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
  if (typeof agClyToday === "function") await agClyToday(env, user.id, local.date, schedule); /* ONBOARD-B3: Calendly bookings */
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
  try { const since = new Date(nowMs - AG_TODAY_LEAD_DAYS * 86400000).toISOString(); const r = await q("SELECT COUNT(*) AS n, SUM(CASE WHEN " + agNoReplySql("c") + " THEN 1 ELSE 0 END) AS u FROM ag_clients c WHERE c.user_id = ? AND c.archived_at IS NULL AND NOT " + SUBT + " AND c.created_at >= ? AND (c.source IS NULL OR c.source <> 'fub')", [user.id, since]); leads = { n: (r[0] && r[0].n) || 0, uncontacted: (r[0] && r[0].u) || 0 }; } catch (e) { leads = { n: 0, uncontacted: 0 }; }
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
  try { const g = await agSoloGci(env, user, local); if (g) { d.gci = g; tiles.gci = { n: g.goal ? g.pace.pct + "%" : "$" + g.gci.toLocaleString("en-CA"), sub: g.goal ? "$" + g.gci.toLocaleString("en-CA") + " of $" + g.goal.toLocaleString("en-CA") + " · " + g.pace.label : "GCI this year · set a goal under More" }; } } catch (e) { d.gci_error = agClip(String(e && e.message || e), 160); } /* P4 */
  return Object.assign(d, { v2: AG_TODAY_V2, summary_v1: d.summary, summary: summary, tiles: tiles, needs: needs, needs_count: needs.length, schedule: schedule, pipeline: pipeline, buyers: buyerRows, closings: closings, touch: touch, leads: leads });
}

/* ---------- P2: Team Today + Team view (2026-12-03) ----------
   The owner of a Team or Brokerage tenant switches Today to "Team": tiles, "Needs the team lead", agent performance for a period,
   everyone's schedule today, shared team facts. Members never get this payload (403). Speed to lead counts only replies sent from
   NRG Agent (drafted reply created -> sent); calls from a personal phone are invisible, and the tile says so. */
const AG_TEAM_PERIODS = ["week", "month", "quarter", "last_week"];
const AG_TEAM_LEAD_WAIT_MIN = 15, AG_TEAM_LISTING_REVIEW_DAYS = 30, AG_TEAM_FACTS_MAX = 2000;
function agTeamPeriodStart(period, local) {
  const d = new Date(local.date + "T12:00:00Z");
  if (period === "week") { const dow = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - dow); }
  else if (period === "quarter") { d.setUTCMonth(Math.floor(d.getUTCMonth() / 3) * 3, 1); }
  else d.setUTCDate(1);
  return d.toISOString().slice(0, 10);
}
function agTeamPeriodLabel(period) { return period === "week" ? "This week" : period === "quarter" ? "This quarter" : period === "last_week" ? "Last week" : "This month"; }
function agTeamPeriodRange(period, local) { /* P4: last_week = Monday to Sunday before this week; every other period runs to now */
  if (period === "last_week") { const thisMon = agTeamPeriodStart("week", local); return { from: agAddDays(thisMon, -7), to: thisMon }; }
  return { from: agTeamPeriodStart(period, local), to: null };
}
function agTodayMedian(arr) { if (!arr.length) return null; const a = arr.slice().sort(function(x, y) { return x - y; }); const m = Math.floor(a.length / 2); return a.length % 2 ? a[m] : Math.round((a[m - 1] + a[m]) / 2); }
function agTodayMinutesLabel(m) { if (m == null) return "—"; if (m < 60) return m + " min"; if (m < 1440) return Math.floor(m / 60) + " h " + String(m % 60).padStart(2, "0"); return Math.round(m / 1440) + " d"; }
function agTeamFacts(tenant) { try { return agClip(agTenantSettings(tenant).team_facts || "", AG_TEAM_FACTS_MAX); } catch (e) { return ""; } }

async function agTeamToday(env, user, tenant, local, period, opts) {
  opts = opts || {}; /* P5: opts.members = a team's members (lead or owner looking at one team), opts.group = {id, name}, opts.can_reassign */
  const q = async function(sql, args) { const st = env.DB.prepare(sql); return ((await st.bind.apply(st, args).all()).results) || []; };
  period = AG_TEAM_PERIODS.indexOf(period) >= 0 ? period : "month";
  const nowMs = Date.now(), SUBT = typeof agSubOnlySql === "function" ? agSubOnlySql("c") : "0";
  const members = opts.members || await agTeamMembers(env, tenant.id), canReassign = opts.can_reassign !== false;
  const ids = members.map(function(m) { return m.id; }), ph = ids.map(function() { return "?"; }).join(",");
  const byId = {}; members.forEach(function(m) { byId[m.id] = m; });
  const first = function(id) { return agTeamFirst(byId[id] || null); };
  const range = agTeamPeriodRange(period, local), sinceDate = range.from, since = new Date(sinceDate + "T05:00:00Z").toISOString(), until = range.to ? new Date(range.to + "T05:00:00Z").toISOString() : new Date(nowMs + 86400000).toISOString(); /* local midnight, Toronto; "to" only for last_week */
  const per = {}; ids.forEach(function(id) { per[id] = { id: id, name: byId[id].name || byId[id].email, email: byId[id].email, role: byId[id].role || "member", last_seen_at: byId[id].last_seen_at || null, me: id === user.id, new_leads: 0, not_contacted: 0, speed_min: null, showings: 0, under_contract: 0 }; });
  const speeds = {};
  try {
    const rows = await q("SELECT c.user_id, COUNT(*) AS n, SUM(CASE WHEN " + agNoReplySql("c") + " THEN 1 ELSE 0 END) AS u FROM ag_clients c WHERE c.user_id IN (" + ph + ") AND c.archived_at IS NULL AND NOT " + SUBT + " AND (c.source IS NULL OR c.source <> 'fub') AND ((c.created_at >= ? AND c.created_at < ?) OR (c.assigned_at >= ? AND c.assigned_at < ? AND c.assigned_by IS NOT NULL AND c.assigned_by <> c.user_id)) GROUP BY c.user_id", ids.concat([since, until, since, until]));
    rows.forEach(function(r) { if (per[r.user_id]) { per[r.user_id].new_leads = r.n || 0; per[r.user_id].not_contacted = r.u || 0; } });
  } catch (e) { /* older schema */ }
  try {
    const rows = await q("SELECT user_id, created_at, sent_at FROM ag_approvals WHERE user_id IN (" + ph + ") AND status = 'sent' AND lead_source IS NOT NULL AND sent_at >= ? AND sent_at < ?", ids.concat([since, until]));
    rows.forEach(function(r) { const m = Math.max(0, Math.round((new Date(r.sent_at).getTime() - new Date(r.created_at).getTime()) / 60000)); (speeds[r.user_id] = speeds[r.user_id] || []).push(m); });
    ids.forEach(function(id) { per[id].speed_min = agTodayMedian(speeds[id] || []); });
  } catch (e) { /* no approvals table */ }
  try { (await q("SELECT user_id, COUNT(*) AS n FROM ag_showings WHERE user_id IN (" + ph + ") AND status <> 'cancelled' AND start_at >= ? AND start_at < ? GROUP BY user_id", ids.concat([since, until]))).forEach(function(r) { if (per[r.user_id]) per[r.user_id].showings = r.n || 0; }); } catch (e) { /* no showings yet */ }
  try { (await q("SELECT user_id, COUNT(*) AS n FROM ag_deals WHERE user_id IN (" + ph + ") AND status IN ('conditional', 'firm') GROUP BY user_id", ids)).forEach(function(r) { if (per[r.user_id]) per[r.user_id].under_contract = r.n || 0; }); } catch (e) { /* no deals yet */ }
  const perf = ids.map(function(id) { return per[id]; });
  const allSpeeds = []; ids.forEach(function(id) { (speeds[id] || []).forEach(function(m) { allSpeeds.push(m); }); });
  const totals = { new_leads: perf.reduce(function(a, p) { return a + p.new_leads; }, 0), not_contacted: perf.reduce(function(a, p) { return a + p.not_contacted; }, 0), speed_min: agTodayMedian(allSpeeds), showings: perf.reduce(function(a, p) { return a + p.showings; }, 0), under_contract: perf.reduce(function(a, p) { return a + p.under_contract; }, 0) };
  perf.sort(function(a, b) { return (b.new_leads - a.new_leads) || (a.not_contacted - b.not_contacted) || ((a.speed_min == null ? 1e9 : a.speed_min) - (b.speed_min == null ? 1e9 : b.speed_min)); });
  /* needs the team lead */
  const needs = [], push = function(r) { needs.push(r); };
  let waiting = [];
  try { waiting = await q("SELECT c.id, c.name, c.created_at, c.user_id, c.assigned_at FROM ag_clients c WHERE c.user_id IN (" + ph + ") AND c.archived_at IS NULL AND " + agNoReplySql("c") + " AND (c.source = 'website' OR c.routed_at IS NOT NULL) AND c.created_at >= ? ORDER BY c.created_at LIMIT 10", ids.concat([new Date(nowMs - 7 * 86400000).toISOString()])); } catch (e) { waiting = []; }
  const unassigned = waiting.filter(function(c) { return c.user_id === tenant.owner_user_id && !c.assigned_at; });
  const rstate = typeof agRouteState === "function" ? await agRouteState(env, tenant) : null; /* P3 */
  waiting.slice(0, 4).forEach(function(c) {
    const min = Math.round((nowMs - new Date(c.created_at).getTime()) / 60000), mine = c.user_id === user.id;
    const canReassign2 = canReassign && rstate && rstate.effective && agRouteEligible(rstate, tenant, null, c.user_id).length > 0;
    push({ tone: min >= AG_TEAM_LEAD_WAIT_MIN ? "red" : "amber", word: "Waiting " + agTodayMinutesLabel(min), title: "Lead not replied to: " + c.name, sub: "Website lead · with " + (mine ? "you" : first(c.user_id)), btn: canReassign2 ? "Reassign" : mine ? "Open" : "Nudge", action: canReassign2 ? { kind: "reassign", id: c.id, name: c.name } : mine ? { kind: "client", id: c.id } : { kind: "nudge", user_id: c.user_id, text: "Website lead " + c.name + " has waited " + agTodayMinutesLabel(min) + " for a first reply." }, at: c.created_at });
  });
  let dealRows = [];
  try { dealRows = await q("SELECT d.*, c.name AS client_name FROM ag_deals d LEFT JOIN ag_clients c ON c.id = d.client_id WHERE d.tenant_id = ? AND d.user_id IN (" + ph + ") AND d.status NOT IN ('closed', 'dead') ORDER BY d.id DESC LIMIT 120", [tenant.id].concat(ids)); } catch (e) { dealRows = []; }
  let closingN = 0, closingVol = 0; const closeTo = agAddDays(local.date, AG_TODAY_CLOSING_DAYS);
  dealRows.forEach(function(dl) {
    if (dl.completion_date && dl.completion_date >= local.date && dl.completion_date <= closeTo) { closingN += 1; closingVol += Number(dl.price) || 0; }
    let n = null; try { n = agDealNext(dl, local); } catch (e) { n = null; }
    if (!n || n.diff == null || n.diff > 2) return;
    const mine = dl.user_id === user.id, title = agTodayCap(n.line) + " · " + agDealShort(dl);
    push({ tone: n.overdue ? "red" : "amber", word: n.overdue ? "Overdue" : n.diff === 0 ? "Today" : n.diff === 1 ? "Tomorrow" : "In 2 days", title: title, sub: (dl.client_name || agDealStatusLabel(dl.status)) + " · " + (mine ? "you" : first(dl.user_id)), btn: mine ? "Open deal" : "Nudge", action: mine ? { kind: "deal", id: dl.id } : { kind: "nudge", user_id: dl.user_id, text: title + " (" + (dl.client_name || "deal") + ")." }, at: null });
  });
  let listings = [];
  try { listings = await q("SELECT l.id, l.address, l.listed_at, l.user_id FROM ag_seller_listings l WHERE l.tenant_id = ? AND l.user_id IN (" + ph + ") AND l.status = 'active' AND l.listed_at IS NOT NULL AND l.listed_at <= ? ORDER BY l.listed_at LIMIT 6", [tenant.id].concat(ids, [agAddDays(local.date, -AG_TEAM_LISTING_REVIEW_DAYS)])); } catch (e) { listings = []; }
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
    if (typeof agClyToday === "function") await agClyToday(env, m.id, local.date, schedule, who); /* ONBOARD-B3: Calendly bookings */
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
  const payload = { ok: true, team: true, v2: AG_TODAY_V2, scope: "team", group: opts.group || null, team_name: opts.group ? opts.group.name : null, period: period, period_label: agTeamPeriodLabel(period), period_from: sinceDate, period_to: range.to || local.date, date: local.date, weekday: local.weekday, team_size: members.length, owner: true,
    greeting: (hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening") + (first_ ? ", " + first_ : "") + ".",
    summary: (opts.group ? opts.group.name + ": " : "Your team: ") + members.length + " agent" + (members.length === 1 ? "" : "s") + ". " + (parts.length ? agTodayCap(parts.join(", ")) + "." : "Nothing is waiting on you as the lead."),
    tiles: tiles, needs: needs, needs_count: needs.length, performance: perf, totals: totals, schedule: schedule, knowledge: { library_count: libCount, facts: agTeamFacts(tenant), can_edit: true },
    routing: rstate ? { effective: rstate.effective, on: rstate.cfg.on, no_reply_min: rstate.cfg.no_reply_min, alert_owner: rstate.cfg.alert_owner, rules: rstate.rules.length, lines: agRouteLines(rstate, tenant) } : null };
  try { await agTeamGci(env, tenant, user, local, payload); } catch (e) { payload.gci_error = agClip(String(e && e.message || e), 160); } /* P4 */
  return payload;
}

/* /api/team/nudge {user_id, text}: a push to a teammate from the owner (and a line in their chat), nothing else. */
async function agTeamNudge(env, user, tenant, b) {
  const sc = typeof agTeamScopeFor === "function" ? await agTeamScopeFor(env, tenant, user) : { kind: agIsOwner(tenant, user) ? "owner" : "member", ids: [] };
  if (sc.kind === "member") return agJson({ ok: false, error: "Only the account owner or a team lead can nudge a teammate." }, 403);
  const id = Number(b.user_id) || 0, text = agClip(b.text, 240);
  if (sc.kind === "lead" && sc.ids.indexOf(id) < 0) return agJson({ ok: false, error: "Not on your team." }, 403);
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

/* ---------- P3: lead routing (2026-12-03; Roozbeh's decision 3: on by default once a team has 2+ members, round robin, 15-minute
   no-reply reassign with an alert to the lead, the owner can switch it off) ----------
   A new website or portal lead that matches nobody on the account used to land with the owner. With routing on, the rules below pick the
   holder (first match wins): round robin over the teammates who have signed in, or a named person. The lead's language is read from
   the message (Farsi, Arabic, Chinese, French, Spanish, else English) so a rule can send Farsi-speaking leads to one agent. Every move
   is logged (ag_events lead_routed / lead_reassigned); the 5-minute cron moves a routed lead to the next agent once, when nobody has
   replied after N minutes. The owner can reassign any lead by hand. Routing off = everything lands with the owner, as before. */
const AG_ROUTE_SOURCES = [["any", "Every lead"], ["website", "Website and chat leads"], ["portal", "Portal email leads"], ["seller", "Seller leads"], ["buyer", "Buyer leads"]];
const AG_ROUTE_LANGS = [["any", "Any language"], ["en", "English"], ["fr", "French"], ["fa", "Farsi"], ["ar", "Arabic"], ["zh", "Chinese"], ["es", "Spanish"]];
const AG_ROUTE_WAITS = [0, 10, 15, 30, 60], AG_ROUTE_DEFAULT_WAIT = 15, AG_ROUTE_MAX_RULES = 12, AG_ROUTE_SWEEP_HOURS = 24;
let agRouteColumnsDone = false;
async function agRouteEnsureColumns(env) {
  if (agRouteColumnsDone) return;
  const cols = ((await env.DB.prepare("PRAGMA table_info(ag_clients)").all()).results || []).map(function(c) { return c.name; });
  for (const col of [["language", "TEXT"], ["routed_at", "TEXT"], ["route_json", "TEXT"]]) {
    if (cols.indexOf(col[0]) < 0) { try { await env.DB.prepare("ALTER TABLE ag_clients ADD COLUMN " + col[0] + " " + col[1]).run(); } catch (e) { if (!/duplicate column/i.test(String(e && e.message || e))) throw e; } }
  }
  agRouteColumnsDone = true;
}
function agRouteDetectLang(text) {
  const t = String(text || ""); if (!t.trim()) return null;
  if (/[پچژگیک]/.test(t)) return "fa"; /* Persian-only letters */
  if (/[؀-ۿ]/.test(t)) return "ar";
  if (/[一-鿿㐀-䶿]/.test(t)) return "zh";
  const lower = " " + t.toLowerCase().replace(/[^a-zà-ÿ' ]+/g, " ") + " ";
  const hits = function(words) { return words.reduce(function(n, w) { return n + (lower.indexOf(" " + w + " ") >= 0 ? 1 : 0); }, 0); };
  const fr = hits(["bonjour", "merci", "je", "nous", "vous", "maison", "acheter", "vendre", "propriété", "visite", "appartement", "condo", "svp", "est", "une", "pour", "avec"]);
  const es = hits(["hola", "gracias", "quiero", "casa", "comprar", "vender", "propiedad", "visita", "por", "favor", "estoy", "buscando", "para", "con"]);
  if (fr >= 2 && fr > es) return "fr"; if (es >= 2 && es > fr) return "es";
  return "en";
}
function agRouteLangName(code) { const m = AG_ROUTE_LANGS.filter(function(l) { return l[0] === code; })[0]; return m ? m[1] : code; }
function agRouteSettings(tenant) {
  let r = {}; try { r = agTenantSettings(tenant).routing || {}; } catch (e) { r = {}; }
  return { on: typeof r.on === "boolean" ? r.on : null, no_reply_min: AG_ROUTE_WAITS.indexOf(Number(r.no_reply_min)) >= 0 ? Number(r.no_reply_min) : AG_ROUTE_DEFAULT_WAIT, alert_owner: r.alert_owner !== false, rules: Array.isArray(r.rules) ? r.rules : null, rr_cursor: Number(r.rr_cursor) || 0 };
}
function agRouteDefaultRules(tenant) { return [{ source: "seller", language: "any", to: "user:" + tenant.owner_user_id, pool: null }, { source: "any", language: "any", to: "round_robin", pool: null }]; }
async function agRouteState(env, tenant) {
  const members = await agTeamMembers(env, tenant.id), cfg = agRouteSettings(tenant);
  const effective = cfg.on === true ? members.length >= 2 : cfg.on === null ? members.length >= 2 : false;
  let groups = []; try { await agOfficeEnsure(env); groups = ((await env.DB.prepare("SELECT id, name FROM ag_groups WHERE tenant_id = ? ORDER BY id").bind(tenant.id).all()).results) || []; } catch (e) { groups = []; } /* P5 */
  return { members: members, cfg: cfg, effective: effective, rules: cfg.rules || agRouteDefaultRules(tenant), defaults: !cfg.rules, groups: groups };
}
function agRouteTags(lead) {
  const c = String(lead.category || ""), tags = [lead.origin === "portal" ? "portal" : "website"];
  if (/sell|evaluat|valuation/i.test(c)) tags.push("seller"); else if (/buy|listing|alert|saved|pre_approval|rent/i.test(c)) tags.push("buyer");
  return tags;
}
function agRouteEligible(state, tenant, pool, excludeId) {
  const ids = Array.isArray(pool) && pool.length ? pool.map(Number) : null;
  let list = state.members.filter(function(m) { return ids ? ids.indexOf(m.id) >= 0 : m.id !== tenant.owner_user_id; }).filter(function(m) { return (m.last_seen_at || m.id === tenant.owner_user_id) && m.id !== excludeId; });
  if (!list.length) list = state.members.filter(function(m) { return (m.last_seen_at || m.id === tenant.owner_user_id) && m.id !== excludeId; });
  return list;
}
async function agRouteNextRobin(env, tenant, state, pool, excludeId) {
  const list = agRouteEligible(state, tenant, pool, excludeId);
  if (!list.length) return null;
  const m = list[state.cfg.rr_cursor % list.length];
  const ts = agTenantSettings(tenant); ts.routing = Object.assign({}, ts.routing || {}, { rr_cursor: (state.cfg.rr_cursor + 1) % 1000000 });
  await agTenantSettingsSave(env, tenant, ts);
  return m;
}
/* Picks the holder for a brand-new lead. Returns null when routing is off or nothing matches (the lead stays with the owner). */
async function agRoutePick(env, tenant, lead, lang, opts) {
  opts = opts || {};
  const state = await agRouteState(env, tenant);
  if (!state.effective) return null;
  const tags = agRouteTags(lead);
  let idx = -1;
  for (let i = 0; i < state.rules.length; i++) { const r = state.rules[i]; if ((r.source === "any" || tags.indexOf(r.source) >= 0) && (!r.language || r.language === "any" || r.language === lang)) { idx = i; break; } }
  if (idx < 0) return null;
  const rule = state.rules[idx]; let target = null, how = "rule";
  if (rule.to === "round_robin") { target = await agRouteNextRobin(env, tenant, state, rule.pool, opts.exclude || null); how = "round_robin"; }
  else if (String(rule.to).indexOf("group:") === 0) { await agOfficeEnsure(env); const gid = parseInt(String(rule.to).slice(6), 10) || 0; const pool = (((await env.DB.prepare("SELECT id FROM ag_users WHERE tenant_id = ? AND group_id = ?").bind(tenant.id, gid).all()).results) || []).map(function(r) { return r.id; }); target = pool.length ? await agRouteNextRobin(env, tenant, state, pool, opts.exclude || null) : null; how = "team_robin"; } /* P5 */
  else { const uid = parseInt(String(rule.to).replace("user:", ""), 10) || 0; target = state.members.filter(function(m) { return m.id === uid; })[0] || null; }
  if (!target) return null;
  const row = await env.DB.prepare("SELECT * FROM ag_users WHERE id = ?").bind(target.id).first();
  if (!row) return null;
  return { user: row, rule: idx, how: how, lang: lang };
}
/* Bookkeeping on the new client row: language, routed_at + route_json (when routed), the hand-over marks when it went to a teammate. */
async function agRouteStamp(env, tenant, client, route, lang) {
  await agRouteEnsureColumns(env);
  const now = agNow();
  if (!route) { if (lang) await env.DB.prepare("UPDATE ag_clients SET language = ? WHERE id = ?").bind(lang, client.id).run(); return; }
  const toOwner = route.user.id === tenant.owner_user_id, info = { rule: route.rule, how: route.how, hops: 0, at: now };
  await env.DB.prepare("UPDATE ag_clients SET language = ?, routed_at = ?, route_json = ?, assigned_by = CASE WHEN ? = 1 THEN assigned_by ELSE ? END, assigned_at = CASE WHEN ? = 1 THEN assigned_at ELSE ? END, assigned_seen_at = CASE WHEN ? = 1 THEN assigned_seen_at ELSE NULL END WHERE id = ?")
    .bind(lang || null, now, JSON.stringify(info), toOwner ? 1 : 0, tenant.owner_user_id, toOwner ? 1 : 0, now, toOwner ? 1 : 0, client.id).run();
  await agLog(env, tenant.owner_user_id, "lead_routed", JSON.stringify({ client_id: client.id, name: client.name, to: route.user.id, to_name: agTeamFirst(route.user), how: route.how, rule: route.rule, lang: lang || null }));
}
/* The cron sweep: a routed lead nobody replied to within N minutes moves once to the next agent; the new holder is pushed, the owner alerted. */
async function agRouteSweep(env, local) {
  const out = { tenants: 0, moved: 0 };
  await agRouteEnsureColumns(env);
  const tenants = ((await env.DB.prepare("SELECT t.* FROM ag_tenants t WHERE (SELECT COUNT(*) FROM ag_users u WHERE u.tenant_id = t.id) >= 2").all()).results) || [];
  for (let i = 0; i < tenants.length; i++) {
    const tenant = tenants[i], state = await agRouteState(env, tenant);
    if (!state.effective || !state.cfg.no_reply_min) continue;
    out.tenants++;
    const ids = state.members.map(function(m) { return m.id; }), ph = ids.map(function() { return "?"; }).join(",");
    const cutoff = new Date(Date.now() - state.cfg.no_reply_min * 60000).toISOString(), floor = new Date(Date.now() - AG_ROUTE_SWEEP_HOURS * 3600000).toISOString();
    const st = env.DB.prepare("SELECT c.id, c.name, c.user_id, c.routed_at, c.route_json FROM ag_clients c WHERE c.user_id IN (" + ph + ") AND c.routed_at IS NOT NULL AND c.routed_at <= ? AND c.routed_at >= ? AND " + agNoReplySql("c") + " AND c.archived_at IS NULL ORDER BY c.routed_at LIMIT 20");
    const rows = ((await st.bind.apply(st, ids.concat([cutoff, floor])).all()).results) || [];
    for (let k = 0; k < rows.length; k++) {
      const c = rows[k]; let info = {}; try { info = c.route_json ? JSON.parse(c.route_json) : {}; } catch (e) { info = {}; }
      if ((info.hops || 0) >= 1) continue;
      const next = await agRouteNextRobin(env, tenant, state, null, c.user_id);
      if (!next || next.id === c.user_id) continue;
      const from = c.user_id, now = agNow();
      await agTeamMove(env, c.id, from, next.id, tenant.owner_user_id);
      await env.DB.prepare("UPDATE ag_clients SET routed_at = ?, route_json = ? WHERE id = ?").bind(now, JSON.stringify(Object.assign(info, { hops: (info.hops || 0) + 1, reassigned_at: now, from: from, why: "no reply in " + state.cfg.no_reply_min + " min" })), c.id).run();
      const fromM = state.members.filter(function(m) { return m.id === from; })[0];
      await agLog(env, tenant.owner_user_id, "lead_reassigned", JSON.stringify({ client_id: c.id, name: c.name, from: from, from_name: agTeamFirst(fromM), to: next.id, to_name: agTeamFirst(next), why: "no reply in " + state.cfg.no_reply_min + " min" }));
      try { await agPushUser(env, next.id, { title: "Lead for you: " + c.name, body: "Waited " + state.cfg.no_reply_min + " min with " + agTeamFirst(fromM) + " without a reply. The drafted reply is on your Today; tap Send.", url: "/?tab=today", tag: "lead-" + c.id, urgency: "high", ttl: 6 * 3600 }); } catch (e) { /* Today still shows it */ }
      if (state.cfg.alert_owner && tenant.owner_user_id !== next.id) { try { await agPushUser(env, tenant.owner_user_id, { title: "Lead reassigned: " + c.name, body: agTeamFirst(fromM) + " didn't reply in " + state.cfg.no_reply_min + " min; now with " + agTeamFirst(next) + ".", url: "/?tab=today", tag: "reassign-" + c.id, ttl: 6 * 3600 }); } catch (e) { /* best effort */ } }
      out.moved++;
    }
  }
  return out;
}
/* POST /api/team/reassign {client_id, user_id?}: the owner moves a lead by hand (to someone, or to the next agent in the round robin). */
async function agRouteReassignApi(env, user, tenant, b) {
  if (!agIsOwner(tenant, user)) return agJson({ ok: false, error: "Only the account owner can reassign a lead." }, 403);
  await agRouteEnsureColumns(env);
  const id = Number(b.client_id) || 0;
  const c = id ? await env.DB.prepare("SELECT c.* FROM ag_clients c JOIN ag_users u ON u.id = c.user_id WHERE c.id = ? AND u.tenant_id = ?").bind(id, tenant.id).first() : null;
  if (!c) return agJson({ ok: false, error: "That client isn't on your account." }, 404);
  const state = await agRouteState(env, tenant);
  let target = null;
  if (b.user_id) { target = state.members.filter(function(m) { return m.id === Number(b.user_id); })[0] || null; if (!target) return agJson({ ok: false, error: "Pick someone on your team." }, 400); if (!target.last_seen_at && target.id !== user.id) return agJson({ ok: false, error: agTeamFirst(target) + " can take leads after they sign in." }, 400); }
  else target = await agRouteNextRobin(env, tenant, state, null, c.user_id);
  if (!target) return agJson({ ok: false, error: "Nobody else on the team has signed in yet." }, 400);
  if (target.id === c.user_id) return agJson({ ok: true, unchanged: true, holder: { id: target.id, name: target.name || target.email }, text: c.name + " is already with " + (target.id === user.id ? "you" : agTeamFirst(target)) + "." });
  const from = c.user_id, now = agNow(); let info = {}; try { info = c.route_json ? JSON.parse(c.route_json) : {}; } catch (e) { info = {}; }
  await agTeamMove(env, c.id, from, target.id, user.id);
  await env.DB.prepare("UPDATE ag_clients SET routed_at = ?, route_json = ? WHERE id = ?").bind(now, JSON.stringify(Object.assign(info, { hops: (info.hops || 0) + 1, reassigned_at: now, from: from, why: "by " + agTeamFirst(user) })), c.id).run();
  const fromM = state.members.filter(function(m) { return m.id === from; })[0];
  await agLog(env, user.id, "lead_reassigned", JSON.stringify({ client_id: c.id, name: c.name, from: from, from_name: agTeamFirst(fromM), to: target.id, to_name: agTeamFirst(target), why: "by " + agTeamFirst(user) }));
  if (target.id !== user.id) { try { await agPushUser(env, target.id, { title: "Lead for you: " + c.name, body: agTeamFirst(user) + " moved " + c.name.split(" ")[0] + " to you. The drafted reply is on your Today.", url: "/?tab=today", tag: "lead-" + c.id, urgency: "high", ttl: 6 * 3600 }); } catch (e) { /* Today still shows it */ } }
  return agJson({ ok: true, client_id: c.id, holder: { id: target.id, name: target.name || target.email, me: target.id === user.id }, text: c.name + " is now with " + (target.id === user.id ? "you" : agTeamFirst(target)) + "." });
}
function agRouteLines(state, tenant) {
  const nameOf = function(id) { const m = state.members.filter(function(x) { return x.id === id; })[0]; return m ? (m.id === tenant.owner_user_id ? agTeamFirst(m) + " (owner)" : agTeamFirst(m)) : "someone"; };
  const lines = [];
  if (!state.effective) lines.push({ when: state.cfg.on === false ? "Routing is off" : "Routing starts with 2 teammates", to: "Every lead lands with you" });
  else state.rules.forEach(function(r) {
    const src = AG_ROUTE_SOURCES.filter(function(s) { return s[0] === r.source; })[0], when = (src ? src[1] : "Every lead") + (r.language && r.language !== "any" ? " in " + agRouteLangName(r.language) : "");
    const to = r.to === "round_robin" ? "Round robin · " + (agRouteEligible(state, tenant, r.pool, null).map(function(m) { return agTeamFirst(m); }).join(", ") || "nobody signed in yet") : String(r.to).indexOf("group:") === 0 ? ((state.groups || []).filter(function(g) { return "group:" + g.id === r.to; })[0] || { name: "a removed team" }).name + " · round robin" : nameOf(parseInt(String(r.to).replace("user:", ""), 10));
    lines.push({ when: when, to: to });
  });
  if (state.effective) lines.push({ when: state.cfg.no_reply_min ? "No reply in " + state.cfg.no_reply_min + " min" : "No-reply reassign", to: state.cfg.no_reply_min ? "Next agent" + (state.cfg.alert_owner ? " + alert you" : "") : "Off" });
  return lines;
}
async function agRouteLog(env, state, limit) {
  const ids = state.members.map(function(m) { return m.id; }); if (!ids.length) return [];
  const st = env.DB.prepare("SELECT type, detail, created_at FROM ag_events WHERE user_id IN (" + ids.map(function() { return "?"; }).join(",") + ") AND type IN ('lead_routed', 'lead_reassigned') ORDER BY id DESC LIMIT " + (limit || 12));
  const rows = ((await st.bind.apply(st, ids).all()).results) || [];
  return rows.map(function(r) { let d = {}; try { d = JSON.parse(r.detail || "{}"); } catch (e) { d = { name: r.detail }; }
    return { at: r.created_at, type: r.type, client_id: d.client_id || null, line: r.type === "lead_routed" ? (d.name || "Lead") + " → " + (d.to_name || "?") + (d.how === "round_robin" ? " (round robin)" : " (rule)") + (d.lang && d.lang !== "en" ? " · " + agRouteLangName(d.lang) : "") : (d.name || "Lead") + ": " + (d.from_name || "?") + " → " + (d.to_name || "?") + (d.why ? " · " + d.why : "") }; });
}
/* GET/POST /api/setup/team/routing (owner only) */
async function agRoutingApi(request, env, user, tenant, b) {
  if (!agIsOwner(tenant, user)) return agJson({ ok: false, error: "Only the account owner can see or change lead routing." }, 403);
  const state = await agRouteState(env, tenant);
  const pub = async function(text) { const s = await agRouteState(env, tenant); return agJson({ ok: true, text: text || null, config: { on: s.cfg.on, no_reply_min: s.cfg.no_reply_min, alert_owner: s.cfg.alert_owner }, effective: s.effective, defaults: s.defaults, rules: s.rules, lines: agRouteLines(s, tenant), members: s.members.map(function(m) { return { id: m.id, name: m.name || m.email, me: m.id === user.id, owner: m.id === tenant.owner_user_id, signed_in: !!m.last_seen_at }; }), groups: (s.groups || []).map(function(g) { return { id: g.id, name: g.name }; }), sources: AG_ROUTE_SOURCES, languages: AG_ROUTE_LANGS, waits: AG_ROUTE_WAITS, log: await agRouteLog(env, s, 12) }); };
  if (request.method === "GET") return pub(null);
  const memberIds = state.members.map(function(m) { return m.id; });
  const rulesIn = Array.isArray(b.rules) ? b.rules : null;
  if (!rulesIn) return agJson({ ok: false, error: "Send the rules as a list." }, 400);
  if (rulesIn.length > AG_ROUTE_MAX_RULES) return agJson({ ok: false, error: "Up to " + AG_ROUTE_MAX_RULES + " rules." }, 400);
  const rules = [];
  for (let i = 0; i < rulesIn.length; i++) {
    const r = rulesIn[i] || {}, source = String(r.source || "any"), language = String(r.language || "any"), to = String(r.to || "round_robin");
    if (!AG_ROUTE_SOURCES.some(function(s) { return s[0] === source; }) || !AG_ROUTE_LANGS.some(function(l) { return l[0] === language; })) return agJson({ ok: false, error: "Rule " + (i + 1) + " has an unknown lead type or language." }, 400);
    if (to !== "round_robin" && !(/^user:\d+$/.test(to) && memberIds.indexOf(parseInt(to.slice(5), 10)) >= 0) && !(/^group:\d+$/.test(to) && (state.groups || []).some(function(g) { return g.id === parseInt(to.slice(6), 10); }))) return agJson({ ok: false, error: "Rule " + (i + 1) + " sends leads to someone who isn't on the account." }, 400);
    const pool = Array.isArray(r.pool) ? r.pool.map(Number).filter(function(id) { return memberIds.indexOf(id) >= 0; }) : null;
    rules.push({ source: source, language: language, to: to, pool: pool && pool.length ? pool : null });
  }
  const ts = agTenantSettings(tenant);
  ts.routing = { on: typeof b.on === "boolean" ? b.on : null, no_reply_min: AG_ROUTE_WAITS.indexOf(Number(b.no_reply_min)) >= 0 ? Number(b.no_reply_min) : AG_ROUTE_DEFAULT_WAIT, alert_owner: b.alert_owner !== false, rules: rules, rr_cursor: state.cfg.rr_cursor, updated_at: agNow(), by: user.email };
  await agTenantSettingsSave(env, tenant, ts);
  await agLog(env, user.id, "team_routing", JSON.stringify({ on: ts.routing.on, rules: rules.length, no_reply_min: ts.routing.no_reply_min }));
  return pub(rules.length ? "Saved. New leads follow these rules from now on." : "Saved. With no rules, every lead lands with you.");
}

/* ---------- P4: goals, GCI, leaderboard, weekly team brief, CSV export (2026-12-03; Roozbeh's decision 4: numeric gross-side commission
   and split per deal, yearly goals per agent and team, amounts hidden by default, same rules as the OIH admin's Transactions and Goals) ----------
   GCI = the agent's gross side before the brokerage split, counted when a deal is Closed with a completion date in the year (OIH rule:
   "Possible never counted"). A split sends a share of one deal's commission to teammates. Pace compares the year-to-date share of the goal
   with the share of the year gone by, as the OIH admin does (±5 points = on pace). Amounts travel in the payload; the client hides them
   until the agent taps "Show amounts". */
const AG_GCI_MAX = 50000000, AG_GCI_DEAL_MAX = 5000000;
let agGciColumnsDone = false;
async function agGciEnsureColumns(env) {
  if (agGciColumnsDone) return;
  const cols = ((await env.DB.prepare("PRAGMA table_info(ag_deals)").all()).results || []).map(function(c) { return c.name; });
  for (const col of [["commission_amount", "INTEGER"], ["commission_split_json", "TEXT"]]) {
    if (cols.indexOf(col[0]) < 0) { try { await env.DB.prepare("ALTER TABLE ag_deals ADD COLUMN " + col[0] + " " + col[1]).run(); } catch (e) { if (!/duplicate column/i.test(String(e && e.message || e))) throw e; } }
  }
  agGciColumnsDone = true;
}
function agGciYear(local) { return String(local.date).slice(0, 4); }
function agGciPace(gci, goal, local) {
  if (!goal) return { pct: null, points: null, label: gci ? "no goal set" : "" };
  const y = parseInt(agGciYear(local), 10), start = Date.UTC(y, 0, 1), end = Date.UTC(y + 1, 0, 1), now = new Date(local.date + "T12:00:00Z").getTime();
  const elapsed = Math.min(1, Math.max(0, (now - start) / (end - start))), pct = Math.round(100 * gci / goal), points = Math.round(100 * (gci / goal - elapsed));
  return { pct: pct, points: points, elapsed_pct: Math.round(elapsed * 100), label: points > 5 ? points + " points ahead" : points < -5 ? (-points) + " points behind" : "on pace" };
}
function agGciSplitOf(d) { let s = null; try { s = d.commission_split_json ? JSON.parse(d.commission_split_json) : null; } catch (e) { s = null; } return Array.isArray(s) && s.length ? s : [{ user_id: d.user_id, pct: 100 }]; }
/* GCI this year and pending (Conditional/Firm) per user, splits honoured: every deal on the tenant is scanned, because a teammate's
   share can sit on a deal somebody else holds */
async function agGciRows(env, tenantId, ids, year) {
  await agGciEnsureColumns(env);
  const out = {}; ids.forEach(function(id) { out[id] = { gci: 0, pending: 0, closed_deals: 0 }; });
  if (!ids.length) return out;
  const rows = ((await env.DB.prepare("SELECT id, user_id, status, completion_date, commission_amount, commission_split_json FROM ag_deals WHERE tenant_id = ? AND commission_amount IS NOT NULL AND commission_amount > 0 AND ((status = 'closed' AND substr(COALESCE(completion_date, updated_at), 1, 4) = ?) OR status IN ('conditional', 'firm'))").bind(tenantId, year).all()).results) || [];
  rows.forEach(function(d) {
    const closed = d.status === "closed";
    agGciSplitOf(d).forEach(function(s) { const uid = Number(s.user_id), share = Math.round(Number(d.commission_amount) * (Number(s.pct) || 0) / 100); if (!out[uid]) return; if (closed) { out[uid].gci += share; if (uid === d.user_id) out[uid].closed_deals += 1; } else out[uid].pending += share; });
  });
  return out;
}
function agUserGoal(u, year) { try { const s = agSettings(u); return Math.round(Number((s.gci_goals || {})[year])) || 0; } catch (e) { return 0; } }
function agTeamGoal(tenant, year) { try { return Math.round(Number((agTenantSettings(tenant).team_gci_goals || {})[year])) || 0; } catch (e) { return 0; } }
/* GET /api/goals: the agent's own year */
async function agGoalsApi(env, user, local) {
  const tenant = await agTenantFor(env, user);
  const year = agGciYear(local), rows = await agGciRows(env, tenant.id, [user.id], year), g = rows[user.id] || { gci: 0, pending: 0, closed_deals: 0 }, goal = agUserGoal(user, year);
  return agJson({ ok: true, year: year, goal: goal, gci: g.gci, pending: g.pending, closed_deals: g.closed_deals, pace: agGciPace(g.gci, goal, local) });
}
/* /api/deals/<id>/commission GET + POST {amount, split: [{user_id, pct}]}: the holder, or the account owner for any deal on the tenant */
async function agDealCommissionApi(request, env, user, tenant, dealId, b) {
  await agGciEnsureColumns(env);
  const owner = agIsOwner(tenant, user);
  const d = owner ? await env.DB.prepare("SELECT d.* FROM ag_deals d JOIN ag_users u ON u.id = d.user_id WHERE d.id = ? AND (d.user_id = ? OR u.tenant_id = ?)").bind(dealId, user.id, tenant.id).first() : await env.DB.prepare("SELECT * FROM ag_deals WHERE id = ? AND user_id = ?").bind(dealId, user.id).first();
  if (!d) return agJson({ ok: false, error: "That deal isn't on your account." }, 404);
  const members = await agTeamMembers(env, tenant.id), names = {}; members.forEach(function(m) { names[m.id] = m.name || m.email; });
  const pub = function(text) { return agJson({ ok: true, text: text || null, deal_id: d.id, amount: d.commission_amount == null ? null : Number(d.commission_amount), split: agGciSplitOf(d).map(function(s) { return { user_id: Number(s.user_id), pct: Number(s.pct) || 0, name: names[Number(s.user_id)] || "someone", me: Number(s.user_id) === user.id }; }), counts: d.status === "closed" ? "closed" : (d.status === "conditional" || d.status === "firm") ? "pending" : "not yet", status: d.status, members: members.map(function(m) { return { id: m.id, name: m.name || m.email, me: m.id === user.id }; }), can_edit: true }); };
  if (request.method === "GET") return pub(null);
  const amount = b.amount === null || b.amount === "" ? null : Math.round(Number(b.amount));
  if (amount != null && !(amount >= 0 && amount <= AG_GCI_DEAL_MAX)) return agJson({ ok: false, error: "Enter the commission in dollars, up to " + AG_GCI_DEAL_MAX.toLocaleString("en-CA") + "." }, 400);
  let split = null;
  if (Array.isArray(b.split) && b.split.length) {
    split = b.split.map(function(s) { return { user_id: Number(s.user_id), pct: Math.round(Number(s.pct) * 100) / 100 }; });
    if (split.some(function(s) { return !members.some(function(m) { return m.id === s.user_id; }) || !(s.pct >= 0 && s.pct <= 100); })) return agJson({ ok: false, error: "Each share needs a teammate and a percentage from 0 to 100." }, 400);
    const sum = split.reduce(function(a, s) { return a + s.pct; }, 0);
    if (Math.abs(sum - 100) > 0.01) return agJson({ ok: false, error: "The shares add up to " + sum + "%, they need to make 100%." }, 400);
    if (split.length === 1 && split[0].user_id === d.user_id) split = null; /* the holder alone = no split */
  }
  d.commission_amount = amount; d.commission_split_json = split ? JSON.stringify(split) : null;
  await env.DB.prepare("UPDATE ag_deals SET commission_amount = ?, commission_split_json = ?, updated_at = ? WHERE id = ?").bind(amount, d.commission_split_json, agNow(), d.id).run();
  await agLog(env, user.id, "deal_commission", JSON.stringify({ deal_id: d.id, amount: amount, split: split }));
  return pub(amount == null ? "Commission cleared." : "Saved. " + (d.status === "closed" ? "It counts in this year's GCI." : d.status === "conditional" || d.status === "firm" ? "It shows as pending until the deal closes." : "It counts once the deal is Conditional, Firm or Closed."));
}
/* /api/setup/team/goals GET + POST {year, team_goal, agents: {user_id: goal}, team_brief}: the owner sets the team goal, each teammate's goal, the Monday brief */
async function agTeamGoalsApi(request, env, user, tenant, b, local) {
  if (!agIsOwner(tenant, user)) return agJson({ ok: false, error: "Only the account owner can set goals." }, 403);
  const year = /^\d{4}$/.test(String(b.year || "")) ? String(b.year) : agGciYear(local);
  if (request.method === "POST") {
    const ts = agTenantSettings(tenant);
    if (b.team_goal !== undefined) { const g = Math.round(Number(b.team_goal)) || 0; if (g < 0 || g > AG_GCI_MAX) return agJson({ ok: false, error: "Team goal out of range." }, 400); ts.team_gci_goals = Object.assign({}, ts.team_gci_goals || {}); ts.team_gci_goals[year] = g; }
    if (typeof b.team_brief === "boolean") ts.team_brief = b.team_brief;
    await agTenantSettingsSave(env, tenant, ts);
    if (b.agents && typeof b.agents === "object") {
      const members = await agTeamMembers(env, tenant.id);
      for (let i = 0; i < members.length; i++) {
        const m = members[i]; if (b.agents[m.id] === undefined) continue;
        const g = Math.round(Number(b.agents[m.id])) || 0; if (g < 0 || g > AG_GCI_MAX) continue;
        const row = await env.DB.prepare("SELECT * FROM ag_users WHERE id = ?").bind(m.id).first(); if (!row) continue;
        const cur = agSettings(row); cur.gci_goals = Object.assign({}, cur.gci_goals || {}); cur.gci_goals[year] = g;
        await env.DB.prepare("UPDATE ag_users SET settings_json = ? WHERE id = ?").bind(JSON.stringify(cur), m.id).run();
      }
    }
    await agLog(env, user.id, "team_goals", JSON.stringify({ year: year, team_goal: b.team_goal, agents: Object.keys(b.agents || {}).length, team_brief: b.team_brief }));
  }
  const members = await agTeamMembers(env, tenant.id), ids = members.map(function(m) { return m.id; }), rows = await agGciRows(env, tenant.id, ids, year), full = ((await env.DB.prepare("SELECT id, settings_json FROM ag_users WHERE tenant_id = ?").bind(tenant.id).all()).results) || [];
  const sj = {}; full.forEach(function(r) { sj[r.id] = r; });
  const teamGoal = agTeamGoal(tenant, year), teamGci = ids.reduce(function(a, id) { return a + (rows[id] ? rows[id].gci : 0); }, 0);
  return agJson({ ok: true, year: year, team_goal: teamGoal, team_gci: teamGci, team_pending: ids.reduce(function(a, id) { return a + (rows[id] ? rows[id].pending : 0); }, 0), pace: agGciPace(teamGci, teamGoal, local), team_brief: agTenantSettings(tenant).team_brief !== false,
    agents: members.map(function(m) { const goal = agUserGoal(sj[m.id] || m, year), g = rows[m.id] || { gci: 0, pending: 0 }; return { id: m.id, name: m.name || m.email, me: m.id === user.id, goal: goal, gci: g.gci, pending: g.pending, pct: goal ? Math.round(100 * g.gci / goal) : null }; }),
    text: request.method === "POST" ? "Saved." : null });
}
/* Adds GCI, goals and the rank to a team payload (called at the end of agTeamToday) */
async function agTeamGci(env, tenant, user, local, payload) {
  const year = agGciYear(local), ids = payload.performance.map(function(p) { return p.id; }), rows = await agGciRows(env, tenant.id, ids, year);
  const full = ((await env.DB.prepare("SELECT id, settings_json FROM ag_users WHERE tenant_id = ?").bind(tenant.id).all()).results) || []; const sj = {}; full.forEach(function(r) { sj[r.id] = r; });
  let any = false;
  payload.performance.forEach(function(p) { const g = rows[p.id] || { gci: 0, pending: 0 }; p.gci = g.gci; p.pending = g.pending; p.goal = agUserGoal(sj[p.id] || {}, year); p.gci_pct = p.goal ? Math.round(100 * g.gci / p.goal) : null; if (p.gci || p.goal || p.pending) any = true; });
  if (any) payload.performance.sort(function(a, b) { return (b.gci - a.gci) || (b.new_leads - a.new_leads) || (a.not_contacted - b.not_contacted); });
  payload.performance.forEach(function(p, i) { p.rank = i + 1; });
  const teamGoal = agTeamGoal(tenant, year), teamGci = payload.performance.reduce(function(a, p) { return a + p.gci; }, 0), teamPending = payload.performance.reduce(function(a, p) { return a + p.pending; }, 0);
  payload.totals.gci = teamGci; payload.totals.pending = teamPending; payload.totals.goal = teamGoal; payload.has_gci = any || teamGoal > 0;
  payload.gci = { year: year, gci: teamGci, pending: teamPending, goal: teamGoal, pace: agGciPace(teamGci, teamGoal, local) };
  payload.tiles.gci = { n: teamGoal ? Math.round(100 * teamGci / teamGoal) + "%" : (teamGci ? "$" + teamGci.toLocaleString("en-CA") : "—"), sub: teamGoal ? "$" + teamGci.toLocaleString("en-CA") + " of $" + teamGoal.toLocaleString("en-CA") + " · " + agGciPace(teamGci, teamGoal, local).label : (teamGci ? "GCI this year · no team goal yet" : "Set a team goal on the Team page") };
  return payload;
}
/* The solo GCI tile: shown when the agent has a goal or any commission this year */
async function agSoloGci(env, user, local) {
  const tenant = await agTenantFor(env, user);
  const year = agGciYear(local), rows = await agGciRows(env, tenant.id, [user.id], year), g = rows[user.id] || { gci: 0, pending: 0, closed_deals: 0 }, goal = agUserGoal(user, year);
  if (!goal && !g.gci && !g.pending) return null;
  return { year: year, gci: g.gci, pending: g.pending, goal: goal, closed_deals: g.closed_deals, pace: agGciPace(g.gci, goal, local) };
}
/* Monday team brief: templated (no AI cost), pushed to the owner and saved in their chat, once per week, at the owner's brief time */
function agWeekKey(local) { const d = new Date(local.date + "T12:00:00Z"); const dow = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - dow); return d.toISOString().slice(0, 10); }
async function agJobTeamBrief(env, user, local, force) {
  const tenant = await agTenantFor(env, user);
  if (tenant.owner_user_id !== user.id) return { skipped: "not owner" };
  const ts = agTenantSettings(tenant);
  if (ts.team_brief === false && !force) return { skipped: "off" };
  const members = await agTeamMembers(env, tenant.id);
  if (members.length < 2) return { skipped: "solo" };
  const week = agWeekKey(local);
  if (!force) {
    if (local.weekday !== "Monday") return { skipped: "not monday" };
    const settings = agSettings(user), at = agMinutes(settings.brief_time === "off" ? "07:30" : settings.brief_time), nowM = agMinutes(local.time);
    if (nowM < at || nowM >= at + 30 || ts.team_brief_last === week) return { skipped: "not now" };
  }
  const d = await agTeamToday(env, user, tenant, local, "last_week");
  const t = d.totals || {}, top = (d.performance || [])[0];
  const lines = ["Team brief · week of " + d.period_from + " · " + members.length + " agents"];
  lines.push("New leads " + (t.new_leads || 0) + " (" + (t.not_contacted || 0) + " still not contacted) · speed to lead " + agTodayMinutesLabel(t.speed_min) + " · showings " + (t.showings || 0) + " · under contract " + (t.under_contract || 0) + ".");
  if (d.gci && (d.gci.goal || d.gci.gci)) lines.push("GCI this year $" + Number(d.gci.gci).toLocaleString("en-CA") + (d.gci.goal ? " of $" + Number(d.gci.goal).toLocaleString("en-CA") + " · " + d.gci.pace.label : "") + (d.gci.pending ? " · $" + Number(d.gci.pending).toLocaleString("en-CA") + " pending" : "") + ".");
  if (top) lines.push("Top of the board: " + (top.me ? "you" : top.name) + " (" + top.new_leads + " new lead" + (top.new_leads === 1 ? "" : "s") + (top.gci ? ", $" + Number(top.gci).toLocaleString("en-CA") + " GCI" : "") + ").");
  (d.performance || []).filter(function(p) { return p.not_contacted > 0; }).slice(0, 3).forEach(function(p) { lines.push((p.me ? "You have" : p.name + " has") + " " + p.not_contacted + " lead" + (p.not_contacted === 1 ? "" : "s") + " without a reply."); });
  if (d.tiles && d.tiles.closings && d.tiles.closings.n) lines.push(d.tiles.closings.n + " closing" + (d.tiles.closings.n === 1 ? "" : "s") + " in the next 30 days" + (d.tiles.closings.sub && /volume/.test(d.tiles.closings.sub) ? " · " + d.tiles.closings.sub : "") + ".");
  if (d.needs_count) lines.push(d.needs_count + " thing" + (d.needs_count === 1 ? "" : "s") + " need" + (d.needs_count === 1 ? "s" : "") + " you on Team Today.");
  const text = lines.join("\n"), now = agNow();
  await env.DB.prepare("INSERT INTO ag_messages (user_id, role, text, cards_json, created_at) VALUES (?,?,?,?,?)").bind(user.id, "assistant", text, null, now).run();
  ts.team_brief_last = week; await agTenantSettingsSave(env, tenant, ts);
  let pushed = 0; try { pushed = await agPushUser(env, user.id, { title: "Your team brief", body: lines[1], url: "/?tab=today", tag: "team-brief", ttl: 12 * 3600 }); } catch (e) { pushed = 0; }
  await agLog(env, user.id, "team_brief", week);
  return { sent: true, pushed: pushed, week: week };
}
/* GET /api/team/export.csv?period=week|month|quarter (owner only) */
function agCsvCell(v) { const s = v == null ? "" : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
async function agTeamExportCsv(env, user, tenant, local, period) {
  if (!agIsOwner(tenant, user)) return agJson({ ok: false, error: "Only the account owner can export the team report." }, 403);
  const d = await agTeamToday(env, user, tenant, local, period);
  const head = ["Agent", "Email", "New leads", "Not contacted", "Speed to lead (min)", "Showings", "Under contract", "GCI this year", "Pending GCI", "Goal", "Goal %"];
  const rows = (d.performance || []).map(function(p) { return [p.name, p.email, p.new_leads, p.not_contacted, p.speed_min == null ? "" : p.speed_min, p.showings, p.under_contract, p.gci || 0, p.pending || 0, p.goal || "", p.gci_pct == null ? "" : p.gci_pct]; });
  const t = d.totals || {}; rows.push(["Team", "", t.new_leads || 0, t.not_contacted || 0, t.speed_min == null ? "" : t.speed_min, t.showings || 0, t.under_contract || 0, t.gci || 0, t.pending || 0, t.goal || "", t.goal ? Math.round(100 * (t.gci || 0) / t.goal) : ""]);
  const csv = [["NRG Agent team report", tenant.name, d.period_label, "from " + d.period_from, "to " + d.date]].concat([head]).concat(rows).map(function(r) { return r.map(agCsvCell).join(","); }).join("\r\n") + "\r\n";
  await agLog(env, user.id, "team_export", d.period);
  return new Response("﻿" + csv, { status: 200, headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": "attachment; filename=\"nrg-agent-team-" + d.period + "-" + d.date + ".csv\"", "cache-control": "no-store" } });
}

/* ---------- P5: brokerage console (2026-12-03; Roozbeh's decision 5: a "team lead" role and teams inside one tenant, in P5 only) ----------
   A Brokerage account is one tenant with teams (ag_groups). Roles: owner (the broker of record), lead (runs one team), member.
   The owner's Today gets an Office scope (every team) and can look at one team; a lead's Today gets a Team scope for their own team;
   members keep their own Today. The office view adds a compliance review queue built from the deal record (missing parties, deposit,
   legal description, outstanding signatures), teams at a glance, agents active today, an audit log read from ag_events, and routing
   rules that can send leads to a team (round robin inside it). Nothing here needs the forms program; the queue grows when 2A lands. */
let agOfficeColumnsDone = false;
async function agOfficeEnsure(env) {
  if (agOfficeColumnsDone) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS ag_groups (id INTEGER PRIMARY KEY AUTOINCREMENT, tenant_id INTEGER NOT NULL, name TEXT NOT NULL, lead_user_id INTEGER, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)").run();
  const add = async function(t, c, ty) { const cols = ((await env.DB.prepare("PRAGMA table_info(" + t + ")").all()).results || []).map(function(x) { return x.name; }); if (cols.indexOf(c) >= 0) return; try { await env.DB.prepare("ALTER TABLE " + t + " ADD COLUMN " + c + " " + ty).run(); } catch (e) { if (!/duplicate column/i.test(String(e && e.message || e))) throw e; } };
  await add("ag_users", "group_id", "INTEGER"); await add("ag_deals", "reviewed_at", "TEXT"); await add("ag_deals", "reviewed_by", "INTEGER");
  agOfficeColumnsDone = true;
}
async function agMembersFull(env, tenantId) { await agOfficeEnsure(env); return ((await env.DB.prepare("SELECT id, email, name, role, group_id, last_seen_at, created_at FROM ag_users WHERE tenant_id = ? ORDER BY id").bind(tenantId).all()).results) || []; }
async function agGroupsFor(env, tenant) {
  await agOfficeEnsure(env);
  const groups = ((await env.DB.prepare("SELECT * FROM ag_groups WHERE tenant_id = ? ORDER BY id").bind(tenant.id).all()).results) || [], members = await agMembersFull(env, tenant.id);
  const out = groups.map(function(g) { const ms = members.filter(function(m) { return m.group_id === g.id; }); const lead = ms.filter(function(m) { return m.id === g.lead_user_id; })[0] || null; return { id: g.id, name: g.name, lead_user_id: g.lead_user_id || null, lead: lead ? (lead.name || lead.email) : null, members: ms.map(function(m) { return { id: m.id, name: m.name || m.email, email: m.email, role: m.role || "member", last_seen_at: m.last_seen_at || null }; }) }; });
  return { groups: out, ungrouped: members.filter(function(m) { return !m.group_id || !groups.some(function(g) { return g.id === m.group_id; }); }).map(function(m) { return { id: m.id, name: m.name || m.email, email: m.email, role: m.role || "member", last_seen_at: m.last_seen_at || null }; }), members: members };
}
/* Who the user may look at as "team": the owner sees everyone, a lead their group (plus themselves), a member only themselves */
async function agTeamScopeFor(env, tenant, user) {
  const members = await agMembersFull(env, tenant.id), me = members.filter(function(m) { return m.id === user.id; })[0] || user;
  if (agIsOwner(tenant, user)) return { kind: "owner", ids: members.map(function(m) { return m.id; }), members: members, group: null };
  if ((me.role === "lead") && me.group_id) {
    const g = await env.DB.prepare("SELECT id, name FROM ag_groups WHERE id = ? AND tenant_id = ?").bind(me.group_id, tenant.id).first();
    if (g) { const ms = members.filter(function(m) { return m.group_id === g.id || m.id === user.id; }); return { kind: "lead", ids: ms.map(function(m) { return m.id; }), members: ms, group: { id: g.id, name: g.name } }; }
  }
  return { kind: "member", ids: [user.id], members: members.filter(function(m) { return m.id === user.id; }), group: null };
}
async function agGroupsApi(request, env, user, tenant, b) {
  const owner = agIsOwner(tenant, user);
  await agOfficeEnsure(env);
  const pub = async function(text) { const g = await agGroupsFor(env, tenant); return agJson({ ok: true, text: text || null, groups: g.groups, ungrouped: g.ungrouped, can_edit: owner, segment: tenant.segment }); };
  if (request.method === "GET") { const sc = await agTeamScopeFor(env, tenant, user); if (sc.kind === "member") return agJson({ ok: false, error: "Teams are set up by the account owner." }, 403); return pub(null); }
  if (!owner) return agJson({ ok: false, error: "Only the account owner can set up teams." }, 403);
  const action = String(b.action || ""), now = agNow();
  const member = async function(id) { return await env.DB.prepare("SELECT id, email, name, role, group_id FROM ag_users WHERE id = ? AND tenant_id = ?").bind(Number(id) || 0, tenant.id).first(); };
  const group = async function(id) { return await env.DB.prepare("SELECT * FROM ag_groups WHERE id = ? AND tenant_id = ?").bind(Number(id) || 0, tenant.id).first(); };
  if (action === "create") { const name = agClip(b.name, 60); if (!name) return agJson({ ok: false, error: "Give the team a name." }, 400); const n = ((await env.DB.prepare("SELECT COUNT(*) AS c FROM ag_groups WHERE tenant_id = ?").bind(tenant.id).first()) || {}).c || 0; if (n >= 20) return agJson({ ok: false, error: "Up to 20 teams." }, 400); await env.DB.prepare("INSERT INTO ag_groups (tenant_id, name, created_at, updated_at) VALUES (?,?,?,?)").bind(tenant.id, name, now, now).run(); await agLog(env, user.id, "team_group", "create " + name); return pub("Team " + name + " added. Move agents into it from Manage."); }
  if (action === "rename") { const g = await group(b.id), name = agClip(b.name, 60); if (!g) return agJson({ ok: false, error: "No such team." }, 404); if (!name) return agJson({ ok: false, error: "Give the team a name." }, 400); await env.DB.prepare("UPDATE ag_groups SET name = ?, updated_at = ? WHERE id = ?").bind(name, now, g.id).run(); await agLog(env, user.id, "team_group", "rename " + g.name + " -> " + name); return pub("Renamed."); }
  if (action === "delete") { const g = await group(b.id); if (!g) return agJson({ ok: false, error: "No such team." }, 404); await env.DB.prepare("UPDATE ag_users SET group_id = NULL, role = CASE WHEN role = 'lead' THEN 'member' ELSE role END WHERE tenant_id = ? AND group_id = ?").bind(tenant.id, g.id).run(); await env.DB.prepare("DELETE FROM ag_groups WHERE id = ?").bind(g.id).run(); await agLog(env, user.id, "team_group", "delete " + g.name); return pub("Team " + g.name + " removed; its agents are on the office list again."); }
  if (action === "move") {
    const m = await member(b.user_id); if (!m) return agJson({ ok: false, error: "Not on your account." }, 404);
    const g = b.group_id ? await group(b.group_id) : null; if (b.group_id && !g) return agJson({ ok: false, error: "No such team." }, 404);
    if (m.role === "lead" && m.group_id && (!g || g.id !== m.group_id)) { await env.DB.prepare("UPDATE ag_groups SET lead_user_id = NULL, updated_at = ? WHERE id = ? AND lead_user_id = ?").bind(now, m.group_id, m.id).run(); await env.DB.prepare("UPDATE ag_users SET role = 'member' WHERE id = ?").bind(m.id).run(); }
    await env.DB.prepare("UPDATE ag_users SET group_id = ? WHERE id = ?").bind(g ? g.id : null, m.id).run();
    await agLog(env, user.id, "team_group", "move " + m.email + " -> " + (g ? g.name : "no team"));
    return pub((m.name || m.email) + (g ? " is now on " + g.name + "." : " is on no team."));
  }
  if (action === "role") {
    const m = await member(b.user_id); if (!m) return agJson({ ok: false, error: "Not on your account." }, 404);
    if (m.id === tenant.owner_user_id || m.role === "owner") return agJson({ ok: false, error: "The account owner's role doesn't change here." }, 400);
    const role = b.role === "lead" ? "lead" : "member";
    if (role === "lead") { if (!m.group_id) return agJson({ ok: false, error: "Put " + (m.name || m.email) + " on a team first; a lead runs one team." }, 400); await env.DB.prepare("UPDATE ag_users SET role = 'member' WHERE tenant_id = ? AND group_id = ? AND role = 'lead' AND id <> ?").bind(tenant.id, m.group_id, m.id).run(); await env.DB.prepare("UPDATE ag_groups SET lead_user_id = ?, updated_at = ? WHERE id = ?").bind(m.id, now, m.group_id).run(); }
    else await env.DB.prepare("UPDATE ag_groups SET lead_user_id = NULL, updated_at = ? WHERE tenant_id = ? AND lead_user_id = ?").bind(now, tenant.id, m.id).run();
    await env.DB.prepare("UPDATE ag_users SET role = ? WHERE id = ?").bind(role, m.id).run();
    await agLog(env, user.id, "team_group", "role " + m.email + " -> " + role);
    return pub((m.name || m.email) + (role === "lead" ? " now leads their team: they see the team's Today and can hand clients around inside it." : " is a member again."));
  }
  return agJson({ ok: false, error: "Unknown action." }, 400);
}
/* The compliance review queue: deals Conditional, Firm or Closed in the last 90 days, not yet reviewed, with what the record still lacks */
const AG_REVIEW_LABELS = /^(Legal description|PIN|Deposit|Lawyer|Completion date|Irrevocable until|Buyer|Seller|Co-|Registrant|RECO|Brokerage|Purchase price|List price|Property address)/;
async function agReviewQueue(env, user, tenant, local, members) {
  await agOfficeEnsure(env);
  const ids = members.map(function(m) { return m.id; }); if (!ids.length) return [];
  const ph = ids.map(function() { return "?"; }).join(","), since = agAddDays(local.date, -90);
  const st = env.DB.prepare("SELECT d.*, c.name AS client_name FROM ag_deals d LEFT JOIN ag_clients c ON c.id = d.client_id WHERE d.tenant_id = ? AND d.user_id IN (" + ph + ") AND d.reviewed_at IS NULL AND (d.status IN ('conditional', 'firm') OR (d.status = 'closed' AND substr(COALESCE(d.completion_date, d.updated_at), 1, 10) >= ?)) ORDER BY d.updated_at DESC LIMIT 30");
  const rows = ((await st.bind.apply(st, [tenant.id].concat(ids, [since])).all()).results) || [];
  const users = {}; (((await env.DB.prepare("SELECT * FROM ag_users WHERE tenant_id = ?").bind(tenant.id).all()).results) || []).forEach(function(u) { users[u.id] = u; });
  const out = [];
  for (let i = 0; i < rows.length; i++) {
    const d = rows[i], holder = users[d.user_id] || user;
    try { d.parties = await agDealParties(env, d.id); } catch (e) { d.parties = []; }
    let missing = []; try { missing = agDealCounts(agDealFacts(d, agDealCtx(holder, tenant), null)).missing || []; } catch (e) { missing = []; }
    const compliance = missing.filter(function(l) { return AG_REVIEW_LABELS.test(l); });
    let outstanding = 0; try { outstanding = ((await env.DB.prepare("SELECT COUNT(*) AS c FROM ag_forms WHERE deal_id = ? AND esign_status IN ('sent', 'viewed')").bind(d.id).first()) || {}).c || 0; } catch (e) { outstanding = 0; }
    out.push({ deal_id: d.id, short: agDealShort(d), status: d.status, status_label: agDealStatusLabel(d.status), holder_id: d.user_id, holder: agTeamFirst(holder), mine: d.user_id === user.id, client: d.client_name || null, missing: compliance.slice(0, 4), missing_n: compliance.length, outstanding_forms: outstanding, complete: !compliance.length && !outstanding, updated_at: d.updated_at });
  }
  out.sort(function(a, b) { return (a.complete ? 1 : 0) - (b.complete ? 1 : 0) || (b.status === "closed" ? 1 : 0) - (a.status === "closed" ? 1 : 0); });
  return out;
}
async function agDealReviewApi(env, user, tenant, dealId, b) {
  if (!agIsOwner(tenant, user)) return agJson({ ok: false, error: "Only the account owner reviews deals." }, 403);
  await agOfficeEnsure(env);
  const d = await env.DB.prepare("SELECT d.id, d.user_id, d.property_address FROM ag_deals d JOIN ag_users u ON u.id = d.user_id WHERE d.id = ? AND u.tenant_id = ?").bind(dealId, tenant.id).first();
  if (!d) return agJson({ ok: false, error: "That deal isn't on your account." }, 404);
  const approved = b.approved !== false;
  await env.DB.prepare("UPDATE ag_deals SET reviewed_at = ?, reviewed_by = ? WHERE id = ?").bind(approved ? agNow() : null, approved ? user.id : null, d.id).run();
  await agLog(env, user.id, "deal_reviewed", JSON.stringify({ deal_id: d.id, address: d.property_address, approved: approved }));
  return agJson({ ok: true, deal_id: d.id, approved: approved, text: approved ? agDealShort(d) + " reviewed and off the queue." : agDealShort(d) + " is back in the review queue." });
}
/* Audit log: every event by anyone on the account, grouped for the filter chips */
const AG_AUDIT_GROUPS = { sends: /^(mail_sent|sms_sent|whatsapp_sent|showing_auto_sent|showing_auto_reply|seller_report|seller_updates)/, handovers: /^(client_assigned|lead_routed|lead_reassigned|team_nudge)/, deals: /^(deal_|form_prefilled|document$|cma|deal_reviewed)/, routing: /^(team_routing|lead_routed|lead_reassigned|route_error|lead_in)/, exports: /^(team_export|account_exported|audit_export)/, signins: /^(signed_in|code_sent|push_subscribed|connected|connection_disconnected|team_invited|team_removed)/, settings: /^(setup_|team_|tenant_|feed_requested|deal_commission|client_kind)/ };
function agAuditGroupOf(type) { const ks = Object.keys(AG_AUDIT_GROUPS); for (let i = 0; i < ks.length; i++) if (AG_AUDIT_GROUPS[ks[i]].test(type)) return ks[i]; return "other"; }
async function agAuditRows(env, tenant, members, type, limit) {
  const ids = members.map(function(m) { return m.id; }); if (!ids.length) return [];
  const names = {}; members.forEach(function(m) { names[m.id] = m.name || m.email; });
  const st = env.DB.prepare("SELECT id, user_id, type, detail, created_at FROM ag_events WHERE user_id IN (" + ids.map(function() { return "?"; }).join(",") + ") AND type NOT IN ('job_usage', 'job_deferred', 'cap_hit') ORDER BY id DESC LIMIT 600");
  const rows = ((await st.bind.apply(st, ids).all()).results) || [];
  return rows.map(function(r) { return { id: r.id, at: r.created_at, user_id: r.user_id, who: names[r.user_id] || "someone", type: r.type, group: agAuditGroupOf(r.type), detail: agClip(String(r.detail || "").replace(/\s+/g, " "), 160) }; }).filter(function(r) { return !type || type === "all" || r.group === type; }).slice(0, limit || 50);
}
async function agAuditApi(env, user, tenant, url, csv) {
  if (!agIsOwner(tenant, user)) return agJson({ ok: false, error: "Only the account owner reads the audit log." }, 403);
  const type = url.searchParams.get("type") || "all", limit = Math.min(200, Math.max(1, parseInt(url.searchParams.get("limit") || "50", 10) || 50));
  const rows = await agAuditRows(env, tenant, await agMembersFull(env, tenant.id), type, csv ? 200 : limit);
  if (!csv) return agJson({ ok: true, type: type, groups: Object.keys(AG_AUDIT_GROUPS).concat(["other"]), events: rows });
  await agLog(env, user.id, "audit_export", type);
  const lines = [["When (UTC)", "Who", "Group", "Type", "Detail"]].concat(rows.map(function(r) { return [r.at, r.who, r.group, r.type, r.detail]; })).map(function(r) { return r.map(agCsvCell).join(","); }).join("\r\n") + "\r\n";
  return new Response("﻿" + lines, { status: 200, headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": "attachment; filename=\"nrg-agent-audit-" + type + ".csv\"", "cache-control": "no-store" } });
}
/* Office extras on top of a team payload (owner, scope=office): teams at a glance, agents active today, the review queue, the audit tail */
async function agOfficeExtras(env, user, tenant, local, payload) {
  const g = await agGroupsFor(env, tenant), byUser = {}; g.groups.forEach(function(gr) { gr.members.forEach(function(m) { byUser[m.id] = gr; }); });
  payload.performance.forEach(function(p) { p.team = byUser[p.id] ? byUser[p.id].name : "No team"; p.team_id = byUser[p.id] ? byUser[p.id].id : 0; });
  const buckets = {}; payload.performance.forEach(function(p) { const k = p.team_id || 0; const b = buckets[k] = buckets[k] || { id: k, name: p.team, lead: byUser[p.id] ? byUser[p.id].lead : null, agents: 0, new_leads: 0, not_contacted: 0, speeds: [], showings: 0, under_contract: 0, gci: 0, pending: 0, goal: 0 }; b.agents += 1; b.new_leads += p.new_leads; b.not_contacted += p.not_contacted; if (p.speed_min != null) b.speeds.push(p.speed_min); b.showings += p.showings; b.under_contract += p.under_contract; b.gci += p.gci || 0; b.pending += p.pending || 0; b.goal += p.goal || 0; });
  payload.teams = Object.keys(buckets).map(function(k) { const b = buckets[k]; b.speed_min = agTodayMedian(b.speeds); delete b.speeds; return b; }).sort(function(a, b) { return (a.id === 0 ? 1 : 0) - (b.id === 0 ? 1 : 0) || b.gci - a.gci || b.new_leads - a.new_leads; });
  const dayStart = new Date(local.date + "T05:00:00Z").toISOString(), members = g.members;
  payload.office = { agents: members.length, teams: g.groups.length, active_today: members.filter(function(m) { return m.last_seen_at && m.last_seen_at >= dayStart; }).length, never_signed_in: members.filter(function(m) { return !m.last_seen_at && m.id !== tenant.owner_user_id; }).length, groups: g.groups.map(function(x) { return { id: x.id, name: x.name, lead: x.lead, agents: x.members.length }; }) };
  payload.review = await agReviewQueue(env, user, tenant, local, members);
  payload.audit = await agAuditRows(env, tenant, members, "all", 6);
  const compl = payload.review.filter(function(r) { return !r.complete; }).length, ready = payload.review.filter(function(r) { return r.complete; }).length;
  payload.tiles.review = { n: payload.review.length, sub: payload.review.length ? (compl ? compl + " missing records" : "") + (compl && ready ? " · " : "") + (ready ? ready + " ready to approve" : "") : "Nothing waiting" };
  payload.tiles.active = { n: payload.office.active_today + " / " + payload.office.agents, sub: payload.office.never_signed_in ? payload.office.never_signed_in + " never signed in" : "Agents active today" };
  const rows = [];
  payload.review.slice(0, 6).forEach(function(r) {
    if (r.complete) rows.push({ tone: "green", word: "Approve", title: "Deal record complete · " + r.short, sub: (r.client ? r.client + " · " : "") + r.status_label + " · " + (r.mine ? "you" : r.holder), btn: "Approve", action: { kind: "review", id: r.deal_id, name: r.short }, at: null });
    else rows.push({ tone: r.status === "closed" ? "red" : "amber", word: r.status === "closed" ? "Review" : "Today", title: (r.outstanding_forms && !r.missing.length ? "Signature outstanding" : "Missing " + r.missing.slice(0, 2).join(", ").toLowerCase() + (r.missing_n > 2 ? " +" + (r.missing_n - 2) : "")) + " · " + r.short, sub: (r.client ? r.client + " · " : "") + r.status_label + " · " + (r.mine ? "you" : r.holder), btn: r.mine ? "Open deal" : "Request", action: r.mine ? { kind: "deal", id: r.deal_id } : { kind: "nudge", user_id: r.holder_id, text: "Compliance review of " + r.short + ": please complete " + (r.missing.length ? r.missing.join(", ") : "the outstanding signature") + "." }, at: null });
  });
  if (payload.office.never_signed_in) rows.push({ tone: "grey", word: "Invited", title: payload.office.never_signed_in + " agent" + (payload.office.never_signed_in === 1 ? "" : "s") + " never signed in", sub: "Resend the invite from More → Team → Manage", btn: "Team", action: { kind: "team" }, at: null });
  payload.needs = rows.concat(payload.needs); payload.needs_count = payload.needs.length; payload.tiles.needs = { n: payload.needs_count, sub: payload.needs_count ? "Across the office" : "All clear" };
  const parts = []; if (compl) parts.push(compl + " deal" + (compl === 1 ? "" : "s") + " missing records"); if (ready) parts.push(ready + " ready to approve"); if (payload.office.never_signed_in) parts.push(payload.office.never_signed_in + " never signed in");
  payload.summary = "Your office: " + payload.office.agents + " agents in " + payload.office.teams + " team" + (payload.office.teams === 1 ? "" : "s") + ", " + payload.office.active_today + " active today. " + (parts.length ? agTodayCap(parts.join(", ")) + "." : "The review queue is empty.");
  payload.scope = "office";
  return payload;
}
