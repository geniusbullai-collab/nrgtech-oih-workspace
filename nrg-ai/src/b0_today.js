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
