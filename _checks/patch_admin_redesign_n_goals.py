#!/usr/bin/env python3
"""OIH admin redesign round 2, phase N (2026-12-02): Goals & GCI.

Approved by Roozbeh 2026-12-02. Structure, data, API, rules, states and a11y from the UX spec
OIH/Admin-Redesign/ux/2026-12-02-phase-n-goals-gci-spec.md; every visible string from the Content file
OIH/Admin-Redesign/copy/2026-12-02-phase-n-microcopy.md (keys gc.*, `_hidden` twins). Strings the spec needed that the
copy lacked are written by Tech in the same voice and marked "Tech-written" in GC_T. Rome's rulings 2026-12-02:
pace = spec math (points of goal minus points of year, +-5 band, one constant) with the spec's words plus the copy's
weeks qualifier; no pace word with no goal, 0 closed deals, a past or next year, or Jan 1-14; one goal per calendar
year in D1 app_state `oih_gci_goal:{YYYY}` (never KV); the goal sheet shows the number she types even while amounts
are hidden; soft cap 2,000,000 ("Did you add an extra zero?"); month bars become deal counts when hidden; the card is
a dark full-width section first under the Today header.

What it does:
- Server: GET/POST /api/admin/gci (admin only, 401 before any D1 read, D1 only, every write clears the Today cache).
  GCI = L's one closed-this-year rule (outcome closed AND closing date in the year, Ottawa); typed amount wins over
  percent x price (L's txCalc); Expected = firm, not closed, closing in the year; Possible = conditional, never added;
  a deal with no commission is counted and named ("commission" / "price").
- Today: one more source (`gciLoad`, its own timeout and failure state) adds `gci` to the Today answer; the page
  draws `gcCardHtml` first under the header (guarded typeof swap in B's tdPageHtml).
- Page: sidebar item "Goals & GCI" under Business after Sold Listings, panel `goals`, year switcher, hero, missing
  note, month bars, Closed / Expected / Possible lists, goal sheet.
- The one L change (ruling 7): txOpenSheet(row, condId, {focus:'money', missing}) opens the Price & commission
  section even while amounts are hidden, scrolls to it and focuses the commission (or sale price) input. Done as
  guarded inline swaps inside L's page script; L's own code is otherwise untouched. N also wraps L's txTodayStale
  and txRenderAll (function rebinding at runtime, no text edit) so a deal saved from this page refreshes it and the
  Hide amounts switch re-draws it.

Stacked on L (which already lists ADMIN-REDESIGN-N in its LATER_PHASES, so L refuses --remove while N is applied).
N's own LATER_PHASES names ADMIN-REDESIGN-M. Anchors do not depend on patch_admin_tag_filter_merge.py.

Usage:
  python3 _checks/patch_admin_redesign_n_goals.py <path/to/worker.js>            apply (idempotent)
  python3 _checks/patch_admin_redesign_n_goals.py <path/to/worker.js> --remove   take it back out (original bytes)
  python3 _checks/patch_admin_redesign_n_goals.py <path/to/worker.js> --check    exit 0 applied, 1 absent, 2 partial
Smoke: _checks/smoke_admin_goals.cjs. Preview: _checks/preview/serve_admin_goals.cjs (real code, SQLite D1).
"""
import sys

TAG = "ADMIN-REDESIGN-N"
LATER_PHASES = ['ADMIN-REDESIGN-M:BEGIN']  # marker prefixes of phases stacked on this one (refuse --remove while present)

SERVER = r'''// --- Goals & GCI (OIH admin redesign phase N, 2026-12-02) -----------------------------------------------------
// One yearly goal in D1 app_state (oih_gci_goal:{YYYY}, JSON {amount, updatedAt}); never KV. Numbers are derived from
// phase L's deals at read time. Admin only; every write clears the Today cache.
const GCI_PACE_BAND_PTS = 5;          // on pace = within 5 points of the goal of where the year is (Rome 2026-12-02)
const GCI_QUIET_DAYS = 14;            // Jan 1-14: too early for a pace word (copy gc.pace.early)
const GCI_ROLLOVER_MONTH = 1;         // the "{last year} ended at" line shows in January (spec 3.3 E)
const GCI_NEXT_YEAR_FROM_MONTH = 12;  // next year's goal can be set from December 1, Ottawa
const GCI_GOAL_MIN = 1000, GCI_GOAL_MAX = 9999999, GCI_FIRST_YEAR = 2020;
const GCI_GOAL_KEY = "oih_gci_goal:";
// Same rule as L's page-script txCalc: a typed amount wins, else percent x price, else unknown (null).
function gciCalc(r) {
  if (r.commissionAmount != null) return Number(r.commissionAmount);
  if (r.commissionPct != null && r.salePrice != null) return Math.round(Number(r.salePrice) * Number(r.commissionPct) / 100);
  return null;
}
function gciMissing(r) { return gciCalc(r) != null ? null : (r.commissionPct != null && r.salePrice == null ? "price" : "commission"); }
// Which bucket of year Y a deal (txRow shape) falls in; closing date decides the year (L's one rule).
function gciBucket(r, year) {
  if (String(r.closeDate || "").slice(0, 4) !== String(year)) return null;
  if (r.outcome === "closed") return "closed";
  if (r.outcome) return null;
  if (r.stage === "firm") return "expected";
  if (r.stage === "conditional") return "possible";
  return null;
}
// Share of year Y gone by on Ottawa day z (Dec 2, 2026 = 336/365). Past years 1, future years 0.
function gciShare(z, year) {
  if (year < z.y) return 1;
  if (year > z.y) return 0;
  const start = clDayNum(year + "-01-01"), end = clDayNum((year + 1) + "-01-01");
  return (clDayNum(clTodayYmd(z)) - start + 1) / (end - start);
}
// Pace (spec 2.3): pct (whole percent of goal) minus the share of the year, in points. null = no pace word.
function gciPace(o) {
  if (!o.goal || !o.count || o.year !== o.z.y) return null;
  if (o.z.m === 1 && o.z.d <= GCI_QUIET_DAYS) return { word: null, quiet: true, diff: 0, weeks: 0 };
  const diff = Math.round((o.pct - o.share * 100) * 1e6) / 1e6;
  const word = diff >= GCI_PACE_BAND_PTS ? "ahead" : (diff <= -GCI_PACE_BAND_PTS ? "behind" : "on");
  const weeks = word === "on" ? 0 : Math.round(Math.abs(diff) / 100 * 52);
  return { word, quiet: false, diff: Math.round(diff * 10) / 10, weeks: weeks >= 1 ? weeks : 0 };
}
function gciEmptyBucket() { return { total: 0, count: 0, missing: 0 }; }
// Everything about year Y from the deal rows (pure; the smoke test calls it).
function gciBuild(rows, year, z, goal) {
  const b = { closed: gciEmptyBucket(), expected: gciEmptyBucket(), possible: gciEmptyBucket() };
  const deals = { closed: [], expected: [], possible: [] };
  const months = [];
  for (let m = 1; m <= 12; m++) months.push({ m, closed: 0, closedCount: 0, expected: 0, expectedCount: 0 });
  for (const r of rows) {
    const k = gciBucket(r, year);
    if (!k) continue;
    const gci = gciCalc(r), missing = gciMissing(r);
    b[k].count += 1; b[k].total += gci || 0; if (missing) b[k].missing += 1;
    deals[k].push(Object.assign({}, r, { gci, missing }));
    const mo = months[Number(String(r.closeDate).slice(5, 7)) - 1];
    if (mo && k === "closed") { mo.closed += gci || 0; mo.closedCount += 1; }
    if (mo && k === "expected") { mo.expected += gci || 0; mo.expectedCount += 1; }
  }
  const byDate = (dir) => (a, c) => (a.closeDate < c.closeDate ? -dir : (a.closeDate > c.closeDate ? dir : dir * (a.id - c.id)));
  deals.closed.sort(byDate(-1)); deals.expected.sort(byDate(1)); deals.possible.sort(byDate(1));
  const share = gciShare(z, year);
  const g = goal && goal.amount ? goal.amount : null;
  const pct = g ? Math.round(b.closed.total / g * 100) : null;
  const projected = b.closed.total + b.expected.total;
  return {
    yearShare: share, goal: g, goalUpdatedAt: goal ? goal.updatedAt || null : null, closed: b.closed, expected: b.expected, possible: b.possible,
    pct, reached: !!(g && b.closed.total >= g), projected, projectedPct: g ? Math.round(projected / g * 100) : null,
    // QA N-fix 4: pace from the exact percent (display stays rounded)
    pace: gciPace({ goal: g, count: b.closed.count, year, z, pct: g ? b.closed.total / g * 100 : null, share }),
    gap: g && year === z.y ? Math.round(Math.abs(b.closed.total - g * share)) : null,
    months, deals,
  };
}
function gciGoalParse(v) {
  let o = null; try { o = v ? JSON.parse(v) : null; } catch (err) { o = null; }
  return o && Number.isInteger(o.amount) && o.amount > 0 ? { amount: o.amount, updatedAt: Number(o.updatedAt) || null } : null;
}
// Goals for the given years, one D1 read.
async function gciGoals(env, years) {
  await ensureAppStateTable(env);
  const out = {};
  const keys = years.map((y) => GCI_GOAL_KEY + y);
  const r = await env.OIH_DB.prepare("SELECT key, value FROM app_state WHERE key IN (" + keys.map(() => "?").join(", ") + ")").bind(...keys).all();
  for (const row of r.results || []) out[Number(String(row.key).slice(GCI_GOAL_KEY.length))] = gciGoalParse(row.value);
  return out;
}
// Today's GCI card source (spec 1.6): this year's numbers, plus last year's in January.
async function gciLoad(env, { z }) {
  if (!env.OIH_DB) return { ok: false, error: "not_configured" };
  await txEnsure(env);
  const today = clTodayYmd(z);
  const raw = (await env.OIH_DB.prepare("SELECT * FROM oih_closings WHERE removed_at IS NULL AND close_date >= ? AND close_date < ? LIMIT 2000").bind((z.y - 1) + "-01-01", (z.y + 1) + "-01-01").all()).results || [];
  const rows = raw.map((r) => txRow(r, today));
  const goals = await gciGoals(env, [z.y, z.y - 1]);
  const c = gciBuild(rows, z.y, z, goals[z.y]);
  let prevYear = null;
  const p = gciBuild(rows, z.y - 1, z, goals[z.y - 1]);
  if (z.m === GCI_ROLLOVER_MONTH) prevYear = { year: z.y - 1, closed: p.closed.total, closedCount: p.closed.count, goal: p.goal, pct: p.pct };
  return { ok: true, year: z.y, today, goal: c.goal, closed: c.closed.total, closedCount: c.closed.count, missingClosed: c.closed.missing,
    pct: c.pct, reached: c.reached, yearShare: c.yearShare, pace: c.pace, prevYear, lastYearClosed: p.closed.total };
}
function gciIntIn(v) {
  if (typeof v === "number") return Number.isInteger(v) ? v : NaN;
  if (typeof v === "string" && /^[0-9]{1,9}$/.test(v)) return Number(v);
  return NaN;
}
// GET  /api/admin/gci?year=YYYY         -> the year's numbers, lists, months and goal (default: this year)
// POST {action:"goal", year, amount}     -> sets or replaces the goal; amount null removes it. { ok, year, goal }
async function handleAdminGci(request, env, opts) {
  const admin = await getAdminSessionUser(request, env);
  if (!admin) return jsonResponse({ error: "unauthorized" }, 401);
  if (!env.OIH_DB) return jsonResponse({ error: "not_configured" }, 503);
  const now = (opts && opts.now) || Date.now(), z = todayZone(now), today = clTodayYmd(z);
  const nextOpen = z.m >= GCI_NEXT_YEAR_FROM_MONTH, maxYear = z.y + (nextOpen ? 1 : 0);
  const yearOk = (y) => Number.isInteger(y) && y >= GCI_FIRST_YEAR && y <= maxYear;
  const url = new URL(request.url);
  if (request.method === "GET") {
    const q = url.searchParams.get("year");
    const year = q === null || q === "" ? z.y : (/^[0-9]{4}$/.test(q) ? Number(q) : NaN);
    if (!yearOk(year)) return jsonResponse({ error: "bad_year" }, 400);
    await txEnsure(env);
    await ensureAppStateTable(env);
    const raw = (await env.OIH_DB.prepare("SELECT * FROM oih_closings WHERE removed_at IS NULL ORDER BY close_date ASC LIMIT 5000").all()).results || [];
    const rows = raw.map((r) => txRow(r, today));
    const goals = {};
    const gr = await env.OIH_DB.prepare("SELECT key, value FROM app_state WHERE key LIKE 'oih_gci_goal:%'").all();
    for (const row of gr.results || []) { const y = Number(String(row.key).slice(GCI_GOAL_KEY.length)); const g = gciGoalParse(row.value); if (Number.isInteger(y) && g) goals[y] = g; }
    const ys = {}; ys[z.y] = 1; if (nextOpen) ys[z.y + 1] = 1;
    Object.keys(goals).forEach((y) => { if (yearOk(Number(y))) ys[y] = 1; });
    rows.forEach((r) => { const y = Number(String(r.closeDate || "").slice(0, 4)); if (r.outcome === "closed" && yearOk(y)) ys[y] = 1; });
    const b = gciBuild(rows, year, z, goals[year]);
    const p = gciBuild(rows, year - 1, z, goals[year - 1]);
    return jsonResponse(Object.assign({ ok: true, year, today, current: year === z.y, past: year < z.y, next: year > z.y, nextYearOpen: nextOpen, totalDeals: rows.length,
      prevYear: { year: year - 1, closed: p.closed.total, closedCount: p.closed.count, goal: p.goal, pct: p.pct },
      years: Object.keys(ys).map(Number).sort((a, c) => a - c) }, b));
  }
  if (request.method !== "POST") return jsonResponse({ error: "method_not_allowed" }, 405);
  let body; try { body = await request.json(); } catch (err) { return jsonResponse({ error: "bad_request" }, 400); }
  body = body && typeof body === "object" ? body : {};
  if (body.action !== "goal") return jsonResponse({ error: "bad_request" }, 400);
  const year = gciIntIn(body.year);
  if (!yearOk(year)) return jsonResponse({ ok: false, error: "bad_year" }, 400);
  if (!("amount" in body)) return jsonResponse({ ok: false, error: "bad_amount" }, 400);
  let goal = null;
  if (body.amount === null) {
    if (!(await appStateDelete(env, GCI_GOAL_KEY + year))) return jsonResponse({ ok: false, error: "save_failed" }, 500);
  } else {
    const amount = gciIntIn(body.amount);
    if (!Number.isInteger(amount) || amount < GCI_GOAL_MIN || amount > GCI_GOAL_MAX) return jsonResponse({ ok: false, error: "bad_amount" }, 400);
    if (!(await appStateSet(env, GCI_GOAL_KEY + year, JSON.stringify({ amount, updatedAt: now })))) return jsonResponse({ ok: false, error: "save_failed" }, 500);
    goal = amount;
  }
  await appStateDelete(env, TODAY_CACHE_KEY);
  return jsonResponse({ ok: true, year, goal });
}

// Page script for Goals & GCI, after phase L's (same IIFE). Uses B's td*, D's cl* and L's tx* helpers.
// Template-literal rules apply: no backslashes, backticks or dollar-brace in here.
const GC_ADMIN_JS = `
__GC_ADMIN_JS__
`;
'''

ADMIN_JS_BODY = r'''  // ---- Goals & GCI (OIH admin redesign phase N) ----
  // Strings word for word from OIH/Admin-Redesign/copy/2026-12-02-phase-n-microcopy.md. Keys marked "Tech-written" were
  // needed by the UX spec and are not in the copy file (same voice; listed in the phase N report for Content).
  // Rule (copy file): while Hide amounts is on, a key with a "_hidden" twin uses the twin.
  var GC_T = {
    'gc.nav.label': 'Goals & GCI',
    'gc.page.title': 'Goals & GCI',
    'gc.page.intro': 'Your gross commission this year, before the brokerage split. Only you see this page.',
    'gc.page.intro_year': 'Your gross commission in {year}, before the brokerage split. Only you see this page.', // Tech-written (QA N-fix 2)
    'gc.page.edit_goal': 'Edit goal',
    'gc.year.this': 'This year',
    'gc.year.prev_sr': 'Show {year}', 'gc.year.next_sr': 'Show {year}',
    'gc.year.group_sr': 'Year', // Tech-written
    'gc.year.past_note': '{year} is over. These are its final numbers.',
    'gc.state.loading': 'Loading your numbers…',
    'gc.state.error': 'Your numbers couldn’t load. Check your connection and try again.',
    'gc.state.retry': 'Try again',
    'gc.state.no_goal_title': 'No goal for {year} yet.',
    'gc.state.no_goal_sub': 'Set one number for the year and you’ll see how close you are, here and on Today.',
    'gc.state.no_goal_btn': 'Set a goal',
    'gc.state.no_closed_title': 'Nothing closed in {year} yet.',
    'gc.state.no_closed_sub': 'Deals count here once they close in Transactions & Conditions.',
    'gc.today.title': 'GCI this year',
    'gc.today.amount': '{ytd}', 'gc.today.amount_hidden': '{pct}%', 'gc.today.amount_hidden_nogoal': '{n} closed',
    'gc.today.goal_line': '{pct}% of {goal} goal', 'gc.today.goal_line_hidden': 'of your goal',
    'gc.today.goal_reached': 'Goal reached · {pct}% of {goal}', 'gc.today.goal_reached_hidden': 'Goal reached',
    'gc.today.nogoal_line.one': '1 deal closed · no goal set', 'gc.today.nogoal_line.other': '{n} deals closed · no goal set',
    'gc.today.nogoal_btn': 'Set a goal',
    'gc.today.missing.one': '1 deal without commission', 'gc.today.missing.other': '{k} deals without commission',
    'gc.today.rollover': '{last_year} ended at {pct}% of goal',
    'gc.today.rollover_nogoal': '{last_year} ended at {amount}', 'gc.today.rollover_nogoal_hidden': '{last_year} is closed. New year, new count.',
    'gc.today.newyear_btn': 'Set your {year} goal',
    'gc.today.deals.one': '1 deal closed', 'gc.today.deals.other': '{n} deals closed', // Tech-written (Rome ruling 6)
    'gc.today.add_deal': 'Add a closed deal in Transactions', // Tech-written (spec 3.3 D)
    // Pace: the spec's words (Rome ruling 1; Tech-written keys) plus the copy's weeks qualifier.
    'gc.pace.label.ahead': 'Ahead of pace', 'gc.pace.label.on': 'On pace', 'gc.pace.label.behind': 'Behind pace',
    'gc.pace.ahead.one': 'about 1 week ahead', 'gc.pace.ahead.other': 'about {n} weeks ahead',
    'gc.pace.behind.one': 'about 1 week behind', 'gc.pace.behind.other': 'about {n} weeks behind',
    'gc.pace.early': 'year just started',
    'gc.pace.gap_behind': '{gap} behind where {share}% of the year puts you', // Tech-written (spec 2.3)
    'gc.pace.gap_ahead': '{gap} ahead of where {share}% of the year puts you', // Tech-written (spec 2.3)
    'gc.goals.closed_label': 'Closed so far',
    'gc.goals.closed_label_year': 'Closed in {year}', // Tech-written (past and next year)
    'gc.goals.projected_label': 'Projected by year end',
    'gc.goals.pct_line': '{pct}% of your goal',
    'gc.goals.bar_sr': '{ytd} closed of a {goal} goal, {pct}%. {pace}.', 'gc.goals.bar_sr_hidden': '{pct}% of your goal closed. {pace}.',
    'gc.goals.with_firm.one': 'with 1 firm deal', 'gc.goals.with_firm.other': 'with {n} firm deals', // Tech-written
    'gc.goals.firm_deals.one': '1 firm deal', 'gc.goals.firm_deals.other': '{n} firm deals', // Tech-written
    'gc.goals.possible_sub.one': '1 conditional deal', 'gc.goals.possible_sub.other': '{n} conditional deals', // Tech-written
    'gc.month.title': 'By month', 'gc.month.title_hidden': 'Deals closed by month',
    'gc.month.bar_sr': '{month}: {amount} from {n} deals', 'gc.month.bar_sr.one': '{month}: {amount} from 1 deal',
    'gc.month.bar_sr_hidden': '{month}: {n} deals closed', 'gc.month.bar_sr_hidden.one': '{month}: 1 deal closed',
    'gc.month.bar_sr_zero': '{month}: nothing closed',
    'gc.month.expected_sr': '{amount} expected', // Tech-written (spec 2.5)
    'gc.month.expected_sr_hidden.one': '1 firm deal expected', 'gc.month.expected_sr_hidden.other': '{n} firm deals expected', // Tech-written
    'gc.month.summary': 'Gross commission by month in {year}. Best month: {month}, {amount}. {k} months with closings.',
    'gc.month.summary_hidden': 'Deals closed by month in {year}. Busiest month: {month}, {n} deals. {k} months with closings.',
    'gc.month.summary_none': 'Nothing closed in {year} yet.',
    'gc.list.closed_title': 'Closed', 'gc.list.expected_title': 'Expected', 'gc.list.expected_sub': 'Firm deals closing later this year',
    'gc.list.possible_title': 'Possible', 'gc.list.possible_sub': 'Still conditional. Not counted in any number above.',
    'gc.list.count.one': '1 deal', 'gc.list.count.other': '{n} deals',
    'gc.list.closed_sub_hidden': 'Closed {Mon D}', 'gc.list.expected_sub_row_hidden': 'Closes {Mon D}',
    'gc.list.more': 'Show {n} more',
    'gc.missing.title.one': '1 deal has no commission yet', 'gc.missing.title.other': '{k} deals have no commission yet',
    'gc.missing.sub': 'They’re listed below but not in your totals. Add it so the numbers are complete.',
    'gc.missing.row_sub': 'No commission · closed {Mon D}', 'gc.missing.row_sub_firm': 'No commission · closes {Mon D}',
    'gc.missing.btn': 'Add commission', 'gc.missing.btn_sr': 'Add commission for {client}',
    'gc.missing.price_only': 'No sale price · closed {Mon D}', 'gc.missing.price_btn': 'Add price',
    'gc.missing.price_only_firm': 'No sale price · closes {Mon D}', // Tech-written
    'gc.missing.price_btn_sr': 'Add the sale price for {client}', // Tech-written
    'gc.missing.show': 'Show them', // Tech-written (spec 4.4)
    'gc.proj.goal': 'If your firm deals close on time, you’ll end {year} at {projected}, {pct}% of your goal.',
    'gc.proj.goal_hidden': 'If your firm deals close on time, you’ll end {year} at {pct}% of your goal.',
    'gc.proj.nogoal': 'If your firm deals close on time, you’ll end {year} at {projected}.',
    'gc.proj.nogoal_hidden.one': '1 more firm deal closes this year.', 'gc.proj.nogoal_hidden.other': '{n} more firm deals close this year.',
    'gc.proj.none': 'No firm deals closing later this year, so the projection is what you’ve closed.',
    'gc.proj.none_year': 'No firm deals closing in {year} yet, so the projection is what you’ve closed.', // Tech-written (QA N-fix 2)
    'gc.proj.nogoal_hidden_year.one': '1 firm deal closes in {year}.', 'gc.proj.nogoal_hidden_year.other': '{n} firm deals close in {year}.', // Tech-written (QA N-fix 2)
    'gc.list.expected_sub_year': 'Firm deals closing in {year}', // Tech-written (QA N-fix 2)
    'gc.proj.missing': '{k} firm deals have no commission yet and aren’t included.', 'gc.proj.missing.one': '1 firm deal has no commission yet and isn’t included.',
    'gc.empty.title': 'No deals recorded yet.', // Tech-written (spec 5)
    'gc.empty.sub': 'GCI adds up the commission on deals you mark closed in Transactions & Conditions.', // Tech-written
    'gc.empty.btn': 'Open Transactions', // Tech-written
    'gc.sheet.title_set': 'Set your {year} goal', 'gc.sheet.title_edit': 'Edit your {year} goal',
    'gc.sheet.goal_label': 'Yearly GCI goal', 'gc.sheet.goal_ph': 'Dollars, no cents',
    'gc.sheet.goal_hint': 'Your gross commission, before the brokerage split. Same figure you enter on each deal.',
    'gc.sheet.help': 'About {monthly} a month.', // Tech-written (spec 6)
    'gc.sheet.help_closed': 'You’ve closed {ytd} so far in {year}.', // Tech-written (spec 6)
    'gc.sheet.use_last': 'Use last year’s GCI: {amount}', // Tech-written (spec 6)
    'gc.sheet.save': 'Save', 'gc.sheet.cancel': 'Cancel',
    'gc.sheet.remove': 'Remove goal', 'gc.sheet.remove_confirm': 'Remove your {year} goal? Your closed deals stay.',
    'gc.sheet.remove_yes': 'Remove', 'gc.sheet.remove_no': 'Keep it',
    'gc.sheet.note': 'Only you see this. Nothing here is sent to anyone.',
    'gc.sheet.past_notice': '{year} is over. Changing its goal only changes how that year is measured.',
    'gc.val.empty': 'Type a yearly goal, or tap Cancel.',
    'gc.val.not_number': 'Use numbers only, like the amount on a cheque.',
    'gc.val.zero': 'The goal needs to be more than zero.',
    'gc.val.cents': 'Whole dollars only, no cents.',
    'gc.val.too_small': 'The goal needs to be at least {min}.', // Tech-written (spec 1.1 range)
    'gc.val.too_big': 'That’s more than this field takes. Use {max} or less.', // Tech-written (spec 1.1 range)
    'gc.val.too_large': 'That’s more than {max}. Did you add an extra zero?',
    'gc.val.too_large_yes': 'Yes, save it', 'gc.val.too_large_fix': 'Fix it',
    'gc.toast.saved': 'Goal saved.', 'gc.toast.removed': 'Goal removed.', 'gc.toast.error': 'Couldn’t save. Try again.'
  };
  // One constant each (copy 4.2 soft cap; spec 1.1 range; spec 4.6 desktop list cap).
  var GC_GOAL_SOFT_CAP = 2000000, GC_GOAL_MIN = 1000, GC_GOAL_MAX = 9999999, GC_DESK_CAP = 6;
  var GC_UP = '<svg class="gc-ar" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 13V3.5M4 7.5l4-4 4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var GC_RIGHT = '<svg class="gc-ar" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h9.5M8.5 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var GC_DOWN = '<svg class="gc-ar" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v9.5M4 8.5l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var GC_PREV = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3.5L5.5 8l4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var GC_NEXT = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5L10.5 8 6 12.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var gcState = { year: null, data: null, loading: false, failed: false, seq: 0, more: false, sheet: null, opener: null, busy: false };

  function gcRaw(key, vars) {
    var s = GC_T[key];
    if (s == null) return txT(key, vars);
    if (vars) Object.keys(vars).forEach(function (k) { s = s.split('{' + k + '}').join(String(vars[k] == null ? '' : vars[k])); });
    return s;
  }
  // The copy's rule: hidden + a "_hidden" twin exists = the twin.
  function gcT(key, vars) { return gcRaw(txHidden() && GC_T[key + '_hidden'] !== undefined ? key + '_hidden' : key, vars); }
  function gcPl(base, n, vars) { var v = vars || {}; v.n = n; v.k = n; return gcRaw(base + (n === 1 ? '.one' : '.other'), v); }
  function gcThisYear() { return Number(String(txToday()).slice(0, 4)); }
  function gcMonth(m, long) { try { return new Date(Date.UTC(2001, m - 1, 15)).toLocaleDateString('en-US', { month: long ? 'long' : 'short', timeZone: 'UTC' }); } catch (e) { return String(m); } }
  // The pace words (spec 2.3, Rome ruling 1): word + arrow, and the weeks qualifier when ahead or behind.
  function gcPaceText(p) {
    if (!p) return '';
    if (p.quiet) return gcRaw('gc.pace.early');
    var w = gcRaw('gc.pace.label.' + p.word);
    return p.word !== 'on' && p.weeks >= 1 ? w + ' · ' + gcPl('gc.pace.' + p.word, p.weeks) : w;
  }
  function gcPaceHtml(p) {
    if (!p) return '';
    if (p.quiet) return '<span class="gc-pace gc-quiet">' + tdEsc(gcRaw('gc.pace.early')) + '</span>';
    var icon = p.word === 'ahead' ? GC_UP : (p.word === 'behind' ? GC_DOWN : GC_RIGHT);
    var q = p.word !== 'on' && p.weeks >= 1 ? gcPl('gc.pace.' + p.word, p.weeks) : '';
    return '<span class="gc-pace gc-pace-' + p.word + '"><b>' + icon + tdEsc(gcRaw('gc.pace.label.' + p.word)) + '</b>' + (q ? '<span class="gc-weeks"> · ' + tdEsc(q) + '</span>' : '') + '</span>';
  }
  function gcBarHtml(pct, share, tick, label, cls) {
    var w = Math.max(0, Math.min(100, Number(pct) || 0));
    return '<div class="gc-bar' + (cls ? ' ' + cls : '') + '" role="img" aria-label="' + tdEsc(label) + '"><span class="gc-fill" style="width:' + w + '%"></span>' +
      (tick ? '<span class="gc-tick" style="left:' + (Math.round(Math.max(0, Math.min(1, share)) * 1000) / 10) + '%"></span>' : '') + '</div>';
  }
  function gcBarLabel(closed, goal, pct, pace) {
    return gcT('gc.goals.bar_sr', { ytd: tdMoney(closed), goal: tdMoney(goal), pct: pct, pace: gcPaceText(pace) }).split('. .').join('.');
  }
  // ---- Today card (spec 3; states A to E, plus their hidden forms) ----
  function gcCardHtml(d) {
    var g = d && d.gci;
    if (!g || !g.ok) return '';
    var hid = txHidden(), n = g.closedCount || 0, hasGoal = !!g.goal, y = g.year;
    var big, small = '', mid = '', cta = '';
    if (hasGoal) {
      big = hid ? gcRaw('gc.today.amount_hidden', { pct: g.pct }) : tdMoney(g.closed);
      if (hid) small = gcRaw('gc.today.goal_line_hidden');
      mid += gcBarHtml(g.pct, g.yearShare, true, gcBarLabel(g.closed, g.goal, g.pct, g.pace), 'gc-bar-dark');
      if (!n) mid += '<p class="gc-line">' + tdEsc(gcRaw('gc.state.no_closed_title', { year: y })) + '</p><p class="gc-line">' + tdLink(gcRaw('gc.today.add_deal'), 'tx-page') + '</p>';
      else if (g.reached) mid += '<p class="gc-line">' + tdEsc(gcT('gc.today.goal_reached', { pct: g.pct, goal: tdMoney(g.goal) })) + '</p>';
      else mid += '<p class="gc-line">' + tdEsc(hid ? gcPl('gc.today.deals', n) : gcRaw('gc.today.goal_line', { pct: g.pct, goal: tdMoney(g.goal) })) + (g.pace ? '<span class="gc-sep"> · </span>' + gcPaceHtml(g.pace) : '') + '</p>';
    } else {
      big = hid ? gcPl('gc.today.deals', n) : tdMoney(g.closed);
      if (!hid) mid += '<p class="gc-line">' + tdEsc(gcPl('gc.today.nogoal_line', n)) + '</p>';
    }
    if (g.missingClosed) mid += '<p class="gc-line gc-miss">' + TD_ALERT + tdEsc(gcPl('gc.today.missing', g.missingClosed)) + '</p>';
    var pv = g.prevYear;
    if (pv) {
      var roll = pv.goal ? gcRaw('gc.today.rollover', { last_year: pv.year, pct: pv.pct }) : (pv.closedCount ? gcT('gc.today.rollover_nogoal', { last_year: pv.year, amount: tdMoney(pv.closed) }) : '');
      if (roll) mid += '<p class="gc-line gc-quietl">' + tdEsc(roll) + '</p>';
    }
    if (!hasGoal) cta = '<button type="button" class="gc-cta" data-td-act="gc-goal">' + tdEsc(pv ? gcRaw('gc.today.newyear_btn', { year: y }) : gcRaw('gc.today.nogoal_btn')) + '</button>';
    return '<section class="gc-card" aria-labelledby="gc-card-h"><h2 id="gc-card-h">' + tdEsc(gcRaw('gc.today.title')) + '</h2>' +
      '<button type="button" class="td-link gc-link" data-td-act="gc-page">' + tdEsc(gcRaw('gc.nav.label')) + '</button>' +
      '<p class="gc-big">' + tdEsc(big) + (small ? ' <span class="gc-small">' + tdEsc(small) + '</span>' : '') + '</p>' +
      '<div class="gc-mid">' + mid + '</div>' + (cta ? '<div class="gc-ctaw">' + cta + '</div>' : '') + '</section>';
  }
  function gcAct(a) {
    if (a === 'gc-page') { activatePanel('goals'); return; }
    if (a === 'gc-goal') { var g = tdState.data && tdState.data.gci; gcOpenGoal(g ? g.year : gcThisYear(), g ? g.goal : null, g ? g.closed : 0, g ? g.lastYearClosed || 0 : 0); } // QA N-fix 3
  }

  // ---- The page (spec 4) ----
  function gcHeadHtml(s) {
    var d = s.data, y = d ? d.year : (s.year || gcThisYear()), years = d ? d.years : [], i = years.indexOf(y);
    var prev = i > 0 ? years[i - 1] : null, next = i !== -1 && i < years.length - 1 ? years[i + 1] : null;
    var cur = y === gcThisYear();
    return '<div class="gc-head"><div class="gc-head-l"><h1 class="tx-h1">' + tdEsc(gcRaw('gc.page.title')) + '</h1><p class="tx-subl">' + tdEsc(d && !d.current ? gcRaw('gc.page.intro_year', { year: y }) : gcRaw('gc.page.intro')) + '</p>' +
      (d && d.past ? '<p class="tx-subl gc-pastn">' + tdEsc(gcRaw('gc.year.past_note', { year: y })) + '</p>' : '') + '</div>' +
      '<div class="gc-head-r"><div class="gc-ctrl"><div class="gc-yr" role="group" aria-label="' + tdEsc(gcRaw('gc.year.group_sr')) + '">' +
      '<button type="button" class="gc-yb" data-gc-year="' + (prev || '') + '"' + (prev ? ' aria-label="' + tdEsc(gcRaw('gc.year.prev_sr', { year: prev })) + '"' : ' disabled aria-label="' + tdEsc(gcRaw('gc.year.prev_sr', { year: y - 1 })) + '"') + '>' + GC_PREV + '</button>' +
      '<output class="gc-yo" aria-live="polite"><b>' + y + '</b>' + (cur ? '<span>' + tdEsc(gcRaw('gc.year.this')) + '</span>' : '') + '</output>' +
      '<button type="button" class="gc-yb" data-gc-year="' + (next || '') + '"' + (next ? ' aria-label="' + tdEsc(gcRaw('gc.year.next_sr', { year: next })) + '"' : ' disabled aria-label="' + tdEsc(gcRaw('gc.year.next_sr', { year: y + 1 })) + '"') + '>' + GC_NEXT + '</button></div>' +
      '<button type="button" class="td-pill td-ghost gc-edit" data-gc-goal="1"' + (d ? '' : ' disabled') + '>' + tdEsc(gcRaw(d && d.goal ? 'gc.page.edit_goal' : 'gc.state.no_goal_btn')) + '</button></div>' +
      txHideHtml('gc') + '</div></div><p class="tx-hint">' + tdEsc(txT(txHidden() ? 't.hide.help_on' : 't.hide.help_off')) + '</p>';
  }
  function gcHeroHtml(d) {
    var hid = txHidden(), c = d.closed, h = '', y = d.year;
    h += '<h2 class="gc-eye" id="gc-hero-h">' + tdEsc(gcRaw(d.current ? 'gc.goals.closed_label' : 'gc.goals.closed_label_year', { year: y })) + '</h2>';
    var big = hid ? (d.goal ? gcRaw('gc.today.amount_hidden', { pct: d.pct }) : gcPl('gc.today.deals', c.count)) : tdMoney(c.total);
    h += '<p class="gc-hbig">' + tdEsc(big) + (hid && d.goal ? ' <span class="gc-small">' + tdEsc(gcRaw('gc.today.goal_line_hidden')) + '</span>' : '') + '</p>';
    if (d.goal) {
      h += gcBarHtml(d.pct, d.yearShare, d.current, gcBarLabel(c.total, d.goal, d.pct, d.pace), 'gc-bar-light');
      if (d.reached) h += '<p class="gc-hl1">' + tdEsc(gcT('gc.today.goal_reached', { pct: d.pct, goal: tdMoney(d.goal) })) + '</p>';
      else h += '<p class="gc-hl1">' + tdEsc(hid ? gcPl('gc.today.deals', c.count) : gcRaw('gc.today.goal_line', { pct: d.pct, goal: tdMoney(d.goal) })) + '</p>';
      if (d.pace && !d.reached) {
        var gap = !hid && d.pace.word && d.pace.word !== 'on' && d.gap != null ? gcRaw(d.pace.word === 'behind' ? 'gc.pace.gap_behind' : 'gc.pace.gap_ahead', { gap: tdMoney(d.gap), share: Math.round(d.yearShare * 100) }) : '';
        h += '<p class="gc-hl2">' + gcPaceHtml(d.pace) + (gap ? '<span class="gc-gap">' + tdEsc(gap) + '</span>' : '') + '</p>';
      }
    } else {
      h += '<div class="gc-nogoal"><b>' + tdEsc(gcRaw('gc.state.no_goal_title', { year: y })) + '</b><span>' + tdEsc(gcRaw('gc.state.no_goal_sub')) + '</span>' +
        '<button type="button" class="td-pill gc-setb" data-gc-goal="1">' + tdEsc(gcRaw('gc.state.no_goal_btn')) + '</button></div>';
    }
    if (!d.past) {
      var e = d.expected, p = d.possible;
      var eVal = hid ? (d.goal ? d.projectedPct + '%' : gcPl('gc.goals.firm_deals', e.count)) : tdMoney(d.projected);
      var eSub = [];
      if (d.goal && !hid) eSub.push(gcRaw('gc.goals.pct_line', { pct: d.projectedPct }));
      if (e.count && !(hid && !d.goal)) eSub.push(gcPl('gc.goals.with_firm', e.count)); // QA N-fix 2: no "with 0 firm deals"
      if (e.missing) eSub.push(gcPl('gc.today.missing', e.missing));
      var pVal = hid ? gcPl('gc.goals.possible_sub', p.count) : '+' + tdMoney(p.total);
      h += '<div class="gc-stats' + (p.count ? '' : ' gc-stats1') + '"><div class="gc-stat"><span class="gc-sl">' + tdEsc(gcRaw('gc.goals.projected_label')) + '</span><b' + (hid && !d.goal ? ' class="gc-statw"' : '') + '>' + tdEsc(eVal) + '</b>' + (eSub.length ? '<span class="gc-ss">' + tdEsc(eSub.join(' · ')) + '</span>' : '') + '</div>' +
        (p.count ? '<div class="gc-stat"><span class="gc-sl">' + tdEsc(gcRaw('gc.list.possible_title')) + '</span><b' + (hid ? ' class="gc-statw"' : '') + '>' + tdEsc(pVal) + '</b>' + (hid ? '' : '<span class="gc-ss">' + tdEsc(gcPl('gc.goals.possible_sub', p.count)) + '</span>') + '</div>' : '') + '</div>';
      var proj;
      if (e.count) proj = d.goal ? gcT('gc.proj.goal', { year: y, projected: tdMoney(d.projected), pct: d.projectedPct }) : (hid ? gcPl(d.current ? 'gc.proj.nogoal_hidden' : 'gc.proj.nogoal_hidden_year', e.count, { year: y }) : gcRaw('gc.proj.nogoal', { year: y, projected: tdMoney(d.projected) }));
      else proj = d.current ? gcRaw('gc.proj.none') : gcRaw('gc.proj.none_year', { year: y });
      if (e.missing) proj += ' ' + (e.missing === 1 ? gcRaw('gc.proj.missing.one') : gcRaw('gc.proj.missing', { k: e.missing }));
      h += '<p class="gc-proj">' + tdEsc(proj) + '</p>';
    }
    return '<section class="td-card gc-hero" aria-labelledby="gc-hero-h">' + h + '</section>';
  }
  function gcNoteHtml(d) {
    var list = d.deals.closed.filter(function (r) { return !!r.missing; }), k = list.length;
    if (!k) return '';
    var btn;
    if (k === 1) {
      var r = list[0], key = r.missing === 'price' ? 'gc.missing.price_btn' : 'gc.missing.btn';
      btn = '<button type="button" class="td-pill gc-noteb" data-gc-fix="' + r.id + '">' + tdEsc(gcRaw(key) + ' · ' + r.client) + '</button>';
    } else btn = '<button type="button" class="td-pill gc-noteb" data-gc-show="1">' + tdEsc(gcRaw('gc.missing.show')) + '</button>';
    return '<div class="gc-note" role="note">' + TD_ALERT + '<div><b>' + tdEsc(gcPl('gc.missing.title', k)) + '</b><span>' + tdEsc(gcRaw('gc.missing.sub')) + '</span>' + btn + '</div></div>';
  }
  function gcMonthsHtml(d) {
    var hid = txHidden(), past = d.past, y = d.year, now = d.current ? Number(String(d.today).slice(5, 7)) : 0;
    var val = function (m) { return hid ? m.closedCount + (past ? 0 : m.expectedCount) : m.closed + (past ? 0 : m.expected); };
    var max = d.months.reduce(function (a, m) { return Math.max(a, val(m)); }, 0) || 1;
    var best = null, withK = 0;
    d.months.forEach(function (m) { if (m.closedCount) { withK += 1; if (!best || (hid ? m.closedCount > best.closedCount : m.closed > best.closed)) best = m; } });
    var sum = best ? (hid ? gcRaw('gc.month.summary_hidden', { year: y, month: gcMonth(best.m, true), n: best.closedCount, k: withK }) : gcRaw('gc.month.summary', { year: y, month: gcMonth(best.m, true), amount: tdMoney(best.closed), k: withK })) : gcRaw('gc.month.summary_none', { year: y });
    var rows = d.months.map(function (m) {
      var cv = hid ? m.closedCount : m.closed, ev = past ? 0 : (hid ? m.expectedCount : m.expected), tot = cv + ev;
      var cw = Math.round(cv / max * 1000) / 10, ew = Math.round(ev / max * 1000) / 10;
      var shown = tot ? (hid ? gcPl('gc.list.count', tot) : tdMoney(tot)) : '–';
      var name = gcMonth(m.m, true), sr;
      var ecount = past ? 0 : m.expectedCount;
      if (!m.closedCount && !ecount) sr = gcRaw('gc.month.bar_sr_zero', { month: name });
      else {
        var parts = [];
        if (m.closedCount) parts.push(gcRaw((hid ? 'gc.month.bar_sr_hidden' : 'gc.month.bar_sr') + (m.closedCount === 1 ? '.one' : ''), { month: name, amount: tdMoney(m.closed), n: m.closedCount }));
        if (ecount) parts.push((m.closedCount ? '' : name + ': ') + (hid ? gcPl('gc.month.expected_sr_hidden', ecount) : gcRaw('gc.month.expected_sr', { amount: tdMoney(m.expected) })));
        sr = parts.join('. ');
      }
      return '<li class="gc-m' + (m.m === now ? ' gc-now' : '') + '"><span class="gc-ml" aria-hidden="true">' + tdEsc(gcMonth(m.m)) + '</span><span class="gc-mt" aria-hidden="true">' +
        (cw ? '<span class="gc-mc" style="width:' + cw + '%"></span>' : '') + (ew ? '<span class="gc-me" style="width:' + ew + '%"></span>' : '') + '</span>' +
        '<span class="gc-mv' + (tot ? '' : ' gc-zero') + '" aria-hidden="true">' + tdEsc(shown) + '</span><span class="gc-sr">' + tdEsc(sr) + '</span></li>';
    }).join('');
    return '<section class="td-card gc-months" aria-labelledby="gc-mh"><h2 class="tx-gh" id="gc-mh">' + tdEsc(gcT('gc.month.title')) + '</h2><p class="gc-sr">' + tdEsc(sum) + '</p><ul class="gc-mlist">' + rows + '</ul>' +
      '<p class="gc-legend" aria-hidden="true"><span><i class="gc-lc"></i>' + tdEsc(gcRaw('gc.list.closed_title')) + '</span>' + (past ? '' : '<span><i class="gc-le"></i>' + tdEsc(gcRaw('gc.list.expected_title')) + '</span>') + '</p></section>';
  }
  function gcMoney(r) {
    if (txHidden() || r.gci == null) return '';
    if (r.commissionAmount != null) return tdMoney(r.commissionAmount);
    return txPctWord(r.commissionPct) + ' ≈ ' + tdMoney(r.gci);
  }
  function gcRowHtml(r, kind, y) {
    var t = y + '-01-01', md = clShort(r.closeDate, t), word, tone = 'slate', icon = '';
    if (r.missing) {
      var mk = r.missing === 'price' ? (kind === 'closed' ? 'gc.missing.price_only' : 'gc.missing.price_only_firm') : (kind === 'closed' ? 'gc.missing.row_sub' : 'gc.missing.row_sub_firm');
      word = gcRaw(mk, { 'Mon D': md }); tone = 'amber'; icon = TD_ALERT;
    } else if (kind === 'closed') word = gcRaw('gc.list.closed_sub_hidden', { 'Mon D': md });
    else if (kind === 'expected') {
      var dd = txDays(r.closeDate);
      word = dd < 0 ? txT('t.closes.passed') : gcRaw('gc.list.expected_sub_row_hidden', { 'Mon D': md });
      tone = dd <= 1 ? 'amber' : 'ink';
    } else { var w = txWord(r); word = w.text; tone = w.tone; icon = w.clock ? TX_CLOCK : ''; }
    var bits = [];
    if (r.address) bits.push(r.address);
    if (kind === 'possible') bits.push(txT('tx.row.closes', { 'Mon D': md }));
    if (r.side) bits.push(txT('tx.side.' + r.side));
    var money = gcMoney(r), fix = '';
    if (r.missing) {
      var price = r.missing === 'price';
      fix = '<button type="button" class="td-more gc-fix" data-gc-fix="' + r.id + '" aria-label="' + tdEsc(gcRaw(price ? 'gc.missing.price_btn_sr' : 'gc.missing.btn_sr', { client: r.client })) + '">' + tdEsc(gcRaw(price ? 'gc.missing.price_btn' : 'gc.missing.btn')) + '</button>';
    }
    return '<li class="gc-li' + (r.missing ? ' gc-li-miss' : '') + '"><button type="button" class="gc-row" data-gc-edit="' + r.id + '"><span class="gc-client">' + tdEsc(r.client) + '</span>' +
      '<span class="gc-word tx-' + tone + '">' + icon + tdEsc(word) + '</span><span class="gc-sub">' + tdEsc(bits.join(' · ')) + '</span>' + (money ? '<span class="gc-amt">' + tdEsc(money) + '</span>' : '') + '</button>' + fix + '</li>';
  }
  function gcListHtml(d, kind, opts) {
    var o = opts || {}, rows = d.deals[kind], b = d[kind], hid = txHidden(), y = d.year;
    var title = gcRaw(kind === 'closed' ? 'gc.list.closed_title' : (kind === 'expected' ? 'gc.list.expected_title' : 'gc.list.possible_title'));
    var count = gcPl('gc.list.count', b.count) + (!hid && kind !== 'possible' && b.count ? ' · ' + tdMoney(b.total) : '');
    var sub = kind === 'expected' ? (d.current ? gcRaw('gc.list.expected_sub') : gcRaw('gc.list.expected_sub_year', { year: y })) : (kind === 'possible' ? gcRaw('gc.list.possible_sub') : '');
    var shown = rows, more = '';
    if (kind === 'closed' && !o.phone && !gcState.more && rows.length > GC_DESK_CAP) { shown = rows.slice(0, GC_DESK_CAP); more = '<button type="button" class="td-more" data-gc-more="1">' + tdEsc(gcRaw('gc.list.more', { n: rows.length - shown.length })) + '</button>'; }
    var body = rows.length ? '<ul class="gc-rows">' + shown.map(function (r) { return gcRowHtml(r, kind, y); }).join('') + '</ul>' + more
      : tdEmpty(gcRaw('gc.state.no_closed_title', { year: y }), gcRaw('gc.state.no_closed_sub'));
    return '<section class="td-card gc-list gc-l-' + kind + (o.span ? ' gc-span' : '') + '" aria-labelledby="gc-l-' + kind + '"><div class="gc-lh"><h2 class="tx-gh" id="gc-l-' + kind + '">' + tdEsc(title) + '</h2><span class="gc-lcount">' + tdEsc(count) + '</span></div>' +
      (sub ? '<p class="gc-lsub">' + tdEsc(sub) + '</p>' : '') + body + '</section>';
  }
  // The whole page from the GET answer (pure; the smoke test calls it).
  function gcPageHtml(o) {
    var s = o || gcState, d = s.data, h = '<div class="td gc">' + gcHeadHtml(s);
    if (!d) {
      h += s.failed ? '<div class="td-fail"><p>' + tdEsc(gcRaw('gc.state.error')) + '</p><button type="button" class="td-pill" data-gc-retry="1">' + tdEsc(gcRaw('gc.state.retry')) + '</button></div>' : '<div class="td-loading">' + tdEsc(gcRaw('gc.state.loading')) + '</div>';
      return h + '</div>';
    }
    var phone = s.phone != null ? s.phone : tdIsPhone();
    h += '<div class="gc-main">' + gcHeroHtml(d);
    if (!d.totalDeals) {
      h += '<section class="td-card gc-emptyc">' + tdEmpty(gcRaw('gc.empty.title'), gcRaw('gc.empty.sub')) + '<button type="button" class="td-pill td-wide" data-gc-tx="1">' + tdEsc(gcRaw('gc.empty.btn')) + '</button></section></div></div>';
      return h;
    }
    h += gcNoteHtml(d) + gcMonthsHtml(d) + gcListHtml(d, 'closed', { phone: phone });
    if (!d.past) {
      var e = d.deals.expected.length, p = d.deals.possible.length;
      if (e) h += gcListHtml(d, 'expected', { span: !p });
      if (p) h += gcListHtml(d, 'possible', { span: !e });
    }
    return h + '</div></div>';
  }
  function gcRender() { var root = document.getElementById('gc-root'); if (root) root.innerHTML = gcPageHtml(); }
  function gcIsActive() { var p = document.querySelector('.admin-panel[data-panel-content="goals"]'); return !!(p && p.classList.contains('active')); }
  function gcLoad() {
    if (!document.getElementById('gc-root')) return null;
    var seq = ++gcState.seq, y = gcState.year;
    gcState.loading = true;
    if (!gcState.data) gcRender();
    return fetch('/api/admin/gci' + (y ? '?year=' + y : '')).then(function (r) { if (!r.ok) throw new Error('gci ' + r.status); return r.json(); })
      .then(function (j) { if (seq !== gcState.seq) return; if (!j || !j.ok) throw new Error('gci'); gcState.data = j; gcState.year = j.year; gcState.failed = false; })
      .catch(function () { if (seq === gcState.seq) { gcState.failed = true; gcState.data = null; } })
      .then(function () { if (seq === gcState.seq) { gcState.loading = false; gcRender(); } });
  }
  function gcOnOpen() { gcRender(); gcLoad(); }
  function gcStale() { if (gcIsActive() || gcState.data) gcLoad(); }
  function gcFindRow(id) {
    var d = gcState.data; if (!d) return null;
    var all = d.deals.closed.concat(d.deals.expected, d.deals.possible);
    for (var i = 0; i < all.length; i++) if (String(all[i].id) === String(id)) return all[i];
    return null;
  }
  // The one L change (spec 4.7): L's sheet opened at Price & commission, even while amounts are hidden.
  function gcFocusMoney(el, opts) {
    var box = document.getElementById('tx-money');
    if (!box) return;
    if (box.scrollIntoView) box.scrollIntoView({ block: 'center' });
    var inp = document.getElementById(opts && opts.missing === 'price' ? 'tx-price' : 'tx-comm');
    if (inp && inp.focus) inp.focus();
    var reduce = false; try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { reduce = false; }
    if (!reduce) { box.classList.add('gc-hl'); setTimeout(function () { box.classList.remove('gc-hl'); }, 1200); }
  }
  function gcShowMissing() {
    var b = document.querySelector('#gc-root .gc-fix');
    if (!b) return;
    if (b.scrollIntoView) b.scrollIntoView({ block: 'center' });
    b.focus();
  }

  // ---- Goal sheet (spec 6) ----
  function gcParse(v) {
    var raw = String(v == null ? '' : v).trim();
    if (!raw) return { err: 'gc.val.empty' };
    var d = raw.split(',').join('').split(' ').join('').split('$').join('');
    if (/^-[0-9]+([.][0-9]*)?$/.test(d)) return { err: 'gc.val.zero' };
    if (/^[0-9]+[.][0-9]*$/.test(d)) { if (/^[0-9]+[.]0*$/.test(d)) d = d.split('.')[0]; else return { err: 'gc.val.cents' }; }
    if (!/^[0-9]+$/.test(d)) return { err: 'gc.val.not_number' };
    var n = Number(d);
    if (n === 0) return { err: 'gc.val.zero' };
    if (n < GC_GOAL_MIN) return { err: 'gc.val.too_small' };
    if (n > GC_GOAL_MAX) return { err: 'gc.val.too_big' };
    return { n: n };
  }
  function gcErrText(k) { return gcRaw(k, { min: tdMoney(GC_GOAL_MIN), max: tdMoney(k === 'gc.val.too_big' ? GC_GOAL_MAX : GC_GOAL_SOFT_CAP) }); }
  function gcHelp(s) {
    var p = gcParse(s.value);
    if (!p.n) return '';
    var t = gcRaw('gc.sheet.help', { monthly: tdMoney(Math.round(p.n / 12 / 100) * 100) });
    if (s.year === gcThisYear() && !txHidden() && s.closed > 0) t += ' ' + gcRaw('gc.sheet.help_closed', { ytd: tdMoney(s.closed), year: s.year });
    return t;
  }
  function gcSheetHtml(s) {
    var y = s.year, hid = txHidden(), h;
    h = '<div class="cl-sheet-in gc-sheet-in" role="dialog" aria-modal="true" aria-labelledby="gc-sheet-h"><div class="cl-head"><h2 id="gc-sheet-h" tabindex="-1">' + tdEsc(gcRaw(s.had ? 'gc.sheet.title_edit' : 'gc.sheet.title_set', { year: y })) + '</h2>' +
      '<button type="button" class="cl-x" data-gc-cancel="1" aria-label="' + tdEsc(gcRaw('gc.sheet.cancel')) + '">×</button></div><div class="cl-body">';
    if (y < gcThisYear()) h += '<p class="gc-past">' + TD_ALERT + tdEsc(gcRaw('gc.sheet.past_notice', { year: y })) + '</p>';
    h += '<label class="cl-f"><span class="cl-l">' + tdEsc(gcRaw('gc.sheet.goal_label')) + '</span><span class="tx-dollar"><input id="gc-goal" class="tx-in gc-goal-in" type="text" inputmode="numeric" autocomplete="off" value="' + tdEsc(s.value) + '" placeholder="' + tdEsc(gcRaw('gc.sheet.goal_ph')) + '" aria-describedby="gc-goal-hint gc-err"></span>' +
      '<span class="cl-hint" id="gc-goal-hint">' + tdEsc(gcRaw('gc.sheet.goal_hint')) + '</span><span class="cl-err" id="gc-err">' + tdEsc(s.err ? gcErrText(s.err) : '') + '</span></label>' +
      '<p class="gc-help" id="gc-help" aria-live="polite">' + tdEsc(gcHelp(s)) + '</p>';
    if (!hid && s.prev > 0) h += '<button type="button" class="cl-text gc-uselast" data-gc-uselast="1">' + tdEsc(gcRaw('gc.sheet.use_last', { amount: tdMoney(s.prev) })) + '</button>';
    if (s.cap) h += '<div class="cl-confirm"><p>' + tdEsc(gcErrText('gc.val.too_large')) + '</p><button type="button" class="td-pill td-ghost" data-gc-cap="fix">' + tdEsc(gcRaw('gc.val.too_large_fix')) + '</button><button type="button" class="td-pill" data-gc-cap="yes">' + tdEsc(gcRaw('gc.val.too_large_yes')) + '</button></div>';
    h += '<p class="cl-note">' + tdEsc(gcRaw('gc.sheet.note')) + '</p>';
    if (s.had) {
      h += '<div class="cl-edit-acts"><button type="button" class="cl-text cl-slate" data-gc-ask="remove">' + tdEsc(gcRaw('gc.sheet.remove')) + '</button></div>';
      if (s.confirm) h += '<div class="cl-confirm"><p>' + tdEsc(gcRaw('gc.sheet.remove_confirm', { year: y })) + '</p><button type="button" class="td-pill td-ghost" data-gc-ask="">' + tdEsc(gcRaw('gc.sheet.remove_no')) + '</button><button type="button" class="td-pill" data-gc-remove="1">' + tdEsc(gcRaw('gc.sheet.remove_yes')) + '</button></div>';
    }
    h += '</div><p class="cl-err cl-err-save" id="gc-err-save">' + tdEsc(s.saveErr || '') + '</p><div class="cl-foot">' + (s.discard
      ? '<p class="tx-discard">' + tdEsc(txT('tx.sheet.discard')) + '</p><button type="button" class="td-pill td-ghost" data-gc-discard="no">' + tdEsc(txT('tx.sheet.discard_no')) + '</button><button type="button" class="td-pill" data-gc-discard="yes">' + tdEsc(txT('tx.sheet.discard_yes')) + '</button>'
      : '<button type="button" class="td-pill cl-save" data-gc-save="1"' + (gcState.busy ? ' disabled' : '') + '>' + tdEsc(gcRaw('gc.sheet.save')) + '</button><button type="button" class="td-pill td-ghost" data-gc-cancel="1">' + tdEsc(gcRaw('gc.sheet.cancel')) + '</button>') + '</div></div>';
    return h;
  }
  function gcSheetEl() { return document.getElementById('gc-sheet'); }
  function gcSync(s) { var i = document.getElementById('gc-goal'); if (i && s) s.value = i.value; return s; }
  function gcSheetRender(focusSel) {
    var s = gcState.sheet, el = gcSheetEl();
    if (!s || !el) return;
    var top = el.scrollTop;
    el.innerHTML = gcSheetHtml(s);
    el.scrollTop = top;
    if (focusSel) { var f = el.querySelector(focusSel); if (f) f.focus(); }
  }
  function gcFmt(n) { return n ? Number(n).toLocaleString('en-CA') : ''; }
  // Opens the goal sheet for year y. The goal shows in the field even while amounts are hidden (Rome ruling 3).
  function gcOpenGoal(y, goal, closed, prev) {
    if (gcState.sheet) return;
    var s = { year: y, had: !!goal, value: gcFmt(goal), closed: closed || 0, prev: prev || 0, err: null, cap: false, capOk: false, confirm: false, discard: false, saveErr: '' };
    s.snap = s.value;
    gcState.sheet = s; gcState.opener = document.activeElement;
    var el = gcSheetEl();
    if (!el) { el = document.createElement('div'); el.id = 'gc-sheet'; el.className = 'cl-sheet'; document.body.appendChild(el); }
    el.innerHTML = gcSheetHtml(s);
    el.style.display = 'flex';
    el.scrollTop = 0;
    var hd = document.getElementById('gc-sheet-h'); if (hd) hd.focus();
  }
  function gcCloseSheet() {
    var el = gcSheetEl(); if (el) el.style.display = 'none';
    gcState.sheet = null;
    var o = gcState.opener; gcState.opener = null;
    if (o && o.focus && document.body.contains(o)) o.focus();
  }
  function gcTryClose() {
    var s = gcState.sheet; if (!s) return;
    gcSync(s);
    if (String(s.value).trim() !== String(s.snap).trim()) { s.discard = true; gcSheetRender('[data-gc-discard="no"]'); return; }
    gcCloseSheet();
  }
  function gcPost(payload) {
    return fetch('/api/admin/gci', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok && j && j.ok, status: r.status, j: j || {} }; }); });
  }
  function gcSend(amount, msg) {
    var s = gcState.sheet;
    if (!s || gcState.busy) return null;
    gcState.busy = true; s.saveErr = '';
    var btn = document.querySelector('[data-gc-save]'); if (btn) btn.disabled = true;
    return gcPost({ action: 'goal', year: s.year, amount: amount }).then(function (res) {
      gcState.busy = false;
      if (!res.ok) throw new Error('save');
      gcCloseSheet(); txToast(gcRaw(msg), null, 3000);
      // QA N-fix 5: one GET. txTodayStale (rebound below) refreshes Today and, via gcStale, this page when it is open or loaded.
      txTodayStale();
    }).catch(function () { gcState.busy = false; if (gcState.sheet) { gcState.sheet.saveErr = gcRaw('gc.toast.error'); gcSheetRender(); } });
  }
  function gcSave(force) {
    var s = gcSync(gcState.sheet); if (!s || gcState.busy) return;
    var p = gcParse(s.value);
    s.err = p.err || null; s.discard = false;
    if (p.err) { s.cap = false; gcSheetRender('#gc-goal'); return; }
    if (p.n > GC_GOAL_SOFT_CAP && !force) { s.cap = true; gcSheetRender('[data-gc-cap="yes"]'); return; }
    s.cap = false;
    gcSend(p.n, 'gc.toast.saved');
  }
  function gcSheetClick(t) {
    var s = gcState.sheet, c = function (sel) { return t && t.closest ? t.closest(sel) : null; }, b;
    if (!s) return false;
    if (t && t.id === 'gc-sheet') { gcTryClose(); return true; }
    if (c('[data-gc-cancel]')) { gcTryClose(); return true; }
    if ((b = c('[data-gc-discard]'))) { if (b.getAttribute('data-gc-discard') === 'yes') gcCloseSheet(); else { s.discard = false; gcSheetRender('#gc-goal'); } return true; }
    if (c('[data-gc-save]')) { gcSave(false); return true; }
    gcSync(s);
    if ((b = c('[data-gc-cap]'))) { if (b.getAttribute('data-gc-cap') === 'yes') gcSave(true); else { s.cap = false; gcSheetRender('#gc-goal'); } return true; }
    if (c('[data-gc-uselast]')) { s.value = gcFmt(s.prev); s.err = null; gcSheetRender('#gc-goal'); return true; }
    if ((b = c('[data-gc-ask]'))) { s.confirm = !!b.getAttribute('data-gc-ask'); gcSheetRender(s.confirm ? '.cl-confirm .td-ghost' : '[data-gc-ask="remove"]'); return true; }
    if (c('[data-gc-remove]')) { gcSend(null, 'gc.toast.removed'); return true; }
    return false;
  }
  function gcOpenPageGoal() {
    var d = gcState.data; if (!d) return;
    gcOpenGoal(d.year, d.goal, d.closed.total, d.prevYear ? d.prevYear.closed : 0);
  }
  // L's change hooks, by rebinding at runtime (no text edit inside L): a deal saved anywhere refreshes this page, and
  // the Hide amounts switch re-draws it.
  var gcPrevStale = txTodayStale;
  txTodayStale = function () { gcPrevStale(); gcStale(); };
  var gcPrevRenderAll = txRenderAll;
  txRenderAll = function () { gcPrevRenderAll(); gcRender(); if (gcState.sheet) gcSheetRender(); };
  (function gcInit() {
    var root = document.getElementById('gc-root');
    if (root) root.addEventListener('click', function (e) {
      var t = e.target, c = function (sel) { return t && t.closest ? t.closest(sel) : null; }, b, row;
      if ((b = c('[data-gc-year]'))) { var y = parseInt(b.getAttribute('data-gc-year'), 10); if (!b.disabled && y > 0) { gcState.year = y; gcState.more = false; gcLoad(); } return; }
      if (c('[data-gc-goal]')) { gcOpenPageGoal(); return; }
      if (c('[data-tx-hide]')) { txSetHidden(!txHidden()); return; }
      if ((b = c('[data-gc-fix]'))) { row = gcFindRow(b.getAttribute('data-gc-fix')); if (row) txOpenSheet(row, null, { focus: 'money', missing: row.missing }); return; }
      if ((b = c('[data-gc-edit]'))) { row = gcFindRow(b.getAttribute('data-gc-edit')); if (row) txOpenSheet(row); return; }
      if (c('[data-gc-show]')) { gcShowMissing(); return; }
      if (c('[data-gc-more]')) { gcState.more = true; gcRender(); return; }
      if (c('[data-gc-retry]')) { gcLoad(); return; }
      if (c('[data-gc-tx]')) { activatePanel('transactions'); return; }
    });
    document.addEventListener('click', function (e) { if (gcState.sheet) gcSheetClick(e.target); });
    document.addEventListener('input', function (e) {
      var t = e.target, s = gcState.sheet;
      if (!s || !t || t.id !== 'gc-goal') return;
      s.value = t.value; s.cap = false;
      var hp = document.getElementById('gc-help'); if (hp) hp.textContent = gcHelp(s);
    });
    document.addEventListener('focusout', function (e) { var t = e.target; if (t && t.id === 'gc-goal') { var p = gcParse(t.value); if (p.n) t.value = gcFmt(p.n); } });
    document.addEventListener('keydown', function (e) {
      if (!gcState.sheet) return;
      if (e.key === 'Escape') { gcTryClose(); return; }
      if (e.key === 'Enter' && e.target && e.target.id === 'gc-goal') { e.preventDefault(); gcSave(false); }
    });
  })();'''

ADMIN_JS = "${GC_ADMIN_JS}\n"
ACT = "    if (a && typeof gcAct === 'function' && a.indexOf('gc-') === 0) { gcAct(a); return; }\n"
ACTIVATE = "    if (name === 'goals' && typeof gcOnOpen === 'function') gcOnOpen();\n"
ROUTES = '    if (url.pathname === "/api/admin/gci" && (request.method === "GET" || request.method === "POST")) return handleAdminGci(request, env);\n'
TODAY_START = "  const gciP = todaySafe(() => gciLoad(env, { z }), ms);\n"
TODAY_MERGE = """  const gci = await gciP;
  body.gci = gci.ok ? gci : { ok: false, error: gci.error || "error" };
"""
NAV = '        <button class="admin-nav-item" type="button" data-panel="goals">Goals &amp; GCI</button>\n'
PANEL = """      <div class="admin-panel" data-panel-content="goals">
        <div id="gc-root"></div>
      </div>
"""

CSS = """  .gc-card { display:grid; grid-template-columns:minmax(0, 1fr) auto; grid-template-areas:"h link" "big big" "mid mid" "cta cta"; align-items:center; column-gap:12px; background:#1d1d1f; color:#ffffff; border-radius:14px; padding:14px 18px 16px; }
  .gc-card h2 { grid-area:h; margin:0; font-size:13px; font-weight:500; color:rgba(255,255,255,0.78); letter-spacing:0; }
  .gc-card .gc-link { grid-area:link; color:#ffffff; text-decoration-color:rgba(255,255,255,0.45); min-height:44px; display:inline-flex; align-items:center; font-size:13px; }
  .gc-big { grid-area:big; margin:0; font-size:28px; font-weight:600; letter-spacing:-0.02em; font-variant-numeric:tabular-nums; line-height:1.15; }
  .gc-small { font-size:15px; font-weight:500; color:rgba(255,255,255,0.78); letter-spacing:0; }
  .gc-mid { grid-area:mid; min-width:0; display:flex; flex-direction:column; gap:6px; margin-top:10px; }
  .gc-mid:empty { display:none; }
  .gc-line { margin:0; font-size:13px; color:rgba(255,255,255,0.86); line-height:1.45; }
  .gc-line .td-link { color:#ffffff; text-decoration-color:rgba(255,255,255,0.45); font-size:13px; }
  .gc-miss, .gc-quietl { color:rgba(255,255,255,0.72); font-size:12.5px; }
  .gc-sep { color:rgba(255,255,255,0.6); }
  .gc-ctaw { grid-area:cta; margin-top:12px; }
  .gc-cta { min-height:44px; border:none; border-radius:980px; background:#ffffff; color:#1d1d1f; font-family:inherit; font-size:14px; font-weight:600; padding:0 20px; cursor:pointer; }
  .gc-bar { position:relative; height:8px; border-radius:980px; background:#ebebed; overflow:visible; }
  .gc-bar-dark { background:#3a3a3c; }
  .gc-bar-light { height:10px; margin:10px 0 4px; }
  .gc-fill { position:absolute; left:0; top:0; bottom:0; border-radius:980px; background:#1d1d1f; }
  .gc-bar-dark .gc-fill { background:#ffffff; }
  .gc-tick { position:absolute; top:-4px; bottom:-4px; width:2px; margin-left:-1px; background:#6e6e73; border-radius:1px; }
  .gc-bar-dark .gc-tick { background:rgba(255,255,255,0.7); }
  .gc-pace { white-space:nowrap; }
  .gc-pace b { font-weight:600; }
  .gc-ar { width:13px; height:13px; vertical-align:-2px; margin-right:3px; }
  .gc-weeks { white-space:normal; }
  .gc-hero .gc-pace-behind b { color:#8a6100; }
  .gc-quiet { color:inherit; }
  .gc-sr { position:absolute; width:1px; height:1px; padding:0; margin:-1px; overflow:hidden; clip:rect(0, 0, 0, 0); white-space:nowrap; border:0; }
  .gc .gc-head { display:flex; align-items:flex-end; justify-content:space-between; gap:16px; flex-wrap:wrap; }
  .gc-pastn { margin-top:2px; }
  .gc-head-r { display:flex; align-items:center; gap:10px; flex-wrap:wrap; }
  .gc-ctrl { display:flex; align-items:center; gap:10px; }
  .gc-yr { display:flex; align-items:center; border:1px solid #ebebed; background:#ffffff; border-radius:980px; }
  .gc-yb { width:44px; height:44px; border:none; background:none; border-radius:50%; color:#1d1d1f; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; padding:0; }
  .gc-yb svg { width:16px; height:16px; }
  .gc-yb:disabled { color:#d2d2d7; cursor:default; }
  .gc-yo { min-width:64px; text-align:center; display:flex; flex-direction:column; align-items:center; line-height:1.1; }
  .gc-yo b { font-size:16px; font-weight:600; font-variant-numeric:tabular-nums; }
  .gc-yo span { font-size:11px; color:#6e6e73; }
  .gc-edit { min-height:44px; font-size:14px; }
  .gc-main { display:flex; flex-direction:column; gap:16px; }
  .gc-stat b.gc-statw { font-size:15px; }
  .gc-eye { margin:0; font-size:12px; font-weight:600; letter-spacing:0.04em; text-transform:uppercase; color:#6e6e73; }
  .gc-hbig { margin:2px 0 0; font-size:34px; font-weight:600; letter-spacing:-0.02em; font-variant-numeric:tabular-nums; line-height:1.15; }
  .gc-hero .gc-small { color:#6e6e73; }
  .gc-hl1 { margin:4px 0 0; font-size:14px; }
  .gc-hl2 { margin:4px 0 0; font-size:14px; display:flex; flex-wrap:wrap; gap:2px 8px; align-items:baseline; }
  .gc-gap { color:#6e6e73; font-size:13px; }
  .gc-nogoal { display:flex; flex-direction:column; gap:4px; margin-top:8px; }
  .gc-nogoal b { font-size:15px; }
  .gc-nogoal span { font-size:13.5px; color:#6e6e73; }
  .gc-setb { align-self:flex-start; min-height:44px; font-size:14px; margin-top:8px; }
  .gc-stats { display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:10px; margin-top:14px; }
  .gc-stat { background:#f5f5f7; border-radius:12px; padding:10px 12px; display:flex; flex-direction:column; gap:2px; min-width:0; }
  .gc-sl { font-size:12.5px; color:#6e6e73; }
  .gc-stat b { font-size:18px; font-weight:600; font-variant-numeric:tabular-nums; overflow-wrap:anywhere; }
  .gc-ss { font-size:12px; color:#6e6e73; }
  .gc-proj { margin:10px 0 0; font-size:13px; color:#6e6e73; }
  .gc-note { display:flex; gap:10px; align-items:flex-start; background:#fff8e6; border:1px solid #f2dfb0; border-radius:14px; padding:14px 16px; color:#1d1d1f; }
  .gc-note > .td-ic { color:#8a6100; width:16px; height:16px; flex:0 0 auto; margin-top:2px; }
  .gc-note div { display:flex; flex-direction:column; gap:4px; font-size:14px; min-width:0; }
  .gc-note span { color:#3a3a3c; font-size:13.5px; }
  .gc-noteb { align-self:flex-start; min-height:44px; font-size:14px; margin-top:6px; white-space:normal; text-align:left; }
  .gc-mlist { list-style:none; margin:0; padding:0; display:flex; flex-direction:column; gap:6px; }
  .gc-m { display:grid; grid-template-columns:34px minmax(0, 1fr) auto; align-items:center; gap:10px; min-height:22px; font-size:13px; }
  .gc-ml { color:#6e6e73; }
  .gc-now .gc-ml { color:#1d1d1f; font-weight:600; }
  .gc-mt { display:flex; height:8px; border-radius:980px; background:#f5f5f7; overflow:hidden; }
  .gc-mc { background:#1d1d1f; height:100%; }
  .gc-me { height:100%; box-sizing:border-box; border:1px solid #1d1d1f; background:repeating-linear-gradient(135deg, #1d1d1f 0, #1d1d1f 1.5px, #ffffff 1.5px, #ffffff 4px); }
  .gc-mv { text-align:right; font-variant-numeric:tabular-nums; font-weight:500; min-width:44px; }
  .gc-mv.gc-zero { color:#aeaeb2; font-weight:400; }
  .gc-legend { display:flex; gap:16px; margin:12px 0 0; font-size:12.5px; color:#6e6e73; }
  .gc-legend span { display:inline-flex; align-items:center; gap:6px; }
  .gc-legend i { display:inline-block; width:12px; height:10px; border-radius:2px; }
  .gc-lc { background:#1d1d1f; }
  .gc-le { box-sizing:border-box; border:1px solid #1d1d1f; background:repeating-linear-gradient(135deg, #1d1d1f 0, #1d1d1f 1.5px, #ffffff 1.5px, #ffffff 4px); }
  .gc-lh { display:flex; align-items:baseline; justify-content:space-between; gap:10px; flex-wrap:wrap; }
  .gc-lh .tx-gh { margin:0; }
  .gc-lcount { font-size:13.5px; color:#6e6e73; font-variant-numeric:tabular-nums; }
  .gc-lsub { margin:2px 0 4px; font-size:13px; color:#6e6e73; }
  .gc-rows { list-style:none; margin:6px 0 0; padding:0; }
  .gc-li { border-top:1px solid #ebebed; padding-bottom:8px; }
  .gc-li:first-child { border-top:none; }
  .gc-row { display:grid; grid-template-columns:minmax(0, 1fr) auto; grid-template-areas:"client word" "sub sub" "amt amt"; gap:2px 12px; width:100%; min-height:48px; padding:10px 0 0; border:none; background:none; font-family:inherit; text-align:left; cursor:pointer; color:#1d1d1f; align-items:baseline; }
  .gc-row:active { background:#f5f5f7; }
  .gc-client { grid-area:client; font-size:15px; font-weight:600; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .gc-word { grid-area:word; font-size:13.5px; font-weight:500; text-align:right; max-width:62vw; }
  .gc-sub { grid-area:sub; font-size:13px; color:#6e6e73; line-height:1.4; }
  .gc-amt { grid-area:amt; font-size:12.5px; color:#6e6e73; font-variant-numeric:tabular-nums; }
  .gc-fix { min-height:44px; margin-top:8px; }
  .gc-past { display:flex; gap:8px; align-items:flex-start; margin:0; background:#fff8e6; border:1px solid #f2dfb0; border-radius:12px; padding:10px 12px; font-size:13.5px; }
  .gc-past .td-ic { color:#8a6100; flex:0 0 auto; margin-top:2px; }
  .gc-goal-in { font-size:20px; font-weight:600; font-variant-numeric:tabular-nums; }
  .gc-help { margin:0; font-size:13.5px; color:#1d1d1f; background:#f5f5f7; border-radius:10px; padding:10px 12px; }
  .gc-help:empty { display:none; }
  .gc-uselast { align-self:flex-start; }
  .gc-sheet-in h2:focus { outline:none; }
  .gc-sheet-in .cl-confirm .td-pill { min-height:44px; }
  .gc-stats.gc-stats1 { grid-template-columns:minmax(0, 1fr); }
  .tx-money { transition:background 0.4s ease; border-radius:12px; }
  .tx-money.gc-hl { background:#f5f5f7; }
  @media (prefers-reduced-motion: reduce) { .tx-money { transition:none; } }
  @media (min-width: 861px) {
    .gc-card { grid-template-columns:minmax(180px, auto) minmax(0, 1fr) auto; grid-template-areas:"h mid link" "big mid link" "cta mid link"; column-gap:32px; padding:16px 24px; }
    .gc-card .gc-mid { margin-top:0; }
    .gc-ctaw { margin-top:8px; }
    .gc-main { display:grid; grid-template-columns:minmax(0, 1.55fr) minmax(0, 1fr); gap:16px; align-items:start; }
    .gc-note { grid-column:1 / -1; order:-1; }
    .gc-hero, .gc-months { grid-column:auto; }
    .gc-l-closed, .gc-emptyc, .gc-span { grid-column:1 / -1; }
    .gc-hbig { font-size:44px; }
    .gc-row { grid-template-columns:minmax(0, 1.4fr) minmax(0, 1fr) 190px; grid-template-areas:"client word amt" "sub word amt"; align-items:center; padding:12px 0; }
    .gc-word { text-align:left; max-width:none; }
    .gc-amt { text-align:right; font-size:13.5px; }
    .gc-fix { margin-top:0; width:auto; padding:0 18px; }
  }
  @media (max-width: 860px) {
    .gc .gc-head { flex-direction:column; align-items:stretch; gap:12px; }
    .gc-head-r { flex-direction:column; align-items:stretch; }
    .gc-ctrl { display:grid; grid-template-columns:minmax(0, 1fr) auto; }
    .gc-yr { justify-content:space-between; }
    .tx-hide { justify-content:flex-start; }
    .gc .tx-hide { border-radius:14px; }
    .gc .tx-hide .tx-sw { margin-left:auto; }
    .gc-main { gap:12px; }
    .gc-hero { order:0; }
  }
  @media (max-width: 380px) {
    .gc-big { font-size:26px; }
    .gc-hbig { font-size:30px; }
  }
"""

BLOCKS = [
    ("server", "below", "js", "// ADMIN-REDESIGN-L:END server\n", SERVER),
    ("admin-js", "below", "js", "// ADMIN-REDESIGN-L:END admin-js\n", ADMIN_JS),
    ("today-start", "below", "js", "  // ADMIN-REDESIGN-G:END today-start\n", TODAY_START),
    ("today-merge", "below", "js", "  // ADMIN-REDESIGN-G:END today-merge\n", TODAY_MERGE),
    ("act", "below", "js", "    // ADMIN-REDESIGN-L:END act\n", ACT),
    ("activate", "below", "js", "    // ADMIN-REDESIGN-L:END activate\n", ACTIVATE),
    ("routes", "above", "js", "    // ADMIN-REDESIGN-L:BEGIN routes\n", ROUTES),
    ("nav", "below", "html", '        <button class="admin-nav-item" type="button" data-panel="soldListings">Sold Listings</button>\n', NAV),
    ("panel", "below", "html", "      <!-- ADMIN-REDESIGN-L:END panel -->\n", PANEL),
    ("css", "below", "css", "  /* ADMIN-REDESIGN-L:END css */\n", CSS),
]

# Inline swaps. The three inside L's page script are the one L change (ruling 7: txOpenSheet gains opts.focus='money');
# the tdPageHtml swap (B's page script) is guarded with typeof, so a context without GC_ADMIN_JS keeps L's page.
INLINE = [
    ("sheet-sig", "  function txOpenSheet(row, condId) {", "  function txOpenSheet(row, condId, opts) {"),
    ("sheet-money", "    var s = txSheetState(row, condId);", "    var s = txSheetState(row, condId); if (opts && opts.focus === 'money') s.money = true;"),
    ("sheet-focus", "    if (condId) {\n      var card = document.getElementById('tx-cond-' + condId);",
     "    if (opts && opts.focus === 'money' && typeof gcFocusMoney === 'function') gcFocusMoney(el, opts);\n    if (condId) {\n      var card = document.getElementById('tx-cond-' + condId);"),
    ("card", "tdHeadHtml(d, rows, now) + tdCardsHtml(d, now)", "tdHeadHtml(d, rows, now) + (typeof gcCardHtml === 'function' ? gcCardHtml(d) : '') + tdCardsHtml(d, now)"),
    ("nav-group", "['s.head.business', ['transactions', 'soldListings']],", "['s.head.business', ['transactions', 'soldListings', 'goals']],"),
]

REQUIRES = ["// ADMIN-REDESIGN-L:END server\n", "// ADMIN-REDESIGN-L:END admin-js\n", "/* ADMIN-REDESIGN-L:BEGIN nav-group */", "// ADMIN-REDESIGN-G:END today-merge\n"]


def full_server():
    return SERVER.replace("__GC_ADMIN_JS__", ADMIN_JS_BODY)


def client_side_text():
    out = {"admin js": ADMIN_JS_BODY, "act": ACT, "activate": ACTIVATE, "css": CSS, "nav": NAV, "panel": PANEL}
    for name, _, new in INLINE:
        out["inline " + name] = new
    return out


def assert_template_safe():
    for name, text in client_side_text().items():
        for bad in ("\\", "`", "${", "—"):
            assert bad not in text, f"{name}: contains {bad!r} (worker.js template-literal rule / no em dashes)"


def markers(name, style, indent):
    if style == "html":
        return f"{indent}<!-- {TAG}:BEGIN {name} -->\n", f"{indent}<!-- {TAG}:END {name} -->\n"
    if style == "css":
        return f"{indent}/* {TAG}:BEGIN {name} */\n", f"{indent}/* {TAG}:END {name} */\n"
    return f"{indent}// {TAG}:BEGIN {name}\n", f"{indent}// {TAG}:END {name}\n"


def inline_markers(name):
    return f"/* {TAG}:BEGIN {name} */", f"/* {TAG}:END {name} */"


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
    """The whole line(s) holding `key` (which must occur once). Keys may start mid-line (indented markers)."""
    n = s.count(key)
    assert n == 1, f"anchor found {n} times (expected 1): {key[:100]!r}"
    at = s.index(key)
    start = s.rfind("\n", 0, at) + 1
    assert s[start:at].strip() == "", f"anchor is not alone on its line: {key[:100]!r}"
    end = s.find("\n", at + len(key) - 1) + 1
    return start, end


def indent_of(line):
    return line[: len(line) - len(line.lstrip())]


def apply_one(s, block):
    name, kind, style, key, content = block
    if name == "server":
        content = full_server()
    content = content if content.endswith("\n") else content + "\n"
    start, end = anchor_span(s, key)
    b, e = markers(name, style, indent_of(content.split("\n", 1)[0]))
    at = end if kind == "below" else start
    return s[:at] + b + content + e + s[at:]


def apply_inline(s, item):
    name, old, new = item
    n = s.count(old)
    assert n == 1, f"{name}: text found {n} times (expected 1): {old[:80]!r}"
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
        assert r in s, f"refusing: {r.strip()!r} is not in this file (apply phase L and its stack first)"
    s = remove(s)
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
