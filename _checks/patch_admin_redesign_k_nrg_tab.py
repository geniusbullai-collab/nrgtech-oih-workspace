#!/usr/bin/env python3
"""OIH admin redesign, phase K (2026-11-29): an "NRG Agent" tab in the OIH admin.

Roozbeh, 2026-11-29: "make a new tab in OIH admin for NRG Agent, where inquiries from NRG Agent appear there."
He made a CMA in NRG Agent and expected it at the top of the admin; NRG Agent documents attach by address, so he
found it only inside an old inquiry. Plan: OIH/Admin-Redesign/PLAN.md section 4.2. Bridge shape (chat 3, not live
yet): OIH/Admin-Redesign/briefs/2026-11-29-phase-k-nrg-bridge-shape.md.

Needs B5 (_checks/patch_b5_nrg_docs.py) and B5b (_checks/patch_b5b_owner_docs.py), both live; refuses without them.
Applies on root worker.js and on top of the hygiene + phase A build (release order). Never root worker.js by
accident: the path argument is required.

Usage:
  python3 _checks/patch_admin_redesign_k_nrg_tab.py <path/to/worker.js>            apply (idempotent)
  python3 _checks/patch_admin_redesign_k_nrg_tab.py <path/to/worker.js> --remove   take it back out (original bytes)
  python3 _checks/patch_admin_redesign_k_nrg_tab.py <path/to/worker.js> --check    exit 0 applied, 1 absent, 2 partial

Blocks sit between "ADMIN-REDESIGN-K:BEGIN <name>" / "...:END <name>" markers (// in JS, <!-- --> in HTML, /* */ in
CSS). Every block is an insert, so --remove gives back the original bytes. Anchors must each be on exactly one line.

Hunks:
  server    below the B5b server block: nrgkDocRow (B5's nrgDocRow + version + parentId), nrgkUpstream (one list call
            to NRG Agent, cached 60 s in memory with the in-flight promise, so the list and the badge share one
            call; a 429 is cached for its retry-after, max 600 s; never KV), nrgkLoadPage (probe ?all=1: 200 = live,
            paged by the before cursor; 400 = not live -> B5b owner path, Narges's unattached documents, one page;
            401 = admin-only error, cached, never retried in a loop), nrgkMatchDocuments (read-only D1: clientEmail
            first -> inquiry, then subscriber contact; then the CMA address -> inquiry, by propertyAddressKey after
            B5's nrgDocsUpstreamAddress comma join), handlers for the three routes below. Last-viewed time per admin
            in D1 app_state "nrg_agent_tab:seen:<email>".
  admin-js  ${NRGK_ADMIN_JS} injected into ADMIN_DASHBOARD_JS below B5's card JS: cards, CMA version groups,
            Load more, badge, mark-seen, links that open the matched inquiry or contact.
  activate  activatePanel('nrgAgent') loads the tab and marks it seen on every open.
  nav       sidebar item "NRG Agent" with a count badge, directly below Inbox (also the phone drawer, which is the
            sidebar).
  chip      phone only: an "NRG Agent documents" chip in the Inbox filter strip, with the same count.
  panel     the panel itself (quiet not-live line, list, Load more).
  css       styles, OIH kit (white cards, #1D1D1F, #6E6E73, #F5F5F7, 980 px pills), 44 px targets on phone.
  routes    GET /api/admin/nrg-agent/documents[?before=<id>], GET /api/admin/nrg-agent/badge,
            POST /api/admin/nrg-agent/seen. Files open through B5's /api/admin/nrg-agent-documents/file.
Smoke: _checks/smoke_phase_k.cjs (wired from smoke.cjs; SKIPs when K is absent).
Wording: OIH/Admin-Redesign/copy/2026-11-29-microcopy.md, section "Phase K" (k.* keys), swapped in 2026-11-29.
"""
import sys

TAG = "ADMIN-REDESIGN-K"

SERVER = r'''// --- NRG Agent tab (OIH admin redesign phase K, 2026-11-29) ---------------------------------------
// Every document made in NRG Agent, newest first, on its own admin tab. NRG Agent's "all documents" bridge mode
// (?all=1, paged by an id cursor) is chat 3's (nrg-ai/src/b0_docs.js) and answers 400 "Give email or address" until it
// ships; then this tab shows what the B5b owner path returns (Narges's unattached documents) with one quiet line,
// and switches to ?all=1 by itself within a minute of NRG Agent answering 200. Their limit is 60 list calls per 10 min
// per key: each distinct call is cached 60 s in memory (the in-flight promise too), so the list and the badge share
// one upstream call. Matching to an OIH inquiry or contact is read-only D1. Last-viewed time lives in D1 app_state.
const NRGK_CACHE_MS = 60 * 1000;
const NRGK_PAGE_LIMIT = 50;
const NRGK_FIRST_VISIT_WINDOW_MS = 7 * 24 * 3600 * 1000;
const NRGK_SEEN_KEY_PREFIX = "nrg_agent_tab:seen:";
const NRGK_ID_RE = /^[A-Za-z0-9_-]{1,100}$/;
const nrgkCache = new Map();

function nrgkDocRow(d) {
  const row = nrgDocRow(d);
  if (!row) return null;
  const v = parseInt(d.version, 10);
  row.version = Number.isFinite(v) && v > 0 ? v : null;
  const rawParent = d.parent_id != null ? d.parent_id : d.parentId;
  const p = rawParent == null ? "" : String(rawParent);
  row.parentId = p && p !== row.id && NRGK_ID_RE.test(p) ? p : null;
  return row;
}

// One NRG Agent list call: { ok, status, documents, nextBefore } or { ok:false, status, reason, error }.
async function nrgkUpstream(env, params, { timeoutMs = 5000 } = {}) {
  if (!env.NRG_AGENT_LEAD_KEY) return { ok: false, status: 0, reason: "not_configured" };
  const qs = new URLSearchParams(params);
  qs.set("limit", String(NRGK_PAGE_LIMIT));
  const key = qs.toString();
  const hit = nrgkCache.get(key);
  if (hit && Date.now() < hit.until) return hit.promise;
  const entry = { until: Date.now() + NRGK_CACHE_MS, promise: null };
  entry.promise = (async () => {
    let timer = null;
    try {
      const res = await Promise.race([
        fetch(`${NRG_AGENT_APP_ORIGIN}/api/leads/documents?${key}`, {
          headers: { Authorization: "Bearer " + env.NRG_AGENT_LEAD_KEY, accept: "application/json" },
          ...(typeof AbortSignal !== "undefined" && AbortSignal.timeout ? { signal: AbortSignal.timeout(timeoutMs) } : {}),
        }),
        new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("timeout")), timeoutMs); }),
      ]);
      if (res.status === 429) entry.until = Date.now() + Math.min(600, Math.max(60, parseInt(res.headers.get("retry-after"), 10) || 600)) * 1000;
      if (!res.ok) {
        let error = "";
        if (res.status === 400) { try { const j = await res.json(); error = String((j && j.error) || "").slice(0, 120); } catch (err) { error = ""; } }
        return { ok: false, status: res.status, reason: "http_" + res.status, error };
      }
      const data = await res.json();
      if (!data || data.ok === false || !Array.isArray(data.documents)) return { ok: false, status: res.status, reason: "bad_response" };
      const nb = data.next_before == null ? "" : String(data.next_before);
      return { ok: true, status: res.status, documents: data.documents.map(nrgkDocRow).filter(Boolean), nextBefore: NRGK_ID_RE.test(nb) ? nb : null };
    } catch (err) {
      return { ok: false, status: 0, reason: String((err && err.message) || err).slice(0, 80) };
    } finally {
      if (timer) clearTimeout(timer);
    }
  })();
  nrgkCache.set(key, entry);
  if (nrgkCache.size > 100) nrgkCache.delete(nrgkCache.keys().next().value);
  return entry.promise;
}

function nrgkReason(r) {
  if (!r || r.reason === "not_configured") return "not_configured";
  if (r.status === 401 || r.status === 403) return "unauthorized";
  if (r.status === 429) return "busy";
  return "unavailable";
}
function nrgkIdNum(d) { const n = Number(d && d.id); return Number.isFinite(n) ? n : 0; }
function nrgkSortNewest(docs) {
  return docs.slice().sort((a, b) => ((b.createdAt || 0) - (a.createdAt || 0)) || (nrgkIdNum(b) - nrgkIdNum(a)));
}

// One page for the tab: { mode: "all" | "owner" | "error", reason, documents, nextBefore }.
async function nrgkLoadPage(env, before, opts) {
  const all = await nrgkUpstream(env, before ? { all: "1", before } : { all: "1" }, opts);
  if (all.ok) return { mode: "all", reason: null, documents: nrgkSortNewest(all.documents), nextBefore: all.nextBefore };
  if (all.status === 400) {
    // Not live yet: NRG Agent ignores all=1 and asks for an email or address. The owner path has one page only.
    if (before) return { mode: "owner", reason: null, documents: [], nextBefore: null };
    const own = await nrgkUpstream(env, { email: NRG_AGENT_OWNER_EMAIL }, opts);
    if (own.ok) return { mode: "owner", reason: null, documents: nrgkSortNewest(own.documents), nextBefore: null };
    return { mode: "error", reason: nrgkReason(own), documents: [], nextBefore: null };
  }
  return { mode: "error", reason: nrgkReason(all), documents: [], nextBefore: null };
}

// K's own address key: building key + unit. The shared propertyAddressKey reads a unit from the street part only, so
// "88 Riverside Dr, Unit 1203, Ottawa" and "..., Unit 504, ..." shared one key and linked the wrong condo (QA 2026-11-29;
// NRG Agent writes units as their own segment, e.g. "...Boulevard North, Unit 1207, Orleans"). Here a unit is read from
// the Ottawa dash form ("1203-88 Riverside Dr"), from the street part ("#1203", "Unit 1203", "PH3") or from a segment of
// its own ("Unit 1203", "Apt 4B", "Suite 200", "#1203", "PH 3"), and all three spellings give the same key. An address
// that names a unit this cannot read, or two different units, gets no key: no address link (in doubt, no link).
const NRGK_UNIT_WORD_RE = /\b(unit|apt|apartment|suite|ph|penthouse)\b|#/i;
const NRGK_UNIT_SEG_RE = /^\s*(?:(?:unit|apt|apartment|suite)\.?\s*#?|#)\s*((?:ph\s*)?[a-z]?\d+[a-z]?)\s*$|^\s*(?:ph|penthouse)\s*(\d+[a-z]?)\s*$/i;
function nrgkUnitNorm(u, ph) { return (ph ? "ph" : "") + String(u || "").toLowerCase().replace(/[^a-z0-9]/g, ""); }
function nrgkIsUnitSegment(seg) { return NRGK_UNIT_SEG_RE.test(String(seg || "")); }
function nrgkAddressKey(address) {
  const a = nrgDocsUpstreamAddress(address);
  if (!a) return null;
  const segs = a.split(",");
  let street = segs[0].trim();
  const units = [];
  const dash = street.match(/^((?:ph\s*)?[a-z]?\d+[a-z]?)\s*-\s*(\d+[a-z]?\s+.+)$/i);
  if (dash) { units.push(nrgkUnitNorm(dash[1])); street = dash[2]; }
  const ph = street.match(/\s(?:ph|penthouse)\s*(\d+[a-z]?)\s*$/i);
  if (ph) { units.push(nrgkUnitNorm(ph[1], true)); street = street.slice(0, ph.index); }
  if (NRGK_UNIT_WORD_RE.test(street)) {
    const u = extractUnitNumber(street);
    if (!u) return null;
    units.push(nrgkUnitNorm(u));
  }
  for (const seg of segs.slice(1)) {
    const m = String(seg).match(NRGK_UNIT_SEG_RE);
    if (m) { units.push(m[1] ? nrgkUnitNorm(m[1]) : nrgkUnitNorm(m[2], true)); continue; }
    if (/\b(unit|apt|apartment|suite|penthouse)\b|#/i.test(seg)) return null; // names a unit we cannot read
  }
  const distinct = [...new Set(units)];
  if (distinct.length > 1) return null;
  const bk = buildingKeyFromAddress(street);
  if (!bk) return null;
  return distinct.length ? bk + "#" + distinct[0] : bk;
}
// The street name's first word (3+ letters), used only to narrow the D1 read; the match itself is the full key.
function nrgkStreetToken(address) {
  const street = stripUnitFromStreetPart(nrgDocsUpstreamAddress(address).split(",")[0] || "").toLowerCase();
  const words = street.split(/[^a-z0-9]+/).filter(Boolean);
  if (words.length && /^\d/.test(words[0])) words.shift();
  return words.find((w) => w.length >= 3 && /[a-z]/.test(w)) || null;
}
// The street key alone ignores the town, and the same number + street exists in several towns (QA 2026-11-29: "1150 Main
// Street, Ottawa" vs "..., Manotick", "200 Main Street, Kemptville" vs "..., Ottawa"). So an address match also needs
// the places to agree when BOTH addresses name one; when only one side does, the street key decides, as before.
// - Postal codes on both sides: the FSA (first 3 characters) must match, and that wins over the town names. A rural
//   FSA (digit 0 in 2nd place, e.g. K0A) spans many villages, so there the full codes must match when both are full,
//   and otherwise the towns must not disagree either.
// - Towns: "Ottawa" and the urban communities Canada Post also files as Ottawa (Kanata, Orleans, Nepean, Barrhaven...)
//   agree with each other. Villages with their own postal community (Manotick, Richmond, Carp...) and towns outside
//   the city only agree with themselves. A side naming one of those is that town, even if "Ottawa" is in it too.
// - Anything else (an unknown town) must share a place name with the other side. In doubt, no link.
const NRGK_OTTAWA_URBAN = ["ottawa", "city of ottawa", "kanata", "nepean", "orleans", "barrhaven", "gloucester", "stittsville", "vanier", "rockcliffe", "rockcliffe park", "riverside south", "findlay creek", "blackburn hamlet", "bells corners", "westboro", "glebe", "the glebe", "centretown", "alta vista", "hunt club", "beacon hill", "manor park", "sandy hill", "lowertown", "old ottawa south", "old ottawa east", "overbrook", "carlington", "hintonburg", "leitrim", "south keys", "half moon bay", "emerald woods"];
const NRGK_OWN_TOWNS = ["manotick", "richmond", "carp", "greely", "metcalfe", "osgoode", "north gower", "kars", "navan", "vars", "sarsfield", "cumberland", "constance bay", "dunrobin", "fitzroy harbour", "kinburn", "munster", "edwards", "ashton", "burritts rapids", "kemptville", "north grenville", "embrun", "russell", "rockland", "clarence rockland", "casselman", "limoges", "arnprior", "almonte", "mississippi mills", "carleton place", "smiths falls", "perth", "merrickville", "winchester", "chesterville", "gatineau", "hull", "aylmer", "chelsea", "cantley", "val des monts", "wakefield", "hawkesbury", "cornwall", "brockville", "kingston", "toronto", "montreal"];
const NRGK_PLACE_GENERIC = ["on", "ont", "ontario", "qc", "quebec", "canada", "eastern ontario", "ottawa carleton", "regional municipality of ottawa carleton"];
function nrgkNormPlace(t) {
  return String(t || "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
// { postal: "K2M0B1" | null, fsa: "K2M" | null, towns: [...normalised place names after the street part] }
function nrgkPlaceInfo(address) {
  const segs = nrgDocsUpstreamAddress(address).split(",").slice(1); // the postal code is never in the street part
  const pm = segs.join(" ").toUpperCase().match(/\b([A-Z]\d[A-Z])\s?(\d[A-Z]\d)?\b/);
  const towns = [];
  for (const seg of segs) {
    let t = nrgkNormPlace(seg.replace(/\b[A-Z]\d[A-Z]\s?(\d[A-Z]\d)?\b/gi, " "));
    if (NRGK_PLACE_GENERIC.indexOf(t) === -1) t = t.replace(/\s+(on|ont|ontario|qc|quebec|canada)$/, "").trim(); // "Ottawa ON", not "Eastern Ontario"
    if (!t || /^\d+$/.test(t) || NRGK_PLACE_GENERIC.indexOf(t) !== -1 || nrgkIsUnitSegment(seg)) continue;
    towns.push(t);
  }
  return { postal: pm && pm[2] ? pm[1] + pm[2] : null, fsa: pm ? pm[1] : null, towns };
}
// "own:<town>" | "ottawa" | "other" | null (no town named).
function nrgkTownClass(towns) {
  const own = towns.filter((t) => NRGK_OWN_TOWNS.indexOf(t) !== -1);
  if (own.length) return [...new Set(own)].length === 1 ? "own:" + own[0] : "ambiguous";
  if (towns.some((t) => NRGK_OTTAWA_URBAN.indexOf(t) !== -1)) return "ottawa";
  return towns.length ? "other" : null;
}
function nrgkPlacesAgree(addressA, addressB) {
  const a = nrgkPlaceInfo(addressA), b = nrgkPlaceInfo(addressB);
  const ca = nrgkTownClass(a.towns), cb = nrgkTownClass(b.towns);
  const townsAgree = () => {
    if (!ca || !cb) return true;
    if (ca === "ambiguous" || cb === "ambiguous") return false;
    if (ca === "other" || cb === "other") return a.towns.some((t) => b.towns.indexOf(t) !== -1);
    return ca === cb;
  };
  if (a.fsa && b.fsa) {
    if (a.fsa !== b.fsa) return false;
    if (a.fsa.charAt(1) !== "0") return true;
    if (a.postal && b.postal) return a.postal === b.postal;
    return townsAgree();
  }
  return townsAgree();
}
function nrgkInquiryRank(row) {
  return (String(row.folder || "inbox") === "test" ? 2 : 0) + (row.status === "archived" ? 1 : 0);
}
function nrgkPickInquiry(rows) {
  return rows.slice().sort((a, b) => (nrgkInquiryRank(a) - nrgkInquiryRank(b)) || (new Date(b.created_at) - new Date(a.created_at)))[0] || null;
}
function nrgkInquiryAddress(row) {
  try { const d = JSON.parse(row.details_json || "{}") || {}; return d.address ? String(d.address) : ""; } catch (err) { return ""; }
}
function nrgkInquiryMatch(row, by) {
  return { type: "inquiry", by, id: row.id, name: row.name || null, email: row.email || null, address: nrgkInquiryAddress(row) || null, category: row.category || null, status: row.status || null, folder: row.folder || null };
}

// Sets d.match on each document (in place) and answers the matched rows for the page: { inquiries: {id: row}, contacts: {email: c} }.
// Reads only: inquiries by email, subscribers by email, inquiries whose details mention the CMA's street.
async function nrgkMatchDocuments(env, docs) {
  const out = { inquiries: {}, contacts: {} };
  docs.forEach((d) => { d.match = null; });
  if (!env.OIH_DB || !docs.length) return out;
  const emailOf = (d) => String(d.clientEmail || "").trim().toLowerCase();
  const emails = [...new Set(docs.map(emailOf).filter((e) => e.indexOf("@") > 0))].slice(0, 50);
  const tokens = [...new Set(docs.map((d) => (d.address ? nrgkStreetToken(d.address) : null)).filter(Boolean))].slice(0, 25);
  const q = (sql, binds) => env.OIH_DB.prepare(sql).bind(...binds).all().then((r) => (r && r.results) || []).catch(() => []);
  const ph = (n) => new Array(n).fill("?").join(", ");
  const [byEmail, subs, byStreet] = await Promise.all([
    emails.length ? q("SELECT * FROM inquiries WHERE lower(email) IN (" + ph(emails.length) + ") ORDER BY created_at DESC LIMIT 200", emails) : [],
    emails.length ? q("SELECT email, name, phone FROM subscribers WHERE lower(email) IN (" + ph(emails.length) + ") LIMIT 100", emails) : [],
    tokens.length ? q("SELECT * FROM inquiries WHERE details_json IS NOT NULL AND (" + tokens.map(() => "lower(details_json) LIKE ?").join(" OR ") + ") ORDER BY created_at DESC LIMIT 200", tokens.map((t) => "%" + t + "%")) : [],
  ]);
  const streetRows = byStreet.map((row) => ({ row, key: nrgkAddressKey(nrgkInquiryAddress(row)) })).filter((x) => x.key);
  for (const d of docs) {
    const email = emailOf(d);
    let row = email ? nrgkPickInquiry(byEmail.filter((r) => String(r.email || "").trim().toLowerCase() === email)) : null;
    if (row) { d.match = nrgkInquiryMatch(row, "email"); out.inquiries[row.id] = row; continue; }
    const sub = email ? subs.find((s) => String(s.email || "").trim().toLowerCase() === email) : null;
    if (sub) { d.match = { type: "contact", by: "email", email, name: sub.name || d.clientName || null }; out.contacts[email] = { email, name: sub.name || null, phone: sub.phone || null }; continue; }
    const key = d.address ? nrgkAddressKey(d.address) : null;
    row = key ? nrgkPickInquiry(streetRows.filter((x) => x.key === key && nrgkPlacesAgree(d.address, nrgkInquiryAddress(x.row))).map((x) => x.row)) : null;
    if (row) { d.match = nrgkInquiryMatch(row, "address"); out.inquiries[row.id] = row; }
  }
  return out;
}

function nrgkSeenKey(admin) { return NRGK_SEEN_KEY_PREFIX + String((admin && admin.email) || "").trim().toLowerCase(); }
async function nrgkLastViewed(env, admin) {
  const v = Number(await appStateGet(env, nrgkSeenKey(admin)));
  return Number.isFinite(v) && v > 0 ? v : null;
}
// New = created after the last visit; before a first visit, the last 7 days.
function nrgkNewCount(docs, lastViewedAt, now) {
  const since = lastViewedAt || (now - NRGK_FIRST_VISIT_WINDOW_MS);
  return docs.filter((d) => (d.createdAt || 0) > since).length;
}

// GET /api/admin/nrg-agent/documents[?before=<id>]: one page of cards with their matches.
async function handleAdminNrgAgentTab(request, env, opts) {
  const admin = await getAdminSessionUser(request, env);
  if (!admin) return jsonResponse({ error: "unauthorized" }, 401);
  const before = (new URL(request.url).searchParams.get("before") || "").trim();
  if (before && !NRGK_ID_RE.test(before)) return jsonResponse({ error: "bad_request" }, 400);
  const page = await nrgkLoadPage(env, before, opts);
  const documents = page.documents.map((d) => Object.assign({}, d));
  const [matched, lastViewedAt] = await Promise.all([
    nrgkMatchDocuments(env, documents).catch(() => ({ inquiries: {}, contacts: {} })),
    before ? Promise.resolve(null) : nrgkLastViewed(env, admin),
  ]);
  return jsonResponse({
    ok: page.mode !== "error", mode: page.mode, reason: page.reason, documents,
    inquiries: matched.inquiries, contacts: matched.contacts, nextBefore: page.nextBefore,
    lastViewedAt, newCount: before ? null : nrgkNewCount(page.documents, lastViewedAt, Date.now()),
  });
}

// GET /api/admin/nrg-agent/badge: the count beside the tab, from the same cached first page (no extra upstream call).
async function handleAdminNrgAgentBadge(request, env, opts) {
  const admin = await getAdminSessionUser(request, env);
  if (!admin) return jsonResponse({ error: "unauthorized" }, 401);
  const [page, lastViewedAt] = await Promise.all([nrgkLoadPage(env, "", opts), nrgkLastViewed(env, admin)]);
  const count = nrgkNewCount(page.documents, lastViewedAt, Date.now());
  return jsonResponse({ count, more: !!(count && count === page.documents.length && page.nextBefore), mode: page.mode, lastViewedAt });
}

// POST /api/admin/nrg-agent/seen: the tab was opened. One D1 write per open, never KV.
async function handleAdminNrgAgentSeen(request, env) {
  const admin = await getAdminSessionUser(request, env);
  if (!admin) return jsonResponse({ error: "unauthorized" }, 401);
  const now = Date.now();
  const saved = await appStateSet(env, nrgkSeenKey(admin), String(now));
  return jsonResponse({ ok: saved, lastViewedAt: saved ? now : null });
}

// Client side of the tab, injected into ADMIN_DASHBOARD_JS below B5's card JS. It reuses only nrgDocEsc from B5, and
// CATEGORY_LABELS, openInquiryDetail, openSubscriberDetail and activatePanel from the dashboard. Wording: Content's
// OIH/Admin-Redesign/copy/2026-11-29-microcopy.md, "Phase K" (k.* keys). Template-literal rules: no backslashes,
// backticks or dollar-brace in here.
const NRGK_ADMIN_JS = `
  // Kind labels for this tab only (Content 2026-11-29: listing -> "Listing sheet", deal -> "Deal sheet"). B5's shared
  // NRG_DOC_KIND_LABELS on the inquiry/contact Documents card is left as it is.
  var NRGK_KIND_LABELS = { cma: 'CMA', report: 'Report', letter: 'Letter', guide: 'Guide', presentation: 'Presentation', checklist: 'Checklist', proposal: 'Proposal', newsletter: 'Newsletter', listing: 'Listing sheet', deal: 'Deal sheet', other: 'Document' };
  var nrgkState = { docs: [], inquiries: {}, contacts: {}, nextBefore: null, mode: null, reason: null, lastViewedAt: null, loadedAt: 0, loading: false, badgeAt: 0 };
  function nrgkIdNum(d) { var n = Number(d && d.id); return isFinite(n) ? n : 0; }
  // Created date and time in Ottawa, e.g. "Nov 27, 2026, 11:50 p.m.".
  function nrgkWhen(ts) {
    if (!ts) return '';
    var d = new Date(ts);
    if (isNaN(d.getTime())) return '';
    try { return d.toLocaleString('en-CA', { timeZone: 'America/Toronto', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); }
    catch (e) { return d.toLocaleString(); }
  }
  // CMA revisions point to their parent (v1 has none): one group per root, newest version first; groups newest first.
  function nrgkGroup(docs) {
    var byId = {};
    docs.forEach(function (d) { byId[String(d.id)] = d; });
    function rootOf(d) {
      var cur = d, guard = 0;
      while (cur.parentId && guard < 25) {
        var p = byId[String(cur.parentId)];
        if (!p) return String(cur.parentId);
        cur = p; guard++;
      }
      return String(cur.id);
    }
    var groups = {}, order = [];
    docs.forEach(function (d) {
      var k = rootOf(d);
      if (!groups[k]) { groups[k] = []; order.push(k); }
      groups[k].push(d);
    });
    return order.map(function (k) {
      var list = groups[k].slice().sort(function (a, b) { return ((b.createdAt || 0) - (a.createdAt || 0)) || ((b.version || 0) - (a.version || 0)) || (nrgkIdNum(b) - nrgkIdNum(a)); });
      return { key: k, head: list[0], older: list.slice(1) };
    }).sort(function (a, b) { return ((b.head.createdAt || 0) - (a.head.createdAt || 0)) || (nrgkIdNum(b.head) - nrgkIdNum(a.head)); });
  }
  function nrgkShortName(d) {
    var a = String(d.address || '').split(',')[0].trim();
    return a || String(d.title || 'document');
  }
  // "v2 of 251 Tofino Private CMA"; nothing for a document with one version.
  function nrgkVersionLabel(g) {
    var n = g.head.version || (g.older.length ? g.older.length + 1 : 0);
    if (!n || n < 2) return '';
    return 'v' + n + ' of ' + (g.head.kind === 'cma' ? nrgkShortName(g.head) + ' CMA' : String(g.head.title || 'document'));
  }
  function nrgkFileUrl(d, download) {
    return '/api/admin/nrg-agent-documents/file?id=' + encodeURIComponent(d.id) + (download ? '&download=1' : '');
  }
  function nrgkMatchHtml(d) {
    var m = d.match;
    if (!m) return '<p class="nrgk-unlinked">Not linked to a client</p>';
    if (m.type === 'contact') {
      return '<button type="button" class="nrgk-link" data-nrgk-contact="' + nrgDocEsc(m.email) + '"><strong>Contact</strong><span>' + nrgDocEsc(m.name ? m.name + ' (' + m.email + ')' : m.email) + '</span><span class="nrgk-arrow" aria-hidden="true">&rsaquo;</span></button>';
    }
    var parts = [m.address || m.name || m.email || ('#' + m.id), CATEGORY_LABELS[m.category] || m.category];
    if (m.folder === 'test') parts.push('Test folder');
    else if (m.status === 'archived') parts.push('Archived');
    else if (m.status === 'closed') parts.push('Closed');
    return '<button type="button" class="nrgk-link" data-nrgk-inquiry="' + nrgDocEsc(m.id) + '"><strong>Inquiry</strong><span>' + nrgDocEsc(parts.filter(Boolean).join(' · ')) + '</span><span class="nrgk-arrow" aria-hidden="true">&rsaquo;</span></button>';
  }
  function nrgkIsNew(d, seenAt) {
    var since = seenAt || (Date.now() - 7 * 86400000);
    return !!(d.createdAt && d.createdAt > since);
  }
  function nrgkCardHtml(g, seenAt) {
    var d = g.head;
    var meta = ['Created ' + nrgkWhen(d.createdAt), nrgkVersionLabel(g)].filter(function (x) { return x && x !== 'Created '; });
    var html = '<div class="item-card nrgk-card" data-nrgk-id="' + nrgDocEsc(d.id) + '">'
      + '<div class="nrgk-top"><span class="nrgk-kind">' + nrgDocEsc(NRGK_KIND_LABELS[d.kind] || 'Document') + '</span>'
      + (nrgkIsNew(d, seenAt) ? '<span class="nrgk-new">New</span>' : '') + '</div>'
      + '<p class="nrgk-title">' + nrgDocEsc(d.title) + '</p>'
      + (d.address ? '<p class="nrgk-addr">' + nrgDocEsc(d.address) + '</p>' : '')
      + (meta.length ? '<p class="nrgk-meta">' + nrgDocEsc(meta.join(' · ')) + '</p>' : '')
      + nrgkMatchHtml(d)
      + '<div class="item-actions nrgk-actions"><a class="nrgk-primary" href="' + nrgDocEsc(nrgkFileUrl(d, false)) + '" target="_blank" rel="noopener">Open</a>'
      + '<a href="' + nrgDocEsc(nrgkFileUrl(d, true)) + '">Download</a></div>';
    if (g.older.length) {
      html += '<details class="nrgk-older"><summary>' + (g.older.length === 1 ? 'Earlier version (1)' : 'Earlier versions (' + g.older.length + ')') + '</summary>'
        + g.older.map(function (o) {
          var label = (o.version ? 'v' + o.version + ' · ' : '') + nrgkWhen(o.createdAt);
          return '<div class="nrgk-older-row"><span>' + nrgDocEsc(label) + '</span><span class="nrgk-older-links">'
            + '<a href="' + nrgDocEsc(nrgkFileUrl(o, false)) + '" target="_blank" rel="noopener">Open</a>'
            + '<a href="' + nrgDocEsc(nrgkFileUrl(o, true)) + '">Download</a></span></div>';
        }).join('') + '</details>';
    }
    return html + '</div>';
  }
  function nrgkErrorText(reason) {
    if (reason === 'unauthorized') return 'NRG Agent didn’t accept this site’s connection, so nothing loaded. Roozbeh needs to check it.';
    if (reason === 'not_configured') return 'NRG Agent isn’t connected to this site yet.';
    if (reason === 'busy') return 'NRG Agent is busy right now. Try again in a few minutes.';
    return 'NRG Agent didn’t answer just now. Try again in a minute.';
  }
  function nrgkListHtml(state) {
    if (state.mode === 'error' && !state.docs.length) {
      var retry = state.reason === 'busy' || state.reason === 'unavailable';
      return '<div class="nrgk-error"><p>' + nrgkErrorText(state.reason) + '</p>'
        + (retry ? '<button type="button" class="nrgk-more" data-nrgk-retry="1">Try again</button>' : '') + '</div>';
    }
    if (!state.docs.length) return '<div class="empty-state">No NRG Agent documents yet. CMAs, letters and reports you make in NRG Agent will show up here.</div>';
    return nrgkGroup(state.docs).map(function (g) { return nrgkCardHtml(g, state.lastViewedAt); }).join('');
  }
  function nrgkRender() {
    var list = document.getElementById('nrgk-list');
    var note = document.getElementById('nrgk-note');
    var more = document.getElementById('nrgk-more');
    if (!list) return;
    list.innerHTML = nrgkListHtml(nrgkState);
    if (note) note.hidden = nrgkState.mode !== 'owner';
    if (more) { more.hidden = !nrgkState.nextBefore; more.disabled = false; more.textContent = 'Load more'; }
  }
  // "1 new" / "{n} new" / "{n}+ new" (kept as three cases so it never turns into "1 news").
  function nrgkNewLabel(n, plus) {
    if (plus) return n + '+ new';
    return n === 1 ? '1 new' : n + ' new';
  }
  function nrgkSetBadge(n, plus) {
    ['nrgk-nav-badge', 'nrgk-chip-badge'].forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      el.textContent = n > 0 ? (id === 'nrgk-chip-badge' ? nrgkNewLabel(n, plus) : n + (plus ? '+' : '')) : '';
      el.style.display = n > 0 ? 'inline-block' : 'none';
    });
    var chip = document.getElementById('nrgk-inbox-chip');
    if (chip) chip.setAttribute('aria-label', n > 0 ? 'NRG Agent documents, ' + nrgkNewLabel(n, plus) : 'NRG Agent documents');
  }
  function nrgkRefreshBadge() {
    if (document.visibilityState === 'hidden') return null;
    nrgkState.badgeAt = Date.now();
    return fetch('/api/admin/nrg-agent/badge').then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (d && typeof d.count === 'number') nrgkSetBadge(d.count, d.more);
    }).catch(function () {});
  }
  function nrgkMarkSeen() {
    nrgkSetBadge(0, false);
    return fetch('/api/admin/nrg-agent/seen', { method: 'POST' }).catch(function () {});
  }
  function nrgkLoad(more) {
    var list = document.getElementById('nrgk-list');
    var moreBtn = document.getElementById('nrgk-more');
    if (!list || nrgkState.loading) return null;
    if (more && !nrgkState.nextBefore) return null;
    nrgkState.loading = true;
    if (more && moreBtn) { moreBtn.disabled = true; moreBtn.textContent = 'Loading…'; }
    if (!more) list.innerHTML = '<div class="empty-state">Loading…</div>';
    var qs = more ? '?before=' + encodeURIComponent(nrgkState.nextBefore) : '';
    return fetch('/api/admin/nrg-agent/documents' + qs).then(function (r) {
      if (r.status === 401) return { signedOut: true };
      return r.json();
    }).then(function (data) {
      nrgkState.loading = false;
      if (!data || data.signedOut) { list.innerHTML = '<div class="empty-state">You’ve been signed out. Sign in again to see your NRG Agent documents.</div>'; return; }
      if (!more) {
        nrgkState.docs = []; nrgkState.inquiries = {}; nrgkState.contacts = {};
        nrgkState.mode = data.mode; nrgkState.reason = data.reason; nrgkState.lastViewedAt = data.lastViewedAt || null;
      }
      var seen = {};
      nrgkState.docs.forEach(function (d) { seen[String(d.id)] = true; });
      (data.documents || []).forEach(function (d) { if (!seen[String(d.id)]) { seen[String(d.id)] = true; nrgkState.docs.push(d); } });
      Object.keys(data.inquiries || {}).forEach(function (k) { nrgkState.inquiries[k] = data.inquiries[k]; });
      Object.keys(data.contacts || {}).forEach(function (k) { nrgkState.contacts[k] = data.contacts[k]; });
      nrgkState.nextBefore = data.nextBefore || null;
      nrgkState.loadedAt = Date.now();
      nrgkRender();
      if (!more && data.mode !== 'error') nrgkMarkSeen();
    }).catch(function () {
      nrgkState.loading = false;
      if (more && moreBtn) { moreBtn.disabled = false; moreBtn.textContent = 'Couldn’t load more. Tap to try again.'; return; }
      list.innerHTML = '<div class="nrgk-error"><p>Couldn’t load NRG Agent documents.</p><button type="button" class="nrgk-more" data-nrgk-retry="1">Try again</button></div>';
    });
  }
  // Every open: reload when the list is older than a minute (the server cache is 60 s too), and mark the tab seen.
  function nrgkOnOpen() {
    if (!nrgkState.loadedAt || Date.now() - nrgkState.loadedAt > 60000) return nrgkLoad(false);
    return nrgkMarkSeen();
  }
  function nrgkInit() {
    var list = document.getElementById('nrgk-list');
    if (!list) return;
    list.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('[data-nrgk-inquiry],[data-nrgk-contact],[data-nrgk-retry]') : null;
      if (!t) return;
      if (t.hasAttribute('data-nrgk-retry')) { nrgkLoad(false); return; }
      var inq = t.getAttribute('data-nrgk-inquiry');
      if (inq && nrgkState.inquiries[inq]) { openInquiryDetail(nrgkState.inquiries[inq]); return; }
      var em = t.getAttribute('data-nrgk-contact');
      var c = em ? nrgkState.contacts[em] : null;
      if (c) openSubscriberDetail({ name: c.name || '', email: c.email, phone: c.phone || '' });
    });
    var moreBtn = document.getElementById('nrgk-more');
    if (moreBtn) moreBtn.addEventListener('click', function () { nrgkLoad(true); });
    var chip = document.getElementById('nrgk-inbox-chip');
    if (chip) chip.addEventListener('click', function () { activatePanel('nrgAgent'); });
    setTimeout(nrgkRefreshBadge, 2500);
    setInterval(nrgkRefreshBadge, 10 * 60000);
    // A phone that wakes the page after a while gets a fresh count, at most once per 5 minutes.
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible' && Date.now() - (nrgkState.badgeAt || 0) > 5 * 60000) nrgkRefreshBadge();
    });
  }
  nrgkInit();
`;
'''

ADMIN_JS = "${NRGK_ADMIN_JS}\n"

ACTIVATE = "    if (name === 'nrgAgent') nrgkOnOpen();\n"

NAV = """        <button class="admin-nav-item" type="button" data-panel="nrgAgent">NRG Agent<span class="admin-nav-badge" id="nrgk-nav-badge" title="New since you last opened this tab"></span></button>
"""

CHIP = """          <button type="button" class="nrgk-inbox-chip" id="nrgk-inbox-chip" aria-label="NRG Agent documents"><span>NRG Agent documents</span><span class="nrgk-chip-badge" id="nrgk-chip-badge"></span><span class="nrgk-arrow" aria-hidden="true">&rsaquo;</span></button>
"""

PANEL = """      <div class="admin-panel" data-panel-content="nrgAgent">
        <div class="panel-header"><h1 class="panel-title">NRG Agent</h1><p class="panel-sub">Everything you make in NRG Agent, newest first: CMAs, reports, letters and more.</p></div>
        <p class="nrgk-note" id="nrgk-note" hidden>For now this shows documents not saved to a client. Ones saved to a client in NRG Agent will appear here once the connection is updated.</p>
        <div class="card-list" id="nrgk-list"><div class="empty-state">Loading…</div></div>
        <div class="nrgk-more-row"><button type="button" class="nrgk-more" id="nrgk-more" hidden>Load more</button></div>
      </div>

"""

CSS = """  .nrgk-note { background:#f5f5f7; color:#3a3a3c; border-radius:12px; padding:10px 14px; font-size:13px; line-height:1.45; margin:0 0 14px 0; }
  .nrgk-card { display:flex; flex-direction:column; gap:6px; min-width:0; }
  .nrgk-top { display:flex; align-items:center; gap:8px; flex-wrap:wrap; }
  .nrgk-kind { font-size:11px; font-weight:600; letter-spacing:0.04em; text-transform:uppercase; color:#1d1d1f; background:#f5f5f7; border-radius:980px; padding:3px 10px; }
  .nrgk-new { font-size:11px; font-weight:600; color:#ffffff; background:#1d1d1f; border-radius:980px; padding:3px 10px; }
  .nrgk-title { font-size:15px; font-weight:600; color:#1d1d1f; margin:0; overflow-wrap:anywhere; }
  .nrgk-addr { font-size:13.5px; color:#3a3a3c; margin:0; overflow-wrap:anywhere; }
  .nrgk-meta { font-size:12.5px; color:#6e6e73; margin:0; overflow-wrap:anywhere; }
  .nrgk-unlinked { font-size:13px; color:#6e6e73; margin:2px 0 0 0; }
  .nrgk-link { display:flex; align-items:center; gap:8px; width:100%; min-height:44px; margin-top:2px; background:#f5f5f7; border:none; border-radius:12px; padding:8px 12px; text-align:left; font-family:inherit; font-size:13px; color:#1d1d1f; cursor:pointer; min-width:0; }
  .nrgk-link span { flex:1 1 auto; min-width:0; overflow-wrap:anywhere; }
  .nrgk-link strong { flex:0 0 auto; font-weight:600; }
  .nrgk-link .nrgk-arrow, .nrgk-inbox-chip .nrgk-arrow { flex:0 0 auto; color:#6e6e73; font-size:18px; line-height:1; }
  .nrgk-link:hover { background:#ebebed; }
  .nrgk-actions { margin-top:6px; }
  .nrgk-actions a { min-height:44px; display:inline-flex; align-items:center; justify-content:center; padding:0 20px; font-size:14px; }
  .nrgk-actions a.nrgk-primary { background:#1d1d1f; color:#ffffff; border-color:#1d1d1f; }
  .nrgk-older { margin-top:4px; border-top:1px solid #ebebed; }
  .nrgk-older summary { min-height:44px; display:flex; align-items:center; cursor:pointer; font-size:13px; font-weight:500; color:#1d1d1f; }
  .nrgk-older-row { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px; border-top:1px solid #ebebed; padding:6px 0; font-size:13px; color:#3a3a3c; }
  .nrgk-older-links { display:flex; gap:8px; }
  .nrgk-older-links a { min-height:44px; display:inline-flex; align-items:center; padding:0 14px; border:1px solid #d2d2d7; border-radius:980px; text-decoration:none; color:#1d1d1f; font-size:13px; }
  .nrgk-more-row { display:flex; justify-content:center; margin:16px 0 8px 0; }
  .nrgk-more { min-height:44px; border-radius:980px; border:1px solid #d2d2d7; background:#ffffff; color:#1d1d1f; font-family:inherit; font-size:14px; font-weight:500; padding:0 22px; cursor:pointer; }
  .nrgk-more[hidden] { display:none; }
  .nrgk-error { background:#ffffff; border:1px solid #ebebed; border-radius:14px; padding:18px 20px; color:#3a3a3c; font-size:14px; }
  .nrgk-error p { margin:0 0 10px 0; }
  .nrgk-inbox-chip { display:none; }
  @media (max-width: 860px) {
    .nrgk-inbox-chip { display:flex; flex-basis:100%; align-items:center; gap:8px; min-height:44px; margin-top:2px; border:1px solid #d2d2d7; background:#ffffff; border-radius:980px; padding:0 16px; font-family:inherit; font-size:14px; font-weight:500; color:#1d1d1f; cursor:pointer; text-align:left; }
    .nrgk-inbox-chip > span:first-child { flex:1 1 auto; }
    .nrgk-chip-badge { display:none; background:#1d1d1f; color:#ffffff; font-size:11.5px; font-weight:600; border-radius:980px; padding:2px 9px; }
    .nrgk-actions { display:grid; grid-template-columns:1fr 1fr; gap:8px; }
    .nrgk-actions a { width:100%; min-width:0; }
    .nrgk-older-links { width:100%; }
    .nrgk-older-links a { flex:1 1 0; justify-content:center; }
  }
"""

ROUTES = """    if (url.pathname === "/api/admin/nrg-agent/documents" && request.method === "GET") return handleAdminNrgAgentTab(request, env);
    if (url.pathname === "/api/admin/nrg-agent/badge" && request.method === "GET") return handleAdminNrgAgentBadge(request, env);
    if (url.pathname === "/api/admin/nrg-agent/seen" && request.method === "POST") return handleAdminNrgAgentSeen(request, env);
"""

# (name, kind, style, anchor key, content). kind: "above" / "below" the anchor's line(s). A key ending in a newline is
# whole lines and must start a line; any other key is a distinctive part of one line. Each must occur exactly once.
BLOCKS = [
    ("server", "below", "js", "// B5B-OWNER-DOCS:END server\n", SERVER),
    ("admin-js", "below", "js", "  // B5-NRG-DOCS:END admin-js\n", ADMIN_JS),
    ("activate", "below", "js", "  function activatePanel(name) {\n", ACTIVATE),
    ("nav", "below", "html", '<button class="admin-nav-item active" type="button" data-panel="inbox">Inbox<span class="admin-nav-badge" id="inbox-nav-badge"', NAV),
    ("chip", "below", "html", '<button type="button" id="inbox-test-cleanup" title=', CHIP),
    ("panel", "above", "html", '      <div id="inbox-test-overlay" style=', PANEL),
    ("css", "above", "css", "  @media (max-width: 370px) {\n    .m-tab { font-size:10px; }\n", CSS),
    ("routes", "below", "js", "    // B5-NRG-DOCS:END routes\n", ROUTES),
]

REQUIRES = ["// B5-NRG-DOCS:BEGIN server\n", "// B5B-OWNER-DOCS:BEGIN server\n", "const NRG_AGENT_OWNER_EMAIL = "]


def client_side_text():
    js = SERVER[SERVER.index("const NRGK_ADMIN_JS = `") + len("const NRGK_ADMIN_JS = `"):SERVER.rindex("`;")]
    return {"admin js": js, "activate": ACTIVATE, "nav": NAV, "chip": CHIP, "panel": PANEL, "css": CSS}


def assert_template_safe():
    # Page scripts and page HTML/CSS live inside backtick templates: no backslash, backtick or dollar-brace.
    for name, text in client_side_text().items():
        for bad in ("\\", "`", "${"):
            assert bad not in text, f"{name}: contains {bad!r} (worker.js template-literal rule)"


def markers(name, style, indent):
    if style == "html":
        return f"{indent}<!-- {TAG}:BEGIN {name} -->\n", f"{indent}<!-- {TAG}:END {name} -->\n"
    if style == "css":
        return f"{indent}/* {TAG}:BEGIN {name} */\n", f"{indent}/* {TAG}:END {name} */\n"
    return f"{indent}// {TAG}:BEGIN {name}\n", f"{indent}// {TAG}:END {name}\n"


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


def remove(s):
    for block in reversed(BLOCKS):
        loc = find_block(s, block[0])
        if loc:
            s = s[: loc[0]] + s[loc[1]:]
    return s


def apply(s):
    for r in REQUIRES:
        assert r in s, f"refusing: {r.strip()!r} is not in this file (apply B5 and B5b first)"
    s = remove(s)  # every run starts from the original bytes, so a re-run is exact
    for block in BLOCKS:
        s = apply_one(s, block)
    return s


def status(s):
    found = [find_block(s, b[0]) is not None for b in BLOCKS]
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
