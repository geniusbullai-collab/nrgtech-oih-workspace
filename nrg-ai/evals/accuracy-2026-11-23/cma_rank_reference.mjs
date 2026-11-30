// B1 reference implementation (ai-model, 2026-11-24): deterministic CMA comparable selection for agCmaCreate.
// Pure functions over RAW SimplyRETS rows (the shape /properties returns), no I/O, ES5-style so it pastes into b0_docs.js
// unchanged (no template literals, no regex escapes beyond plain classes). Tech owns the fetch; this file owns the rules.
// Run the self-test: node cma_rank_reference.mjs

export const AG_CMA_RULES = {
  RINGS_KM: [1, 2, 4],          // radius steps around the subject; then the subject's MLS district, then the preset area
  MIN_COMPS: 6,                 // stop widening once this many eligible solds are inside the current ring
  TARGET: 10,                   // comps shown and used for the stats
  MIN_FOR_RANGE: 3,             // fewer than this after every ring and the 12-month retry: say so, no price range
  BEDS_TOLERANCE: [1, 2],       // |beds - subject beds| allowed: first pass, relaxed pass when the first gives < MIN_COMPS
  MONTHS_DEFAULT: 6, MONTHS_RETRY: 12,
  SAME_STREET_MAX: 4,           // same-street solds are always kept (up to this many) whatever their rank
  SAME_STREET_MONTHS: 24        // Rome decision 2026-11-24: same-street sales shown up to 24 months back, flagged + out of the stats when outside the window
};

const SUFFIX = { private: "pvt", pvt: "pvt", drive: "dr", dr: "dr", crescent: "cres", cres: "cres", cr: "cres", street: "st", st: "st", avenue: "ave", ave: "ave", av: "ave", road: "rd", rd: "rd", court: "crt", crt: "crt", ct: "crt", place: "pl", pl: "pl", circle: "circ", circ: "circ", lane: "lane", ln: "lane", boulevard: "blvd", blvd: "blvd", terrace: "terr", terr: "terr", way: "way", gate: "gate", grove: "grv", gr: "grv", grv: "grv", heights: "hts", hts: "hts", ridge: "ridge", rdg: "ridge", trail: "trail", trl: "trail", row: "row", park: "park", parkway: "pkwy", pkwy: "pkwy", square: "sq", sq: "sq", path: "path", landing: "landing", common: "common", mews: "mews", walk: "walk", line: "line", side: "side", point: "pt", pt: "pt" };
const DIRS = { e: "e", east: "e", w: "w", west: "w", n: "n", north: "n", s: "s", south: "s" };

// "251 Tofino Private, Ottawa, ON K2M 0A1" -> { number: "251", street: "tofino pvt" }; unit prefixes like "12-251" or "Unit 4" are dropped.
export function agCmaParseAddress(text) {
  let a = String(text || "").split(",")[0].toLowerCase().replace(/[.#]/g, " ").replace(/\s+/g, " ").trim();
  a = a.replace(/^(unit|apt|suite|ph)\s*\w+\s+/, "").replace(/^\w+\s*-\s*(?=\d)/, "");
  const m = /^(\d+[a-z]?)\s+(.+)$/.exec(a);
  return m ? { number: m[1], street: agCmaStreetKey(m[2]) } : { number: null, street: agCmaStreetKey(a) };
}
export function agCmaStreetKey(name) {
  const w = String(name || "").toLowerCase().replace(/[.,]/g, " ").split(/\s+/).filter(Boolean);
  return w.map(function(x, i) { return i > 0 && SUFFIX[x] ? SUFFIX[x] : i > 0 && DIRS[x] ? DIRS[x] : x; }).join(" ");
}
function rowStreet(p) { const ad = p.address || {}; return agCmaStreetKey(ad.streetName || String(ad.full || "").replace(/^\s*\d+[a-z]?\s+/i, "")); }
function rowNumber(p) { const ad = p.address || {}; return String(ad.streetNumberText || ad.streetNumber || (/^\s*(\d+[a-z]?)\s/i.exec(ad.full || "") || [])[1] || "").toLowerCase(); }

// Which date says WHEN a sale happened (live probe 2026-11-24, b1_b2_probe_after-deploy.txt): sales.contractDate on this feed is the
// LISTING contract date (e.g. contract 2026-11-14 on a listing entered 2026-11-15), not the sale date, so it is ignored. closeDate is
// often a FUTURE closing date. A sale is dated by the earlier of closeDate and the record's last change (modified), as live does
// (25 sales in 24 h across Ottawa vs OREB ~28). Never drop a sold row because its closeDate is in the future.
export function agSoldDate(p) {
  const s = p.sales || {}, d = function(v) { return v ? String(v).slice(0, 10) : null; };
  const close = d(s.closeDate), mod = d(p.modified);
  if (close && mod) return close < mod ? close : mod;
  return close || mod;
}
export function agKm(a, b) {
  const R = 6371, r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.asin(Math.sqrt(h));
}
// The points box that covers the widest ring: one Closed fetch per class pass, sorted -closedate, limit 500.
export function agCmaBox(center, km) {
  const dLat = km / 111.32, dLng = km / (111.32 * Math.cos(center.lat * Math.PI / 180));
  return { north: center.lat + dLat, south: center.lat - dLat, west: center.lng - dLng, east: center.lng + dLng };
}

// Property group of a row: decides which solds are comparable. Leases (RNT or lease-priced) are never comparables.
export function agCmaGroup(p) {
  const pr = p.property || {}, t = String(pr.subTypeText || "").toLowerCase(), st = String(pr.subType || "");
  if (st === "UnimprovedLand" || /vacant land/.test(t)) return "land";
  if (st === "Townhouse" || /town|row/.test(t)) return "town";
  if (st === "Duplex" || st === "Triplex" || /duplex|triplex|fourplex|multi/.test(t)) return "multi";
  if (/semi/.test(t)) return "semi";
  if (pr.type === "CND" || /condo apartment|apartment/.test(t)) return "condo";
  return "detached";
}
// The feed passes the CMA must fetch for a group (never type=RES,CND together: the feed answers RES only).
export function agCmaPasses(group) {
  if (group === "town") return [{ type: "RES", subtype: "Townhouse" }, { type: "CND", subtype: "Townhouse" }];
  if (group === "condo") return [{ type: "CND" }];
  if (group === "land") return [{ type: "RES", subtype: "UnimprovedLand" }];
  if (group === "multi") return [{ type: "RES", subtype: "Duplex" }, { type: "RES", subtype: "Triplex" }];
  return [{ type: "RES", subtype: "SingleFamilyResidence" }]; // detached and semi; the group test splits them
}
function isLease(p) { const pr = p.property || {}, price = Number(p.listPrice) || 0; return pr.type === "RNT" || /lease|rent/i.test(String(p.transactionType || p.leaseType || "")) || (price > 0 && price < 20000 && pr.subType !== "UnimprovedLand"); }
function beds(p) { const b = (p.property || {}).bedrooms; return b == null ? null : Number(b); }
function baths(p) { const pr = p.property || {}; const n = (Number(pr.bathsFull) || 0) + 0.5 * (Number(pr.bathsHalf) || 0); return n || null; }
function districtCode(p) { return (/^(\d{4})\b/.exec(String((p.mls || {}).area || "")) || [])[1] || null; }

// Locate the subject among rows found with q=<number street> (statuses Active, Pending, ActiveUnderContract, Closed; types RES, CND, RNT).
// Exact number + street match only; the newest record wins, a sale record beats a lease record for beds/baths/type.
export function agCmaLocate(rows, address) {
  const want = agCmaParseAddress(address);
  if (!want.number || !want.street) return null;
  const hits = (rows || []).filter(function(p) { return rowNumber(p) === want.number && rowStreet(p) === want.street && p.geo && p.geo.lat && p.geo.lng; });
  if (!hits.length) return null;
  hits.sort(function(a, b) { return (isLease(a) ? 1 : 0) - (isLease(b) ? 1 : 0) || String(b.modified || "").localeCompare(String(a.modified || "")) || String(a.listingId).localeCompare(String(b.listingId)); });
  const p = hits[0];
  return { mls: p.listingId || null, lat: Number(p.geo.lat), lng: Number(p.geo.lng), district: (p.mls || {}).area || null, district_code: districtCode(p), street: want.street,
    group: agCmaGroup(p), beds: beds(p), baths: baths(p), sqft: Number((p.property || {}).area) || null, type_text: (p.property || {}).subTypeText || null, from_lease: isLease(p), status: (p.mls || {}).status || null };
}

// Rank and pick. subject = agCmaLocate() result (or a geocoded {lat,lng} with group/beds from the tool input);
// rows = every Closed row fetched for the subject's passes inside agCmaBox(subject, 4) plus, when needed, the district/area fetch;
// areaTest(p) = the preset area test (e.g. Kanata ^90\d{2}) for the last ring. Returns comps + how far it had to go.
export function agCmaPick(subject, rows, opts) {
  const R = AG_CMA_RULES, today = (opts && opts.today) || new Date().toISOString().slice(0, 10);
  const areaTest = (opts && opts.areaTest) || function() { return false; };
  const seen = {}, pool = [];
  (rows || []).forEach(function(p) {
    const key = String(p.listingId || p.mlsId); if (seen[key]) return; seen[key] = true;
    if (String((p.mls || {}).status) !== "Closed" || isLease(p)) return;
    if (subject.mls && p.listingId === subject.mls) return;                       // never the subject's own record
    if (agCmaGroup(p) !== subject.group) return;
    const price = Number((p.sales || {}).closePrice) || Number(p.listPrice) || 0; if (!price) return;
    const sold = agSoldDate(p); if (!sold) return;
    if (!p.geo || !p.geo.lat) return;
    const km = agKm(subject, { lat: Number(p.geo.lat), lng: Number(p.geo.lng) });
    const sameStreet = rowStreet(p) === subject.street;
    const ring = km <= R.RINGS_KM[0] ? 0 : km <= R.RINGS_KM[1] ? 1 : km <= R.RINGS_KM[2] ? 2 : (subject.district_code && districtCode(p) === subject.district_code) ? 3 : areaTest(p) ? 4 : 9;
    if (ring === 9) return;
    pool.push({ p: p, mls: String(p.listingId || ""), km: Math.round(km * 100) / 100, ring: ring, same_street: sameStreet, sold: sold, price: price,
      bd: subject.beds != null && beds(p) != null ? Math.abs(beds(p) - subject.beds) : 0, bt: subject.baths != null && baths(p) != null ? Math.abs(baths(p) - subject.baths) : 0 });
  });
  const months = function(m) { const d = new Date(today + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() - Math.round(m * 30.4)); return d.toISOString().slice(0, 10); };
  const order = function(a, b) { return (b.same_street - a.same_street) || (a.ring - b.ring) || (a.bd - b.bd) || (a.bt - b.bt) || b.sold.localeCompare(a.sold) || (a.km - b.km) || a.mls.localeCompare(b.mls); };
  const attempt = function(m, tol) {
    const since = months(m), sinceStreet = months(R.SAME_STREET_MONTHS);
    const elig = pool.filter(function(c) { return c.sold >= since && c.bd <= tol; });
    let reach = 4;
    for (let r = 0; r <= 4; r++) { if (elig.filter(function(c) { return c.ring <= r; }).length >= R.MIN_COMPS) { reach = r; break; } }
    const inReach = elig.filter(function(c) { return c.ring <= reach; }).sort(order);
    /* same-street solds of the last 24 months are always shown (Narges: "missed a house that already sold on the same street"),
       flagged in_window=false when older than the look-back; the stats use in-window comps only */
    const street = pool.filter(function(c) { return c.same_street && c.sold >= sinceStreet && c.bd <= R.BEDS_TOLERANCE[1]; }).sort(order).slice(0, R.SAME_STREET_MAX);
    const rest = inReach.filter(function(c) { return !c.same_street; });
    const picked = street.concat(rest).slice(0, Math.max(R.TARGET, street.length));
    picked.forEach(function(c) { c.in_window = c.sold >= since; });
    return { months: m, beds_tolerance: tol, reach: reach, eligible: elig.length, comps: picked };
  };
  let out = null;
  const tries = [[R.MONTHS_DEFAULT, R.BEDS_TOLERANCE[0]], [R.MONTHS_DEFAULT, R.BEDS_TOLERANCE[1]], [R.MONTHS_RETRY, R.BEDS_TOLERANCE[1]]];
  for (let i = 0; i < tries.length; i++) { out = attempt(tries[i][0], tries[i][1]); if (out.comps.filter(function(c) { return c.in_window; }).length >= R.MIN_COMPS) break; }
  const labels = ["within 1 km", "within 2 km", "within 4 km", "in " + agCmaDistrictName(subject.district), "in the wider area"];
  out.reach_label = labels[out.reach];
  out.stats_comps = out.comps.filter(function(c) { return c.in_window; });
  out.enough_for_range = out.stats_comps.length >= R.MIN_FOR_RANGE;
  out.same_street = out.comps.filter(function(c) { return c.same_street; }).length;
  return out;
}
// "9004 - Kanata - Bridlewood" -> "Kanata - Bridlewood" (the name the report and the agent should use)
export function agCmaDistrictName(d) { return String(d || "the subject's district").replace(/^\d{4}\s*-\s*/, ""); }

/* ------------------------------ self-test (node cma_rank_reference.mjs) ------------------------------ */
if (typeof process !== "undefined" && process.argv[1] && process.argv[1].endsWith("cma_rank_reference.mjs")) {
  const { SUBJECT_ROWS, SOLD_ROWS, TODAY } = await import("./mock_feed_fixture.mjs");
  let pass = 0, fail = 0; const ok = function(c, m) { if (c) pass++; else { fail++; console.log("FAIL", m); } };
  const subj = agCmaLocate(SUBJECT_ROWS, "251 Tofino Private, Ottawa, ON");
  ok(subj && subj.district_code === "9004" && subj.group === "town", "subject located in 9004 as a townhouse: " + JSON.stringify(subj));
  ok(subj && subj.from_lease === false, "sale record preferred over the older lease record for the subject's facts");
  const kanata = function(p) { return /^90\d{2}\b/.test(String((p.mls || {}).area || "")); };
  const run1 = agCmaPick(subj, SOLD_ROWS, { today: TODAY, areaTest: kanata });
  const shuffled = SOLD_ROWS.slice().reverse().concat(SOLD_ROWS.slice(0, 3)); // other order + duplicates, as a -modified page shuffle would give
  const run2 = agCmaPick(subj, shuffled, { today: TODAY, areaTest: kanata });
  const ids = function(r) { return r.comps.map(function(c) { return c.mls; }).join(","); };
  ok(ids(run1) === ids(run2), "same comps whatever the row order:\n  " + ids(run1) + "\n  " + ids(run2));
  ok(run1.comps.every(function(c) { return /^90/.test(c.p.mls.area); }), "no comp outside Kanata (Orleans decoys excluded)");
  ok(run1.comps[0].same_street && /Tofino/.test(run1.comps[0].p.address.full), "same-street sold ranks first: " + run1.comps[0].p.address.full);
  ok(run1.comps.every(function(c) { return agCmaGroup(c.p) === "town"; }), "only townhouses (RES Att/Row + CND Condo Townhouse)");
  ok(run1.comps.every(function(c) { return c.p.property.type !== "RNT"; }), "no leases");
  ok(run1.comps.length === 10, "ten comps: " + run1.comps.length);
  ok(run1.reach_label === "within 2 km", "reach label from ring counts: " + run1.reach_label);
  ok(run1.same_street === 3 && run1.comps.filter(function(c) { return !c.in_window; }).length === 1, "3 same-street solds kept, the 250-day-old one flagged out of window");
  ok(run1.stats_comps.length === 9, "stats use the 9 in-window comps: " + run1.stats_comps.length);
  ok(!run1.comps.some(function(c) { return c.mls === "X8800109"; }), "5-bed townhouse 1.5 km away left out (beds +2)");
  ok(agCmaDistrictName(subj.district) === "Kanata - Bridlewood", "district name for the report");
  const tie = agCmaPick(subj, SOLD_ROWS.filter(function(p) { return /^X88001(2[01])$/.test(p.listingId); }), { today: TODAY, areaTest: kanata });
  ok(tie.comps.map(function(c) { return c.mls; }).join() === "X8800120,X8800121", "exact tie broken by MLS number ascending");
  const fut = JSON.parse(JSON.stringify(SOLD_ROWS[0])); fut.listingId = "X8800199"; fut.address.full = "241 Tofino Private"; fut.sales.closeDate = "2027-01-03"; fut.modified = "2026-11-21T15:00:00Z";
  ok(agSoldDate(fut) === "2026-11-21" && agCmaPick(subj, SOLD_ROWS.concat([fut]), { today: TODAY, areaTest: kanata }).comps.some(function(c) { return c.mls === "X8800199"; }), "firm sale with a future closing date is kept, dated by its last change");
  const lc = JSON.parse(JSON.stringify(SOLD_ROWS[0])); lc.sales.contractDate = "2025-01-02";
  ok(agSoldDate(lc) === agSoldDate(SOLD_ROWS[0]), "contractDate (listing contract date on this feed) is ignored");
  ok(agCmaParseAddress("12-251 Tofino Pvt.").street === "tofino pvt" && agCmaParseAddress("251 TOFINO PRIVATE").number === "251", "address parsing (unit prefix, Pvt/Private)");
  console.log(JSON.stringify({ pass: pass, fail: fail, run1: { reach: run1.reach_label, months: run1.months, eligible: run1.eligible, same_street: run1.same_street, comps: run1.comps.map(function(c) { return [c.mls, c.p.address.full, c.km + " km", c.sold, c.price]; }) } }, null, 1));
  if (fail) process.exit(1);
}
