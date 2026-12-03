#!/usr/bin/env python3
"""OIH admin redesign round 2, phase L (2026-12-02): Transactions & Conditions.

Approved by Roozbeh 2026-12-02. UX spec OIH/Admin-Redesign/ux/2026-12-02-phase-l-transactions-spec.md (structure, data
model, API, ranks, states); every visible string from OIH/Admin-Redesign/copy/2026-12-02-phase-l-microcopy.md, except the
the keys the copy file lacked, whose final words are in OIH/Admin-Redesign/copy/2026-12-02-phase-l-placeholder-final.md.

What it does:
- Grows phase D's D1 table oih_closings in place: nullable columns added with a guarded ALTER (pragma_table_info first),
  no row rewrite. Legacy rows (D's four status words) map at read time (spec 1.4): stage is derived, never stored;
  `status` keeps being written with the derived word so nothing that reads it breaks.
- /api/admin/closings is now served by handleAdminTransactions (D's handler stays in the file, unrouted, for its own
  smoke checks): GET rows with conditions, stage and nextDue (+ ?year= for earlier closed years, ?q= unchanged), POST
  save / condition (one-tap) / outcome / restore (Undo, 60 s, from a server-kept snapshot) / remove (soft). Admin only
  (401 before any D1 read); every change clears the Today D1 cache. D1 only, never KV.
- Today: condition rows in Needs you at ranks 2.5 (overdue / due today, red) and 3.5 (1-3 days, amber), max 3 per deal;
  7-tile strip (4 + 3 on phone); Closing in 30 days card shows the volume when amounts are shown; Closing soon panel uses
  the deadline words, an "All deals" link, and opens the new sheet (D's All-closings sheet is retired by routing);
  Hide amounts switch in the Today header and on the page (localStorage oih_admin_hide_amounts, default hidden, any
  storage failure = hidden; hidden = money nodes not rendered).
- New sidebar item under Business (first) and a new panel `transactions`.

Open questions, one constant each (Rome's defaults 2026-12-02): TX_CONDITION_DATE_ONLY (N1), TX_SELLER_TRACKS_CONDITIONS
(N2, server), the commission hint string tx.sheet.commission_hint (R1: gross before the split), TX_CLOSED_TILE_FROM_DEALS
(R1 strip, page script), TX_HIDE_DEFAULT (page script).

Stacked on D (and B, C, F, J, G). B, D and F refuse --remove while L is applied (their LATER_PHASES list L), because L
edits lines inside their blocks. L's own LATER_PHASES is ready for M and N. Independent of patch_admin_contact_tags.py.

Usage:
  python3 _checks/patch_admin_redesign_l_transactions.py <path/to/worker.js>            apply (idempotent)
  python3 _checks/patch_admin_redesign_l_transactions.py <path/to/worker.js> --remove   take it back out (original bytes)
  python3 _checks/patch_admin_redesign_l_transactions.py <path/to/worker.js> --check    exit 0 applied, 1 absent, 2 partial
Smoke: _checks/smoke_admin_transactions.cjs. Preview: _checks/preview/serve_admin_transactions.cjs (real code, SQLite D1).
"""
import sys

TAG = "ADMIN-REDESIGN-L"
LATER_PHASES = ['ADMIN-REDESIGN-M:BEGIN', 'ADMIN-REDESIGN-N:BEGIN']  # marker prefixes of phases stacked on this one (refuse --remove while present)

SERVER = r'''// --- Transactions & Conditions (OIH admin redesign phase L, 2026-12-02) -------------------------------------------
// Phase D's oih_closings grows in place (nullable columns, no row rewrite). A deal's stage is derived at read time (UX
// spec 1.4); `status` keeps being written with the derived word. D1 only (never KV); every change clears the Today cache.
const TX_COND_TYPES = ["financing", "inspection", "status_certificate", "sale_of_property", "insurance", "lawyer_review", "other"];
const TX_COND_STATES = ["open", "fulfilled", "waived"];
const TX_SIDES = ["buyer", "seller", "both"];
const TX_MAX_CONDITIONS = 10;
const TX_NEEDS_PER_DEAL = 3;
const TX_UNDO_WINDOW_MS = 60000;
const TX_PRICE_MAX = 99999999;
// Open questions (Rome's defaults, 2026-12-02). N1: conditions are tracked by calendar date only (no time of day).
const TX_CONDITION_DATE_ONLY = true;
// N2: seller-side deals track the buyer's conditions the same way (Today tells her to chase the buyer's agent).
const TX_SELLER_TRACKS_CONDITIONS = true;
const TX_COLUMNS = [
  ["side", "TEXT"], ["accepted_date", "TEXT"], ["conditions_json", "TEXT"], ["firm_date", "TEXT"], ["firm_date_manual", "INTEGER"],
  ["lawyer_sent", "INTEGER"], ["sale_price", "INTEGER"], ["commission_pct", "REAL"], ["commission_amount", "INTEGER"], ["notes", "TEXT"],
  ["fub_person_id", "TEXT"], ["prev_json", "TEXT"], ["prev_at", "INTEGER"],
];
let txColumnsReady = false;
async function txEnsure(env) {
  await ensureClTable(env);
  if (txColumnsReady || !env.OIH_DB) return;
  let have = [];
  try { have = ((await env.OIH_DB.prepare("SELECT name FROM pragma_table_info('oih_closings')").all()).results || []).map((r) => r.name); } catch (err) { have = []; }
  const missing = TX_COLUMNS.filter(([col]) => have.indexOf(col) === -1);
  for (const [col, type] of missing) {
    try { await env.OIH_DB.prepare("ALTER TABLE oih_closings ADD COLUMN " + col + " " + type).run(); } catch (err) { /* added meanwhile, or a transient error */ }
  }
  if (missing.length) {
    try { have = ((await env.OIH_DB.prepare("SELECT name FROM pragma_table_info('oih_closings')").all()).results || []).map((r) => r.name); } catch (err) { have = []; }
  }
  // QA nit: only remember "ready" once all 13 columns are confirmed; otherwise the next request tries again.
  txColumnsReady = TX_COLUMNS.every(([col]) => have.indexOf(col) !== -1);
}
function txConds(r) {
  let a = [];
  try { a = r && r.conditions_json ? JSON.parse(r.conditions_json) : []; } catch (err) { a = []; }
  return Array.isArray(a) ? a.filter((c) => c && TX_COND_TYPES.indexOf(c.type) !== -1 && typeof c.id === "string") : [];
}
// Spec 1.4: outcome, then open conditions, then cleared conditions or a firm date, then the legacy status word.
function txStageOf(r, conds) {
  if (r.outcome === "closed" || r.outcome === "fell_through") return r.outcome;
  const c = conds || txConds(r);
  if (c.some((x) => x.state === "open")) return "conditional";
  if (c.length || r.firm_date) return "firm";
  return r.status === "firm" || r.status === "lawyer" ? "firm" : "conditional";
}
function txNextDue(conds, today) {
  const open = conds.filter((c) => c.state === "open");
  const dated = open.filter((c) => c.due).sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0));
  const c = dated[0] || open[0];
  if (!c) return null;
  return { id: c.id, type: c.type, label: c.label || null, due: c.due || null, days: c.due ? clDayNum(c.due) - clDayNum(today) : null };
}
function txRow(r, today) {
  const conds = txConds(r), stage = txStageOf(r, conds);
  // Legacy = conditions never recorded (a phase D row, or a legacy conditional row saved without conditions, QA B2).
  const legacy = r.conditions_json == null;
  return Object.assign(clRow(r), {
    side: TX_SIDES.indexOf(r.side) !== -1 ? r.side : null, acceptedDate: r.accepted_date || null, conditions: conds,
    firmDate: r.firm_date || null, firmDateManual: !!r.firm_date_manual, lawyerSent: !!r.lawyer_sent || (legacy && r.side == null && r.status === "lawyer"),
    salePrice: r.sale_price == null ? null : Number(r.sale_price), commissionPct: r.commission_pct == null ? null : Number(r.commission_pct),
    commissionAmount: r.commission_amount == null ? null : Number(r.commission_amount), notes: r.notes || null,
    stage, nextDue: stage === "conditional" ? txNextDue(conds, today) : null, legacy, updatedAt: Number(r.updated_at) || null,
  });
}
// Today: D's panel (order, 7-day keep, rank-3 closing rows) with the deal fields, the strip counts, the 30-day volume and
// the condition rows of Needs you (spec 4.1): open, dated, overdue or due within CL_NEEDS_DAYS; max 3 per deal.
function txBuildToday(rows, today, year) {
  const t = clDayNum(today);
  const byId = new Map(rows.map((r) => [r.id, r]));
  const p = clBuildPanel(rows, today);
  const panelRows = p.rows.map((x) => Object.assign(txRow(byId.get(x.id), today), { past: x.past }));
  const all = rows.filter((r) => !r.removed_at).map((r) => txRow(r, today));
  const stageCounts = { conditional: 0, firm: 0 };
  let closedYear = 0;
  // "Closed this year" (tile here, group on the page, one rule, QA S2): outcome closed AND closing date in this calendar
  // year. A deal marked closed early whose closing date is next year counts in its closing year, in both places.
  for (const r of all) {
    if (r.stage === "conditional" || r.stage === "firm") stageCounts[r.stage] += 1;
    if (r.stage === "closed" && String(r.closeDate).slice(0, 4) === String(year)) closedYear += 1;
  }
  const in30 = panelRows.filter((r) => !r.past && !r.outcome && clDayNum(r.closeDate) - t <= 30);
  const priced = in30.filter((r) => r.salePrice != null);
  const cond = [];
  for (const r of all) {
    if (r.stage !== "conditional" || (r.side === "seller" && !TX_SELLER_TRACKS_CONDITIONS)) continue;
    const due = r.conditions.filter((c) => c.state === "open" && c.due && clDayNum(c.due) - t <= CL_NEEDS_DAYS)
      .sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0));
    const shown = due.slice(0, TX_NEEDS_PER_DEAL);
    shown.forEach((c, i) => {
      const days = clDayNum(c.due) - t;
      cond.push({ kind: "cond", rank: days <= 0 ? 2.5 : 3.5, tone: days <= 0 ? "red" : "amber", closingId: r.id, conditionId: c.id, type: c.type, label: c.label || null,
        client: r.client, address: r.address, side: r.side, due: c.due, days, more: i === shown.length - 1 ? due.length - shown.length : 0 });
    });
  }
  cond.sort((a, b) => (a.rank - b.rank) || (a.due < b.due ? -1 : a.due > b.due ? 1 : 0) || String(a.client).localeCompare(String(b.client)));
  return {
    panel: { ok: true, today, rows: panelRows, count30: p.count30, next: p.next, stageCounts, closedYear,
      volume30: priced.reduce((s, r) => s + r.salePrice, 0), priced30: priced.length, unpriced30: in30.length - priced.length },
    needs: p.needs.concat(cond),
  };
}
async function txLoad(env, { z }) {
  if (!env.OIH_DB) return { ok: false, error: "not_configured" };
  await txEnsure(env);
  const rows = (await env.OIH_DB.prepare("SELECT * FROM oih_closings WHERE removed_at IS NULL ORDER BY close_date ASC LIMIT 500").all()).results || [];
  const b = txBuildToday(rows, clTodayYmd(z), z.y);
  return { ok: true, panel: b.panel, needs: b.needs };
}
function txDateIn(v) { const s = typeof v === "string" ? v.trim() : ""; if (!s) return null; return clRealDate(s) ? s : false; }
function txNewCondId() { return "c_" + crypto.randomUUID().split("-").join("").slice(0, 8); }
// Spec 3.5. Errors are field keys; condition errors carry their index ("cond_date:1").
function txClean(body, prevConds, now) {
  const s = (v, n) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, n) : "");
  const errors = [];
  const client = s(body.client, 40); if (!client) errors.push("client");
  const side = TX_SIDES.indexOf(body.side) !== -1 ? body.side : null; if (!side) errors.push("side");
  const closeDate = txDateIn(body.closeDate); if (!closeDate) errors.push("date");
  const acceptedDate = txDateIn(body.acceptedDate); if (acceptedDate === false) errors.push("accepted");
  const firmDate = txDateIn(body.firmDate); if (firmDate === false) errors.push("firm_date");
  const raw = Array.isArray(body.conditions) ? body.conditions : [];
  if (raw.length > TX_MAX_CONDITIONS) errors.push("conditions");
  const old = new Map((prevConds || []).map((c) => [c.id, c]));
  const conditions = [], seen = {};
  raw.slice(0, TX_MAX_CONDITIONS).forEach((c, i) => {
    c = c || {};
    if (TX_COND_TYPES.indexOf(c.type) === -1) { errors.push("cond_type:" + i); return; }
    const state = TX_COND_STATES.indexOf(c.state) !== -1 ? c.state : "open";
    const label = c.type === "other" ? s(c.label, 24) : "";
    if (c.type === "other" && !label) errors.push("cond_other:" + i);
    const due = txDateIn(c.due); if (due === false) errors.push("cond_date:" + i);
    let id = typeof c.id === "string" && /^c_[a-z0-9]{4,12}$/.test(c.id) && !seen[c.id] ? c.id : txNewCondId();
    seen[id] = true;
    const was = old.get(id);
    const stateAt = state === "open" ? null : (was && was.state === state && was.state_at ? was.state_at : now);
    conditions.push({ id, type: c.type, label: label || null, due: due || null, state, state_at: stateAt });
  });
  const num = (v) => { if (v === null || v === undefined || v === "") return null; const n = typeof v === "number" ? v : Number(String(v).replace(/[\s,$]/g, "")); return Number.isFinite(n) ? n : NaN; };
  const price = num(body.salePrice);
  if (price !== null && (!Number.isInteger(price) || price < 0 || price > TX_PRICE_MAX)) errors.push("price");
  let pct = num(body.commissionPct), amount = num(body.commissionAmount);
  // Exactly one of percent / amount (spec 1.1): the chosen mode wins; without a mode a typed amount wins (copy 2.1).
  if (body.commissionMode === "pct") amount = null; else if (body.commissionMode === "amount" || amount !== null) pct = null;
  if (pct !== null && (Number.isNaN(pct) || pct < 0 || pct > 10 || Math.abs(Math.round(pct * 100) - pct * 100) > 1e-9)) errors.push("pct");
  if (amount !== null && (!Number.isInteger(amount) || amount < 0 || amount > TX_PRICE_MAX || (Number.isInteger(price) && amount > price))) errors.push("commission");
  const notesRaw = typeof body.notes === "string" ? body.notes.trim() : "";
  if (notesRaw.length > 280) errors.push("notes");
  const firmOffer = !!body.firmOffer;
  if (firmOffer && conditions.length) errors.push("firm_offer");
  const inq = parseInt(body.inquiryId, 10);
  return {
    errors, client, side, address: s(body.address, 80) || null, closeDate, acceptedDate: acceptedDate || null, firmDate: firmDate || null,
    firmDateManual: !!body.firmDateManual && !!firmDate, firmOffer, conditions, salePrice: price, commissionPct: pct, commissionAmount: amount,
    notes: notesRaw || null, lawyerSent: body.lawyerSent ? 1 : 0, inquiryId: inq > 0 ? inq : null,
  };
}
// Spec 1.3: a typed firm date wins; "Firm offer, no conditions" = the accepted date (or today); otherwise the date sets
// itself the day the last open condition clears (an earlier automatic date is kept) and empties when one reopens.
function txFirm(conds, firmDate, manual, today, opts) {
  const o = opts || {};
  if (manual && firmDate) return { firmDate, manual: 1 };
  if (o.firmOffer) return { firmDate: o.acceptedDate || today, manual: 0 };
  if (conds.length && !conds.some((c) => c.state === "open")) return { firmDate: firmDate || today, manual: 0 };
  return { firmDate: null, manual: 0 };
}
function txPrevOf(cur) {
  return { conditionsJson: cur.conditions_json == null ? null : cur.conditions_json, firmDate: cur.firm_date || null, firmDateManual: cur.firm_date_manual ? 1 : 0, outcome: cur.outcome || null, status: cur.status };
}
function txPrevOut(prev) { return { conditions: txConds({ conditions_json: prev.conditionsJson }), firmDate: prev.firmDate, firmDateManual: prev.firmDateManual, outcome: prev.outcome }; }
// GET  /api/admin/closings              -> { today, rows } every deal not removed, with conditions, stage, nextDue
// GET  /api/admin/closings?year=2025    -> { year, rows } deals closed that year ("Show earlier years")
// GET  /api/admin/closings?q=<name>     -> phase D's inquiry type-ahead, unchanged
// POST {action:"save", id?, client, side, address, acceptedDate, closeDate, firmDate, firmDateManual, firmOffer, lawyerSent,
//       conditions[], salePrice, commissionMode, commissionPct, commissionAmount, notes, inquiryId} -> { ok, id, row }
// POST {action:"condition", id, conditionId, state} -> { ok, row, prev }       one tap from the list
// POST {action:"outcome", id, outcome}             -> { ok, outcome, row, prev }
// POST {action:"restore", id, at}                  -> { ok, row } puts back the snapshot of the last one-tap (at = its undoAt); 409 after 60 s or superseded
// POST {action:"remove", id}                       -> soft delete, as phase D
async function handleAdminTransactions(request, env) {
  const admin = await getAdminSessionUser(request, env);
  if (!admin) return jsonResponse({ error: "unauthorized" }, 401);
  if (!env.OIH_DB) return jsonResponse({ error: "not_configured" }, 503);
  const url = new URL(request.url);
  if (request.method === "GET" && url.searchParams.get("q") !== null) return handleAdminClosings(request, env);
  await txEnsure(env);
  const db = env.OIH_DB, now = Date.now(), today = clTodayYmd(todayZone(now));
  if (request.method === "GET") {
    const year = String(url.searchParams.get("year") || "");
    if (year) {
      if (!/^20[0-9]{2}$/.test(year)) return jsonResponse({ error: "bad_request" }, 400);
      const r = await db.prepare("SELECT * FROM oih_closings WHERE removed_at IS NULL AND outcome = 'closed' AND substr(close_date, 1, 4) = ? ORDER BY close_date DESC LIMIT 500").bind(year).all();
      return jsonResponse({ ok: true, year: Number(year), today, rows: (r.results || []).map((x) => txRow(x, today)) });
    }
    const r = await db.prepare("SELECT * FROM oih_closings WHERE removed_at IS NULL ORDER BY close_date ASC LIMIT 500").all();
    return jsonResponse({ ok: true, today, rows: (r.results || []).map((x) => txRow(x, today)) });
  }
  if (request.method !== "POST") return jsonResponse({ error: "method_not_allowed" }, 405);
  let body; try { body = await request.json(); } catch (err) { return jsonResponse({ error: "bad_request" }, 400); }
  body = body && typeof body === "object" ? body : {};
  // QA nit: strict integer ids ("2abc" is a 400, not deal 2).
  if (body.id != null && body.id !== "" && !/^[0-9]+$/.test(String(body.id))) return jsonResponse({ error: "bad_request" }, 400);
  const id = parseInt(body.id, 10) || null;
  const load = async (x) => (x ? db.prepare("SELECT * FROM oih_closings WHERE id = ? AND removed_at IS NULL").bind(x).first() : null);
  const out = async (x) => { const row = await db.prepare("SELECT * FROM oih_closings WHERE id = ?").bind(x).first(); return row ? txRow(row, today) : null; };
  let result;
  if (body.action === "save") {
    const cur = await load(id);
    if (id && !cur) return jsonResponse({ ok: false, error: "not_found" }, 404);
    const c = txClean(body, cur ? txConds(cur) : [], now);
    if (c.errors.length) return jsonResponse({ ok: false, errors: c.errors }, 400);
    const f = txFirm(c.conditions, c.firmDate, c.firmDateManual, today, { firmOffer: c.firmOffer, acceptedDate: c.acceptedDate });
    // Stage on save (Rome, 2026-12-02, QA B2): a deal with zero conditions is Firm, so a legacy firm/lawyer row stays Firm
    // on every save. The one exception: a legacy conditional/inspection row (conditions never recorded) saved with zero
    // conditions keeps its old word and stays Conditional "no dates" (conditions_json stays NULL) until she adds conditions.
    const keepLegacy = !c.conditions.length && !c.firmOffer && !!cur && cur.conditions_json == null && (cur.status === "conditional" || cur.status === "inspection");
    const status = keepLegacy ? cur.status : (c.conditions.length ? txStageOf({ status: "conditional", firm_date: f.firmDate }, c.conditions) : "firm");
    const condJson = keepLegacy ? null : JSON.stringify(c.conditions);
    const vals = [c.client, c.address, c.closeDate, status, c.inquiryId, c.side, c.acceptedDate, condJson, f.firmDate, f.manual, c.lawyerSent, c.salePrice, c.commissionPct, c.commissionAmount, c.notes];
    let newId = id;
    if (id) {
      const r = await db.prepare("UPDATE oih_closings SET client_name = ?, address = ?, close_date = ?, status = ?, inquiry_id = ?, side = ?, accepted_date = ?, conditions_json = ?, firm_date = ?, firm_date_manual = ?, lawyer_sent = ?, sale_price = ?, commission_pct = ?, commission_amount = ?, notes = ?, prev_json = NULL, prev_at = NULL, updated_at = ?, updated_by = ? WHERE id = ? AND removed_at IS NULL").bind(...vals, now, admin.email, id).run();
      if (!r.meta || !r.meta.changes) return jsonResponse({ ok: false, error: "not_found" }, 404);
    } else {
      const r = await db.prepare("INSERT INTO oih_closings (client_name, address, close_date, status, inquiry_id, side, accepted_date, conditions_json, firm_date, firm_date_manual, lawyer_sent, sale_price, commission_pct, commission_amount, notes, created_at, updated_at, created_by, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(...vals, now, now, admin.email, admin.email).run();
      newId = (r.meta && r.meta.last_row_id) || null;
    }
    result = { ok: true, id: newId, row: newId ? await out(newId) : null };
  } else if (body.action === "condition" && id) {
    const cur = await load(id);
    if (!cur) return jsonResponse({ ok: false, error: "not_found" }, 404);
    if (TX_COND_STATES.indexOf(body.state) === -1) return jsonResponse({ error: "bad_request" }, 400);
    const conds = txConds(cur), c = conds.filter((x) => x.id === body.conditionId)[0];
    if (!c) return jsonResponse({ ok: false, error: "condition_not_found" }, 404);
    // QA B1: a repeat tap (state already the one asked for) changes nothing and keeps the Undo snapshot of the first tap.
    if (c.state === body.state) return jsonResponse({ ok: true, id, unchanged: true, row: await out(id) });
    const prev = txPrevOf(cur);
    c.state = body.state; c.state_at = body.state === "open" ? null : now;
    const f = txFirm(conds, cur.firm_date || null, !!cur.firm_date_manual, today, {});
    const status = txStageOf({ status: "conditional", firm_date: f.firmDate }, conds);
    await db.prepare("UPDATE oih_closings SET conditions_json = ?, firm_date = ?, firm_date_manual = ?, status = ?, prev_json = ?, prev_at = ?, updated_at = ?, updated_by = ? WHERE id = ?").bind(JSON.stringify(conds), f.firmDate, f.manual, status, JSON.stringify(prev), now, now, admin.email, id).run();
    result = { ok: true, id, row: await out(id), prev: txPrevOut(prev), undoAt: now };
  } else if (body.action === "outcome" && id) {
    const cur = await load(id);
    if (!cur) return jsonResponse({ ok: false, error: "not_found" }, 404);
    // "closed" / "fell_through" set it; null, "" or "reopen" clear it; anything else is a 400 (QA nit).
    if (["closed", "fell_through", "reopen", "", null].indexOf(body.outcome === undefined ? "undefined" : body.outcome) === -1) return jsonResponse({ error: "bad_request" }, 400);
    const outcome = body.outcome === "closed" || body.outcome === "fell_through" ? body.outcome : null;
    const prev = txPrevOf(cur);
    await db.prepare("UPDATE oih_closings SET outcome = ?, prev_json = ?, prev_at = ?, updated_at = ?, updated_by = ? WHERE id = ?").bind(outcome, JSON.stringify(prev), now, now, admin.email, id).run();
    result = { ok: true, id, outcome, row: await out(id), prev: txPrevOut(prev), undoAt: now };
  } else if (body.action === "restore" && id) {
    const cur = await load(id);
    if (!cur) return jsonResponse({ ok: false, error: "not_found" }, 404);
    let prev = null; try { prev = cur.prev_json ? JSON.parse(cur.prev_json) : null; } catch (err) { prev = null; }
    // Only the newest one-tap can be undone (its toast carries undoAt), and only within TX_UNDO_WINDOW_MS.
    if (!prev || !cur.prev_at || now - Number(cur.prev_at) > TX_UNDO_WINDOW_MS) return jsonResponse({ ok: false, error: "too_late" }, 409);
    if (body.at != null && Number(body.at) !== Number(cur.prev_at)) return jsonResponse({ ok: false, error: "superseded" }, 409);
    await db.prepare("UPDATE oih_closings SET conditions_json = ?, firm_date = ?, firm_date_manual = ?, outcome = ?, status = ?, prev_json = NULL, prev_at = NULL, updated_at = ?, updated_by = ? WHERE id = ?").bind(prev.conditionsJson, prev.firmDate, prev.firmDateManual, prev.outcome, prev.status, now, admin.email, id).run();
    result = { ok: true, id, row: await out(id) };
  } else if (body.action === "remove" && id) {
    const r = await db.prepare("UPDATE oih_closings SET removed_at = ?, updated_at = ?, updated_by = ? WHERE id = ? AND removed_at IS NULL").bind(now, now, admin.email, id).run();
    if (!r.meta || !r.meta.changes) return jsonResponse({ ok: false, error: "not_found" }, 404);
    result = { ok: true, id, removed: true };
  } else return jsonResponse({ error: "bad_request" }, 400);
  await appStateDelete(env, TODAY_CACHE_KEY);
  return jsonResponse(result);
}

// Page script for Transactions & Conditions, after phase G's (same IIFE). Uses B's td*, D's cl* helpers and CL_T.
// Template-literal rules apply: no backslashes, backticks or dollar-brace in here.
const TX_ADMIN_JS = `
__TX_ADMIN_JS__
`;
'''

ADMIN_JS_BODY = r'''  // ---- Transactions & Conditions (OIH admin redesign phase L) ----
  // Strings word for word from OIH/Admin-Redesign/copy/2026-12-02-phase-l-microcopy.md and, for the keys the spec needed
  // beyond it, 2026-12-02-phase-l-placeholder-final.md (Content, final). Keys match one to one.
  var TX_T = {
    's.nav.transactions': 'Transactions & Conditions',
    'tx.nav_short': 'Transactions',
    'tx.title': 'Transactions & Conditions',
    'tx.sub': 'Your deals, their conditions and closing dates. Only you see this page.',
    'tx.add': 'Add a deal',
    'tx.group.conditional': 'Conditional', 'tx.group.firm': 'Firm', 'tx.group.closed': 'Closed this year', 'tx.group.fell': 'Fell through',
    'tx.group.closed_year': 'Closed {year}',
    'tx.group.earlier': 'Show earlier years',
    'tx.group.sr': '{group}: {n} deals',
    'tx.side.buyer': 'Buyer', 'tx.side.seller': 'Seller', 'tx.side.both': 'Both sides',
    'tx.empty.title': 'No deals yet.',
    'tx.empty.sub': 'Add a deal when an offer is accepted. Its conditions and closing date will show here and on Today.',
    'tx.empty.btn': 'Add a deal',
    'tx.empty.conditional': 'No open conditions.', 'tx.empty.firm': 'Nothing firm right now.', 'tx.empty.closed': 'Nothing closed this year.',
    'tx.loading': 'Loading your deals…',
    'tx.error': 'Transactions couldn’t load. Check your connection and try again.',
    'tx.retry': 'Try again',
    'tx.row.closes': 'Closes {Mon D}',
    'tx.due.nodate': 'No due dates',
    'tx.due.legacy': 'Conditional · no dates',
    'tx.cond.short.financing': 'Financing', 'tx.cond.short.inspection': 'Inspection', 'tx.cond.short.status_certificate': 'Status cert.',
    'tx.cond.short.sale_of_property': 'Home sale', 'tx.cond.short.insurance': 'Insurance', 'tx.cond.short.lawyer_review': 'Lawyer review', 'tx.cond.short.other': 'Other',
    'tx.sheet.title.add': 'Add a deal', 'tx.sheet.title.edit': 'Edit deal',
    'tx.sheet.sec.deal': 'Deal', 'tx.sheet.sec.closing': 'Closing', 'tx.sheet.sec.money': 'Price & commission (optional)',
    'tx.sheet.client': 'Client', 'tx.sheet.client_ph': 'First name or initials',
    'tx.sheet.client_hint': 'Shows on your phone and on Today, so a first name is enough.',
    'tx.sheet.address': 'Property address', 'tx.sheet.address_ph': '123 Example St, Kanata',
    'tx.sheet.side': 'You represent',
    'tx.sheet.accepted': 'Offer accepted', 'tx.sheet.accepted_hint': 'The day both sides signed. Condition dates count from here.',
    'tx.sheet.closing': 'Closing date',
    'tx.sheet.closing_hint': '{Weekday, Mon D} · in {n} days', 'tx.sheet.closing_hint_today': '{Weekday, Mon D} · today', 'tx.sheet.closing_hint_past': '{Weekday, Mon D} · {n} days ago',
    'tx.sheet.firm': 'Firm date (optional)',
    'tx.sheet.firm_hint': 'Fills in when the last condition is cleared. Change it if the paperwork says another day.',
    'tx.sheet.firm_auto_set': 'Set automatically on {Mon D}.',
    'tx.sheet.firm_change': 'Change',
    'tx.sheet.firm_legacy': 'When did it go firm?',
    'tx.sheet.firm_switch': 'Firm offer, no conditions',
    'tx.sheet.firm_switch_hint': 'Remove the conditions first.',
    'tx.sheet.lawyer': 'Documents sent to the lawyer',
    'tx.sheet.price': 'Sale price (optional)', 'tx.sheet.price_ph': 'Dollars, no cents',
    'tx.sheet.price_hint': 'Only you see this. It feeds the volume and GCI numbers on Today.',
    'tx.sheet.commission': 'Your commission (optional)', 'tx.sheet.commission_pct': 'Percent', 'tx.sheet.commission_amt': 'Amount',
    'tx.sheet.commission_pct_ph': 'Percent of the sale price', 'tx.sheet.commission_amt_ph': 'Dollars, no cents',
    // R1 (Rome's default 2026-12-02: her gross side before the brokerage split): this one string is the definition.
    'tx.sheet.commission_hint': 'Before splits and tax, the way you track it. A typed amount wins over the percent.',
    'tx.sheet.commission_calc': 'About {commission} on this price',
    'tx.sheet.money_show': 'Show', 'tx.sheet.money_hide': 'Hide', 'tx.sheet.money_filled': 'Filled in',
    'tx.sheet.notes': 'Notes (optional)', 'tx.sheet.notes_ph': 'Anything you want to remember about this deal',
    'tx.sheet.notes_count': '{n} of 280',
    'tx.sheet.note': 'Only you see this. Nothing here is sent to anyone.',
    'tx.sheet.save': 'Save', 'tx.sheet.cancel': 'Cancel',
    'tx.sheet.discard': 'Discard your changes?', 'tx.sheet.discard_yes': 'Discard', 'tx.sheet.discard_no': 'Keep editing',
    'tx.sheet.mark_closed': 'Mark closed', 'tx.sheet.fell': 'Fell through', 'tx.sheet.fell_sr': 'Mark this deal as fell through',
    'tx.sheet.fell_confirm': 'Mark this deal as fell through? It leaves Today and its conditions stop counting.',
    'tx.sheet.fell_yes': 'Fell through', 'tx.sheet.fell_no': 'Keep it', 'tx.sheet.reopen': 'Move back to open',
    'tx.sheet.remove': 'Remove this deal', 'tx.sheet.remove_confirm': 'Remove this deal and its conditions? This can’t be undone.',
    'tx.sheet.remove_yes': 'Remove', 'tx.sheet.remove_no': 'Keep it',
    'tx.cond.title': 'Conditions', 'tx.cond.none': 'No conditions. Leave it empty if the deal is firm.',
    'tx.cond.legacy_hint': 'Add each condition and its due date.',
    'tx.cond.add': 'Add a condition', 'tx.cond.due': 'Due date',
    'tx.cond.due_hint': '{Weekday, Mon D} · in {n} days',
    'tx.cond.due_hint_tomorrow': '{Weekday, Mon D} · tomorrow', 'tx.cond.due_hint_yesterday': '{Weekday, Mon D} · yesterday',
    'tx.cond.due_empty': 'Add the due date',
    'tx.cond.other_ph': 'A short word or two', 'tx.cond.other_add': 'Add',
    'tx.cond.row_waived': '{type} · waived {Mon D}', 'tx.cond.row_fulfilled': '{type} · fulfilled {Mon D}',
    'tx.cond.remove_sr': 'Remove {type} condition',
    'tx.cond.all_clear': 'All conditions cleared · Firm', 'tx.cond.open_count.one': '1 condition still open', 'tx.cond.open_count.other': '{n} conditions still open',
    'tx.cond.type.financing': 'Financing', 'tx.cond.type.inspection': 'Inspection', 'tx.cond.type.status_cert': 'Status certificate',
    'tx.cond.type.sale_of_home': 'Sale of buyer’s home', 'tx.cond.type.insurance': 'Insurance', 'tx.cond.type.lawyer': 'Lawyer review', 'tx.cond.type.other': 'Other…',
    'tx.cond.st.open': 'Open', 'tx.cond.st.waived': 'Waived', 'tx.cond.st.fulfilled': 'Fulfilled',
    'tx.cond.waive': 'Waived', 'tx.cond.fulfil': 'Fulfilled',
    'tx.qa.fulfil_sr': 'Mark {type} condition fulfilled for {client}', 'tx.qa.waive_sr': 'Mark {type} condition waived for {client}',
    'tx.qa.closed_sr': 'Mark the deal for {client} closed',
    'tx.err.client': 'Add the client’s name.', 'tx.err.closing': 'Pick a closing date.',
    'tx.err.side': 'Choose who you represent.',
    'tx.err.date_impossible': 'That date doesn’t exist. Check the day and month.',
    'tx.err.accepted_future': 'The offer can’t be accepted in the future.',
    'tx.err.cond_other': 'Name the condition.',
    'tx.err.price': 'Enter the price as a number, no letters or symbols.',
    'tx.err.commission_amt': 'Enter the commission as a number, no letters or symbols.',
    'tx.err.commission_pct': 'Enter a percent between 0 and 10.',
    'tx.err.commission_over': 'Commission can’t be more than the price.',
    'tx.err.save': 'Couldn’t save. Check your connection and try again.',
    'tx.toast.saved': 'Deal saved.', 'tx.toast.waived': '{type} waived.', 'tx.toast.fulfilled': '{type} fulfilled.',
    'tx.toast.firm': '{type} {state}. All conditions cleared · Firm.', 'tx.toast.removed': 'Deal removed.',
    'tx.toast.closed': 'Marked closed.', 'tx.toast.fell': 'Moved to Fell through.', 'tx.toast.back_open': 'Moved back to open.',
    'tx.toast.undo': 'Undo', 'tx.toast.undone': 'Put back.', 'tx.toast.undo_failed': 'Couldn’t undo. Open the deal to put it back.',
    't.closing.link': 'All deals',
    't.closing.more.one': '1 more closing', // singular of phase D's t.closing.more (QA N6)
    't.due.days': '{type} due in {n} days', 't.due.tomorrow': '{type} due tomorrow', 't.due.today': '{type} due today',
    't.due.overdue.one': '{type} overdue 1 day', 't.due.overdue.other': '{type} overdue {n} days',
    't.closes.days': 'Closes in {n} days', 't.closes.tomorrow': 'Closes tomorrow', 't.closes.today': 'Closes today',
    't.closes.passed': 'Closing date passed · mark it closed', 't.closed.date': 'Closed {Mon D}', 't.fell.date': 'Fell through {Mon D}',
    't.when.today': 'today', 't.when.tomorrow': 'tomorrow', 't.when.days': 'in {n} days', 't.when.overdue.one': 'overdue 1 day', 't.when.overdue.other': 'overdue {n} days',
    't.needs.cond.title': '{type} condition due {when} · {client}', 't.needs.cond.title_overdue': '{type} condition {when} · {client}',
    't.needs.cond.sub.financing': 'Check with the lender, send the waiver or amendment',
    't.needs.cond.sub.inspection': 'Confirm the inspector, send the waiver',
    't.needs.cond.sub.status_cert': 'Chase the condo corporation, then the lawyer’s review',
    't.needs.cond.sub.sale_of_home': 'Check the buyer’s listing status',
    't.needs.cond.sub.insurance': 'Confirm the insurer’s binder',
    't.needs.cond.sub.lawyer': 'Chase the lawyer',
    't.needs.cond.sub.other': 'Open the deal to see what’s due',
    // Seller-side what-to-do lines (spec 4.2, N2: she chases the buyer's agent); placeholder-final.md section 5.
    'tx.todo.seller.financing': 'Ask the buyer’s agent for the waiver or an extension',
    'tx.todo.seller.inspection': 'Ask the buyer’s agent for the waiver or any amendment',
    'tx.todo.seller.status_cert': 'Check the buyer has the certificate, then ask for the waiver',
    'tx.todo.seller.sale_of_home': 'Ask the buyer’s agent if their home has sold',
    'tx.todo.seller.insurance': 'Ask the buyer’s agent for the waiver',
    'tx.todo.seller.lawyer': 'Ask the buyer’s agent for the waiver',
    'tx.todo.seller.other': '{label}: check with the buyer’s agent',
    't.needs.cond.sub_overdue_prefix': 'Was due {Mon D}',
    't.needs.cond.btn': 'Open deal',
    'tx.needs.more_cond': '+{n} more due',
    't.needs.closing.sub.deadline': '{address} · {deadline}',
    't.stage.conditional': 'Conditional', 't.stage.firm': 'Firm',
    't.stage.caption': 'Conditional and Firm come from your Transactions.', 't.stage.caption_link': 'Open Transactions',
    't.stage.deal_sr': '{n} deals {stage}',
    't.card.closing.sub.volume': '{volume} volume', 't.card.closing.sub.volume_partial': '{volume} volume · {k} unpriced',
    't.hide.label': 'Hide amounts', 't.hide.aria': 'Hide sale prices and commission on this device',
    't.hide.help_on': 'Prices and commission are hidden on this device, in case a client is looking at your screen.',
    't.hide.help_off': 'Prices and commission show on this device. Turn this on before a client looks at your screen.',
    't.hide.toast_on': 'Amounts hidden on this device.', 't.hide.toast_off': 'Amounts showing again.'
  };
  // Phase D keys that only change value in phase L (microcopy 2.6): same keys, new words, nothing renamed.
  var TX_D_VALUES = {
    't.sheet.title.add': 'Add a deal', 't.sheet.title.edit': 'Edit deal', 't.closing.empty.sub': 'Add a deal to keep its conditions and closing date in view.',
    't.closing.empty.btn': 'Add a deal', 't.sheet.remove': 'Remove this deal', 't.sheet.remove_confirm': 'Remove this deal and its conditions? This can’t be undone.',
    't.sheet.saved': 'Deal saved.', 't.sheet.removed': 'Deal removed.'
  };
  Object.keys(TX_D_VALUES).forEach(function (k) { CL_T[k] = TX_D_VALUES[k]; });
  // One switch each (Rome's defaults 2026-12-02): Hide amounts starts hidden; the strip's last tile counts closed deals.
  var TX_HIDE_KEY = 'oih_admin_hide_amounts', TX_HIDE_DEFAULT = true, TX_CLOSED_TILE_FROM_DEALS = true;
  var TX_MAX_CONDITIONS = 10, TX_UNDO_MS = 8000, TX_NOTES_COUNT_AT = 240;
  var TX_TYPES = ['financing', 'inspection', 'status_certificate', 'sale_of_property', 'insurance', 'lawyer_review', 'other'];
  var TX_TYPE_KEY = { financing: 'financing', inspection: 'inspection', status_certificate: 'status_cert', sale_of_property: 'sale_of_home', insurance: 'insurance', lawyer_review: 'lawyer', other: 'other' };
  var TX_STATES = ['open', 'fulfilled', 'waived'];
  var TX_CLOCK = '<svg class="td-ic" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.4" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 4.8V8l2.2 1.6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
  var TX_EYE = '<svg class="tx-eye" viewBox="0 0 20 20" aria-hidden="true"><path d="M1.8 10s3-5.6 8.2-5.6 8.2 5.6 8.2 5.6-3 5.6-8.2 5.6S1.8 10 1.8 10z" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="10" cy="10" r="2.6" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';
  var TX_EYE_OFF = '<svg class="tx-eye" viewBox="0 0 20 20" aria-hidden="true"><path d="M1.8 10s3-5.6 8.2-5.6 8.2 5.6 8.2 5.6-3 5.6-8.2 5.6S1.8 10 1.8 10z" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M3 17L17 3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
  var TX_CHEV = '<svg class="tx-chev" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5l4.5 4.5L6 12.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var txState = { rows: null, today: null, loading: false, failed: false, fellOpen: false, years: [], yearRows: {}, hideMem: null, sheet: null, opener: null };

  function txT(key, vars) {
    var s = TX_T[key];
    if (s == null) s = CL_T[key];
    if (s == null) s = TD_T[key];
    if (s == null) return '';
    if (vars) Object.keys(vars).forEach(function (k) { s = s.split('{' + k + '}').join(String(vars[k] == null ? '' : vars[k])); });
    return s;
  }
  // Safe default = hidden: a missing key, a blocked store or a thrown read all resolve to hidden (spec 5).
  function txHidden() {
    if (txState.hideMem !== null) return txState.hideMem;
    try { var v = window.localStorage.getItem(TX_HIDE_KEY); if (v === '1') return true; if (v === '0') return false; return TX_HIDE_DEFAULT; } catch (e) { return true; }
  }
  function txSetHidden(on) {
    txState.hideMem = !!on;
    try { window.localStorage.setItem(TX_HIDE_KEY, on ? '1' : '0'); } catch (e) { /* this page view only */ }
    txRenderAll();
    txToast(txT(on ? 't.hide.toast_on' : 't.hide.toast_off'), null, 2000);
  }
  function txHideHtml(where) {
    var on = txHidden(), act = where === 'td' ? ' data-td-act="tx-hide"' : ' data-tx-hide="1"';
    return '<button type="button" class="tx-hide" role="switch" aria-checked="' + (on ? 'true' : 'false') + '" aria-label="' + tdEsc(txT('t.hide.aria')) + '"' + act + '>' + (on ? TX_EYE_OFF : TX_EYE) +
      '<span class="tx-hide-l" aria-hidden="true">' + tdEsc(txT('t.hide.label')) + '</span><span class="tx-sw" aria-hidden="true"><span class="tx-knob"></span></span></button>';
  }
  function txToday() { return txState.today || clToday(); }
  function txDays(ymd) { return clDay(ymd) - clDay(txToday()); }
  function txShortMs(ms) { try { return new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: TD_TZ }); } catch (e) { return ''; } }
  function txTypeWord(c, short) {
    if (!c) return '';
    if (c.type === 'other') { var l = c.label || txT('tx.cond.short.other'); return short && l.length > 14 ? l.slice(0, 13) + '…' : l; }
    return short ? txT('tx.cond.short.' + c.type) : txT('tx.cond.type.' + TX_TYPE_KEY[c.type]);
  }
  function txIsOpen(c) { return c && c.state === 'open'; }
  // Same rules as the server's txStageOf / txNextDue (spec 1.4), for the optimistic one-tap re-render.
  function txDerive(r) {
    var conds = r.conditions || [], open = conds.filter(txIsOpen);
    if (r.outcome) r.stage = r.outcome;
    else if (open.length) r.stage = 'conditional';
    else if (conds.length || r.firmDate) r.stage = 'firm';
    else r.stage = r.status === 'firm' || r.status === 'lawyer' ? 'firm' : 'conditional';
    r.nextDue = null;
    if (r.stage === 'conditional' && open.length) {
      var dated = open.filter(function (c) { return !!c.due; }).sort(function (a, b) { return a.due < b.due ? -1 : (a.due > b.due ? 1 : 0); });
      var c = dated[0] || open[0];
      r.nextDue = { id: c.id, type: c.type, label: c.label || null, due: c.due || null, days: c.due ? txDays(c.due) : null };
    }
    return r;
  }
  // The deadline word of a deal (spec 2.4): the nearest open condition, else the closing countdown, else the outcome.
  function txWord(r) {
    var t = txToday();
    if (r.outcome === 'fell_through') return { text: txT('t.fell.date', { 'Mon D': r.updatedAt ? txShortMs(r.updatedAt) : clShort(r.closeDate, t) }), tone: 'slate' };
    if (r.outcome === 'closed') return { text: txT('t.closed.date', { 'Mon D': clShort(r.closeDate, t) }), tone: 'slate', check: true };
    if (r.stage === 'conditional') {
      var nd = r.nextDue;
      if (!nd || !nd.due) {
        if (r.legacy && r.status === 'inspection') return { text: txT('t.closing.st.inspection'), tone: 'amber' };
        return { text: txT(r.legacy ? 'tx.due.legacy' : 'tx.due.nodate'), tone: 'slate' };
      }
      var n = txDays(nd.due), w = txTypeWord(nd, true);
      if (n < 0) return { text: txT(n === -1 ? 't.due.overdue.one' : 't.due.overdue.other', { type: w, n: -n }), tone: 'red', clock: true };
      if (n === 0) return { text: txT('t.due.today', { type: w }), tone: 'red', clock: true };
      if (n === 1) return { text: txT('t.due.tomorrow', { type: w }), tone: 'amber' };
      return { text: txT('t.due.days', { type: w, n: n }), tone: n <= 3 ? 'amber' : 'slate' };
    }
    var d = txDays(r.closeDate);
    if (d < 0) return { text: txT('t.closes.passed'), tone: 'amber' };
    if (d === 0) return { text: txT('t.closes.today'), tone: 'amber' };
    if (d === 1) return { text: txT('t.closes.tomorrow'), tone: 'amber' };
    return { text: txT('t.closes.days', { n: d }), tone: 'ink' };
  }
  function txWordHtml(w, cls) { return '<span class="' + cls + ' tx-' + w.tone + '">' + (w.clock ? TX_CLOCK : (w.check ? CL_CHECK : '')) + tdEsc(w.text) + '</span>'; }
  function txCalc(r) {
    if (r.commissionAmount != null) return r.commissionAmount;
    if (r.commissionPct != null && r.salePrice != null) return Math.round(r.salePrice * r.commissionPct / 100);
    return null;
  }
  function txPctWord(p) { return String(Math.round(p * 100) / 100) + '%'; }
  // Line 3 of a row. Not rendered at all while amounts are hidden (spec 5).
  function txMoneyLine(r) {
    if (txHidden()) return '';
    var parts = [];
    if (r.salePrice != null) parts.push(tdMoney(r.salePrice));
    if (r.commissionAmount != null) parts.push(tdMoney(r.commissionAmount));
    else if (r.commissionPct != null) parts.push(txPctWord(r.commissionPct) + (r.salePrice != null ? ' ≈ ' + tdMoney(txCalc(r)) : ''));
    return parts.join(' · ');
  }
  function txCompact(n) { return n >= 1000000 ? '$' + (Math.round(n / 10000) / 100) + 'M' : tdMoney(n); }
  function txQaTarget(r) {
    if (r.stage !== 'conditional') return null;
    var open = (r.conditions || []).filter(txIsOpen);
    if (!open.length) return null;
    var nd = r.nextDue && open.filter(function (c) { return c.id === r.nextDue.id; })[0];
    return nd || open[0];
  }
  function txQaHtml(r) {
    var c = txQaTarget(r);
    if (c) {
      var ty = txTypeWord(c).toLowerCase();
      return '<div class="tx-qa"><button type="button" class="tx-qa-b" data-tx-qa="fulfilled" data-tx-deal="' + r.id + '" data-tx-cond="' + tdEsc(c.id) + '" aria-label="' + tdEsc(txT('tx.qa.fulfil_sr', { type: ty, client: r.client })) + '">' + CL_CHECK + tdEsc(txT('tx.cond.fulfil')) + '</button>' +
        '<button type="button" class="tx-qa-b" data-tx-qa="waived" data-tx-deal="' + r.id + '" data-tx-cond="' + tdEsc(c.id) + '" aria-label="' + tdEsc(txT('tx.qa.waive_sr', { type: ty, client: r.client })) + '">' + tdEsc(txT('tx.cond.waive')) + '</button></div>';
    }
    if (r.stage === 'firm' && !r.outcome && txDays(r.closeDate) <= 0) return '<div class="tx-qa tx-qa1"><button type="button" class="tx-qa-b" data-tx-qa="closed" data-tx-deal="' + r.id + '" aria-label="' + tdEsc(txT('tx.qa.closed_sr', { client: r.client })) + '">' + CL_CHECK + tdEsc(txT('tx.sheet.mark_closed')) + '</button></div>';
    return '';
  }
  function txRowHtml(r) {
    var t = txToday(), w = txWord(r), money = txMoneyLine(r), bits = [];
    if (r.address) bits.push(tdEsc(r.address));
    if (r.side) bits.push(tdEsc(txT('tx.side.' + r.side)));
    if (r.lawyerSent && !r.outcome) bits.push(tdEsc(txT('t.closing.st.lawyer')));
    var sub = bits.join(' · ');
    if (!r.outcome) sub += '<span class="tx-sub-close">' + (bits.length ? ' · ' : '') + tdEsc(txT('tx.row.closes', { 'Mon D': clShort(r.closeDate, t) })) + '</span>';
    return '<li class="tx-li' + (r.outcome ? ' tx-li-past' : '') + '"><button type="button" class="tx-row" data-tx-edit="' + r.id + '">' +
      '<span class="tx-client">' + tdEsc(r.client) + '</span>' + txWordHtml(w, 'tx-word') +
      '<span class="tx-sub">' + sub + '</span><span class="tx-date">' + tdEsc(clShort(r.closeDate, t)) + '</span>' +
      (money ? '<span class="tx-amt">' + tdEsc(money) + '</span>' : '') + '</button>' + txQaHtml(r) + '</li>';
  }
  function txSortBy(list, fn) { return list.slice().sort(fn); }
  function txGroups(rows) {
    var y = txToday().slice(0, 4), g = { conditional: [], firm: [], closed: [], fell: [], earlier: [], later: {} };
    rows.forEach(function (r) {
      if (r.outcome === 'fell_through') g.fell.push(r);
      // Same rule as the Today tile (server txBuildToday): closed AND closing date in this calendar year; an early-closed
      // deal whose closing date is next year shows under "Closed {year}" of that year, never in this year's group.
      else if (r.outcome === 'closed') { var ry = String(r.closeDate).slice(0, 4); if (ry < y) { if (g.earlier.indexOf(ry) === -1) g.earlier.push(ry); } else if (ry > y) { (g.later[ry] = g.later[ry] || []).push(r); } else g.closed.push(r); }
      else if (r.stage === 'conditional') g.conditional.push(r);
      else g.firm.push(r);
    });
    // Conditional: next due date first (overdue on top), undated last, then the closing date (spec 2.3).
    g.conditional = txSortBy(g.conditional, function (a, b) {
      var da = a.nextDue && a.nextDue.due, db = b.nextDue && b.nextDue.due;
      if (da && db && da !== db) return da < db ? -1 : 1;
      if (!!da !== !!db) return da ? -1 : 1;
      return a.closeDate < b.closeDate ? -1 : (a.closeDate > b.closeDate ? 1 : a.id - b.id);
    });
    g.firm = txSortBy(g.firm, function (a, b) { return a.closeDate < b.closeDate ? -1 : (a.closeDate > b.closeDate ? 1 : a.id - b.id); });
    g.closed = txSortBy(g.closed, function (a, b) { return a.closeDate < b.closeDate ? 1 : (a.closeDate > b.closeDate ? -1 : b.id - a.id); });
    g.fell = txSortBy(g.fell, function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });
    g.earlier.sort().reverse();
    return g;
  }
  function txGroupHtml(key, title, rows, empty, extra) {
    if (!rows.length && !empty) return extra || '';
    return '<section class="td-card tx-group" aria-labelledby="tx-g-' + key + '"><h2 class="tx-gh" id="tx-g-' + key + '">' + tdEsc(title) + ' <span class="tx-n">· ' + rows.length + '</span></h2>' +
      (rows.length ? '<ul class="tx-rows">' + rows.map(txRowHtml).join('') + '</ul>' : '<p class="tx-empty">' + tdEsc(empty) + '</p>') + (extra || '') + '</section>';
  }
  function txHeadHtml() {
    var hidden = txHidden();
    return '<div class="tx-head"><div class="tx-head-l"><h1 class="tx-h1">' + tdEsc(txT('tx.title')) + '</h1><p class="tx-subl">' + tdEsc(txT('tx.sub')) + '</p></div>' +
      '<div class="tx-head-r"><button type="button" class="td-pill tx-add" data-tx-add="1">' + CL_PLUS + tdEsc(txT('tx.add')) + '</button>' + txHideHtml('tx') + '</div></div>' +
      '<p class="tx-hint">' + tdEsc(txT(hidden ? 't.hide.help_on' : 't.hide.help_off')) + '</p>';
  }
  // The whole page from the GET answer (pure; the smoke test calls it).
  function txPageHtml(o) {
    var s = o || txState, h = '<div class="td tx">' + txHeadHtml();
    if (!s.rows) {
      h += s.failed ? '<div class="td-fail"><p>' + tdEsc(txT('tx.error')) + '</p><button type="button" class="td-pill" data-tx-retry="1">' + tdEsc(txT('tx.retry')) + '</button></div>' : '<div class="td-loading">' + tdEsc(txT('tx.loading')) + '</div>';
      return h + '</div>';
    }
    if (!s.rows.length) return h + '<section class="td-card">' + tdEmpty(txT('tx.empty.title'), txT('tx.empty.sub')) + '<button type="button" class="td-pill td-wide" data-tx-add="1">' + tdEsc(txT('tx.empty.btn')) + '</button></section></div>';
    var g = txGroups(s.rows), years = s.years || [], yr = s.yearRows || {};
    var left = g.earlier.filter(function (y) { return years.indexOf(y) === -1; });
    var earlier = years.map(function (y) { return txGroupHtml('y' + y, txT('tx.group.closed_year', { year: y }), (yr[y] || []), txT('tx.empty.closed'), ''); }).join('') +
      (left.length ? '<button type="button" class="cl-text tx-earlier" data-tx-earlier="' + left[0] + '">' + tdEsc(txT('tx.group.earlier')) + '</button>' : '');
    h += txGroupHtml('conditional', txT('tx.group.conditional'), g.conditional, txT('tx.empty.conditional')) +
      txGroupHtml('firm', txT('tx.group.firm'), g.firm, txT('tx.empty.firm')) +
      Object.keys(g.later).sort().map(function (ly) { return txGroupHtml('n' + ly, txT('tx.group.closed_year', { year: ly }), g.later[ly], '', ''); }).join('') +
      txGroupHtml('closed', txT('tx.group.closed'), g.closed, '', '') + earlier;
    if (g.fell.length) {
      var open = !!s.fellOpen;
      h += '<section class="td-card tx-group tx-fell" aria-labelledby="tx-g-fell"><h2 class="tx-gh" id="tx-g-fell"><button type="button" class="tx-fell-b" data-tx-fell="1" aria-expanded="' + (open ? 'true' : 'false') + '" aria-controls="tx-fell-list">' +
        tdEsc(txT('tx.group.fell')) + ' <span class="tx-n">· ' + g.fell.length + '</span>' + TX_CHEV + '</button></h2>' +
        '<ul class="tx-rows" id="tx-fell-list"' + (open ? '' : ' hidden') + '>' + (open ? g.fell.map(txRowHtml).join('') : '') + '</ul></section>';
    }
    return h + '</div>';
  }
  function txRender() { var root = document.getElementById('tx-root'); if (root) root.innerHTML = txPageHtml(); }
  function txRenderAll() { if (tdState.data && tdIsActive()) tdRender(); txRender(); }
  function txLoad() {
    if (txState.loading || !document.getElementById('tx-root')) return null;
    txState.loading = true;
    if (!txState.rows) txRender();
    return fetch('/api/admin/closings').then(function (r) { if (!r.ok) throw new Error('tx ' + r.status); return r.json(); })
      .then(function (j) { txState.rows = (j && j.rows) || []; txState.today = (j && j.today) || null; txState.failed = false; })
      .catch(function () { txState.failed = true; })
      .then(function () { txState.loading = false; txRender(); });
  }
  function txOnOpen() { txRender(); txLoad(); }
  function txLoadYear(y) {
    return fetch('/api/admin/closings?year=' + encodeURIComponent(y)).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      txState.yearRows[y] = (j && j.rows) || []; if (txState.years.indexOf(y) === -1) txState.years.push(y); txRender();
    }).catch(function () { txToast(txT('tx.err.save'), null); });
  }

  // ---- Today pieces (called from guarded swaps in B's and D's page code) ----
  function txStagesHtml(d) {
    var inq = d.inquiries || {}, cl = d.closings || {}, st = inq.stages || {}, sc = cl.stageCounts || {};
    var fromDeals = TX_CLOSED_TILE_FROM_DEALS && cl.ok;
    var v = function (ok, n) { return ok ? (n || 0) : null; };
    var tiles = [
      ['t.stage.new', v(inq.ok, st.new), 'inbox', false], ['t.stage.replied', v(inq.ok, st.replied), 'inbox', false], ['t.stage.meeting', v(inq.ok, st.meeting), 'inbox', false], ['t.stage.waiting', v(inq.ok, st.waiting), 'inbox', false],
      ['t.stage.conditional', v(cl.ok, sc.conditional), 'tx-page', true], ['t.stage.firm', v(cl.ok, sc.firm), 'tx-page', true],
      ['t.stage.closed', fromDeals ? (cl.closedYear || 0) : v(inq.ok, st.closedYear), fromDeals ? 'tx-page' : 'inbox', fromDeals]
    ];
    var body;
    if (!inq.ok && !cl.ok) body = tdSectionErr();
    else if (!tiles.some(function (t) { return t[1]; })) body = '<p class="td-cap td-cap0">' + tdEsc(tdT('t.stage.empty')) + '</p>';
    else {
      body = '<ul class="td-stages tx-stages">' + tiles.map(function (t) {
        var label = txT(t[0]), n = t[1] == null ? '–' : String(t[1]);
        var sr = t[3] ? txT('t.stage.deal_sr', { n: n, stage: label.toLowerCase() }) : tdT('t.stage.sr', { n: n, stage: label.toLowerCase() });
        return '<li><button type="button" class="tx-tile" data-td-act="' + t[2] + '" aria-label="' + tdEsc(sr) + '"><b aria-hidden="true">' + n + '</b><span aria-hidden="true">' + tdEsc(label) + '</span></button></li>';
      }).join('') + '</ul><p class="td-cap">' + tdEsc(txT('t.stage.caption')) + ' ' + tdLink(txT('t.stage.caption_link'), 'tx-page') + '</p>' + (!inq.ok || !cl.ok ? tdSectionErr() : '');
    }
    return tdCard('td-stage', tdT('t.stage.title'), tdLink(tdT('t.stage.link'), 'inbox'), body);
  }
  // Closing in 30 days: the volume when amounts are shown and at least one deal has a price, else "Next: {date}" (spec 4.4).
  function txKpiHtml(d) {
    var c = d && d.closings;
    if (!c || !c.ok) return '';
    var sub;
    if (!txHidden() && c.priced30 > 0) sub = c.unpriced30 && !tdIsPhone() ? txT('t.card.closing.sub.volume_partial', { volume: txCompact(c.volume30), k: c.unpriced30 }) : txT('t.card.closing.sub.volume', { volume: txCompact(c.volume30) });
    else sub = c.next ? clT('t.card.closing.sub', { date: clShort(c.next, c.today) }) : clT('t.card.closing.sub.zero');
    return tdKpi(clT('t.card.closing.title'), String(c.count30 || 0), tdEsc(sub), '');
  }
  // Closing soon panel (phase D) with the deadline words, the amounts line and an "All deals" link (spec 4.5).
  function txPanelHtml(d, o) {
    var c = (d && d.closings) || {}, body, rows = c.rows || [];
    var right = '<span class="tx-cl-r">' + tdLink(txT('t.closing.link'), 'tx-page') + '<button type="button" class="cl-add" data-td-act="cl-add">' + CL_PLUS + tdEsc(clT('t.closing.add')) + '</button></span>';
    if (!c.ok) body = tdSectionErr();
    else if (!rows.length) body = tdEmpty(clT('t.closing.empty.title'), clT('t.closing.empty.sub')) + '<button type="button" class="td-pill td-wide" data-td-act="cl-add">' + tdEsc(clT('t.closing.empty.btn')) + '</button>';
    else {
      var cap = o && o.phone ? CL_CAP_PHONE : CL_CAP_DESK, shown = rows.slice(0, cap);
      body = '<ul class="cl-rows">' + shown.map(function (r) {
        var left = r.closeDate === c.today && !r.past ? clT('t.closing.row_today', { client: r.client }) : clT('t.closing.row', { date: clShort(r.closeDate, c.today), client: r.client });
        var money = txMoneyLine(r);
        return '<li><button type="button" class="cl-row tx-crow' + (r.outcome ? ' cl-row-past' : '') + '" data-td-act="tx-edit:' + r.id + '"><span class="cl-left">' + tdEsc(left) + '</span>' + txWordHtml(txWord(r), 'cl-word') +
          (money ? '<span class="tx-cmoney">' + tdEsc(money) + '</span>' : '') + '</button></li>';
      }).join('') + '</ul>';
      if (rows.length > shown.length) body += '<button type="button" class="td-more" data-td-act="tx-page">' + tdEsc(rows.length - shown.length === 1 ? txT('t.closing.more.one') : clT('t.closing.more', { n: rows.length - shown.length })) + '</button>';
    }
    return tdCard('cl-card', clT('t.closing.title'), right, body);
  }
  function txTodo(r) {
    var k = TX_TYPE_KEY[r.type] || 'other';
    if (r.side === 'seller') return txT('tx.todo.seller.' + k, { label: r.label || txT('tx.cond.short.other') });
    return txT('t.needs.cond.sub.' + k);
  }
  // A condition row of Needs you (spec 4.1): ranks 2.5 / 3.5 come from the server.
  function txNeedText(r) {
    var ty = txTypeWord({ type: r.type, label: r.label }), n = r.days;
    var when = n < 0 ? (n === -1 ? txT('t.when.overdue.one') : txT('t.when.overdue.other', { n: -n })) : (n === 0 ? txT('t.when.today') : (n === 1 ? txT('t.when.tomorrow') : txT('t.when.days', { n: n })));
    var title = txT(n < 0 ? 't.needs.cond.title_overdue' : 't.needs.cond.title', { type: ty, when: when, client: r.client });
    var parts = [];
    if (n < 0) parts.push(txT('t.needs.cond.sub_overdue_prefix', { 'Mon D': clShort(r.due, txToday()) }));
    if (r.address) parts.push(r.address);
    parts.push(txTodo(r));
    if (r.more) parts.push(txT('tx.needs.more_cond', { n: r.more }));
    return { title: title, sub: parts.join(' · '), btn: txT('t.needs.cond.btn'), act: 'tx-edit:' + r.closingId + ':' + r.conditionId };
  }
  function txFindRow(id) {
    var lists = [txState.rows || [], (tdState.data && tdState.data.closings && tdState.data.closings.rows) || []];
    for (var i = 0; i < lists.length; i++) for (var j = 0; j < lists[i].length; j++) if (String(lists[i][j].id) === String(id)) return lists[i][j];
    return null;
  }
  // Phase D's closing-day row, with the deadline word instead of the old status word (copy 4.1).
  function txClosingNeedText(r) {
    var x = clNeedText(r), deal = txFindRow(r.closingId);
    if (deal) { var w = txWord(deal).text; x.sub = r.address ? txT('t.needs.closing.sub.deadline', { address: r.address, deadline: w }) : w; }
    x.act = 'tx-edit:' + r.closingId;
    return x;
  }
  function txReplaceRow(row) {
    if (!row) return;
    [txState.rows || [], (tdState.data && tdState.data.closings && tdState.data.closings.rows) || []].forEach(function (list) {
      for (var i = 0; i < list.length; i++) if (String(list[i].id) === String(row.id)) list[i] = Object.assign({ past: list[i].past }, row);
    });
  }
  function txTodayStale() { tdState.loadedAt = 0; if (tdIsActive()) tdLoad(true); }
  function txPost(payload) {
    return fetch('/api/admin/closings', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok && j && j.ok, status: r.status, j: j || {} }; }); });
  }

  // ---- One-tap fulfil / waive / closed with Undo (spec 2.6, the phase J toast) ----
  var txToasts = [], txToastSeq = 0;
  function txToastBox() {
    var box = document.getElementById('tx-toasts');
    if (box) return box;
    box = document.createElement('div'); box.id = 'tx-toasts'; box.className = 'jx-toasts';
    document.body.appendChild(box);
    box.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('[data-tx-undo]') : null;
      if (!b) return;
      var t = txToasts.filter(function (x) { return String(x.id) === b.getAttribute('data-tx-undo'); })[0];
      if (t) txRunUndo(t);
    });
    return box;
  }
  function txDrop(t) { clearTimeout(t.timer); txToasts = txToasts.filter(function (x) { return x !== t; }); if (t.el && t.el.parentNode) t.el.parentNode.removeChild(t.el); }
  function txPause(t) { if (!t.timer) return; clearTimeout(t.timer); t.timer = null; t.left = Math.max(1000, t.left - (Date.now() - t.started)); }
  function txResume(t) { if (t.timer) return; t.started = Date.now(); t.timer = setTimeout(function () { txDrop(t); }, t.left); }
  function txToast(text, undo, ms) {
    var box = txToastBox();
    var t = { id: ++txToastSeq, undo: undo || null, left: ms || TX_UNDO_MS, started: Date.now(), timer: null, el: document.createElement('div') };
    t.el.className = 'jx-toast'; t.el.setAttribute('role', 'status'); t.el.setAttribute('aria-live', 'polite');
    t.el.innerHTML = '<span class="jx-toast-t">' + tdEsc(text) + '</span>' + (undo ? '<button type="button" class="jx-undo" data-tx-undo="' + t.id + '">' + tdEsc(txT('tx.toast.undo')) + '</button>' : '');
    ['mouseenter', 'focusin', 'touchstart'].forEach(function (ev) { t.el.addEventListener(ev, function () { txPause(t); }); });
    ['mouseleave', 'focusout', 'touchend'].forEach(function (ev) { t.el.addEventListener(ev, function () { txResume(t); }); });
    box.appendChild(t.el);
    txToasts.push(t);
    while (txToasts.length > 3) txDrop(txToasts[0]);
    t.timer = setTimeout(function () { txDrop(t); }, t.left);
    return t;
  }
  function txRunUndo(t) { if (!t.undo) return; var u = t.undo; t.undo = null; txDrop(t); u(); }
  function txRestore(id, at) {
    return txPost({ action: 'restore', id: id, at: at }).then(function (res) {
      if (!res.ok) throw new Error(String(res.status));
      txReplaceRow(res.j.row); txRenderAll(); txToast(txT('tx.toast.undone'), null, 2000); txTodayStale();
    }).catch(function () { txToast(txT('tx.toast.undo_failed'), null); txLoad(); txTodayStale(); });
  }
  // QA B1: one quick action at a time. Every one-tap is ignored (all deals) until the save answers and at least
  // TX_QA_LOCK_MS have passed; the tapped row stays where it is in a pending state, so no other deal's buttons can
  // slide under the finger. The list re-draws only with the server's answer.
  var TX_QA_LOCK_MS = 600, txQaBusy = false;
  function txQuick(dealId, condId, action, li) {
    if (txQaBusy) return;
    var r = txFindRow(dealId);
    if (!r) return;
    var wasConditional = r.stage === 'conditional';
    var c = condId ? (r.conditions || []).filter(function (x) { return x.id === condId; })[0] : null;
    if (action !== 'closed' && !c) return;
    txQaBusy = true;
    var started = Date.now();
    if (li && li.classList) { li.classList.add('tx-pending'); li.setAttribute('aria-busy', 'true'); }
    var release = function (fn) { setTimeout(function () { txQaBusy = false; if (li && li.classList) { li.classList.remove('tx-pending'); li.removeAttribute('aria-busy'); } fn(); }, Math.max(0, TX_QA_LOCK_MS - (Date.now() - started))); };
    var body = action === 'closed' ? { action: 'outcome', id: dealId, outcome: 'closed' } : { action: 'condition', id: dealId, conditionId: condId, state: action };
    return txPost(body).then(function (res) {
      if (!res.ok) throw new Error('save');
      release(function () { txQuickDone(res, dealId, c, action, wasConditional); });
    }).catch(function () { release(function () { txRenderAll(); txToast(txT('tx.err.save'), null); }); });
  }
  function txQuickDone(res, dealId, c, action, wasConditional) {
      txReplaceRow(res.j.row); txRenderAll();
      if (res.j.unchanged) return;
      var ty = c ? txTypeWord(c) : '', msg;
      if (action === 'closed') msg = txT('tx.toast.closed');
      else if (wasConditional && res.j.row && res.j.row.stage === 'firm') msg = txT('tx.toast.firm', { type: ty, state: txT('tx.cond.st.' + action).toLowerCase() });
      else msg = txT('tx.toast.' + action, { type: ty });
      // An older toast for the same deal can no longer be undone (the server keeps one snapshot): drop it.
      txToasts.filter(function (x) { return x.deal === String(dealId); }).forEach(txDrop);
      var tt = txToast(msg, function () { txRestore(dealId, res.j.undoAt); }); tt.deal = String(dealId);
      txTodayStale();
  }

  // ---- The add / edit sheet (spec 3) ----
  function txNewId() { return 'c_' + (Math.random().toString(36).slice(2) + 'abcdefgh').slice(0, 8); }
  function txDueHint(ymd) {
    var n = txDays(ymd), wd = clWeekday(ymd) + ', ' + clShort(ymd, txToday()), v = { 'Weekday, Mon D': wd, n: Math.abs(n) };
    if (n === 0) return txT('tx.sheet.closing_hint_today', v);
    if (n === 1) return txT('tx.cond.due_hint_tomorrow', v);
    if (n === -1) return txT('tx.cond.due_hint_yesterday', v);
    return txT(n > 0 ? 'tx.cond.due_hint' : 'tx.sheet.closing_hint_past', v);
  }
  function txCloseHint(ymd) {
    if (!ymd) return '';
    var n = txDays(ymd), v = { 'Weekday, Mon D': clWeekday(ymd) + ', ' + clShort(ymd, txToday()), n: Math.abs(n) };
    return txT(n === 0 ? 'tx.sheet.closing_hint_today' : (n > 0 ? 'tx.sheet.closing_hint' : 'tx.sheet.closing_hint_past'), v);
  }
  function txSheetState(row, condId) {
    var r = row || null, conds = r ? JSON.parse(JSON.stringify(r.conditions || [])) : [];
    var s = { id: r ? r.id : null, row: r, client: r ? r.client : '', address: r ? (r.address || '') : '', side: r ? r.side : null,
      accepted: r ? (r.acceptedDate || '') : txToday(), close: r ? r.closeDate : '', firm: r ? (r.firmDate || '') : '', firmManual: !!(r && r.firmDateManual),
      lawyer: !!(r && r.lawyerSent), price: r && r.salePrice != null ? String(r.salePrice) : '', mode: r && r.commissionAmount != null ? 'amount' : 'pct',
      comm: r ? (r.commissionAmount != null ? String(r.commissionAmount) : (r.commissionPct != null ? String(r.commissionPct) : '')) : '',
      notes: r ? (r.notes || '') : '', inquiryId: r ? r.inquiryId : null, conds: conds, errs: {}, picker: false, pickOther: false, other: '', confirm: null,
      firmOffer: !!(r && !r.legacy && !(r.conditions || []).length && r.firmDate), focusCond: condId || null };
    if (r && r.legacy && r.status === 'inspection' && !conds.length) conds.push({ id: txNewId(), type: 'inspection', label: null, due: null, state: 'open', state_at: null });
    s.money = !txHidden();
    return s;
  }
  function txErr(s, k) { return '<span class="cl-err" id="tx-err-' + k + '">' + tdEsc(s.errs[k] || '') + '</span>'; }
  function txCondCard(s, c, i) {
    var ty = txTypeWord(c), hint;
    if (c.state !== 'open') hint = txT(c.state === 'fulfilled' ? 'tx.cond.row_fulfilled' : 'tx.cond.row_waived', { type: ty, 'Mon D': txShortMs(c.state_at || Date.now()) });
    else hint = c.due ? txDueHint(c.due) : txT('tx.cond.due_empty');
    return '<div class="tx-cond' + (s.focusCond === c.id ? ' tx-hl' : '') + '" id="tx-cond-' + tdEsc(c.id) + '"><div class="tx-cond-h"><b>' + tdEsc(ty) + '</b><button type="button" class="cl-x tx-cx" data-tx-cx="' + i + '" aria-label="' + tdEsc(txT('tx.cond.remove_sr', { type: ty.toLowerCase() })) + '">×</button></div>' +
      (c.type === 'other' ? '<input type="text" class="tx-in" maxlength="24" data-tx-clabel="' + i + '" value="' + tdEsc(c.label || '') + '" placeholder="' + tdEsc(txT('tx.cond.other_ph')) + '" aria-label="' + tdEsc(txT('tx.cond.type.other')) + '">' : '') +
      '<label class="cl-f"><span class="cl-l">' + tdEsc(txT('tx.cond.due')) + '</span><input type="date" class="tx-in" data-tx-cdue="' + i + '" value="' + tdEsc(c.due || '') + '"></label>' +
      '<span class="cl-hint" id="tx-cdh-' + i + '">' + tdEsc(hint) + '</span>' + txErr(s, 'c' + i) +
      '<div class="cl-chips tx-st" role="radiogroup" aria-label="' + tdEsc(ty) + '">' + TX_STATES.map(function (st) {
        return '<button type="button" class="cl-chip" role="radio" aria-checked="' + (c.state === st ? 'true' : 'false') + '" data-tx-cst="' + i + ':' + st + '">' + tdEsc(txT('tx.cond.st.' + st)) + '</button>';
      }).join('') + '</div></div>';
  }
  function txSec(key) { return '<p class="tx-sec cl-l">' + tdEsc(txT(key)) + '</p>'; }
  function txSheetHtml(s) {
    var r = s.row || {}, edit = !!s.id, h;
    h = '<div class="cl-sheet-in tx-sheet-in" role="dialog" aria-modal="true" aria-labelledby="tx-sheet-h">' +
      '<div class="cl-head"><h2 id="tx-sheet-h" tabindex="-1">' + tdEsc(txT(edit ? 'tx.sheet.title.edit' : 'tx.sheet.title.add')) + '</h2><button type="button" class="cl-x" data-tx-cancel="1" aria-label="' + tdEsc(txT('tx.sheet.cancel')) + '">×</button></div><div class="cl-body">';
    // DEAL
    h += txSec('tx.sheet.sec.deal') +
      '<label class="cl-f"><span class="cl-l">' + tdEsc(txT('tx.sheet.client')) + ' *</span><input id="cl-client" class="tx-in" type="text" maxlength="40" autocomplete="off" value="' + tdEsc(s.client) + '" placeholder="' + tdEsc(txT('tx.sheet.client_ph')) + '"><span class="cl-hint">' + tdEsc(txT('tx.sheet.client_hint')) + '</span>' + txErr(s, 'client') + '</label>' +
      '<div class="cl-f"><span class="cl-l" id="tx-side-l">' + tdEsc(txT('tx.sheet.side')) + ' *</span><div class="cl-chips" role="radiogroup" aria-labelledby="tx-side-l">' + ['buyer', 'seller', 'both'].map(function (x) {
        return '<button type="button" class="cl-chip" role="radio" aria-checked="' + (s.side === x ? 'true' : 'false') + '" data-tx-side="' + x + '">' + tdEsc(txT('tx.side.' + x)) + '</button>';
      }).join('') + '</div>' + txErr(s, 'side') + '</div>' +
      '<label class="cl-f"><span class="cl-l">' + tdEsc(txT('tx.sheet.address')) + '</span><input id="cl-address" class="tx-in" type="text" maxlength="80" autocomplete="off" value="' + tdEsc(s.address) + '" placeholder="' + tdEsc(txT('tx.sheet.address_ph')) + '"></label>' +
      '<label class="cl-f"><span class="cl-l">' + tdEsc(txT('tx.sheet.accepted')) + '</span><input id="tx-accepted" class="tx-in" type="date" value="' + tdEsc(s.accepted) + '"><span class="cl-hint" id="tx-acc-h">' + tdEsc(s.accepted && txDays(s.accepted) > 0 ? txT('tx.err.accepted_future') : txT('tx.sheet.accepted_hint')) + '</span></label>';
    // CONDITIONS
    var dis = s.conds.length > 0;
    h += txSec('tx.cond.title') +
      '<button type="button" class="tx-switch-row" role="switch" aria-checked="' + (s.firmOffer ? 'true' : 'false') + '" aria-label="' + tdEsc(txT('tx.sheet.firm_switch')) + '" data-tx-firmoffer="1"' + (dis ? ' disabled aria-describedby="tx-fo-h"' : '') + '><span>' + tdEsc(txT('tx.sheet.firm_switch')) + '</span><span class="tx-sw" aria-hidden="true"><span class="tx-knob"></span></span></button>' +
      (dis ? '<span class="cl-hint" id="tx-fo-h">' + tdEsc(txT('tx.sheet.firm_switch_hint')) + '</span>' : '');
    if (!s.firmOffer) {
      h += s.conds.map(function (c, i) { return txCondCard(s, c, i); }).join('');
      if (!s.conds.length) h += '<p class="cl-hint">' + tdEsc(txT(r.legacy && r.status === 'conditional' ? 'tx.cond.legacy_hint' : 'tx.cond.none')) + '</p>';
      else {
        var openN = s.conds.filter(txIsOpen).length;
        h += '<p class="cl-hint tx-sum">' + tdEsc(openN ? (openN === 1 ? txT('tx.cond.open_count.one') : txT('tx.cond.open_count.other', { n: openN })) : txT('tx.cond.all_clear')) + '</p>';
      }
      if (s.conds.length < TX_MAX_CONDITIONS) {
        h += '<button type="button" class="td-pill td-ghost tx-addc" data-tx-addc="1" aria-expanded="' + (s.picker ? 'true' : 'false') + '">' + CL_PLUS + tdEsc(txT('tx.cond.add')) + '</button>';
        if (s.picker) {
          h += '<div class="tx-picker"><div class="cl-chips">' + TX_TYPES.map(function (t) { return '<button type="button" class="cl-chip" data-tx-pick="' + t + '">' + tdEsc(txT('tx.cond.type.' + TX_TYPE_KEY[t])) + '</button>'; }).join('') + '</div>' +
            (s.pickOther ? '<div class="tx-other"><input id="tx-other" class="tx-in" type="text" maxlength="24" value="' + tdEsc(s.other) + '" placeholder="' + tdEsc(txT('tx.cond.other_ph')) + '" aria-label="' + tdEsc(txT('tx.cond.type.other')) + '"><button type="button" class="td-pill" data-tx-other-add="1">' + tdEsc(txT('tx.cond.other_add')) + '</button></div>' + txErr(s, 'other') : '') + '</div>';
        }
      }
    }
    // CLOSING
    var auto = r.firmDate && !r.firmDateManual && (r.conditions || []).length && s.firm === r.firmDate && !s.firmManual;
    var firmHint = auto ? txT('tx.sheet.firm_auto_set', { 'Mon D': clShort(r.firmDate, txToday()) }) : (r.legacy && txWord(r) && r.stage === 'firm' && !s.firm ? txT('tx.sheet.firm_legacy') : txT('tx.sheet.firm_hint'));
    h += txSec('tx.sheet.sec.closing') +
      '<label class="cl-f"><span class="cl-l">' + tdEsc(txT('tx.sheet.firm')) + '</span><input id="tx-firm" class="tx-in" type="date" value="' + tdEsc(s.firm) + '"><span class="cl-hint">' + tdEsc(firmHint) + (auto ? ' <button type="button" class="cl-text" data-tx-firm-change="1">' + tdEsc(txT('tx.sheet.firm_change')) + '</button>' : '') + '</span></label>' +
      '<label class="cl-f"><span class="cl-l">' + tdEsc(txT('tx.sheet.closing')) + ' *</span><input id="tx-close" class="tx-in" type="date" value="' + tdEsc(s.close) + '"><span class="cl-hint" id="tx-close-h">' + tdEsc(txCloseHint(s.close)) + '</span>' + txErr(s, 'close') + '</label>' +
      '<label class="tx-check"><input id="tx-lawyer" type="checkbox"' + (s.lawyer ? ' checked' : '') + '><span>' + tdEsc(txT('tx.sheet.lawyer')) + '</span></label>';
    // PRICE & COMMISSION: collapsed while amounts are hidden; collapsed = the number nodes are not rendered (spec 3.4).
    var filled = !!(s.price || s.comm);
    h += '<div class="tx-money-h">' + txSec('tx.sheet.sec.money') + (!s.money && filled ? '<span class="tx-filled">' + tdEsc(txT('tx.sheet.money_filled')) + '</span>' : '') +
      '<button type="button" class="cl-text tx-money-b" data-tx-money="1" aria-expanded="' + (s.money ? 'true' : 'false') + '" aria-controls="tx-money">' + tdEsc(txT(s.money ? 'tx.sheet.money_hide' : 'tx.sheet.money_show')) + '</button></div>';
    if (s.money) {
      h += '<div id="tx-money" class="tx-money"><label class="cl-f"><span class="cl-l">' + tdEsc(txT('tx.sheet.price')) + '</span><span class="tx-dollar"><input id="tx-price" class="tx-in" type="text" inputmode="numeric" autocomplete="off" value="' + tdEsc(txFmtThousands(s.price)) + '" placeholder="' + tdEsc(txT('tx.sheet.price_ph')) + '"></span><span class="cl-hint">' + tdEsc(txT('tx.sheet.price_hint')) + '</span>' + txErr(s, 'price') + '</label>' +
        '<div class="cl-f"><span class="cl-l" id="tx-comm-l">' + tdEsc(txT('tx.sheet.commission')) + '</span><div class="tx-seg" role="radiogroup" aria-labelledby="tx-comm-l">' + ['pct', 'amount'].map(function (m) {
          return '<button type="button" role="radio" aria-checked="' + (s.mode === m ? 'true' : 'false') + '" data-tx-mode="' + m + '">' + tdEsc(txT(m === 'pct' ? 'tx.sheet.commission_pct' : 'tx.sheet.commission_amt')) + '</button>';
        }).join('') + '</div><input id="tx-comm" class="tx-in" type="text" inputmode="decimal" autocomplete="off" value="' + tdEsc(s.comm) + '" placeholder="' + tdEsc(txT(s.mode === 'pct' ? 'tx.sheet.commission_pct_ph' : 'tx.sheet.commission_amt_ph')) + '" aria-labelledby="tx-comm-l">' +
        '<span class="cl-hint tx-calc" id="tx-calc">' + tdEsc(txCalcLine(s)) + '</span><span class="cl-hint">' + tdEsc(txT('tx.sheet.commission_hint')) + '</span>' + txErr(s, 'comm') + '</div></div>';
    }
    // NOTES, linked inquiry (phase D), edit-only actions
    h += '<label class="cl-f"><span class="cl-l">' + tdEsc(txT('tx.sheet.notes')) + '</span><textarea id="tx-notes" class="tx-in" rows="2" maxlength="280" placeholder="' + tdEsc(txT('tx.sheet.notes_ph')) + '">' + tdEsc(s.notes) + '</textarea><span class="cl-hint" id="tx-notes-n">' + tdEsc(s.notes.length >= TX_NOTES_COUNT_AT ? txT('tx.sheet.notes_count', { n: s.notes.length }) : '') + '</span></label>' +
      '<div id="cl-inq-wrap">' + clInquiryOptions(s.inquiryId) + '</div>' +
      '<p class="cl-note">' + tdEsc(txT('tx.sheet.note')) + '</p>';
    if (edit) {
      h += '<div class="cl-edit-acts">' + (r.outcome ? '<button type="button" class="cl-text" data-tx-outcome="">' + tdEsc(txT('tx.sheet.reopen')) + '</button>'
          : '<button type="button" class="cl-text" data-tx-outcome="closed">' + tdEsc(txT('tx.sheet.mark_closed')) + '</button><button type="button" class="cl-text" data-tx-ask="fell" aria-label="' + tdEsc(txT('tx.sheet.fell_sr')) + '">' + tdEsc(txT('tx.sheet.fell')) + '</button>') +
        '<button type="button" class="cl-text cl-slate" data-tx-ask="remove">' + tdEsc(txT('tx.sheet.remove')) + '</button></div>';
      if (s.confirm === 'fell') h += '<div class="cl-confirm"><p>' + tdEsc(txT('tx.sheet.fell_confirm')) + '</p><button type="button" class="td-pill td-ghost" data-tx-ask="">' + tdEsc(txT('tx.sheet.fell_no')) + '</button><button type="button" class="td-pill" data-tx-outcome="fell_through">' + tdEsc(txT('tx.sheet.fell_yes')) + '</button></div>';
      if (s.confirm === 'remove') h += '<div class="cl-confirm"><p>' + tdEsc(txT('tx.sheet.remove_confirm')) + '</p><button type="button" class="td-pill td-ghost" data-tx-ask="">' + tdEsc(txT('tx.sheet.remove_no')) + '</button><button type="button" class="td-pill" data-tx-remove="1">' + tdEsc(txT('tx.sheet.remove_yes')) + '</button></div>';
    }
    h += '</div><p class="cl-err cl-err-save" id="tx-err-save">' + tdEsc(s.errs.save || '') + '</p><div class="cl-foot">' + (s.discard
      ? '<p class="tx-discard">' + tdEsc(txT('tx.sheet.discard')) + '</p><button type="button" class="td-pill td-ghost" data-tx-discard="no">' + tdEsc(txT('tx.sheet.discard_no')) + '</button><button type="button" class="td-pill" data-tx-discard="yes">' + tdEsc(txT('tx.sheet.discard_yes')) + '</button>'
      : '<button type="button" class="td-pill cl-save" data-tx-save="1">' + tdEsc(txT('tx.sheet.save')) + '</button><button type="button" class="td-pill td-ghost" data-tx-cancel="1">' + tdEsc(txT('tx.sheet.cancel')) + '</button>') + '</div></div>';
    return h;
  }
  function txDigits(v) { return String(v == null ? '' : v).split(',').join('').split(' ').join('').split('$').join(''); }
  function txFmtThousands(v) { var d = txDigits(v); return /^[0-9]+$/.test(d) ? Number(d).toLocaleString('en-CA') : String(v || ''); }
  function txCalcLine(s) {
    var p = txDigits(s.price), c = String(s.comm || '').trim();
    if (s.mode !== 'pct' || !/^[0-9]+$/.test(p) || !/^[0-9]+([.][0-9]{1,2})?$/.test(c)) return '';
    return txT('tx.sheet.commission_calc', { commission: tdMoney(Math.round(Number(p) * Number(c) / 100)) });
  }
  function txSheetEl() { return document.getElementById('tx-sheet'); }
  function txVal(id) { var e = document.getElementById(id); return e ? e.value : null; }
  // Reads the form into the sheet state (the state is what renders; inputs are read before every re-render).
  function txSync(s) {
    var el = txSheetEl();
    if (!el || !s) return s;
    var v;
    if ((v = txVal('cl-client')) !== null) s.client = v;
    if ((v = txVal('cl-address')) !== null) s.address = v;
    if ((v = txVal('tx-accepted')) !== null) s.accepted = v;
    if ((v = txVal('tx-firm')) !== null) s.firm = v;
    if ((v = txVal('tx-close')) !== null) s.close = v;
    if ((v = txVal('tx-price')) !== null) s.price = txDigits(v);
    if ((v = txVal('tx-comm')) !== null) s.comm = v.trim();
    if ((v = txVal('tx-notes')) !== null) s.notes = v;
    if ((v = txVal('tx-other')) !== null) s.other = v;
    if ((v = txVal('cl-inquiry')) !== null) s.inquiryId = v || null;
    var lw = document.getElementById('tx-lawyer'); if (lw) s.lawyer = !!lw.checked;
    Array.prototype.forEach.call(el.querySelectorAll('[data-tx-cdue]'), function (x) { var c = s.conds[+x.getAttribute('data-tx-cdue')]; if (c) c.due = x.value || null; });
    Array.prototype.forEach.call(el.querySelectorAll('[data-tx-clabel]'), function (x) { var c = s.conds[+x.getAttribute('data-tx-clabel')]; if (c) c.label = x.value; });
    return s;
  }
  function txSnap(s) { return JSON.stringify([s.client, s.address, s.side, s.accepted, s.firm, s.close, s.lawyer, txDigits(s.price), s.mode, s.comm, s.notes, String(s.inquiryId || ''), s.firmOffer, s.conds]); }
  function txSheetRender(focusSel) {
    var s = txState.sheet, el = txSheetEl();
    if (!s || !el) return;
    var body = el.querySelector('.cl-body'), top = body ? body.scrollTop : 0, wrap = el.scrollTop;
    var inq = document.getElementById('cl-inq-wrap'), inqHtml = inq ? inq.innerHTML : null;
    el.innerHTML = txSheetHtml(s);
    var inq2 = document.getElementById('cl-inq-wrap'); if (inq2 && inqHtml !== null && clState.inquiries.length) inq2.innerHTML = clInquiryOptions(s.inquiryId);
    var b2 = el.querySelector('.cl-body'); if (b2) b2.scrollTop = top; el.scrollTop = wrap;
    if (focusSel) { var f = el.querySelector(focusSel); if (f) f.focus(); }
  }
  function txOpenSheet(row, condId) {
    clState.inquiries = [];
    var s = txSheetState(row, condId);
    txState.sheet = s; txState.opener = document.activeElement;
    var el = txSheetEl();
    if (!el) { el = document.createElement('div'); el.id = 'tx-sheet'; el.className = 'cl-sheet'; document.body.appendChild(el); }
    el.innerHTML = txSheetHtml(s);
    el.style.display = 'flex';
    s.snap = txSnap(s);
    if (row && row.client) clSuggest(row.client, row.inquiryId);
    var h = document.getElementById('tx-sheet-h'); if (h) h.focus();
    // QA S1: always open at the top (Client and Side first); only the condition deep link scrolls on purpose.
    if (!condId) { el.scrollTop = 0; var bd = el.querySelector('.cl-body'); if (bd) bd.scrollTop = 0; }
    // Deep link from Today (spec 3.2 #18): scrolled to the condition card, highlighted, focus on its first state chip.
    if (condId) {
      var card = document.getElementById('tx-cond-' + condId);
      if (card) {
        if (card.scrollIntoView) card.scrollIntoView({ block: 'center' });
        var chip = card.querySelector('[data-tx-cst]'); if (chip) chip.focus();
        setTimeout(function () { card.classList.remove('tx-hl'); if (txState.sheet) txState.sheet.focusCond = null; }, 1200);
      }
    }
  }
  function txCloseSheet() {
    var el = txSheetEl(); if (el) el.style.display = 'none';
    txState.sheet = null;
    var o = txState.opener; txState.opener = null;
    if (o && o.focus && document.body.contains(o)) o.focus();
  }
  function txTryClose() {
    var s = txState.sheet; if (!s) return;
    txSync(s);
    if (txSnap(s) !== s.snap) { s.discard = true; txSheetRender('[data-tx-discard="no"]'); return; }
    txCloseSheet();
  }
  function txOpenById(id, condId) {
    var row = txFindRow(id);
    if (row) { txOpenSheet(row, condId); return; }
    fetch('/api/admin/closings').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (!j) return;
      txState.rows = j.rows || []; txState.today = j.today || txState.today;
      var r2 = txFindRow(id); if (r2) txOpenSheet(r2, condId);
    }).catch(function () {});
  }
  // Client-side mirror of spec 3.2 #14 (the server checks again). Returns the errors by field key.
  function txValidate(s) {
    var e = {};
    if (!String(s.client || '').trim()) e.client = txT('tx.err.client');
    if (!s.side) e.side = txT('tx.err.side');
    if (!s.close) e.close = txT('tx.err.closing');
    s.conds.forEach(function (c, i) { if (c.type === 'other' && !String(c.label || '').trim()) e['c' + i] = txT('tx.err.cond_other'); });
    var p = txDigits(s.price), c = String(s.comm || '').trim();
    if (p && (!/^[0-9]+$/.test(p) || Number(p) > 99999999)) e.price = txT('tx.err.price');
    if (c && s.mode === 'pct' && (!/^[0-9]+([.][0-9]{1,2})?$/.test(c) || Number(c) > 10)) e.comm = txT('tx.err.commission_pct');
    if (c && s.mode === 'amount') {
      var cd = txDigits(c);
      if (!/^[0-9]+$/.test(cd)) e.comm = txT('tx.err.commission_amt');
      else if (p && /^[0-9]+$/.test(p) && Number(cd) > Number(p)) e.comm = txT('tx.err.commission_over');
    }
    return e;
  }
  function txServerErrs(list) {
    var e = {};
    (list || []).forEach(function (k) {
      var parts = String(k).split(':'), i = parts[1];
      if (k === 'client') e.client = txT('tx.err.client');
      else if (k === 'side') e.side = txT('tx.err.side');
      else if (k === 'date') e.close = txT('tx.err.date_impossible');
      else if (k === 'price') e.price = txT('tx.err.price');
      else if (k === 'pct') e.comm = txT('tx.err.commission_pct');
      else if (k === 'commission') e.comm = txT('tx.err.commission_over');
      else if (parts[0] === 'cond_date') e['c' + i] = txT('tx.err.date_impossible');
      else if (parts[0] === 'cond_other') e['c' + i] = txT('tx.err.cond_other');
      else e.save = txT('tx.err.save');
    });
    return e;
  }
  function txFirstErr(e) {
    var order = ['client', 'side', 'close', 'price', 'comm'], k;
    for (var i = 0; i < 20; i++) if (e['c' + i]) return '[data-tx-cdue="' + i + '"]';
    for (k = 0; k < order.length; k++) if (e[order[k]]) return { client: '#cl-client', side: '[data-tx-side]', close: '#tx-close', price: '#tx-price', comm: '#tx-comm' }[order[k]];
    return null;
  }
  function txAfterChange(msg) { txCloseSheet(); if (msg) txToast(msg, null, 3000); txLoad(); txTodayStale(); }
  function txSave() {
    var s = txSync(txState.sheet); if (!s) return;
    s.errs = txValidate(s);
    // A price or commission error inside a collapsed money section opens it, so the message can be seen.
    if ((s.errs.price || s.errs.comm) && !s.money) s.money = true;
    if (Object.keys(s.errs).length) { txSheetRender(txFirstErr(s.errs)); return; }
    var btn = document.querySelector('[data-tx-save]'); if (btn) { btn.disabled = true; btn.textContent = clT('cl.saving'); }
    var c = String(s.comm || '').trim();
    txPost({ action: 'save', id: s.id, client: s.client, side: s.side, address: s.address, acceptedDate: s.accepted, closeDate: s.close,
      firmDate: s.firmOffer && !s.firmManual ? '' : s.firm, firmDateManual: s.firmManual, firmOffer: s.firmOffer, lawyerSent: s.lawyer,
      conditions: s.firmOffer ? [] : s.conds.map(function (x) { return { id: x.id, type: x.type, label: x.label || null, due: x.due || null, state: x.state }; }),
      salePrice: txDigits(s.price) || null, commissionMode: s.mode, commissionPct: s.mode === 'pct' ? (c || null) : null, commissionAmount: s.mode === 'amount' ? (txDigits(c) || null) : null,
      notes: s.notes, inquiryId: s.inquiryId || null }).then(function (res) {
      if (res.ok) { txAfterChange(txT('tx.toast.saved')); return; }
      if (res.status === 400 && res.j.errors) { s.errs = txServerErrs(res.j.errors); if ((s.errs.price || s.errs.comm) && !s.money) s.money = true; txSheetRender(txFirstErr(s.errs)); return; }
      throw new Error('save');
    }).catch(function () { s.errs = { save: txT('tx.err.save') }; txSheetRender(); });
  }
  function txSheetOutcome(o) {
    var s = txState.sheet; if (!s || !s.id) return;
    var v = o === 'closed' || o === 'fell_through' ? o : null;
    txPost({ action: 'outcome', id: s.id, outcome: v }).then(function (res) {
      if (!res.ok) throw new Error('x');
      txAfterChange(txT(v === 'closed' ? 'tx.toast.closed' : (v === 'fell_through' ? 'tx.toast.fell' : 'tx.toast.back_open')));
    }).catch(function () { s.errs = { save: txT('tx.err.save') }; txSheetRender(); });
  }
  function txSheetRemove() {
    var s = txState.sheet; if (!s || !s.id) return;
    txPost({ action: 'remove', id: s.id }).then(function (res) { if (!res.ok) throw new Error('x'); txAfterChange(txT('tx.toast.removed')); })
      .catch(function () { s.errs = { save: txT('tx.err.save') }; txSheetRender(); });
  }
  function txSheetClick(t) {
    var s = txState.sheet, c = function (sel) { return t && t.closest ? t.closest(sel) : null; }, b;
    if (!s) return false;
    if (t && t.id === 'tx-sheet') { txTryClose(); return true; }
    if (c('[data-tx-cancel]')) { txTryClose(); return true; }
    if ((b = c('[data-tx-discard]'))) { if (b.getAttribute('data-tx-discard') === 'yes') txCloseSheet(); else { s.discard = false; txSheetRender('[data-tx-save]'); } return true; }
    if (c('[data-tx-save]')) { txSave(); return true; }
    txSync(s);
    if ((b = c('[data-tx-side]'))) { s.side = b.getAttribute('data-tx-side'); delete s.errs.side; txSheetRender('[data-tx-side="' + s.side + '"]'); return true; }
    if ((b = c('[data-tx-firmoffer]'))) {
      if (b.disabled) return true;
      s.firmOffer = !s.firmOffer;
      if (s.firmOffer && !s.firm) { s.firm = s.accepted || txToday(); s.firmManual = false; }
      if (!s.firmOffer && !s.firmManual) s.firm = '';
      txSheetRender('[data-tx-firmoffer]'); return true;
    }
    if ((b = c('[data-tx-cst]'))) { var p = b.getAttribute('data-tx-cst').split(':'), cd = s.conds[+p[0]]; if (cd) { cd.state = p[1]; cd.state_at = p[1] === 'open' ? null : Date.now(); } txSheetRender('[data-tx-cst="' + p[0] + ':' + p[1] + '"]'); return true; }
    if ((b = c('[data-tx-cx]'))) { s.conds.splice(+b.getAttribute('data-tx-cx'), 1); s.errs = {}; txSheetRender('[data-tx-addc]'); return true; }
    if (c('[data-tx-addc]')) { s.picker = !s.picker; s.pickOther = false; txSheetRender(s.picker ? '[data-tx-pick]' : '[data-tx-addc]'); return true; }
    if ((b = c('[data-tx-pick]'))) {
      var ty = b.getAttribute('data-tx-pick');
      if (ty === 'other') { s.pickOther = true; txSheetRender('#tx-other'); return true; }
      s.conds.push({ id: txNewId(), type: ty, label: null, due: null, state: 'open', state_at: null }); s.picker = false;
      txSheetRender('[data-tx-cdue="' + (s.conds.length - 1) + '"]'); return true;
    }
    if (c('[data-tx-other-add]')) {
      var lab = String(s.other || '').trim();
      if (!lab) { s.errs.other = txT('tx.err.cond_other'); txSheetRender('#tx-other'); return true; }
      s.conds.push({ id: txNewId(), type: 'other', label: lab.slice(0, 24), due: null, state: 'open', state_at: null }); s.picker = false; s.pickOther = false; s.other = ''; delete s.errs.other;
      txSheetRender('[data-tx-cdue="' + (s.conds.length - 1) + '"]'); return true;
    }
    if (c('[data-tx-money]')) { s.money = !s.money; txSheetRender(s.money ? '#tx-price' : '[data-tx-money]'); return true; }
    if ((b = c('[data-tx-mode]'))) {
      var m = b.getAttribute('data-tx-mode'), cv = String(s.comm || '').trim();
      // Keep the number only where it makes sense (spec 3.4): 2.5 stays a percent, 16248 stays an amount.
      if (m !== s.mode) { if (m === 'pct' && !(/^[0-9]+([.][0-9]{1,2})?$/.test(cv) && Number(cv) <= 10)) s.comm = ''; if (m === 'amount' && !(/^[0-9]+$/.test(txDigits(cv)) && Number(txDigits(cv)) > 10)) s.comm = ''; }
      s.mode = m; txSheetRender('[data-tx-mode="' + m + '"]'); return true;
    }
    if (c('[data-tx-firm-change]')) { var fi = document.getElementById('tx-firm'); if (fi) fi.focus(); return true; }
    if ((b = c('[data-tx-ask]'))) { s.confirm = b.getAttribute('data-tx-ask') || null; txSheetRender(s.confirm ? '.cl-confirm .td-ghost' : '[data-tx-ask="fell"]'); return true; }
    if ((b = c('[data-tx-outcome]'))) { txSheetOutcome(b.getAttribute('data-tx-outcome')); return true; }
    if (c('[data-tx-remove]')) { txSheetRemove(); return true; }
    return false;
  }
  function txAct(a) {
    if (a === 'tx-hide') { txSetHidden(!txHidden()); return; }
    if (a === 'tx-page' || a === 'cl-all') { activatePanel('transactions'); return; }
    if (a === 'cl-add') { txOpenSheet(null); return; }
    var p = a.split(':');
    if (p[0] === 'cl-edit' || p[0] === 'tx-edit') txOpenById(p[1], p[2] || null);
  }
  (function txInit() {
    var root = document.getElementById('tx-root');
    if (root) root.addEventListener('click', function (e) {
      var t = e.target, c = function (sel) { return t && t.closest ? t.closest(sel) : null; }, b;
      if ((b = c('[data-tx-qa]'))) { txQuick(b.getAttribute('data-tx-deal'), b.getAttribute('data-tx-cond'), b.getAttribute('data-tx-qa'), b.closest('.tx-li')); return; }
      if ((b = c('[data-tx-edit]'))) { txOpenById(b.getAttribute('data-tx-edit')); return; }
      if (c('[data-tx-add]')) { txOpenSheet(null); return; }
      if (c('[data-tx-hide]')) { txSetHidden(!txHidden()); return; }
      if (c('[data-tx-fell]')) { txState.fellOpen = !txState.fellOpen; txRender(); var fb = document.querySelector('[data-tx-fell]'); if (fb) fb.focus(); return; }
      if ((b = c('[data-tx-earlier]'))) { txLoadYear(b.getAttribute('data-tx-earlier')); return; }
      if (c('[data-tx-retry]')) { txLoad(); return; }
    });
    document.addEventListener('click', function (e) { if (txState.sheet) txSheetClick(e.target); });
    document.addEventListener('input', function (e) {
      var t = e.target, s = txState.sheet;
      if (!s || !t) return;
      if (t.id === 'tx-firm') s.firmManual = true;
      if (t.id === 'tx-close') { var h = document.getElementById('tx-close-h'); if (h) h.textContent = txCloseHint(t.value); }
      if (t.id === 'tx-accepted') { var ah = document.getElementById('tx-acc-h'); if (ah) ah.textContent = t.value && txDays(t.value) > 0 ? txT('tx.err.accepted_future') : txT('tx.sheet.accepted_hint'); }
      if (t.getAttribute && t.getAttribute('data-tx-cdue') !== null) { var dh = document.getElementById('tx-cdh-' + t.getAttribute('data-tx-cdue')); if (dh) dh.textContent = t.value ? txDueHint(t.value) : txT('tx.cond.due_empty'); }
      if (t.id === 'tx-price' || t.id === 'tx-comm') { txSync(s); var cl = document.getElementById('tx-calc'); if (cl) cl.textContent = txCalcLine(s); }
      if (t.id === 'tx-notes') { var nn = document.getElementById('tx-notes-n'); if (nn) nn.textContent = t.value.length >= TX_NOTES_COUNT_AT ? txT('tx.sheet.notes_count', { n: t.value.length }) : ''; }
    });
    document.addEventListener('focusout', function (e) { var t = e.target; if (t && t.id === 'tx-price') t.value = txFmtThousands(t.value); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && txState.sheet) { txTryClose(); return; }
      // Cmd/Ctrl+Z undoes the newest one-tap while its toast is on screen (J6 rule); never inside a text field.
      if ((e.metaKey || e.ctrlKey) && (e.key === 'z' || e.key === 'Z') && !e.shiftKey) {
        var tg = e.target && e.target.tagName;
        if (tg === 'INPUT' || tg === 'TEXTAREA' || tg === 'SELECT') return;
        var live = txToasts.filter(function (x) { return !!x.undo; });
        if (live.length) { e.preventDefault(); txRunUndo(live[live.length - 1]); }
      }
    });
    if (window.addEventListener) window.addEventListener('storage', function (e) { if (e.key === TX_HIDE_KEY) { txState.hideMem = null; txRenderAll(); } });
    // The phone top bar shows the short name (spec 2.1: the full label does not fit at 360 px beside Menu and HAIPA).
    var mt = document.getElementById('m-title');
    if (mt && typeof MutationObserver !== 'undefined') new MutationObserver(function () { if (mt.textContent === txT('s.nav.transactions')) mt.textContent = txT('tx.nav_short'); }).observe(mt, { childList: true, characterData: true, subtree: true });
  })();'''

TODAY_START_OLD = "  const clP = todaySafe(() => clLoad(env, { z }), ms);"
TODAY_START_NEW = "  const clP = todaySafe(() => txLoad(env, { z }), ms);"
ADMIN_JS = "${TX_ADMIN_JS}\n"
NEEDS_TEXT = """    if (k === 'cond' && typeof txNeedText === 'function') return txNeedText(r);
    if (k === 'closing' && typeof txClosingNeedText === 'function') return txClosingNeedText(r);
"""
ACT = "    if (a && typeof txAct === 'function' && (a.indexOf('tx-') === 0 || a === 'cl-add' || a === 'cl-all' || a.indexOf('cl-edit:') === 0)) { txAct(a); return; }\n"
ACTIVATE = "    if (name === 'transactions' && typeof txOnOpen === 'function') txOnOpen();\n"
ROUTES = '    if (url.pathname === "/api/admin/closings" && (request.method === "GET" || request.method === "POST")) return handleAdminTransactions(request, env);\n'
NAV = '        <button class="admin-nav-item" type="button" data-panel="transactions">Transactions &amp; Conditions</button>\n'
PANEL = """      <div class="admin-panel" data-panel-content="transactions">
        <div id="tx-root"></div>
      </div>
"""

CSS = """  .tx .tx-head { display:flex; align-items:flex-end; justify-content:space-between; gap:16px; flex-wrap:wrap; }
  .tx-h1 { font-size:28px; font-weight:600; letter-spacing:-0.02em; margin:0; color:#1d1d1f; }
  .tx-subl { margin:4px 0 0 0; font-size:14px; color:#6e6e73; }
  .tx-head-r { display:flex; align-items:center; gap:10px; flex-wrap:wrap; }
  .tx-add { display:inline-flex; align-items:center; gap:4px; min-height:40px; font-size:14px; padding:0 18px 0 14px; }
  .tx-hint { margin:-8px 0 0 0; font-size:12.5px; color:#6e6e73; }
  .tx-hide { display:inline-flex; align-items:center; gap:8px; min-height:44px; border:1px solid #ebebed; background:#ffffff; border-radius:980px; padding:0 8px 0 14px; font-family:inherit; font-size:13.5px; font-weight:500; color:#1d1d1f; cursor:pointer; }
  .tx-eye { width:18px; height:18px; color:#6e6e73; flex:0 0 auto; }
  .tx-sw { position:relative; flex:0 0 auto; width:44px; height:26px; border-radius:980px; background:#d2d2d7; transition:background 0.15s ease; }
  .tx-knob { position:absolute; top:3px; left:3px; width:20px; height:20px; border-radius:50%; background:#ffffff; box-shadow:0 1px 3px rgba(0,0,0,0.2); transition:left 0.15s ease; }
  [aria-checked="true"] > .tx-sw { background:#1d1d1f; }
  [aria-checked="true"] > .tx-sw .tx-knob { left:21px; }
  .tx-group { display:flex; flex-direction:column; }
  .tx-gh { font-size:17px; font-weight:600; margin:0 0 6px 0; color:#1d1d1f; }
  .tx-n { color:#6e6e73; font-weight:500; }
  .tx-empty { margin:4px 0 2px 0; font-size:13.5px; color:#6e6e73; }
  .tx-rows { list-style:none; margin:0; padding:0; }
  .tx-li { border-top:1px solid #ebebed; padding:2px 0 10px; }
  .tx-li:first-child { border-top:none; }
  .tx-row { display:grid; grid-template-columns:minmax(0, 1fr) auto; grid-template-areas:"client word" "sub sub" "amt amt"; gap:2px 12px; width:100%; min-height:48px; padding:10px 0 0; border:none; background:none; font-family:inherit; text-align:left; cursor:pointer; color:#1d1d1f; align-items:baseline; }
  .tx-row:active { background:#f5f5f7; }
  .tx-client { grid-area:client; font-size:15px; font-weight:600; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .tx-word { grid-area:word; font-size:13.5px; font-weight:500; text-align:right; max-width:62vw; }
  .tx-sub { grid-area:sub; font-size:13px; color:#6e6e73; line-height:1.4; }
  .tx-date { grid-area:date; display:none; font-size:14px; }
  .tx-amt { grid-area:amt; font-size:12.5px; color:#6e6e73; font-variant-numeric:tabular-nums; }
  .tx-red { color:#b3261e; font-weight:600; }
  .tx-amber { color:#8a6100; font-weight:600; }
  .tx-slate { color:#6e6e73; }
  .tx-ink { color:#1d1d1f; }
  .tx-li-past .tx-client { color:#6e6e73; font-weight:500; }
  .tx-qa { display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:8px; margin-top:10px; }
  .tx-qa.tx-qa1 { grid-template-columns:minmax(0, 1fr); }
  .tx-qa-b { display:inline-flex; align-items:center; justify-content:center; gap:2px; min-height:44px; border:1px solid #d2d2d7; border-radius:980px; background:#ffffff; color:#1d1d1f; font-family:inherit; font-size:14px; font-weight:500; padding:0 10px; cursor:pointer; white-space:nowrap; }
  .tx-qa-b:hover { background:#f5f5f7; }
  .tx-li.tx-pending { opacity:0.55; }
  .tx-li.tx-pending .tx-qa-b, .tx-li.tx-pending .tx-row { pointer-events:none; }
  .tx-fell-b { display:flex; align-items:center; gap:6px; width:100%; min-height:44px; border:none; background:none; padding:0; font-family:inherit; font-size:17px; font-weight:600; color:#1d1d1f; cursor:pointer; text-align:left; }
  .tx-chev { width:16px; height:16px; margin-left:auto; color:#6e6e73; transition:transform 0.2s ease; }
  .tx-fell-b[aria-expanded="true"] .tx-chev { transform:rotate(90deg); }
  .tx-earlier { align-self:flex-start; margin:-4px 0 0 4px; }
  .tx-stages { grid-template-columns:repeat(7, minmax(0, 1fr)); list-style:none; margin:0; padding:0; }
  .tx-stages li { padding:0; }
  .tx-tile { display:flex; flex-direction:column; align-items:flex-start; width:100%; height:100%; min-height:44px; border:none; background:none; padding:12px 14px; font-family:inherit; color:inherit; text-align:left; cursor:pointer; border-radius:10px; }
  .tx-tile b { font-size:22px; font-weight:600; font-variant-numeric:tabular-nums; }
  .tx-tile span { font-size:12.5px; color:#6e6e73; overflow-wrap:anywhere; }
  .tx-stages li:first-child .tx-tile span { color:rgba(255,255,255,0.75); }
  .tx-cl-r { display:inline-flex; align-items:center; gap:12px; }
  .tx-crow { flex-wrap:wrap; }
  .tx-crow .cl-word { white-space:normal; max-width:60%; }
  .tx-cmoney { flex-basis:100%; font-size:12.5px; color:#6e6e73; font-variant-numeric:tabular-nums; }
  .tx-sheet-in { max-width:560px; }
  .tx-sec { margin:6px 0 -6px 0; padding-top:12px; border-top:1px solid #ebebed; }
  .tx-sheet-in .cl-body > .tx-sec:first-child { border-top:none; padding-top:0; margin-top:0; }
  .tx-sheet-in h2:focus { outline:none; }
  .tx-in, .tx-sheet-in textarea { min-height:44px; border:1px solid #d2d2d7; border-radius:10px; padding:10px 12px; font-family:inherit; font-size:16px; color:#1d1d1f; background:#ffffff; width:100%; box-sizing:border-box; }
  .tx-sheet-in textarea { resize:vertical; }
  .tx-switch-row { display:flex; align-items:center; justify-content:space-between; gap:12px; width:100%; min-height:48px; border:1px solid #ebebed; border-radius:12px; background:#ffffff; padding:0 12px 0 14px; font-family:inherit; font-size:15px; color:#1d1d1f; cursor:pointer; text-align:left; }
  .tx-switch-row:disabled { color:#6e6e73; cursor:default; }
  .tx-switch-row:disabled .tx-sw { opacity:0.5; }
  .tx-cond { border:1px solid #ebebed; border-radius:12px; padding:10px 12px 12px 14px; display:flex; flex-direction:column; gap:8px; transition:background 0.4s ease; }
  .tx-cond.tx-hl { background:#f5f5f7; }
  .tx-cond-h { display:flex; align-items:center; justify-content:space-between; gap:8px; }
  .tx-cond-h b { font-size:15px; font-weight:600; }
  .tx-st { flex-wrap:nowrap; }
  .tx-st .cl-chip { flex:1 1 0; padding:0 8px; }
  .tx-addc { display:inline-flex; align-items:center; gap:4px; align-self:flex-start; min-height:44px; font-size:14px; }
  .tx-picker { display:flex; flex-direction:column; gap:8px; }
  .tx-other { display:flex; gap:8px; }
  .tx-other .td-pill { min-height:44px; flex:0 0 auto; }
  .tx-check { display:flex; align-items:center; gap:10px; min-height:44px; font-size:15px; cursor:pointer; }
  .tx-check input { width:22px; height:22px; margin:0; accent-color:#1d1d1f; flex:0 0 auto; }
  .tx-money-h { display:flex; align-items:center; gap:10px; border-top:1px solid #ebebed; padding-top:12px; margin-top:6px; }
  .tx-money-h .tx-sec { border-top:none; padding-top:0; margin:0; flex:1 1 auto; }
  .tx-money-b { min-height:44px; }
  .tx-filled { font-size:12.5px; color:#6e6e73; }
  .tx-money { display:flex; flex-direction:column; gap:16px; }
  .tx-dollar { position:relative; display:block; }
  .tx-dollar::before { content:"$"; position:absolute; left:12px; top:50%; transform:translateY(-50%); color:#6e6e73; font-size:16px; }
  .tx-dollar .tx-in { padding-left:24px; }
  .tx-seg { display:inline-flex; align-self:flex-start; background:#f5f5f7; border-radius:980px; padding:3px; }
  .tx-seg button { min-height:38px; border:none; background:none; border-radius:980px; padding:0 16px; font-family:inherit; font-size:14px; font-weight:500; color:#6e6e73; cursor:pointer; }
  .tx-seg button[aria-checked="true"] { background:#1d1d1f; color:#ffffff; }
  .tx-calc:empty { display:none; }
  .tx-discard { margin:0; flex-basis:100%; font-size:14px; font-weight:500; }
  #tx-toasts .jx-toast-t { white-space:normal; line-height:1.35; padding:6px 0; }
  .tx-sheet-in .cl-foot { flex-wrap:wrap; }
  @media (prefers-reduced-motion: reduce) { .tx-cond, .tx-chev, .tx-sw, .tx-knob { transition:none; } }
  @media (min-width: 861px) {
    .tx-li { display:grid; grid-template-columns:minmax(0, 1fr) 150px; align-items:center; gap:12px; padding:0; }
    .tx-li > .tx-row { grid-column:1; }
    .tx-row { grid-template-columns:minmax(0, 1.3fr) 110px 190px 215px; grid-template-areas:"client date word amt" "sub date word amt"; align-items:center; padding:12px 0; }
    .tx-date { display:block; }
    .tx-sub-close { display:none; }
    .tx-word { text-align:left; max-width:none; }
    .tx-amt { text-align:right; font-size:13.5px; }
    .tx-qa { display:flex; justify-content:flex-end; gap:6px; margin:0; }
    .tx-qa-b { min-height:32px; padding:0 12px; border-color:#e5e5ea; color:#6e6e73; font-size:12.5px; font-weight:400; }
    .tx-qa-b:hover { color:#1d1d1f; }
  }
  @media (max-width: 860px) {
    .tx .tx-head { flex-direction:column; align-items:stretch; gap:12px; }
    .tx-h1 { font-size:24px; }
    .tx-head-r { flex-direction:column; align-items:stretch; }
    .tx-add { justify-content:center; min-height:44px; width:100%; }
    .tx-hide { justify-content:flex-start; border-radius:14px; }
    .tx-hide .tx-sw { margin-left:auto; }
    .tx-hint { margin:-4px 2px 0 2px; }
    .td-head-r .tx-hide { align-self:stretch; }
    .tx-stages { grid-template-columns:repeat(12, minmax(0, 1fr)); }
    .tx-stages li:nth-child(-n+4) { grid-column:span 3; }
    .tx-stages li:nth-child(n+5) { grid-column:span 4; }
    .tx-tile { align-items:center; text-align:center; padding:10px 4px; }
    .tx-tile b { font-size:18px; }
    .tx-tile span { font-size:11px; line-height:1.25; }
    .tx-cl-r .td-link { min-height:44px; }
    .tx-in, .tx-sheet-in textarea { font-size:16px; }
  }
"""

BLOCKS = [
    ("server", "below", "js", "// ADMIN-REDESIGN-D:END server\n", SERVER),
    ("admin-js", "below", "js", "// ADMIN-REDESIGN-G:END admin-js\n", ADMIN_JS),
    ("needs-text", "below", "js", "    if (k === 'nrg') return {", NEEDS_TEXT),
    ("act", "below", "js", "  function tdAct(a) {\n", ACT),
    ("activate", "below", "js", "  function activatePanel(name) {\n", ACTIVATE),
    ("routes", "above", "js", "    // ADMIN-REDESIGN-D:BEGIN routes\n", ROUTES),
    ("nav", "above", "html", '        <button class="admin-nav-item" type="button" data-panel="soldListings">Sold Listings</button>\n', NAV),
    ("panel", "above", "html", '      <div class="admin-panel" data-panel-content="haipa">\n', PANEL),
    ("css", "above", "css", "  @media (max-width: 370px) {\n    .m-tab { font-size:10px; }\n", CSS),
]

# Inline swaps inside earlier phases' code (B's page script, D's page script and today-start, F's sidebar groups).
# The page-script swaps are guarded with typeof so a smoke context without TX_ADMIN_JS keeps the phase D/B behaviour.
INLINE = [
    ("today-start", TODAY_START_OLD, TODAY_START_NEW),
    ("head-hide", "period + '</div></div></div>';", "period + '</div>' + (typeof txHideHtml === 'function' ? txHideHtml('td') : '') + '</div></div>';"),
    ("stages", "  function tdStagesHtml(d) {", "  function tdStagesHtml(d) { if (typeof txStagesHtml === 'function') return txStagesHtml(d);"),
    ("kpi", "  function clKpiHtml(d) {", "  function clKpiHtml(d) { if (typeof txKpiHtml === 'function') return txKpiHtml(d);"),
    ("panel-fn", "  function clPanelHtml(d, o) {", "  function clPanelHtml(d, o) { if (typeof txPanelHtml === 'function') return txPanelHtml(d, o);"),
    ("nav-group", "['s.head.business', ['soldListings']],", "['s.head.business', ['transactions', 'soldListings']],"),
]

REQUIRES = ["// ADMIN-REDESIGN-D:BEGIN server\n", "// ADMIN-REDESIGN-G:END admin-js\n", "// ADMIN-REDESIGN-J:BEGIN server\n", "ADMIN-REDESIGN-F:BEGIN nav-groups", "// ADMIN-REDESIGN-B:BEGIN server\n"]


def full_server():
    return SERVER.replace("__TX_ADMIN_JS__", ADMIN_JS_BODY)


def client_side_text():
    out = {"admin js": ADMIN_JS_BODY, "needs-text": NEEDS_TEXT, "act": ACT, "activate": ACTIVATE, "css": CSS, "nav": NAV, "panel": PANEL}
    for name, _, new in INLINE:
        if name != "today-start":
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
        assert r in s, f"refusing: {r.strip()!r} is not in this file (apply phases B, D, F, J and G first)"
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
