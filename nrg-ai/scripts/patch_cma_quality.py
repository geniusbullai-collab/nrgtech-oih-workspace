#!/usr/bin/env python3
"""NRG Agent CMA quality (2026-12-14, Roozbeh approved plan A-E after doc 102, 16 Brookbend Crescent: $390k-$705k).

Diagnosis (memory project_nrg_agent_cma_quality): the home is not in the MLS(R) feed, Google geocoding was refused (REQUEST_DENIED,
swallowed), so the subject had no point and no type; the engine then took the 10 newest sales of every type across the whole Nepean
preset, labelled the district from those comps and turned their P25-P75 into a "suggested range".

Hunks (markers CMA-QUALITY, src/b0_docs.js):
  A. agGeocode: Google first (errors returned, not swallowed), then OpenStreetMap Nominatim (house-number answers only, inside the
     preset bounds), then the position of the street's own feed listings. agCmaCreate logs every refused geocoder as cma_error.
  B. No point -> no CMA: the agent is asked for a nearby street / to check the address (the whole-area fallback is gone).
     Not in the feed and no type given -> the type is taken from the street's own sales when they agree, else the agent is asked
     for the type (and beds/baths) before anything is built. A CMA never mixes property types.
  C. Spread guard: no suggested range when P75/P25 of the in-window sold prices exceeds 1.4; the report says why.
  D. The district comes from the home's own record, else from comparables within 1 km of it, never from far-away comps.
  E. Not in the feed: the method note says which facts came from the agent and which were unknown.

Usage: python3 scripts/patch_cma_quality.py [--check | --remove] [path/to/b0_docs.js]   (default src/b0_docs.js)
"""
import sys, os

MARK = "CMA-QUALITY"
GEO_OLD = '''async function agGeocode(env, address, preset) {
  if (!env.GOOGLE_MAPS_API_KEY) return null;
  try {
    const r = await fetch("https://maps.googleapis.com/maps/api/geocode/json?region=ca&components=country:CA&address=" + encodeURIComponent(address) + "&key=" + encodeURIComponent(env.GOOGLE_MAPS_API_KEY), { signal: AbortSignal.timeout(6000) });
    if (!r.ok) return null;
    const d = await r.json(), g = d && d.status === "OK" && d.results && d.results[0];
    if (!g || !g.geometry || !g.geometry.location || g.geometry.location_type === "APPROXIMATE") return null;
    const lat = g.geometry.location.lat, lng = g.geometry.location.lng, b = preset && preset.bounds;
    if (b && (lat > b.north || lat < b.south || lng > b.east || lng < b.west)) return null;
    return { lat: lat, lng: lng, label: g.formatted_address || address };
  } catch (e) { return null; }
}'''
GEO_NEW = '''/* CMA-QUALITY A (2026-12-14): Google first, then OpenStreetMap (house-number answers only), never a silent failure: every refusal is
   returned in errors[] and logged by the caller (Brookbend: Google said REQUEST_DENIED for weeks and nobody saw it). */
async function agGeocode(env, address, preset) {
  const errors = [], b = preset && preset.bounds;
  const inside = function(lat, lng) { return !(b && (lat > b.north || lat < b.south || lng > b.east || lng < b.west)); };
  if (env.GOOGLE_MAPS_API_KEY) {
    try {
      const r = await fetch("https://maps.googleapis.com/maps/api/geocode/json?region=ca&components=country:CA&address=" + encodeURIComponent(address) + "&key=" + encodeURIComponent(env.GOOGLE_MAPS_API_KEY), { signal: AbortSignal.timeout(6000) });
      const d = r.ok ? await r.json() : null, g = d && d.status === "OK" && d.results && d.results[0];
      if (!r.ok) errors.push("google HTTP " + r.status);
      else if (d && d.status !== "OK" && d.status !== "ZERO_RESULTS") errors.push("google " + d.status + (d.error_message ? ": " + agClip(d.error_message, 120) : ""));
      if (g && g.geometry && g.geometry.location && g.geometry.location_type !== "APPROXIMATE" && inside(g.geometry.location.lat, g.geometry.location.lng)) return { lat: g.geometry.location.lat, lng: g.geometry.location.lng, label: g.formatted_address || address, source: "google", errors: errors };
    } catch (e) { errors.push("google " + agClip(String(e && e.message || e), 80)); }
  } else errors.push("google: no key");
  try {
    const r = await fetch("https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=3&countrycodes=ca&q=" + encodeURIComponent(address), { headers: { "User-Agent": "NRG Agent CMA (nrgtech.ca)" }, signal: AbortSignal.timeout(6000) });
    if (!r.ok) errors.push("osm HTTP " + r.status);
    const list = r.ok ? await r.json() : [];
    const hit = (Array.isArray(list) ? list : []).filter(function(x) { return x && x.address && x.address.house_number && inside(Number(x.lat), Number(x.lon)); })[0];
    if (hit) return { lat: Number(hit.lat), lng: Number(hit.lon), label: hit.display_name || address, source: "osm", errors: errors };
  } catch (e) { errors.push("osm " + agClip(String(e && e.message || e), 80)); }
  return { lat: null, lng: null, errors: errors };
}
/* CMA-QUALITY A: the street's own feed listings (any status, leases included) give its position when the house itself has no record. */
function agCmaStreetPoint(rows, street) {
  const pts = (rows || []).filter(function(p) { return street && agCmaRowSameStreet(p, street) && p.geo && Number(p.geo.lat) && Number(p.geo.lng); });
  if (!pts.length) return null;
  const lat = pts.reduce(function(a, p) { return a + Number(p.geo.lat); }, 0) / pts.length, lng = pts.reduce(function(a, p) { return a + Number(p.geo.lng); }, 0) / pts.length;
  return { lat: lat, lng: lng, n: pts.length, district: (pts[0].mls || {}).area || null, district_code: agCmaDistrictCode(pts[0]) };
}
/* CMA-QUALITY B: the type of a home the feed doesn't have, from its street's own sales when at least two agree and none disagree. */
function agCmaStreetGroup(rows, street) {
  const g = {}; (rows || []).forEach(function(p) { if (street && agCmaRowSameStreet(p, street) && !agFeedIsLease(p)) { const k = agCmaGroup(p); if (k !== "land") g[k] = (g[k] || 0) + 1; } });
  const keys = Object.keys(g); return keys.length === 1 && g[keys[0]] >= 2 ? keys[0] : null;
}
const AG_CMA_SPREAD_MAX = 1.4; /* CMA-QUALITY C: P75/P25 above this = the comparables disagree too much for a suggested range */'''

PAIRS = [
    (GEO_OLD, GEO_NEW),
    # A + B: locate chain, geocode errors kept for the log
    ('''  else { const gc = await agGeocode(env, address + (/ottawa|ontario|\\bon\\b/i.test(address) ? "" : ", Ottawa, ON"), preset); if (gc) { subject.lat = gc.lat; subject.lng = gc.lng; locatedBy = "its address on the map (" + gc.label + "); not found in the MLS® feed"; } }''',
     '''  let geoErrors = []; /* CMA-QUALITY A */
  if (!found) { const gc = await agGeocode(env, address + (/ottawa|ontario|\\bon\\b/i.test(address) ? "" : ", Ottawa, ON"), preset); geoErrors = gc.errors || [];
    if (gc.lat != null) { subject.lat = gc.lat; subject.lng = gc.lng; locatedBy = "its address on the map (" + gc.label + (gc.source === "osm" ? ", OpenStreetMap" : "") + "); not found in the MLS® feed"; }
    else { const sp = agCmaStreetPoint(lookupRows, want.street); if (sp) { subject.lat = sp.lat; subject.lng = sp.lng; subject.district = sp.district; subject.district_code = sp.district_code; locatedBy = "the position of " + sp.n + " listing" + (sp.n === 1 ? "" : "s") + " on its street in the MLS® feed (the house itself has no record)"; } } }'''),
    # B: type and location are required; the whole-area fallback is gone
    ('''  const typeGroup = agCmaGroupFromType(input.type); if (typeGroup) subject.group = typeGroup;
  const passes = agCmaPasses(subject.group);''',
     '''  const typeGroup = agCmaGroupFromType(input.type); if (typeGroup) subject.group = typeGroup;
  /* CMA-QUALITY B: never a CMA across property types, never one without the home's position */
  const facts = { type: typeGroup ? "agent" : found ? "feed" : null, beds: Number(input.beds) ? "agent" : found && subject.beds != null ? "feed" : null, baths: Number(input.baths) ? "agent" : found && subject.baths != null ? "feed" : null };
  if (!subject.group) { const sg = agCmaStreetGroup(lookupRows, want.street); if (sg) { subject.group = sg; facts.type = "street"; } }
  if (subject.lat == null) return { error: "I couldn't place " + address + " on the map or find it in the MLS® feed, so I can't pick comparables near it. Check the address, or give me a nearby street that has had sales, and I'll build it from there.", subject_found: false, geocode_errors: geoErrors, calls: calls };
  if (!subject.group) return { error: address + " isn't in the MLS® feed, so I don't know what kind of home it is. Is it detached, semi-detached, a townhouse or a condo apartment, and how many bedrooms and bathrooms? I'll compare it only with that kind of home.", subject_found: false, need: ["type", "beds", "baths"], geocode_errors: geoErrors, calls: calls };
  const passes = agCmaPasses(subject.group);'''),
    # D: district from the home or comps within 1 km only
    ('''  if (!subject.district) { const count = {}; pick.comps.forEach(function(c) { const a = (c.p.mls || {}).area; if (a) count[a] = (count[a] || 0) + 1; });''',
     '''  if (!subject.district) { const count = {}; pick.comps.forEach(function(c) { const a = (c.p.mls || {}).area; if (a && c.km != null && c.km <= 1) count[a] = (count[a] || 0) + 1; }); /* CMA-QUALITY D: only comparables within 1 km name the district */'''),
    # C: spread guard
    ('''  const ranged = !!enough && soldPrices.length >= AG_CMA_RULES.MIN_FOR_RANGE;''',
     '''  const spread = soldPrices.length >= 4 ? agPct(soldPrices, 0.75) / Math.max(1, agPct(soldPrices, 0.25)) : null; /* CMA-QUALITY C */
  const ranged = !!enough && soldPrices.length >= AG_CMA_RULES.MIN_FOR_RANGE && !(spread && spread > AG_CMA_SPREAD_MAX);
  const noRange = ranged ? null : soldPrices.length >= AG_CMA_RULES.MIN_FOR_RANGE && spread && spread > AG_CMA_SPREAD_MAX ? "spread" : "few";'''),
    ('return { inWin: inWin, soldPrices: soldPrices, ranged: ranged, lo: lo, hi: hi, stats: stats };',
     'return { inWin: inWin, soldPrices: soldPrices, ranged: ranged, lo: lo, hi: hi, stats: stats, no_range: noRange, spread: spread }; /* CMA-QUALITY C */'),
    ('''[{ type: "note", text: "Fewer than " + AG_CMA_RULES.MIN_FOR_RANGE + " comparable sales qualified in the last " + months + " months, so this analysis gives no price range; the sales below are for reference." }]''',
     '''[{ type: "note", text: fig.no_range === "spread" ? "The comparable sales are too far apart in price (the upper quarter sold " + Math.round((fig.spread - 1) * 100) + "% above the lower quarter) for a reliable suggested range; the sales below are for reference, and the agent's own pricing should weigh the home's size, condition and lot." /* CMA-QUALITY C */ : "Fewer than " + AG_CMA_RULES.MIN_FOR_RANGE + " comparable sales qualified in the last " + months + " months, so this analysis gives no price range; the sales below are for reference." }]'''),
    # E: what came from where
    ('+ "." + truncNote + agCmaLinkNote(sel) /* CMA-MLS-LINK */;',
     '+ "." + truncNote + agCmaLinkNote(sel) /* CMA-MLS-LINK */ + agCmaFactsNote(sel) /* CMA-QUALITY E */;'),
    ('function agCmaLinkNote(sel) {',
     '''function agCmaFactsNote(sel) { /* CMA-QUALITY E */
  const f = sel.facts || null; if (!f || sel.selection && sel.selection.subject_found) return "";
  const said = [], unknown = [], from = { agent: "the agent", street: "its street's sales" };
  ["type", "beds", "baths"].forEach(function(k) { const lab = k === "beds" ? "bedrooms" : k === "baths" ? "bathrooms" : "type"; if (f[k] && from[f[k]]) said.push(lab + " (" + from[f[k]] + ")"); else if (!f[k]) unknown.push(lab); });
  return " The home has no MLS® record" + (said.length ? "; " + said.join(", ") + " came from outside the feed" : "") + (unknown.length ? "; " + unknown.join(" and ") + " unknown, so comparables were not matched on " + (unknown.length > 1 ? "them" : "it") : "") + ". Size, condition, renovations and lot are not in the feed and are not reflected in the figures.";
}
function agCmaLinkNote(sel) {'''),
    # E: carry the facts on the selection
    ('''    months: pick.months, radius_km: radius, beds_tolerance: pick.beds_tolerance,''',
     '''    facts: facts, geocode_errors: geoErrors.length ? geoErrors : undefined, /* CMA-QUALITY A+E */
    months: pick.months, radius_km: radius, beds_tolerance: pick.beds_tolerance,'''),
    # A: log refused geocoders (the create path)
    ('''  if (sel.error) return { error: sel.error };
  agCmaApplyLinks(sel, await agCmaSiteTemplate(env, tenant, feed));''',
     '''  if (sel.geocode_errors && sel.geocode_errors.length) await agLog(env, user.id, "cma_error", "geocode " + agClip(address, 80) + ": " + agClip(sel.geocode_errors.join("; "), 240)); /* CMA-QUALITY A */
  if (sel.error) return { error: sel.error };
  agCmaApplyLinks(sel, await agCmaSiteTemplate(env, tenant, feed));'''),
]

def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    mode = "--check" if "--check" in sys.argv else "--remove" if "--remove" in sys.argv else "apply"
    path = args[0] if args else os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "src", "b0_docs.js")
    text = open(path, encoding="utf-8").read()
    applied = sum(1 for _, new in PAIRS if text.count(new) == 1)
    if mode == "--check":
        print("%s: %d/%d hunks applied (%d markers) in %s" % (MARK, applied, len(PAIRS), text.count(MARK), path)); sys.exit(0 if applied in (0, len(PAIRS)) else 1)
    if mode == "--remove":
        for old, new in reversed(PAIRS):
            if text.count(new) != 1: sys.exit("not applied (hunk starting %r)" % new[:60])
            text = text.replace(new, old)
    else:
        if applied == len(PAIRS): print("already applied"); return
        for old, new in PAIRS:
            if text.count(old) != 1: sys.exit("find text occurs %d times: %r" % (text.count(old), old[:90]))
            text = text.replace(old, new)
    open(path, "w", encoding="utf-8").write(text)
    print("%s %s: %s" % (MARK, "removed" if mode == "--remove" else "applied", path))

main()
