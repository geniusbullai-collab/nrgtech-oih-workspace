#!/usr/bin/env python3
"""OIH admin redesign, phase C (2026-11-30): Active buyers on the Today page, plus the "Active buyer" switch.

Rule: OIH/Admin-Redesign/PLAN.md section 4.3 (Narges's answers 2026-11-29). It replaces the FUB-stage rule in the UX
spec's C1/C2: there is no Follow Up Boss stage or tag. A person (de-duplicated by email) is an active buyer when ANY of:
  1. Narges's switch is on (D1 oih_active_buyers; on wins, off hides the person whatever the signals say);
  2. a buyer-type inquiry in the last 60 days that is not Closed, Archived or in the Test folder (listing inquiry,
     pre-approval, Ideal Buyer Program, buyer-guide download, HAI report with buy intent; Home Evaluation never);
  3. a Calendly booking in the last 30 days or upcoming;
  4. a ShowingTime "SHOWING CONFIRMED" email in the synced mailbox, for a showing in the last 30 days or upcoming,
     matched to the person by an email address or full name printed in the email. Read-only subject parser over
     mailbox_messages (formats R03-R07 from nrg-ai/src/b0_showings.js); notices about Narges's own listings are skipped.
"Remove" is filing: the switch stores on / off / automatic, nothing is deleted. One status word per row (PLAN 4.3,
first match wins; Content's C.1 order and Roozbeh's 14-day rule, 2026-11-30): Showing today, Meeting today, No contact
in N days (amber, N >= 10), Pre-approved; then, without a pre-approval, by days since the first signal: New this week
(< 7), Last contact (7-13), Needs pre-approval (14+). Rows: phone 5, desktop 6, then "{n} more buyers"; "All" opens the full list with a switch
per person. Number card "Active buyers" with "{n} added this month". Buyers not touched in 10+ days feed one grouped
Needs-you row (rank 8, UX spec section N). Confirmed showings today also go into Today's schedule.

Stacked on phase B (_checks/patch_admin_redesign_b_today.py) and phase K; refuses without B.

Usage:
  python3 _checks/patch_admin_redesign_c_buyers.py <path/to/worker.js>            apply (idempotent)
  python3 _checks/patch_admin_redesign_c_buyers.py <path/to/worker.js> --remove   take it back out (original bytes)
  python3 _checks/patch_admin_redesign_c_buyers.py <path/to/worker.js> --check    exit 0 applied, 1 absent, 2 partial

Blocks sit between "ADMIN-REDESIGN-C:BEGIN <name>" / "...:END <name>" markers. Line blocks are inserts; the three
inline blocks swap one expression inside B's page script (layout, layout-tail, sched-sub) between /* */ markers and
keep the original text here, so --remove gives back the original bytes. Remove C before removing B.

Hunks:
  server       bxLoad (the rule, status words, sort, needs row, today's showings), the ShowingTime subject parser,
               GET/POST /api/admin/active-buyers (admin only; D1 only; a change clears the Today cache), BX_ADMIN_JS.
  today-start  starts bxLoad next to B's sources, under the same per-source timeout.
  today-merge  adds "buyers" to the Today answer, today's confirmed showings to the schedule, the rank-8 row.
  admin-js     ${BX_ADMIN_JS} below B's script.
  needs-text   B's row text knows the buyers row.   kpi      the Active buyers number card (after Birthdays).
  act          B's click handler passes bx-* actions on.   detail   the switch inside the inquiry detail sheet.
  layout, layout-tail (inline)  desktop rows [Active buyers | My listings] [Where leads | Marketing] [Stay in touch];
               phone order = PLAN 2.4 (4 buyers, 5 listings, 7 sources, 8 marketing, 9 stay in touch).
  sched-sub (inline)  a showing's address under its schedule row.
  css, routes.
Smoke: _checks/smoke_admin_buyers.cjs (wired from smoke.cjs; SKIPs when C is absent).
Preview: node _checks/preview/render_admin_buyers.cjs (SAMPLE DATA) -> OIH/Admin-Redesign/previews/phase-c-buyers*.png.
"""
import sys

TAG = "ADMIN-REDESIGN-C"
LATER_PHASES = ['ADMIN-REDESIGN-D:BEGIN', 'ADMIN-REDESIGN-E:BEGIN', 'ADMIN-REDESIGN-F:BEGIN', 'ADMIN-REDESIGN-J:BEGIN', 'ADMIN-REDESIGN-G:BEGIN', 'BUYERS-FUB-TAG:BEGIN']  # marker prefixes of phases stacked on this one (refuse --remove while present)

SERVER = r'''// --- Active buyers (OIH admin redesign phase C, 2026-11-30) ------------------------------------------------------
// PLAN 4.3: no Follow Up Boss stage or tag. Signals: Narges's switch (D1 oih_active_buyers), buyer-type inquiries in
// the last 60 days, Calendly bookings in the last 30 days or upcoming, ShowingTime confirmations in the synced mailbox.
// Everything is read-only except the switch; nothing touches KV.
const BX_INQUIRY_DAYS = 60;
const BX_EVENT_DAYS = 30;
const BUYER_NO_TOUCH_DAYS = 10;
const BX_NEW_DAYS = 7;            // "New this week": first signal under 7 days ago
const BX_PREAPPROVAL_DAYS = 14;   // no pre-approval 14+ days after the first signal: "Needs pre-approval"
const BX_BUYER_CATEGORIES = ["listing_inquiry", "pre_approval_estimate", "ideal_buyer_program", "guide_download", "hai_report"];
const BX_TOUCH_ACTIVITY_TYPES = ["draft_sent", "follow_up_email"];
const BX_EMAIL_RE = /^[^\s@<>"']{1,64}@[^\s@<>"']{1,190}\.[a-z]{2,24}$/i;
const BX_DAY = 86400000;
const BX_IN_CHUNK = 90;           // under D1's 100 bound parameters per statement
const BX_MAX_PEOPLE = 1000;
const BX_CALENDLY_PAGE = 50;      // fetchCalendlyEvents asks Calendly for count=50

let bxTableReady = false;
async function ensureBxTable(env) {
  if (bxTableReady || !env.OIH_DB) return;
  await env.OIH_DB.prepare("CREATE TABLE IF NOT EXISTS oih_active_buyers (email TEXT PRIMARY KEY, name TEXT, on_state INTEGER, note TEXT, set_at INTEGER NOT NULL, set_by TEXT)").run();
  bxTableReady = true;
}

// A buyer-type inquiry (PLAN 4.3 rule 2). A guide download counts when it is the buyer guide; a HAI report when it
// shows buy intent. Home Evaluation (seller) never counts.
function bxIsBuyerInquiry(row) {
  const c = row && row.category;
  if (BX_BUYER_CATEGORIES.indexOf(c) === -1) return false;
  if (c === "guide_download" || c === "hai_report") return /buy/i.test(String(row.details_json || "") + " " + String(row.message || ""));
  return true;
}

// Ottawa wall-clock time -> epoch ms (handles EST/EDT through Intl).
function bxLocalToMs(y, mo, d, h, mi) {
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const parts = {};
  for (const p of new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(guess))) parts[p.type] = p.value;
  const local = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour) % 24, Number(parts.minute));
  return guess - (local - guess);
}

// ShowingTime subject lines (real OREB samples R03-R07, ported from nrg-ai/src/b0_showings.js):
//   "SHOWING CONFIRMED | <street>, <city>, ON <postal> <Ddd>, <mm/dd> <h:mm> PM"
//   "SHOWING RESCHEDULED | ..." / "SHOWING REQUESTED | ..." (same shape)
//   "DECLINED: RESCHEDULE REQUIRED | Showing | <address> | <Ddd>, <mm/dd> <time>"
//   "SHOWING CANCELLED | ..." (no sample yet; read the same way)
// -> { event, address, start } or null. The year comes from the email's received time.
const BX_SHOW_SUBJECT_RE = /^\s*(?:(?:re|fw|fwd)\s*:\s*)*(showing confirmed|showing rescheduled|showing requested|showing cancell?ed|cancell?ed|declined\s*:\s*reschedule required)\s*\|\s*(.+)$/i;
const BX_SHOW_TIME_RE = /\b(mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?,?\s+(\d{1,2})\/(\d{1,2})\s+(\d{1,2}):(\d{2})\s*([ap])\.?\s*m\.?\s*$/i;
function bxParseShowingSubject(subject, receivedAt) {
  const m = BX_SHOW_SUBJECT_RE.exec(String(subject || "").slice(0, 300));
  if (!m) return null;
  const head = m[1].toLowerCase();
  const event = head.indexOf("confirmed") !== -1 ? "confirmed" : head.indexOf("rescheduled") !== -1 ? "rescheduled" : head.indexOf("requested") !== -1 ? "requested" : head.indexOf("declined") !== -1 ? "declined" : "cancelled";
  let rest = m[2].replace(/^\s*showing\s*\|\s*/i, "").trim();
  let start = null;
  const t = BX_SHOW_TIME_RE.exec(rest);
  if (t) {
    rest = rest.slice(0, t.index).replace(/[\s|,]+$/, "").trim();
    const mo = Number(t[2]), d = Number(t[3]), h12 = Number(t[4]), mi = Number(t[5]);
    let h = h12 % 12; if (t[6].toLowerCase() === "p") h += 12;
    const rec = new Date(Number(receivedAt) || Date.now());
    let y = rec.getUTCFullYear();
    if (mo < rec.getUTCMonth() + 1 - 6) y += 1; else if (mo > rec.getUTCMonth() + 1 + 6) y -= 1;
    // Impossible dates and times (13/45, 2/30, 9:99 PM) leave the showing without a time, so it never counts (QA C5).
    const real = new Date(Date.UTC(y, mo - 1, d));
    const valid = mo >= 1 && mo <= 12 && d >= 1 && real.getUTCMonth() === mo - 1 && real.getUTCDate() === d && h12 >= 1 && h12 <= 12 && mi >= 0 && mi <= 59;
    if (valid) start = bxLocalToMs(y, mo, d, h, mi);
  }
  const address = rest.replace(/\s*\|.*$/, "").trim();
  return address ? { event, address, start } : null;
}
function bxAddrKey(s) { return String(s || "").toLowerCase().split(",")[0].replace(/[^a-z0-9]+/g, " ").trim(); }
// "listing" when the notice is about one of Narges's own listings (someone else's buyer), else "showing".
function bxShowingRole(body, address) {
  const b = String(body || "");
  if (/\bLA\s+[A-Z]{2,4}\s+[A-Z]{2,4}\b/.test(b) || /buyer'?s agent details/i.test(b)) return "listing";
  const key = bxAddrKey(address);
  if (MY_LISTINGS.some((l) => bxAddrKey(l.address) === key)) return "listing";
  return "showing";
}
// Mailbox rows (oldest first) -> confirmed showings, latest notice per address wins: a later reschedule, decline or
// cancellation takes a confirmed showing off until a new confirmation arrives.
function bxShowingsFromMail(rows) {
  const byAddr = new Map();
  for (const r of rows || []) {
    if (r.counterpart_email != null && !bxIsShowingSender(r.counterpart_email)) continue;
    const p = bxParseShowingSubject(r.subject, todayTime(r.received_at));
    if (!p) continue;
    if (bxShowingRole(r.body_text, p.address) !== "showing") continue;
    const key = bxAddrKey(p.address);
    if (p.event === "confirmed" && p.start) byAddr.set(key, { address: p.address, start: p.start, body: String(r.body_text || ""), receivedAt: todayTime(r.received_at) });
    else if (p.event !== "requested") byAddr.delete(key);
  }
  return Array.from(byAddr.values());
}

function bxDetails(row) { try { return row && row.details_json ? JSON.parse(row.details_json) : {}; } catch (err) { return {}; } }
function bxInList(list) { return list.map(() => "?").join(", "); }
function bxChunks(list, size) { const out = []; for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size)); return out; }
// ShowingTime's own domains only (QA C2): an exact @showingtime.com / .net or a dot-subdomain of them, never a look-alike.
function bxIsShowingSender(email) { return /@([a-z0-9-]+\.)*showingtime\.(com|net)$/.test(String(email || "").trim().toLowerCase()); }
// Calendly answers at most 50 events per call (fetchCalendlyEvents does not page). A full answer may have dropped later
// events, so the window is halved and both halves read again, down to about 2 days (QA C4/C5: today's and upcoming
// bookings are never dropped). Busy windows cost more calls; quiet ones stay at one.
async function bxCalendlyEvents(env, minMs, maxMs, depth) {
  const events = (await fetchCalendlyEvents(env, { minTime: new Date(minMs).toISOString(), maxTime: new Date(maxMs).toISOString() })) || [];
  if (events.length < BX_CALENDLY_PAGE || (depth || 0) >= 5 || maxMs - minMs < 2 * BX_DAY) return events;
  const mid = Math.floor((minMs + maxMs) / 2);
  const [a, b] = await Promise.all([bxCalendlyEvents(env, minMs, mid, (depth || 0) + 1), bxCalendlyEvents(env, mid, maxMs, (depth || 0) + 1)]);
  const seen = new Set();
  return a.concat(b).filter((e) => { const k = e.id || (e.startTime + "|" + e.inviteeEmail); if (seen.has(k)) return false; seen.add(k); return true; });
}

// Pure: people + signals -> rows with one status word each, sorted (UX C4), the card numbers and the rank-8 row.
function bxBuildPanel(people, z, now) {
  const rows = [];
  for (const p of people) {
    const base = p.lastTouch || p.addedAt || now;
    const quietDays = Math.floor(Math.max(0, now - base) / BX_DAY);
    const firstAge = Math.max(0, now - (p.addedAt || now));
    let word, pri;
    if (p.showingToday) { word = { key: "showing", time: p.showingToday }; pri = 1; }
    else if (p.meetingToday) { word = { key: "meeting", time: p.meetingToday }; pri = 2; }
    else if (quietDays >= BUYER_NO_TOUCH_DAYS) { word = { key: "notouch", n: quietDays }; pri = 3; }
    else if (p.preApproval) { word = p.area ? { key: "preapproved_area", area: p.area } : { key: "preapproved" }; pri = 4; }
    // No pre-approval: the 14-day rule (Roozbeh, 2026-11-30), counted from the first signal (addedAt).
    else if (firstAge < BX_NEW_DAYS * BX_DAY) { word = { key: "new" }; pri = 5; }
    // Never contacted: say how long ago they first appeared instead of a "Last contact" that never happened (QA C3).
    else if (firstAge < BX_PREAPPROVAL_DAYS * BX_DAY) { word = p.lastTouch ? { key: "lastcontact", n: quietDays } : { key: "added", n: Math.floor(firstAge / BX_DAY) }; pri = 6; }
    else { word = { key: "needs_preapproval" }; pri = 7; }
    rows.push({ email: p.email, name: p.name || p.email, word, tone: pri === 3 ? "amber" : "plain", pri, manual: p.manual, lastTouch: p.lastTouch || null, addedAt: p.addedAt || null, quietDays });
  }
  rows.sort((a, b) => (a.pri - b.pri)
    || ((a.pri <= 2) ? (a.word.time - b.word.time) : 0)
    || ((a.pri === 3) ? (b.quietDays - a.quietDays) : ((a.lastTouch || a.addedAt || 0) - (b.lastTouch || b.addedAt || 0)))
    || String(a.name).localeCompare(String(b.name)));
  const quiet = rows.filter((r) => r.pri === 3);
  return {
    rows: rows.map((r) => ({ email: r.email, name: r.name, word: r.word, tone: r.tone, manual: r.manual })),
    count: rows.length,
    addedThisMonth: people.filter((p) => p.addedAt && p.addedAt >= z.monthStart).length,
    needsRow: quiet.length ? { kind: "buyers", rank: 8, tone: "grey", n: quiet.length, name: quiet[0].name, days: quiet[0].quietDays } : null,
  };
}

async function bxLoad(env, { z, now }) {
  if (!env.OIH_DB) return { ok: false, error: "not_configured" };
  await ensureBxTable(env);
  await ensureInquiryFolderColumn(env);
  const db = env.OIH_DB;
  const [toggles, inq, mail, cal] = await Promise.all([
    db.prepare("SELECT email, name, on_state, set_at FROM oih_active_buyers").all().then((r) => r.results || []),
    db.prepare("SELECT id, category, name, email, status, message, created_at, details_json FROM inquiries WHERE created_at >= ? AND status NOT IN ('closed', 'archived') AND " + INQUIRY_NOT_TEST_SQL + " AND email IS NOT NULL AND email != '' ORDER BY created_at DESC LIMIT 1000").bind(now - BX_INQUIRY_DAYS * BX_DAY).all().then((r) => r.results || []),
    db.prepare("SELECT id, counterpart_email, subject, body_text, received_at FROM mailbox_messages WHERE direction = 'inbound' AND (lower(counterpart_email) LIKE '%@showingtime.com' OR lower(counterpart_email) LIKE '%.showingtime.com' OR lower(counterpart_email) LIKE '%@showingtime.net' OR lower(counterpart_email) LIKE '%.showingtime.net') AND received_at >= ? ORDER BY received_at ASC LIMIT 400").bind(now - (BX_EVENT_DAYS + 15) * BX_DAY).all().then((r) => (r.results || []).filter((m) => bxIsShowingSender(m.counterpart_email)), () => []),
    env.CALENDLY_TOKEN
      ? bxCalendlyEvents(env, now - BX_EVENT_DAYS * BX_DAY, now + BX_EVENT_DAYS * BX_DAY, 0).then((e) => ({ ok: true, events: e || [] }), () => ({ ok: false, events: [] }))
      : Promise.resolve({ ok: false, events: [] }),
  ]);
  const people = new Map();
  const person = (email, name) => {
    const e = String(email || "").trim().toLowerCase();
    if (!BX_EMAIL_RE.test(e)) return null;
    if (!people.has(e)) people.set(e, { email: e, name: null, addedAt: null, manual: null });
    const p = people.get(e);
    if (name && !p.name) p.name = String(name).trim();
    return p;
  };
  const added = (p, at) => { if (p && at && (!p.addedAt || at < p.addedAt)) p.addedAt = at; };
  for (const r of inq) if (bxIsBuyerInquiry(r)) added(person(r.email, r.name), todayTime(r.created_at));
  for (const ev of cal.events) {
    const p = person(ev.inviteeEmail, ev.inviteeName);
    if (!p) continue;
    const start = todayTime(ev.startTime);
    added(p, Math.min(start, now));
    if (start >= z.dayStart && start < z.dayEnd && (!p.meetingToday || start < p.meetingToday)) p.meetingToday = start;
  }
  // Showings: match a person by an email address printed in the notice, else by a full name already known to OIH.
  const showings = bxShowingsFromMail(mail).filter((s) => s.start >= now - BX_EVENT_DAYS * BX_DAY && s.start <= now + BX_EVENT_DAYS * BX_DAY);
  let known = [];
  if (showings.length) {
    known = ((await db.prepare("SELECT lower(email) AS email, MAX(name) AS name FROM inquiries WHERE email IS NOT NULL AND email != '' AND " + INQUIRY_NOT_TEST_SQL + " GROUP BY lower(email) LIMIT 3000").all()).results || [])
      .concat(Array.from(people.values()).map((p) => ({ email: p.email, name: p.name })), toggles.map((t) => ({ email: t.email, name: t.name })));
  }
  const showingsToday = [];
  for (const s of showings) {
    const text = s.body.toLowerCase();
    let hit = known.find((k) => k.email && text.indexOf(String(k.email).toLowerCase()) !== -1);
    if (!hit) hit = known.find((k) => { const n = String(k.name || "").trim(); return n.split(/\s+/).length >= 2 && n.length >= 6 && text.indexOf(n.toLowerCase()) !== -1; });
    const p = hit ? person(hit.email, hit.name) : null;
    if (p) { added(p, Math.min(s.start, s.receivedAt || s.start)); if (s.start >= z.dayStart && s.start < z.dayEnd && (!p.showingToday || s.start < p.showingToday)) p.showingToday = s.start; }
    if (s.start >= z.dayStart && s.start < z.dayEnd) showingsToday.push({ start: s.start, name: "Showing", client: p ? (p.name || "") : "", address: s.address.split(",").slice(0, 2).join(",").trim() });
  }
  // The switch: on adds (or keeps) the person, off hides them whatever the signals say.
  for (const t of toggles) {
    const on = t.on_state === 1 || t.on_state === "1" ? true : (t.on_state === 0 || t.on_state === "0" ? false : null);
    if (on === null) continue;
    if (on) { const p = person(t.email, t.name); if (p) { p.manual = true; added(p, todayTime(t.set_at)); } }
    else people.delete(String(t.email || "").toLowerCase());
  }
  const list = Array.from(people.values());
  const emails = list.map((p) => p.email).slice(0, BX_MAX_PEOPLE);
  if (emails.length) {
    // D1 allows 100 bound parameters per statement: the email lists go in chunks of BX_IN_CHUNK (QA C1).
    const chunked = (sqlOf, pre) => bxChunks(emails, BX_IN_CHUNK).reduce((p, part) => p.then((acc) => db.prepare(sqlOf(bxInList(part))).bind(...pre, ...part).all().then((r) => acc.concat(r.results || []), () => acc)), Promise.resolve([]));
    const [pre, out, act] = await Promise.all([
      chunked((ph) => "SELECT lower(email) AS e, MAX(created_at) AS t, MAX(details_json) AS d FROM inquiries WHERE category = 'pre_approval_estimate' AND lower(email) IN (" + ph + ") GROUP BY lower(email)", []),
      chunked((ph) => "SELECT lower(counterpart_email) AS e, MAX(received_at) AS t FROM mailbox_messages WHERE direction = 'outbound' AND lower(counterpart_email) IN (" + ph + ") GROUP BY lower(counterpart_email)", []),
      chunked((ph) => "SELECT lower(email) AS e, MAX(created_at) AS t FROM inquiry_activity WHERE type IN (" + bxInList(BX_TOUCH_ACTIVITY_TYPES) + ") AND lower(email) IN (" + ph + ") GROUP BY lower(email)", BX_TOUCH_ACTIVITY_TYPES),
    ]);
    const by = (rows) => { const m = {}; for (const x of rows) m[x.e] = todayTime(x.t); return m; };
    const outBy = by(out), actBy = by(act);
    const preBy = {}; for (const x of pre) preBy[x.e] = x;
    for (const p of list) {
      p.lastTouch = Math.max(outBy[p.email] || 0, actBy[p.email] || 0) || null;
      if (preBy[p.email]) {
        p.preApproval = true;
        const d = bxDetails({ details_json: preBy[p.email].d });
        const area = d.area || d.neighbourhood || d.city || d.location || null;
        p.area = area ? String(area).slice(0, 40) : null;
      }
    }
  }
  const panel = bxBuildPanel(list, z, now);
  return {
    ok: true,
    panel: { ok: true, count: panel.count, addedThisMonth: panel.addedThisMonth, rows: panel.rows, calendlyOk: cal.ok },
    needsRow: panel.needsRow,
    showingsToday: showingsToday.sort((a, b) => a.start - b.start),
  };
}

// GET /api/admin/active-buyers?email=  -> { email, manual: true|false|null, auto }
// POST /api/admin/active-buyers {email, on: true|false|null, name}: Narges's switch. null = back to automatic.
// Nothing is deleted (filing, PLAN 4.3); a change clears the Today cache so the panel shows it at once.
async function handleAdminActiveBuyers(request, env) {
  const admin = await getAdminSessionUser(request, env);
  if (!admin) return jsonResponse({ error: "unauthorized" }, 401);
  if (!env.OIH_DB) return jsonResponse({ error: "not_configured" }, 503);
  await ensureBxTable(env);
  if (request.method === "GET") {
    const email = String(new URL(request.url).searchParams.get("email") || "").trim().toLowerCase();
    if (!BX_EMAIL_RE.test(email)) return jsonResponse({ error: "bad_request" }, 400);
    const row = await env.OIH_DB.prepare("SELECT on_state FROM oih_active_buyers WHERE email = ?").bind(email).first();
    const manual = row && row.on_state != null ? Number(row.on_state) === 1 : null;
    let auto = false;
    try {
      const r = await env.OIH_DB.prepare("SELECT id, category, message, details_json FROM inquiries WHERE lower(email) = ? AND created_at >= ? AND status NOT IN ('closed', 'archived') AND " + INQUIRY_NOT_TEST_SQL + " LIMIT 50").bind(email, Date.now() - BX_INQUIRY_DAYS * BX_DAY).all();
      auto = (r.results || []).some(bxIsBuyerInquiry);
    } catch (err) { auto = false; }
    return jsonResponse({ ok: true, email, manual, auto });
  }
  if (request.method !== "POST") return jsonResponse({ error: "method_not_allowed" }, 405);
  let body; try { body = await request.json(); } catch (err) { return jsonResponse({ error: "bad_request" }, 400); }
  const email = String((body && body.email) || "").trim().toLowerCase();
  if (!BX_EMAIL_RE.test(email)) return jsonResponse({ error: "bad_request" }, 400);
  const on = body.on === true ? 1 : body.on === false ? 0 : null;
  const name = body.name ? String(body.name).trim().slice(0, 120) : null;
  await env.OIH_DB.prepare("INSERT INTO oih_active_buyers (email, name, on_state, set_at, set_by) VALUES (?, ?, ?, ?, ?) ON CONFLICT(email) DO UPDATE SET on_state = excluded.on_state, name = COALESCE(excluded.name, oih_active_buyers.name), set_at = excluded.set_at, set_by = excluded.set_by")
    .bind(email, name, on, Date.now(), admin.email).run();
  await appStateDelete(env, TODAY_CACHE_KEY);
  return jsonResponse({ ok: true, email, manual: on === null ? null : on === 1 });
}

// Page script for Active buyers, injected below phase B's script (same IIFE). Uses B's tdT/tdEsc/tdCard/tdLink/tdKpi/
// tdEmpty/tdSectionErr/tdClock/tdAge/tdIsPhone/tdIsActive/tdLoad and the dashboard's openInquiryDetail/activatePanel.
// Template-literal rules: no backslashes, backticks or dollar-brace in here.
const BX_ADMIN_JS = `
  // ---- Active buyers (OIH admin redesign phase C) ----
  // Strings: word for word from OIH/Admin-Redesign/copy/2026-11-29-microcopy.md, section "Phases C/D strings
  // (2026-11-30)" (wins over 2.6), plus 2.2 and 2.6 where unchanged.
  var BX_T = {
    't.card.buyers.title': 'Active buyers',
    't.card.buyers.sub.other': '{n} added this month',
    't.card.buyers.sub.zero': 'None added this month',
    't.buyers.title': 'Active buyers',
    't.buyers.link': 'All',
    't.buyers.st.preapproved_area': 'Pre-approved · {area}',
    't.buyers.st.preapproved': 'Pre-approved',
    't.buyers.st.showing': 'Showing today · {time}',
    't.buyers.st.meeting': 'Meeting today · {time}',
    't.buyers.st.notouch': 'No contact in {n} days',
    't.buyers.st.needs_preapproval': 'Needs pre-approval',
    't.buyers.st.new': 'New this week',
    't.buyers.st.lastcontact.today': 'Last contact today',
    't.buyers.st.lastcontact.one': 'Last contact yesterday',
    't.buyers.st.lastcontact.other': 'Last contact {n} days ago',
    't.buyers.st.added': 'Added {n} days ago',
    't.buyers.more': '{n} more buyers',
    't.buyers.empty.title': 'No active buyers right now.',
    't.buyers.error': 'Active buyers couldn’t load.',
    't.sched.row_sub': '{address} · MLS® {listingId}',
    'bx.empty.sub': 'Buyers from inquiries, bookings and showings show up here.',
    'bx.needs.title.one': '1 buyer not contacted in 10+ days',
    'bx.needs.title.other': '{n} buyers not contacted in 10+ days',
    'bx.needs.sub': 'Longest: {name} · {n} days',
    'bx.needs.btn': 'See buyers',
    'bx.all.note': 'Switch someone off to hide them from Active buyers. Nothing is deleted.',
    'bx.close': 'Close',
    'bx.switch.label': 'Active buyer',
    'bx.switch.auto_on': 'On from their recent activity.',
    'bx.switch.auto_off': 'Turn on to add them to your list.',
    'bx.switch.manual_on': 'You turned this on.',
    'bx.switch.manual_off': 'You turned this off.',
    'bx.switch.err': 'Couldn’t save. Try again.',
    'bx.loading': 'Loading…'
  };
  var BX_CAP_PHONE = 5, BX_CAP_DESK = 6;
  var BX_CLOCK = '<svg class="td-ic" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 4.4V8l2.4 1.6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var bxState = { manual: {} };
  function bxT(key, vars) {
    var s = BX_T[key];
    if (s == null) return '';
    if (vars) Object.keys(vars).forEach(function (k) { s = s.split('{' + k + '}').join(String(vars[k] == null ? '' : vars[k])); });
    return s;
  }
  function bxWord(w, now) {
    if (!w) return '';
    if (w.key === 'showing' || w.key === 'meeting') return bxT('t.buyers.st.' + w.key, { time: tdClock(w.time) });
    if (w.key === 'notouch') return bxT('t.buyers.st.notouch', { n: w.n });
    if (w.key === 'added') return bxT('t.buyers.st.added', { n: w.n });
    if (w.key === 'preapproved_area') return bxT('t.buyers.st.preapproved_area', { area: w.area });
    if (w.key === 'lastcontact') return w.n === 0 ? bxT('t.buyers.st.lastcontact.today') : (w.n === 1 ? bxT('t.buyers.st.lastcontact.one') : bxT('t.buyers.st.lastcontact.other', { n: w.n }));
    return bxT('t.buyers.st.' + w.key);
  }
  function bxWordHtml(r, now) {
    var amber = r.tone === 'amber';
    return '<span class="bx-word' + (amber ? ' bx-amber' : '') + (r.word && (r.word.key === 'showing' || r.word.key === 'meeting') ? ' bx-ink' : '') + '">' + (amber ? BX_CLOCK : '') + tdEsc(bxWord(r.word, now)) + '</span>';
  }
  // Number card, between Birthdays & anniversaries and Active listings (PLAN 2.3 order).
  function bxKpiHtml(d) {
    var b = d && d.buyers;
    if (!b || !b.ok) return '';
    return tdKpi(bxT('t.card.buyers.title'), String(b.count || 0), tdEsc(b.addedThisMonth ? bxT('t.card.buyers.sub.other', { n: b.addedThisMonth }) : bxT('t.card.buyers.sub.zero')), '');
  }
  function bxPanelHtml(d, o) {
    var b = (d && d.buyers) || {}, now = (o && o.now) || Date.now(), body;
    if (!b.ok) body = '<p class="td-err">' + tdEsc(bxT('t.buyers.error')) + ' ' + tdLink(tdT('t.retry'), 'retry') + '</p>';
    else if (!(b.rows || []).length) body = tdEmpty(bxT('t.buyers.empty.title'), bxT('bx.empty.sub'));
    else {
      var cap = o && o.phone ? BX_CAP_PHONE : BX_CAP_DESK, rows = b.rows.slice(0, cap);
      body = '<ul class="bx-rows">' + rows.map(function (r) {
        return '<li><button type="button" class="bx-row" data-td-act="bx-open:' + tdEsc(r.email) + '"><span class="bx-name">' + tdEsc(r.name) + '</span>' + bxWordHtml(r, now) + '</button></li>';
      }).join('') + '</ul>';
      if (b.rows.length > rows.length) body += '<button type="button" class="td-more" data-td-act="bx-all">' + tdEsc(bxT('t.buyers.more', { n: b.rows.length - rows.length })) + '</button>';
    }
    return tdCard('bx-card', bxT('t.buyers.title'), b.ok ? tdLink(bxT('t.buyers.link'), 'bx-all') : '', body);
  }
  function bxNeedText(r) {
    return { title: r.n === 1 ? bxT('bx.needs.title.one') : bxT('bx.needs.title.other', { n: r.n }), sub: r.name ? bxT('bx.needs.sub', { name: r.name, n: r.days }) : '', btn: bxT('bx.needs.btn'), act: 'bx-all' };
  }
  function bxSchedSub(e) {
    if (!e || !e.address) return '';
    return '<span>' + tdEsc(e.listingId ? bxT('t.sched.row_sub', { address: e.address, listingId: e.listingId }) : e.address) + '</span>';
  }
  function bxSwitchHtml(email, name, on, note) {
    return '<button type="button" class="bx-switch" role="switch" aria-checked="' + (on ? 'true' : 'false') + '" aria-label="' + tdEsc(bxT('bx.switch.label') + ' · ' + (name || email)) + '" data-bx-switch="' + tdEsc(email) + '" data-bx-name="' + tdEsc(name || '') + '"><span class="bx-knob" aria-hidden="true"></span></button>';
  }
  // The full list ("All"): every active buyer with a switch. Off hides them (filing), it never deletes.
  function bxAllHtml(d) {
    var b = (d && d.buyers) || {}, now = Date.now();
    var rows = (b.rows || []).map(function (r) {
      var on = bxState.manual[r.email] == null ? true : bxState.manual[r.email];
      return '<li class="bx-all-row' + (on ? '' : ' bx-off') + '"><button type="button" class="bx-row bx-row-all" data-td-act="bx-open:' + tdEsc(r.email) + '"><span class="bx-name">' + tdEsc(r.name) + '</span>' + bxWordHtml(r, now) + '</button>' + bxSwitchHtml(r.email, r.name, on) + '</li>';
    }).join('');
    return '<div class="bx-sheet-in" role="dialog" aria-modal="true" aria-labelledby="bx-sheet-h"><div class="bx-sheet-top"><h2 id="bx-sheet-h">' + tdEsc(bxT('t.buyers.title')) + ' · ' + (b.count || 0) + '</h2><button type="button" class="bx-close" data-bx-close="1">' + tdEsc(bxT('bx.close')) + '</button></div>' +
      '<p class="bx-note">' + tdEsc(bxT('bx.all.note')) + '</p>' + (rows ? '<ul class="bx-all">' + rows + '</ul>' : tdEmpty(bxT('t.buyers.empty.title'), bxT('bx.empty.sub'))) + '</div>';
  }
  function bxOpenAll() {
    var el = document.getElementById('bx-sheet');
    if (!el) { el = document.createElement('div'); el.id = 'bx-sheet'; el.className = 'bx-sheet'; document.body.appendChild(el); }
    el.innerHTML = bxAllHtml(tdState.data || {});
    el.style.display = 'flex';
    var c = el.querySelector('.bx-close'); if (c) c.focus();
  }
  function bxCloseAll() { var el = document.getElementById('bx-sheet'); if (el) el.style.display = 'none'; if (bxState.dirty && tdIsActive()) { bxState.dirty = false; tdLoad(true); } }
  function bxOpenPerson(email) {
    fetch('/api/admin/inquiries-by-email?email=' + encodeURIComponent(email)).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      var it = j && j.inquiries && j.inquiries[0];
      if (it && typeof openInquiryDetail === 'function') openInquiryDetail(it); else activatePanel('inbox');
    }).catch(function () { activatePanel('inbox'); });
  }
  function bxAct(a) {
    if (a === 'bx-all') { bxOpenAll(); return; }
    if (a.indexOf('bx-open:') === 0) { bxOpenPerson(a.slice(8)); return; }
  }
  // The switch inside the inquiry detail sheet: a placeholder now, filled once the state is read.
  function bxToggleHtml(it) {
    var email = it && it.email ? String(it.email).trim().toLowerCase() : '';
    if (!email || email.indexOf('@') === -1) return '';
    setTimeout(function () { bxLoadToggle(email, it.name || ''); }, 0);
    return '<div class="bx-toggle" data-bx-toggle="' + tdEsc(email) + '"><div class="bx-toggle-t"><b>' + tdEsc(bxT('bx.switch.label')) + '</b><span class="bx-toggle-s">' + tdEsc(bxT('bx.loading')) + '</span></div>' + bxSwitchHtml(email, it.name || '', false) + '</div>';
  }
  function bxToggleNote(manual, auto) {
    if (manual === true) return bxT('bx.switch.manual_on');
    if (manual === false) return bxT('bx.switch.manual_off');
    return auto ? bxT('bx.switch.auto_on') : bxT('bx.switch.auto_off');
  }
  function bxPaintToggle(email, manual, auto) {
    var box = document.querySelector('[data-bx-toggle="' + email + '"]');
    if (!box) return;
    var on = manual == null ? !!auto : manual;
    var sw = box.querySelector('.bx-switch'), s = box.querySelector('.bx-toggle-s');
    if (sw) { sw.setAttribute('aria-checked', on ? 'true' : 'false'); sw.setAttribute('data-bx-auto', auto ? '1' : '0'); }
    if (s) s.textContent = bxToggleNote(manual, auto);
  }
  function bxLoadToggle(email) {
    fetch('/api/admin/active-buyers?email=' + encodeURIComponent(email)).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (j && j.ok) bxPaintToggle(email, j.manual, j.auto);
    }).catch(function () {});
  }
  function bxFlip(sw) {
    var email = sw.getAttribute('data-bx-switch'), name = sw.getAttribute('data-bx-name') || '';
    var next = sw.getAttribute('aria-checked') !== 'true';
    sw.setAttribute('aria-checked', next ? 'true' : 'false');
    sw.disabled = true;
    fetch('/api/admin/active-buyers', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: email, on: next, name: name }) })
      .then(function (r) { if (!r.ok) throw new Error('save'); return r.json(); })
      .then(function () {
        bxState.manual[email] = next; bxState.dirty = true; tdState.loadedAt = 0;
        var li = sw.closest ? sw.closest('.bx-all-row') : null; if (li) li.classList.toggle('bx-off', !next);
        bxPaintToggle(email, next, sw.getAttribute('data-bx-auto') === '1');
      })
      .catch(function () {
        sw.setAttribute('aria-checked', next ? 'false' : 'true');
        var box = sw.closest ? sw.closest('[data-bx-toggle]') : null, s = box && box.querySelector('.bx-toggle-s');
        if (s) s.textContent = bxT('bx.switch.err'); else alert(bxT('bx.switch.err'));
      })
      .then(function () { sw.disabled = false; });
  }
  (function bxInit() {
    document.addEventListener('click', function (e) {
      var t = e.target;
      var sw = t && t.closest ? t.closest('[data-bx-switch]') : null;
      if (sw) { e.preventDefault(); bxFlip(sw); return; }
      var close = t && t.closest ? t.closest('[data-bx-close]') : null;
      if (close || (t && t.id === 'bx-sheet')) { bxCloseAll(); return; }
      var act = t && t.closest ? t.closest('#bx-sheet [data-td-act]') : null;
      if (act) { bxCloseAll(); bxAct(act.getAttribute('data-td-act')); }
    });
    document.addEventListener('keydown', function (e) { var el = document.getElementById('bx-sheet'); if (e.key === 'Escape' && el && el.style.display === 'flex') bxCloseAll(); });
  })();
`;
'''

TODAY_START = "  const bxP = todaySafe(() => bxLoad(env, { z, now }), ms);\n"
TODAY_MERGE = """  const bx = await bxP;
  body.buyers = bx.ok ? bx.panel : { ok: false, error: bx.error || "error" };
  if (bx.ok && body.schedule && body.schedule.ok && bx.showingsToday.length) body.schedule.events = body.schedule.events.concat(bx.showingsToday).sort((a, b) => a.start - b.start);
  if (bx.ok && bx.needsRow) body.needs.rows = todayRankNeeds(body.needs.rows.concat([bx.needsRow]));
"""
ADMIN_JS = "${BX_ADMIN_JS}\n"
NEEDS_TEXT = "    if (k === 'buyers') return bxNeedText(r);\n"
KPI = "    var bxk = bxKpiHtml(d); if (bxk) out.push(bxk);\n"
ACT = "    if (a && a.indexOf('bx-') === 0) { bxAct(a); return; }\n"
DETAIL = "    html += bxToggleHtml(it);\n"
ROUTES = '    if (url.pathname === "/api/admin/active-buyers" && (request.method === "GET" || request.method === "POST")) return handleAdminActiveBuyers(request, env);\n'

CSS = """  .bx-all { list-style:none; margin:0; padding:0; }
  .bx-rows li, .bx-all li { border-top:1px solid #ebebed; }
  .bx-rows li:first-child { border-top:none; }
  .bx-row { display:flex; justify-content:space-between; align-items:center; gap:12px; width:100%; min-height:48px; padding:8px 0; border:none; background:none; font-family:inherit; text-align:left; cursor:pointer; color:#1d1d1f; }
  .bx-row:active { background:#f5f5f7; }
  .bx-name { font-size:15px; font-weight:600; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; flex:1 1 auto; }
  .bx-word { font-size:14px; font-weight:500; color:#6e6e73; text-align:right; flex:0 1 auto; max-width:62%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .bx-word.bx-ink { color:#1d1d1f; font-weight:600; }
  .bx-word.bx-amber { color:#8a6100; font-weight:600; }
  .bx-switch { position:relative; flex:0 0 auto; width:52px; height:32px; margin:6px 0; border:none; border-radius:980px; background:#d2d2d7; cursor:pointer; padding:0; }
  .bx-switch::after { content:""; position:absolute; left:-6px; right:-6px; top:-6px; bottom:-6px; }
  .bx-switch .bx-knob { position:absolute; top:3px; left:3px; width:26px; height:26px; border-radius:50%; background:#ffffff; box-shadow:0 1px 3px rgba(0,0,0,0.2); transition:left 0.15s ease; }
  .bx-switch[aria-checked="true"] { background:#1d1d1f; }
  .bx-switch[aria-checked="true"] .bx-knob { left:23px; }
  .bx-switch:disabled { opacity:0.6; }
  .bx-toggle { display:flex; align-items:center; justify-content:space-between; gap:14px; border:1px solid #ebebed; border-radius:12px; padding:10px 14px; margin-bottom:16px; }
  .bx-toggle-t { display:flex; flex-direction:column; min-width:0; }
  .bx-toggle-t b { font-size:14px; font-weight:600; }
  .bx-toggle-s { font-size:12.5px; color:#6e6e73; }
  .bx-sheet { display:none; position:fixed; inset:0; z-index:900; background:rgba(0,0,0,0.35); align-items:flex-start; justify-content:center; padding:40px 16px; overflow-y:auto; }
  .bx-sheet-in { background:#ffffff; border-radius:16px; width:100%; max-width:560px; padding:18px 20px 20px; }
  .bx-sheet-top { display:flex; align-items:center; justify-content:space-between; gap:10px; }
  .bx-sheet-top h2 { font-size:19px; font-weight:600; margin:0; color:#1d1d1f; }
  .bx-close { min-height:44px; border:1px solid #d2d2d7; border-radius:980px; background:#ffffff; color:#1d1d1f; font-family:inherit; font-size:14px; font-weight:500; padding:0 18px; cursor:pointer; }
  .bx-note { font-size:13px; color:#6e6e73; margin:6px 0 10px 0; }
  .bx-all-row { display:flex; align-items:center; gap:12px; }
  .bx-all-row .bx-row { flex:1 1 auto; min-width:0; }
  .bx-all-row.bx-off .bx-name, .bx-all-row.bx-off .bx-word { color:#aeaeb2; }
  @media (max-width: 860px) {
    .bx-sheet { padding:0; background:#ffffff; }
    .bx-sheet-in { border-radius:0; max-width:none; min-height:100%; padding:calc(12px + env(safe-area-inset-top)) 14px calc(24px + env(safe-area-inset-bottom)); }
    .bx-word { max-width:58%; }
  }
"""

# (name, kind, style, anchor key, content). Each anchor must occur exactly once.
BLOCKS = [
    ("server", "below", "js", "// ADMIN-REDESIGN-B:END server\n", SERVER),
    ("today-start", "above", "js", "  const [inq, haipa, video, schedule, listings, blog, mu, ads, touch] = await Promise.all([\n", TODAY_START),
    ("today-merge", "above", "js", "  await appStateSet(env, TODAY_CACHE_KEY, JSON.stringify(body), { expirationTtl: TODAY_CACHE_TTL_S });\n", TODAY_MERGE),
    ("admin-js", "below", "js", "// ADMIN-REDESIGN-B:END admin-js\n", ADMIN_JS),
    ("needs-text", "below", "js", "    if (k === 'nrg') return {", NEEDS_TEXT),
    ("kpi", "below", "js", "    if (t.ok) out.push(tdKpi(tdT('t.card.occ.title')", KPI),
    ("act", "below", "js", "  function tdAct(a) {\n", ACT),
    ("detail", "above", "js", "    if (details && details.address) {\n", DETAIL),
    ("css", "above", "css", "  @media (max-width: 370px) {\n    .m-tab { font-size:10px; }\n", CSS),
    ("routes", "below", "js", "    // ADMIN-REDESIGN-B:END routes\n", ROUTES),
]

# Inline swaps inside B's page script: (name, original, replacement). Markers are /* */ comments in the expression.
INLINE = [
    ("layout",
     """'<div class="td-grid2">' + tdListingsHtml(d) + tdSourcesHtml(d) + '</div>' +""",
     """'<div class="td-grid2">' + bxPanelHtml(d, o) + tdListingsHtml(d) + '</div>' + '<div class="td-grid2">' + tdSourcesHtml(d) + tdMktHtml(d) + '</div>' +"""),
    ("layout-tail",
     """'<div class="td-grid2">' + tdMktHtml(d) + tdTouchHtml(d) + '</div>' +""",
     """'<div class="td-grid2">' + tdTouchHtml(d) + '</div>' +"""),
    ("touch-past-sub",
     """'t.touch.past_sub': 'Needs Follow Up Boss last-contact dates',""",
     """'t.touch.past_sub': 'Not tracked here yet',"""),
    ("sched-sub",
     """'<li><time>' + tdEsc(tdClock(e.start)) + '</time><div class="td-t"><b>' + tdEsc(title) + '</b></div></li>';""",
     """'<li><time>' + tdEsc(tdClock(e.start)) + '</time><div class="td-t"><b>' + tdEsc(title) + '</b>' + bxSchedSub(e) + '</div></li>';"""),
]

REQUIRES = ["// ADMIN-REDESIGN-B:BEGIN server\n", "// ADMIN-REDESIGN-B:BEGIN admin-js\n", "// ADMIN-REDESIGN-K:BEGIN admin-js\n"]


def client_side_text():
    js = SERVER[SERVER.index("const BX_ADMIN_JS = `") + len("const BX_ADMIN_JS = `"):SERVER.rindex("`;")]
    out = {"admin js": js, "needs-text": NEEDS_TEXT, "kpi": KPI, "act": ACT, "detail": DETAIL, "css": CSS}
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
        assert r in s, f"refusing: {r.strip()!r} is not in this file (apply phase K and phase B first)"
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
