#!/usr/bin/env python3
"""OIH admin redesign, phase D (2026-11-30): Closing soon on the Today page, with an add/edit sheet.

Plan: OIH/Admin-Redesign/PLAN.md phase D and section 2.4 row 6; UX spec OIH/Admin-Redesign/ux/2026-11-29-phase-a-c-d-spec.md
"Phase D" (D1-D4, D6). Rome's brief (2026-11-30): D1 oih_closings (client, address, close date, one status word from
the short list Firm / Conditional / Lawyer docs sent / Inspection pending, optional inquiry link), add/edit sheet on
phone, the panel, a "Closing in 30 days" card, and a Needs-you row when the close date is within 3 days.
NO SALE PRICES: there is no price field, column or volume line anywhere (UX D5 and its CLOSING_SHOW_VOLUME are not built).

Rows on Today (UX D2): every closing not removed and not fallen through with close_date >= today - 7 days; upcoming
first by date, then past or marked-closed ones at the bottom (newest first) with "Closed". Phone 5 rows, desktop 6, then
"{n} more closings" opens All closings (upcoming, past, fell through), each row opens the edit sheet. Amber word for
Conditional and Inspection pending. Needs-you (UX D4, rank 3): one row per open closing due today to 3 days out; red when
today/tomorrow with a condition still open, amber otherwise. "Remove from list" is a soft delete (removed_at); nothing is
deleted from D1. Only you see this list: it never goes to a client.

Stacked on phase C (_checks/patch_admin_redesign_c_buyers.py), B and K; refuses without C. Remove D before C.

Usage:
  python3 _checks/patch_admin_redesign_d_closings.py <path/to/worker.js>            apply (idempotent)
  python3 _checks/patch_admin_redesign_d_closings.py <path/to/worker.js> --remove   take it back out (original bytes)
  python3 _checks/patch_admin_redesign_d_closings.py <path/to/worker.js> --check    exit 0 applied, 1 absent, 2 partial

Hunks: server (table, clLoad, GET/POST /api/admin/closings, CL_ADMIN_JS), today-start, today-merge, admin-js,
needs-text, kpi (after Active listings), act, css, routes; inline swaps layout + layout-tail inside C's layout
(desktop rows [Active buyers | My listings] [Closing soon | Where leads came from] [Marketing | Stay in touch], the
approved today-v2 grid; phone order = PLAN 2.4).
Smoke: _checks/smoke_admin_closings.cjs. Preview: _checks/preview/render_admin_stack.cjs + mock_closings.js.
"""
import sys

TAG = "ADMIN-REDESIGN-D"
LATER_PHASES = ['ADMIN-REDESIGN-E:BEGIN', 'ADMIN-REDESIGN-F:BEGIN', 'ADMIN-REDESIGN-J:BEGIN', 'ADMIN-REDESIGN-G:BEGIN', 'ADMIN-REDESIGN-L:BEGIN']  # marker prefixes of phases stacked on this one (refuse --remove while present)

SERVER = r'''// --- Closing soon (OIH admin redesign phase D, 2026-11-30) ---------------------------------------------------------
// Narges's own short list of deals closing soon, in D1 oih_closings (never KV). No sale prices (Rome, 2026-11-30).
// Removing is a soft delete (removed_at); "Fell through" and "Mark as closed" are outcomes, also kept.
const CL_STATUSES = ["conditional", "inspection", "firm", "lawyer"];
const CL_OPEN_CONDITIONS = ["conditional", "inspection"];
const CLOSING_KEEP_DAYS = 7;
const CL_NEEDS_DAYS = 3;
const CL_DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

let clTableReady = false;
async function ensureClTable(env) {
  if (clTableReady || !env.OIH_DB) return;
  await env.OIH_DB.prepare("CREATE TABLE IF NOT EXISTS oih_closings (id INTEGER PRIMARY KEY AUTOINCREMENT, client_name TEXT NOT NULL, address TEXT, close_date TEXT NOT NULL, status TEXT NOT NULL, inquiry_id INTEGER, outcome TEXT, removed_at INTEGER, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, created_by TEXT, updated_by TEXT)").run();
  clTableReady = true;
}
// A real calendar date only: 2026-02-31 fails the round trip through Date.UTC (QA D2).
function clRealDate(ymd) {
  if (!CL_DATE_RE.test(String(ymd || ""))) return false;
  const p = ymd.split("-").map(Number), d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
  return d.getUTCFullYear() === p[0] && d.getUTCMonth() === p[1] - 1 && d.getUTCDate() === p[2];
}
// D1 caps a LIKE pattern at 50 bytes: the term is trimmed so "%term%" fits in UTF-8 (QA D3).
const CL_LIKE_MAX_BYTES = 50;
function clLikeTerm(q) {
  let t = String(q || "").toLowerCase().replace(/[%_]/g, "");
  const enc = new TextEncoder();
  while (t && enc.encode("%" + t + "%").length > CL_LIKE_MAX_BYTES) t = Array.from(t).slice(0, -1).join("");
  return t;
}
function clDayNum(ymd) { const p = String(ymd || "").split("-").map(Number); return Math.round(Date.UTC(p[0], p[1] - 1, p[2]) / 86400000); }
function clTodayYmd(z) { return z.y + "-" + String(z.m).padStart(2, "0") + "-" + String(z.d).padStart(2, "0"); }
function clRow(r) {
  return { id: r.id, client: r.client_name, address: r.address || null, closeDate: r.close_date, status: r.status, inquiryId: r.inquiry_id || null, outcome: r.outcome || null };
}
// Pure: D1 rows -> Today's panel rows (UX D2 order), the card numbers and the rank-3 Needs-you rows (UX D4).
function clBuildPanel(rows, today) {
  const t = clDayNum(today);
  const live = rows.filter((r) => !r.removed_at && r.outcome !== "fell_through" && clDayNum(r.close_date) >= t - CLOSING_KEEP_DAYS);
  const isPast = (r) => r.outcome === "closed" || clDayNum(r.close_date) < t;
  const upcoming = live.filter((r) => !isPast(r)).sort((a, b) => (a.close_date < b.close_date ? -1 : a.close_date > b.close_date ? 1 : a.id - b.id));
  const past = live.filter(isPast).sort((a, b) => (a.close_date < b.close_date ? 1 : a.close_date > b.close_date ? -1 : b.id - a.id));
  const in30 = upcoming.filter((r) => clDayNum(r.close_date) - t <= 30);
  const needs = upcoming.filter((r) => clDayNum(r.close_date) - t <= CL_NEEDS_DAYS).map((r) => {
    const days = clDayNum(r.close_date) - t;
    return { kind: "closing", rank: 3, tone: days <= 1 && CL_OPEN_CONDITIONS.indexOf(r.status) !== -1 ? "red" : "amber", closingId: r.id, client: r.client_name, address: r.address || null, status: r.status, days };
  });
  return {
    rows: upcoming.map((r) => Object.assign(clRow(r), { past: false })).concat(past.map((r) => Object.assign(clRow(r), { past: true }))),
    count30: in30.length, next: in30.length ? in30[0].close_date : null, needs,
  };
}
async function clLoad(env, { z }) {
  if (!env.OIH_DB) return { ok: false, error: "not_configured" };
  await ensureClTable(env);
  const rows = (await env.OIH_DB.prepare("SELECT * FROM oih_closings WHERE removed_at IS NULL ORDER BY close_date ASC LIMIT 500").all()).results || [];
  const today = clTodayYmd(z);
  const p = clBuildPanel(rows, today);
  return { ok: true, panel: { ok: true, today, rows: p.rows, count30: p.count30, next: p.next }, needs: p.needs };
}
function clClean(body) {
  const s = (v, n) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, n) : "");
  const client = s(body.client, 40), address = s(body.address, 80), closeDate = s(body.closeDate, 10), status = s(body.status, 20);
  const errors = [];
  if (!client) errors.push("client");
  if (!clRealDate(closeDate)) errors.push("date");
  if (CL_STATUSES.indexOf(status) === -1) errors.push("status");
  const inq = parseInt(body.inquiryId, 10);
  return { errors, client, address: address || null, closeDate, status, inquiryId: inq > 0 ? inq : null };
}
// GET  /api/admin/closings            -> { rows } every closing not removed (All closings), newest date last
// GET  /api/admin/closings?q=<name>   -> { inquiries } this client's inquiries (last 12 months) for the link select
// POST /api/admin/closings {action: "save", id?, client, address, closeDate, status, inquiryId}
//                          {action: "outcome", id, outcome: "closed" | "fell_through" | null}
//                          {action: "remove", id}   soft delete
// Every change clears the Today cache. Admin session only.
async function handleAdminClosings(request, env) {
  const admin = await getAdminSessionUser(request, env);
  if (!admin) return jsonResponse({ error: "unauthorized" }, 401);
  if (!env.OIH_DB) return jsonResponse({ error: "not_configured" }, 503);
  await ensureClTable(env);
  const db = env.OIH_DB;
  if (request.method === "GET") {
    const q = String(new URL(request.url).searchParams.get("q") || "").trim().slice(0, 40);
    if (q) {
      if (q.length < 2) return jsonResponse({ ok: true, inquiries: [] });
      const term = clLikeTerm(q);
      if (term.length < 2) return jsonResponse({ ok: true, inquiries: [] });
      const like = "%" + term + "%";
      let r;
      try {
        await ensureInquiryFolderColumn(env);
        r = await db.prepare("SELECT id, name, email, category, created_at, details_json FROM inquiries WHERE (lower(name) LIKE ? OR lower(email) LIKE ?) AND created_at >= ? AND " + INQUIRY_NOT_TEST_SQL + " ORDER BY created_at DESC LIMIT 8").bind(like, like, Date.now() - 365 * 86400000).all();
      } catch (err) { return jsonResponse({ ok: true, inquiries: [] }); }
      return jsonResponse({ ok: true, inquiries: (r.results || []).map((x) => { let d = {}; try { d = x.details_json ? JSON.parse(x.details_json) : {}; } catch (err) { d = {}; } return { id: x.id, name: x.name || x.email, category: x.category, createdAt: todayTime(x.created_at), address: d.address || null }; }) });
    }
    const r = await db.prepare("SELECT * FROM oih_closings WHERE removed_at IS NULL ORDER BY close_date ASC LIMIT 500").all();
    return jsonResponse({ ok: true, rows: (r.results || []).map(clRow) });
  }
  if (request.method !== "POST") return jsonResponse({ error: "method_not_allowed" }, 405);
  let body; try { body = await request.json(); } catch (err) { return jsonResponse({ error: "bad_request" }, 400); }
  const now = Date.now(), id = parseInt(body && body.id, 10) || null;
  let result;
  if (body && body.action === "save") {
    const c = clClean(body);
    if (c.errors.length) return jsonResponse({ ok: false, errors: c.errors }, 400);
    if (id) {
      const r = await db.prepare("UPDATE oih_closings SET client_name = ?, address = ?, close_date = ?, status = ?, inquiry_id = ?, updated_at = ?, updated_by = ? WHERE id = ? AND removed_at IS NULL").bind(c.client, c.address, c.closeDate, c.status, c.inquiryId, now, admin.email, id).run();
      if (!r.meta || !r.meta.changes) return jsonResponse({ ok: false, error: "not_found" }, 404);
      result = { ok: true, id };
    } else {
      const r = await db.prepare("INSERT INTO oih_closings (client_name, address, close_date, status, inquiry_id, created_at, updated_at, created_by, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(c.client, c.address, c.closeDate, c.status, c.inquiryId, now, now, admin.email, admin.email).run();
      result = { ok: true, id: (r.meta && r.meta.last_row_id) || null };
    }
  } else if (body && body.action === "outcome" && id) {
    const outcome = body.outcome === "closed" || body.outcome === "fell_through" ? body.outcome : null;
    const r = await db.prepare("UPDATE oih_closings SET outcome = ?, updated_at = ?, updated_by = ? WHERE id = ? AND removed_at IS NULL").bind(outcome, now, admin.email, id).run();
    if (!r.meta || !r.meta.changes) return jsonResponse({ ok: false, error: "not_found" }, 404);
    result = { ok: true, id, outcome };
  } else if (body && body.action === "remove" && id) {
    const r = await db.prepare("UPDATE oih_closings SET removed_at = ?, updated_at = ?, updated_by = ? WHERE id = ? AND removed_at IS NULL").bind(now, now, admin.email, id).run();
    if (!r.meta || !r.meta.changes) return jsonResponse({ ok: false, error: "not_found" }, 404);
    result = { ok: true, id, removed: true };
  } else return jsonResponse({ error: "bad_request" }, 400);
  await appStateDelete(env, TODAY_CACHE_KEY);
  return jsonResponse(result);
}

// Page script for Closing soon, below phase C's (same IIFE). Uses B's td* helpers. Template-literal rules apply.
const CL_ADMIN_JS = `
  // ---- Closing soon (OIH admin redesign phase D) ----
  // Word for word from OIH/Admin-Redesign/copy/2026-11-29-microcopy.md: 2.2, 2.3, 2.8 and "Phases C/D strings
  // (2026-11-30)" D.1. No price anywhere (Rome, 2026-11-30).
  var CL_T = {
    't.card.closing.title': 'Closing in 30 days',
    't.card.closing.sub': 'Next: {date}',
    't.card.closing.sub.zero': 'None booked',
    't.needs.closing.title.today': '{client} closes today',
    't.needs.closing.title.tomorrow': '{client} closes tomorrow',
    't.needs.closing.title.days': '{client} closes in {n} days',
    't.needs.closing.sub': '{address} · {status}',
    't.needs.closing.btn': 'Open',
    't.closing.title': 'Closing soon',
    't.closing.add': 'Add',
    't.closing.row': '{date} · {client}',
    't.closing.row_today': 'Today · {client}',
    't.closing.row_closed': 'Closed',
    't.closing.more': '{n} more closings',
    't.closing.empty.title': 'No closings coming up.',
    't.closing.empty.sub': 'Add a deal’s close date to keep it in view here.',
    't.closing.empty.btn': 'Add a closing',
    't.closing.st.conditional': 'Conditional',
    't.closing.st.inspection': 'Inspection pending',
    't.closing.st.firm': 'Firm',
    't.closing.st.lawyer': 'Lawyer docs sent',
    't.sheet.title.add': 'Add a closing',
    't.sheet.title.edit': 'Edit closing',
    't.sheet.client': 'Client',
    't.sheet.client_ph': 'First name or initials',
    't.sheet.client_hint': 'This list shows on your phone, so a first name is enough.',
    't.sheet.address': 'Property address',
    't.sheet.address_ph': '123 Example St, Kanata',
    't.sheet.date': 'Close date',
    't.sheet.status': 'Status',
    't.sheet.inquiry': 'Linked inquiry (optional)',
    't.sheet.inquiry_none': 'None',
    't.sheet.inquiry_opt': '{name} · {category} · {date}',
    't.sheet.save': 'Save',
    't.sheet.cancel': 'Cancel',
    't.sheet.remove': 'Remove from list',
    't.sheet.remove_confirm': 'Remove this closing from the list? This can’t be undone.',
    't.sheet.remove_yes': 'Remove',
    't.sheet.remove_no': 'Keep it',
    't.sheet.err.client': 'Add the client’s name.',
    't.sheet.err.date': 'Pick a close date.',
    't.sheet.err.status': 'Choose a status.',
    't.sheet.err.save': 'Couldn’t save. Check your connection and try again.',
    't.sheet.saved': 'Closing saved.',
    't.sheet.removed': 'Closing removed.',
    't.sheet.note': 'Only you see this list. It isn’t sent to anyone.',
    'cl.all.title': 'All closings',
    'cl.close': 'Close',
    'cl.saving': 'Saving…',
    'cl.mark_closed': 'Mark as closed',
    'cl.fell_through': 'Fell through',
    'cl.fell_through_sr': 'Mark as fell through',
    'cl.undo_outcome': 'Move back to upcoming',
    'cl.toast.closed': 'Marked as closed.',
    'cl.toast.fell': 'Moved to Fell through.',
    'cl.toast.undo': 'Back on your upcoming list.',
    'cl.when.today': 'Today',
    'cl.when.tomorrow': 'Tomorrow',
    'cl.when.in': '{weekday} · in {n} days',
    'cl.when.ago': '{weekday} · {n} days ago',
    'cl.when.past_note': 'This will show as Closed.'
  };
  var CL_CAP_PHONE = 5, CL_CAP_DESK = 6, CL_STATUSES = ['conditional', 'inspection', 'firm', 'lawyer'], CL_AMBER = ['conditional', 'inspection'];
  var CL_CHECK = '<svg class="td-ic" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var CL_PLUS = '<svg class="td-ic" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3.5v9M3.5 8h9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  var clState = { rows: null, sheet: null, inquiries: [], timer: null };
  function clT(key, vars) {
    var s = CL_T[key];
    if (s == null) return '';
    if (vars) Object.keys(vars).forEach(function (k) { s = s.split('{' + k + '}').join(String(vars[k] == null ? '' : vars[k])); });
    return s;
  }
  function clDay(ymd) { var p = String(ymd || '').split('-'); return Math.round(Date.UTC(+p[0], (+p[1] || 1) - 1, +p[2] || 1) / 86400000); }
  // "Dec 1", or "Jan 8, 2027" when not this year (UX D2).
  function clShort(ymd, today) {
    var p = String(ymd || '').split('-'); if (p.length !== 3) return '';
    var d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2], 12));
    var o = { month: 'short', day: 'numeric', timeZone: 'UTC' };
    if (String(today || '').slice(0, 4) !== p[0]) o.year = 'numeric';
    try { return d.toLocaleDateString('en-US', o); } catch (e) { return ymd; }
  }
  function clWeekday(ymd) { var p = String(ymd || '').split('-'); try { return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2], 12)).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' }); } catch (e) { return ''; } }
  function clToday() { var c = tdState.data && tdState.data.closings; if (c && c.today) return c.today; var n = new Date(); return n.getFullYear() + '-' + ('0' + (n.getMonth() + 1)).slice(-2) + '-' + ('0' + n.getDate()).slice(-2); }
  function clStatusWord(r) { return clT('t.closing.st.' + r.status) || r.status; }
  function clKpiHtml(d) {
    var c = d && d.closings;
    if (!c || !c.ok) return '';
    return tdKpi(clT('t.card.closing.title'), String(c.count30 || 0), tdEsc(c.next ? clT('t.card.closing.sub', { date: clShort(c.next, c.today) }) : clT('t.card.closing.sub.zero')), '');
  }
  function clRowHtml(r, today) {
    var left = r.closeDate === today && !r.past ? clT('t.closing.row_today', { client: r.client }) : clT('t.closing.row', { date: clShort(r.closeDate, today), client: r.client });
    var right, cls = '';
    if (r.outcome === 'fell_through') { right = tdEsc(clT('cl.fell_through')); cls = ' cl-past'; }
    else if (r.past) { right = CL_CHECK + tdEsc(clT('t.closing.row_closed')); cls = ' cl-past'; }
    else { right = tdEsc(clStatusWord(r)); if (CL_AMBER.indexOf(r.status) !== -1) cls = ' cl-amber'; }
    return '<li><button type="button" class="cl-row' + (r.past || r.outcome ? ' cl-row-past' : '') + '" data-td-act="cl-edit:' + r.id + '"><span class="cl-left">' + tdEsc(left) + '</span><span class="cl-word' + cls + '">' + right + '</span></button></li>';
  }
  function clPanelHtml(d, o) {
    var c = (d && d.closings) || {}, body;
    var add = '<button type="button" class="cl-add" data-td-act="cl-add">' + CL_PLUS + tdEsc(clT('t.closing.add')) + '</button>';
    if (!c.ok) body = tdSectionErr();
    else if (!(c.rows || []).length) body = tdEmpty(clT('t.closing.empty.title'), clT('t.closing.empty.sub')) + '<button type="button" class="td-pill td-wide" data-td-act="cl-add">' + tdEsc(clT('t.closing.empty.btn')) + '</button>';
    else {
      var cap = o && o.phone ? CL_CAP_PHONE : CL_CAP_DESK, rows = c.rows.slice(0, cap);
      body = '<ul class="cl-rows">' + rows.map(function (r) { return clRowHtml(r, c.today); }).join('') + '</ul>';
      if (c.rows.length > rows.length) body += '<button type="button" class="td-more" data-td-act="cl-all">' + tdEsc(clT('t.closing.more', { n: c.rows.length - rows.length })) + '</button>';
    }
    return tdCard('cl-card', clT('t.closing.title'), add, body);
  }
  function clNeedText(r) {
    var title = r.days <= 0 ? clT('t.needs.closing.title.today', { client: r.client }) : (r.days === 1 ? clT('t.needs.closing.title.tomorrow', { client: r.client }) : clT('t.needs.closing.title.days', { client: r.client, n: r.days }));
    var st = clT('t.closing.st.' + r.status) || r.status;
    return { title: title, sub: r.address ? clT('t.needs.closing.sub', { address: r.address, status: st }) : st, btn: clT('t.needs.closing.btn'), act: 'cl-edit:' + r.closingId };
  }
  function clFindRow(id) {
    var lists = [(clState.rows || []), ((tdState.data && tdState.data.closings && tdState.data.closings.rows) || [])];
    for (var i = 0; i < lists.length; i++) for (var j = 0; j < lists[i].length; j++) if (String(lists[i][j].id) === String(id)) return lists[i][j];
    return null;
  }
  function clWhen(ymd) {
    if (!ymd) return '';
    var n = clDay(ymd) - clDay(clToday());
    if (n === 0) return clT('cl.when.today');
    if (n === 1) return clT('cl.when.tomorrow');
    if (n > 1) return clT('cl.when.in', { weekday: clWeekday(ymd), n: n });
    return clT('cl.when.ago', { weekday: clWeekday(ymd), n: -n }) + ' ' + clT('cl.when.past_note');
  }
  function clInquiryOptions(sel) {
    if (!clState.inquiries.length) return '';
    var opts = '<option value="">' + tdEsc(clT('t.sheet.inquiry_none')) + '</option>' + clState.inquiries.map(function (q) {
      var dt = q.createdAt ? new Date(q.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'America/Toronto' }) : '';
      return '<option value="' + q.id + '"' + (String(sel || '') === String(q.id) ? ' selected' : '') + '>' + tdEsc(clT('t.sheet.inquiry_opt', { name: q.name, category: tdCat(q.category), date: dt })) + '</option>';
    }).join('');
    return '<label class="cl-f"><span class="cl-l">' + tdEsc(clT('t.sheet.inquiry')) + '</span><select id="cl-inquiry">' + opts + '</select></label>';
  }
  // The add/edit sheet (UX D3): full screen on phone, a centred modal on desktop. No price field.
  function clSheetHtml(row) {
    var r = row || {}, edit = !!r.id;
    var chips = CL_STATUSES.map(function (s) { return '<button type="button" class="cl-chip" role="radio" aria-checked="' + (r.status === s ? 'true' : 'false') + '" data-cl-status="' + s + '">' + tdEsc(clT('t.closing.st.' + s)) + '</button>'; }).join('');
    var h = '<div class="cl-sheet-in" role="dialog" aria-modal="true" aria-labelledby="cl-sheet-h">' +
      '<div class="cl-head"><h2 id="cl-sheet-h">' + tdEsc(clT(edit ? 't.sheet.title.edit' : 't.sheet.title.add')) + '</h2><button type="button" class="cl-x" data-cl-cancel="1" aria-label="' + tdEsc(clT('t.sheet.cancel')) + '">×</button></div>' +
      '<div class="cl-body">' +
      '<label class="cl-f"><span class="cl-l">' + tdEsc(clT('t.sheet.client')) + ' *</span><input id="cl-client" type="text" maxlength="40" autocomplete="off" value="' + tdEsc(r.client || '') + '" placeholder="' + tdEsc(clT('t.sheet.client_ph')) + '"><span class="cl-hint">' + tdEsc(clT('t.sheet.client_hint')) + '</span><span class="cl-err" id="cl-err-client"></span></label>' +
      '<label class="cl-f"><span class="cl-l">' + tdEsc(clT('t.sheet.address')) + '</span><input id="cl-address" type="text" maxlength="80" autocomplete="off" value="' + tdEsc(r.address || '') + '" placeholder="' + tdEsc(clT('t.sheet.address_ph')) + '"></label>' +
      '<label class="cl-f"><span class="cl-l">' + tdEsc(clT('t.sheet.date')) + ' *</span><input id="cl-date" type="date" value="' + tdEsc(r.closeDate || '') + '"><span class="cl-hint" id="cl-when">' + tdEsc(clWhen(r.closeDate)) + '</span><span class="cl-err" id="cl-err-date"></span></label>' +
      '<div class="cl-f"><span class="cl-l" id="cl-status-l">' + tdEsc(clT('t.sheet.status')) + ' *</span><div class="cl-chips" role="radiogroup" aria-labelledby="cl-status-l">' + chips + '</div><span class="cl-err" id="cl-err-status"></span></div>' +
      '<div id="cl-inq-wrap">' + clInquiryOptions(r.inquiryId) + '</div>' +
      '<p class="cl-note">' + tdEsc(clT('t.sheet.note')) + '</p>' +
      (edit ? '<div class="cl-edit-acts">' + (r.outcome
          ? '<button type="button" class="cl-text" data-cl-outcome="">' + tdEsc(clT('cl.undo_outcome')) + '</button>'
          : '<button type="button" class="cl-text" data-cl-outcome="closed">' + tdEsc(clT('cl.mark_closed')) + '</button><button type="button" class="cl-text" data-cl-outcome="fell_through" aria-label="' + tdEsc(clT('cl.fell_through_sr')) + '">' + tdEsc(clT('cl.fell_through')) + '</button>') +
        '<button type="button" class="cl-text cl-slate" data-cl-remove="1">' + tdEsc(clT('t.sheet.remove')) + '</button></div>' +
        '<div class="cl-confirm" id="cl-confirm" hidden><p>' + tdEsc(clT('t.sheet.remove_confirm')) + '</p><button type="button" class="td-pill td-ghost" data-cl-remove-no="1">' + tdEsc(clT('t.sheet.remove_no')) + '</button><button type="button" class="td-pill" data-cl-remove-yes="1">' + tdEsc(clT('t.sheet.remove_yes')) + '</button></div>' : '') +
      '</div>' +
      '<p class="cl-err cl-err-save" id="cl-err-save"></p>' +
      '<div class="cl-foot"><button type="button" class="td-pill cl-save" data-cl-save="1">' + tdEsc(clT('t.sheet.save')) + '</button><button type="button" class="td-pill td-ghost" data-cl-cancel="1">' + tdEsc(clT('t.sheet.cancel')) + '</button></div></div>';
    return h;
  }
  function clEl(id) { return document.getElementById(id); }
  function clOverlay(id) {
    var el = clEl(id);
    if (!el) { el = document.createElement('div'); el.id = id; el.className = 'cl-sheet'; document.body.appendChild(el); }
    return el;
  }
  function clOpenSheet(row) {
    clState.sheet = row ? { id: row.id, status: row.status } : { id: null, status: null };
    clState.inquiries = [];
    var el = clOverlay('cl-sheet');
    el.innerHTML = clSheetHtml(row);
    el.style.display = 'flex';
    var first = clEl('cl-client'); if (first && !row) first.focus();
    if (row && row.client) clSuggest(row.client, row.inquiryId);
  }
  function clCloseSheet() { var el = clEl('cl-sheet'); if (el) el.style.display = 'none'; clState.sheet = null; }
  // This client's inquiries for the optional link (D1 only); choosing one pre-fills an empty address.
  function clSuggest(q, sel) {
    if (!q || q.length < 2) { clState.inquiries = []; var w0 = clEl('cl-inq-wrap'); if (w0) w0.innerHTML = ''; return; }
    fetch('/api/admin/closings?q=' + encodeURIComponent(q)).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      clState.inquiries = (j && j.inquiries) || [];
      var w = clEl('cl-inq-wrap'); if (w) w.innerHTML = clInquiryOptions(sel);
    }).catch(function () {});
  }
  function clToast(text) {
    var t = clEl('cl-toast');
    if (!t) { t = document.createElement('div'); t.id = 'cl-toast'; t.className = 'cl-toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = text; t.style.display = 'block';
    setTimeout(function () { t.style.display = 'none'; }, 3000);
  }
  function clSetErr(id, text) { var e = clEl(id); if (e) e.textContent = text || ''; }
  function clAfterChange(msg) { clCloseSheet(); var a = clEl('cl-all'); if (a) a.style.display = 'none'; clToast(msg); tdState.loadedAt = 0; if (tdIsActive()) tdLoad(true); }
  function clPost(payload) {
    return fetch('/api/admin/closings', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok && j && j.ok, j: j }; }); });
  }
  function clSave() {
    var client = (clEl('cl-client') || {}).value || '', date = (clEl('cl-date') || {}).value || '', status = clState.sheet && clState.sheet.status;
    clSetErr('cl-err-client', client.trim() ? '' : clT('t.sheet.err.client'));
    clSetErr('cl-err-date', date ? '' : clT('t.sheet.err.date'));
    clSetErr('cl-err-status', status ? '' : clT('t.sheet.err.status'));
    clSetErr('cl-err-save', '');
    if (!client.trim() || !date || !status) { var f = !client.trim() ? clEl('cl-client') : (!date ? clEl('cl-date') : document.querySelector('.cl-chip')); if (f) f.focus(); return; }
    var btn = document.querySelector('[data-cl-save]'); if (btn) { btn.disabled = true; btn.textContent = clT('cl.saving'); }
    clPost({ action: 'save', id: clState.sheet.id, client: client, address: (clEl('cl-address') || {}).value || '', closeDate: date, status: status, inquiryId: (clEl('cl-inquiry') || {}).value || null })
      .then(function (r) { if (!r.ok) throw new Error('save'); clAfterChange(clT('t.sheet.saved')); })
      .catch(function () { clSetErr('cl-err-save', clT('t.sheet.err.save')); if (btn) { btn.disabled = false; btn.textContent = clT('t.sheet.save'); } });
  }
  function clOutcome(outcome) {
    if (!clState.sheet || !clState.sheet.id) return;
    var o = outcome === 'closed' || outcome === 'fell_through' ? outcome : null;
    var msg = o === 'closed' ? clT('cl.toast.closed') : (o === 'fell_through' ? clT('cl.toast.fell') : clT('cl.toast.undo'));
    clPost({ action: 'outcome', id: clState.sheet.id, outcome: o }).then(function (r) { if (!r.ok) throw new Error('x'); clAfterChange(msg); }).catch(function () { clSetErr('cl-err-save', clT('t.sheet.err.save')); });
  }
  function clRemove() {
    if (!clState.sheet || !clState.sheet.id) return;
    clPost({ action: 'remove', id: clState.sheet.id }).then(function (r) { if (!r.ok) throw new Error('x'); clAfterChange(clT('t.sheet.removed')); }).catch(function () { clSetErr('cl-err-save', clT('t.sheet.err.save')); });
  }
  // All closings: upcoming, then past, then fell through (UX D2); each row opens the edit sheet.
  function clAllHtml(rows, today) {
    var t = clDay(today);
    var up = rows.filter(function (r) { return !r.outcome && clDay(r.closeDate) >= t; });
    var past = rows.filter(function (r) { return r.outcome === 'closed' || (!r.outcome && clDay(r.closeDate) < t); }).map(function (r) { return Object.assign({}, r, { past: true }); }).reverse();
    var fell = rows.filter(function (r) { return r.outcome === 'fell_through'; });
    return '<div class="cl-sheet-in" role="dialog" aria-modal="true" aria-labelledby="cl-all-h"><div class="cl-head"><h2 id="cl-all-h">' + tdEsc(clT('cl.all.title')) + '</h2><button type="button" class="cl-x" data-cl-all-close="1" aria-label="' + tdEsc(clT('cl.close')) + '">×</button></div>' +
      '<div class="cl-body"><ul class="cl-rows">' + up.concat(past, fell).map(function (r) { return clRowHtml(r, today); }).join('') + '</ul></div></div>';
  }
  function clOpenAll() {
    var el = clOverlay('cl-all');
    el.innerHTML = '<div class="cl-sheet-in"><p class="td-loading">' + tdEsc(tdT('t.loading')) + '</p></div>';
    el.style.display = 'flex';
    fetch('/api/admin/closings').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      clState.rows = (j && j.rows) || [];
      el.innerHTML = clAllHtml(clState.rows, clToday());
    }).catch(function () { el.innerHTML = '<div class="cl-sheet-in">' + tdSectionErr() + '</div>'; });
  }
  function clAct(a) {
    if (a === 'cl-add') { clOpenSheet(null); return; }
    if (a === 'cl-all') { clOpenAll(); return; }
    if (a.indexOf('cl-edit:') === 0) { var row = clFindRow(a.slice(8)); var all = clEl('cl-all'); if (all) all.style.display = 'none'; if (row) clOpenSheet(row); return; }
  }
  (function clInit() {
    document.addEventListener('click', function (e) {
      var t = e.target, c = function (sel) { return t && t.closest ? t.closest(sel) : null; };
      var chip = c('[data-cl-status]');
      if (chip && clState.sheet) { clState.sheet.status = chip.getAttribute('data-cl-status'); Array.prototype.forEach.call(document.querySelectorAll('.cl-chip'), function (x) { x.setAttribute('aria-checked', x === chip ? 'true' : 'false'); }); clSetErr('cl-err-status', ''); return; }
      if (c('[data-cl-save]')) { clSave(); return; }
      if (c('[data-cl-cancel]') || (t && t.id === 'cl-sheet')) { clCloseSheet(); return; }
      if (c('[data-cl-all-close]') || (t && t.id === 'cl-all')) { var a = clEl('cl-all'); if (a) a.style.display = 'none'; return; }
      var oc = c('[data-cl-outcome]'); if (oc) { clOutcome(oc.getAttribute('data-cl-outcome')); return; }
      if (c('[data-cl-remove]')) { var cf = clEl('cl-confirm'); if (cf) cf.hidden = false; return; }
      if (c('[data-cl-remove-no]')) { var cf2 = clEl('cl-confirm'); if (cf2) cf2.hidden = true; return; }
      if (c('[data-cl-remove-yes]')) { clRemove(); return; }
      var act = c('#cl-all [data-td-act]'); if (act) { clAct(act.getAttribute('data-td-act')); return; }
    });
    document.addEventListener('input', function (e) {
      var t = e.target;
      if (t && t.id === 'cl-date') { var w = clEl('cl-when'); if (w) w.textContent = clWhen(t.value); clSetErr('cl-err-date', ''); }
      if (t && t.id === 'cl-client') { clSetErr('cl-err-client', ''); clearTimeout(clState.timer); var v = t.value.trim(); clState.timer = setTimeout(function () { clSuggest(v); }, 300); }
    });
    document.addEventListener('change', function (e) {
      var t = e.target;
      if (t && t.id === 'cl-inquiry') { var q = clState.inquiries.filter(function (x) { return String(x.id) === t.value; })[0]; var ad = clEl('cl-address'); if (q && q.address && ad && !ad.value) ad.value = q.address; }
    });
    document.addEventListener('keydown', function (e) { if (e.key !== 'Escape') return; var s = clEl('cl-sheet'); if (s && s.style.display === 'flex') clCloseSheet(); var a = clEl('cl-all'); if (a && a.style.display === 'flex') a.style.display = 'none'; });
  })();
`;
'''

TODAY_START = "  const clP = todaySafe(() => clLoad(env, { z }), ms);\n"
TODAY_MERGE = """  const cl = await clP;
  body.closings = cl.ok ? cl.panel : { ok: false, error: cl.error || "error" };
  if (cl.ok && cl.needs.length) body.needs.rows = todayRankNeeds(body.needs.rows.concat(cl.needs));
"""
ADMIN_JS = "${CL_ADMIN_JS}\n"
NEEDS_TEXT = "    if (k === 'closing') return clNeedText(r);\n"
KPI = "    var clk = clKpiHtml(d); if (clk) out.push(clk);\n"
ACT = "    if (a && a.indexOf('cl-') === 0) { clAct(a); return; }\n"
ROUTES = '    if (url.pathname === "/api/admin/closings" && (request.method === "GET" || request.method === "POST")) return handleAdminClosings(request, env);\n'

CSS = """  .cl-add { display:inline-flex; align-items:center; gap:2px; min-height:32px; border:1px solid #d2d2d7; background:#ffffff; color:#1d1d1f; border-radius:980px; padding:4px 12px 4px 10px; font-family:inherit; font-size:13px; font-weight:500; cursor:pointer; }
  .cl-rows { list-style:none; margin:0; padding:0; }
  .cl-rows li { border-top:1px solid #ebebed; }
  .cl-rows li:first-child { border-top:none; }
  .cl-row { display:flex; justify-content:space-between; align-items:center; gap:12px; width:100%; min-height:48px; padding:8px 0; border:none; background:none; font-family:inherit; text-align:left; cursor:pointer; color:#1d1d1f; }
  .cl-row:active { background:#f5f5f7; }
  .cl-left { font-size:14.5px; font-weight:600; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .cl-word { font-size:13.5px; font-weight:500; color:#1d1d1f; text-align:right; white-space:nowrap; }
  .cl-word.cl-amber { color:#8a6100; font-weight:600; }
  .cl-word.cl-past, .cl-row-past .cl-left { color:#6e6e73; font-weight:500; }
  .cl-sheet { display:none; position:fixed; inset:0; z-index:900; background:rgba(0,0,0,0.35); align-items:flex-start; justify-content:center; padding:40px 16px; overflow-y:auto; }
  .cl-sheet-in { background:#ffffff; border-radius:16px; width:100%; max-width:480px; display:flex; flex-direction:column; }
  .cl-head { display:flex; align-items:center; justify-content:space-between; gap:10px; padding:14px 16px 10px 20px; border-bottom:1px solid #ebebed; position:sticky; top:0; background:#ffffff; border-radius:16px 16px 0 0; z-index:1; }
  .cl-head h2 { font-size:18px; font-weight:600; margin:0; color:#1d1d1f; }
  .cl-x { width:44px; height:44px; border:none; border-radius:50%; background:#f5f5f7; color:#1d1d1f; font-size:22px; line-height:1; cursor:pointer; font-family:inherit; }
  .cl-body { padding:16px 20px 4px; display:flex; flex-direction:column; gap:16px; }
  .cl-f { display:flex; flex-direction:column; gap:6px; }
  .cl-l { font-size:12px; font-weight:600; letter-spacing:0.04em; text-transform:uppercase; color:#6e6e73; }
  .cl-f input, .cl-f select { min-height:44px; border:1px solid #d2d2d7; border-radius:10px; padding:10px 12px; font-family:inherit; font-size:16px; color:#1d1d1f; background:#ffffff; width:100%; box-sizing:border-box; }
  .cl-hint { font-size:12.5px; color:#6e6e73; }
  .cl-err { font-size:12.5px; color:#b3261e; font-weight:600; }
  .cl-err:empty { display:none; }
  .cl-err-save { margin:0 20px; }
  .cl-chips { display:flex; flex-wrap:wrap; gap:8px; }
  .cl-chip { min-height:44px; border:1px solid #d2d2d7; border-radius:980px; background:#ffffff; color:#1d1d1f; font-family:inherit; font-size:14px; font-weight:500; padding:0 16px; cursor:pointer; }
  .cl-chip[aria-checked="true"] { background:#1d1d1f; border-color:#1d1d1f; color:#ffffff; }
  .cl-note { font-size:12.5px; color:#6e6e73; margin:0; }
  .cl-edit-acts { display:flex; flex-wrap:wrap; gap:4px 16px; border-top:1px solid #ebebed; padding-top:8px; }
  .cl-text { min-height:44px; border:none; background:none; padding:0; font-family:inherit; font-size:14px; font-weight:500; color:#1d1d1f; text-decoration:underline; text-underline-offset:3px; text-decoration-color:#d2d2d7; cursor:pointer; }
  .cl-text.cl-slate { color:#6e6e73; }
  .cl-confirm { border:1px solid #ebebed; border-radius:12px; padding:12px 14px; display:flex; flex-wrap:wrap; gap:8px; }
  .cl-confirm p { margin:0 0 4px 0; flex-basis:100%; font-size:14px; }
  .cl-confirm[hidden] { display:none; }
  .cl-foot { display:flex; gap:10px; padding:14px 20px 18px; position:sticky; bottom:0; background:#ffffff; border-top:1px solid #ebebed; border-radius:0 0 16px 16px; }
  .cl-foot .td-pill { min-height:44px; font-size:14px; flex:1 1 0; }
  .cl-toast { display:none; position:fixed; left:50%; transform:translateX(-50%); bottom:calc(96px + env(safe-area-inset-bottom)); z-index:950; background:#1d1d1f; color:#ffffff; border-radius:980px; padding:10px 18px; font-size:14px; }
  @media (max-width: 860px) {
    .cl-add { min-height:44px; padding:0 14px 0 12px; font-size:14px; }
    .cl-sheet { padding:0; background:#ffffff; }
    .cl-sheet-in { border-radius:0; max-width:none; min-height:100%; }
    .cl-head { border-radius:0; padding-top:calc(10px + env(safe-area-inset-top)); }
    .cl-body { padding:16px 16px 4px; }
    .cl-err-save { margin:0 16px; }
    .cl-foot { margin-top:auto; border-radius:0; padding:12px 16px calc(12px + env(safe-area-inset-bottom)); }
  }
"""

BLOCKS = [
    ("server", "below", "js", "// ADMIN-REDESIGN-C:END server\n", SERVER),
    ("today-start", "above", "js", "  const [inq, haipa, video, schedule, listings, blog, mu, ads, touch] = await Promise.all([\n", TODAY_START),
    ("today-merge", "above", "js", "  await appStateSet(env, TODAY_CACHE_KEY, JSON.stringify(body), { expirationTtl: TODAY_CACHE_TTL_S });\n", TODAY_MERGE),
    ("admin-js", "below", "js", "// ADMIN-REDESIGN-C:END admin-js\n", ADMIN_JS),
    ("needs-text", "below", "js", "    if (k === 'nrg') return {", NEEDS_TEXT),
    ("kpi", "above", "js", "    if (!out.length) return '';\n", KPI),
    ("act", "below", "js", "  function tdAct(a) {\n", ACT),
    ("css", "above", "css", "  @media (max-width: 370px) {\n    .m-tab { font-size:10px; }\n", CSS),
    ("routes", "below", "js", "    // ADMIN-REDESIGN-C:END routes\n", ROUTES),
]

# Inline swaps inside phase C's layout swap (remove D before C).
INLINE = [
    ("layout",
     """'<div class="td-grid2">' + tdSourcesHtml(d) + tdMktHtml(d) + '</div>' +""",
     """'<div class="td-grid2">' + clPanelHtml(d, o) + tdSourcesHtml(d) + '</div>' +"""),
    ("layout-tail",
     """'<div class="td-grid2">' + tdTouchHtml(d) + '</div>' +""",
     """'<div class="td-grid2">' + tdMktHtml(d) + tdTouchHtml(d) + '</div>' +"""),
]

REQUIRES = ["// ADMIN-REDESIGN-C:BEGIN server\n", "// ADMIN-REDESIGN-C:BEGIN admin-js\n", "// ADMIN-REDESIGN-B:BEGIN server\n"]


def client_side_text():
    js = SERVER[SERVER.index("const CL_ADMIN_JS = `") + len("const CL_ADMIN_JS = `"):SERVER.rindex("`;")]
    out = {"admin js": js, "needs-text": NEEDS_TEXT, "kpi": KPI, "act": ACT, "css": CSS}
    for name, _, new in INLINE:
        out[name] = new
    return out


def assert_template_safe():
    for name, text in client_side_text().items():
        for bad in ("\\", "`", "${"):
            assert bad not in text, f"{name}: contains {bad!r} (worker.js template-literal rule)"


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
        assert r in s, f"refusing: {r.strip()!r} is not in this file (apply phase C first)"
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
