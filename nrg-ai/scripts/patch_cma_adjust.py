#!/usr/bin/env python3
"""NRG Agent CMA adjustments (2026-12-14, Roozbeh "Yes, build it" on _team/reports/2026-12-14-nrg-agent-cma-adjustments-plan.md).

Markers CMA-ADJUST. Hunks in src/b0_docs.js and src/b0_agent_app.js (cma_report tool schema + description).
  1. Facts per sale: storeys (from style), lot (sq ft, plausible only), condition tier from the remarks (-1 needs work, 0, +1 updated/renovated).
  2. Matching: same storeys and condition rank right after bedrooms / bathrooms; the 6-month window widens to 12 months when fewer than
     AG_CMA_ADJ.MATCH_MIN in-window sales share the subject's storeys.
  3. A capped grid adjusts each in-window sale toward the subject (bathrooms, bedrooms, storeys, condition, lot); the suggested range and the
     spread guard use the adjusted prices. Coefficients in AG_CMA_ADJ, calibrated by scripts/backtest_cma_adjust.mjs on OIH's stored sales.
  4. The agent's storeys, lot and condition (cma_report) override the record and are labelled; the report has an Adjustments table.
Documents made before this patch carry no facts per comparable, so a revision of one keeps its unadjusted figures.

Usage: python3 scripts/patch_cma_adjust.py [--check | --remove]
"""
import sys, os

MARK = "CMA-ADJUST"
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOCS = os.path.join(os.environ.get("CMA_PATCH_SRC") or os.path.join(HERE, "src"), "b0_docs.js")
APP = os.path.join(os.environ.get("CMA_PATCH_SRC") or os.path.join(HERE, "src"), "b0_agent_app.js")

FUNCS = r'''
/* CMA-ADJUST (2026-12-14, Roozbeh): facts per sale and a capped adjustment grid. Coefficients calibrated by scripts/backtest_cma_adjust.mjs
   (OIH's stored Ottawa sales, each home priced from the sales before it). Interior size is not in the feed, so it is never adjusted for. */
const AG_CMA_ADJ = { ON: true, BATH: 0.05, BED: 0.03, STOREY: -0.03, COND: 0.05, LOT: 0.1, LINE_CAP: 0.08, TOTAL_CAP: 0.15, MATCH_MIN: 4, KEEP_WIDTH: true, LOT_MIN: 1200, LOT_MAX: 435600, LOT_SPREAD: 4, LOT_FEET_SINCE: "2026-09-14" };
function agCmaStoreys(style, stories) {
  const n = Number(stories); if (n > 0 && n < 5) return n;
  const s = String(style || "").toLowerCase(); if (!s) return null;
  if (/bungaloft/.test(s)) return 1.5;
  if (/bungalow|ranch|one storey|1-storey|1 storey/.test(s)) return 1;
  if (/split/.test(s)) return 1.5;
  let m = /(\d)\s*(1\/2|½|\.5)\s*-?\s*stor/.exec(s); if (m) return Number(m[1]) + 0.5;
  m = /(\d)\s*-?\s*stor/.exec(s); if (m) return Number(m[1]);
  return null;
}
function agCmaLotOk(v) { v = Number(v); return v >= AG_CMA_ADJ.LOT_MIN && v <= AG_CMA_ADJ.LOT_MAX ? Math.round(v) : null; }
function agCmaLotSqft(p) {
  const pr = p.property || {}, a = Number(pr.lotSizeArea), u = String(pr.lotSizeAreaUnits || pr.lotSizeUnits || "").toLowerCase();
  if (a > 0) return agCmaLotOk(/acre/.test(u) ? a * 43560 : /hect/.test(u) ? a * 107639 : /met|m2|sq m/.test(u) ? a * 10.7639 : a);
  const m = /^\s*(\d+(?:\.\d+)?)\s*[xX×]\s*(\d+(?:\.\d+)?)/.exec(String(pr.lotSize || ""));
  /* bare "A X B" is feet only on records changed after SimplyRETS's 2026-09-14 fix; older ones mixed metres and feet, so they count as unknown */
  return m && String(p.modified || "") >= AG_CMA_ADJ.LOT_FEET_SINCE ? agCmaLotOk(Number(m[1]) * Number(m[2])) : null;
}
function agCmaCond(text) {
  const t = String(text || "").toLowerCase(); if (!t) return null;
  if (/handyman|needs? (some |a little )?(work|tlc|updating|renovation|love)|fixer|\btlc\b|as is|as-is|contractor special|investor special|estate sale|power of sale/.test(t)) return -1;
  if (/renovated|renovation|remodel|updated (kitchen|bath)|new kitchen|gutted|top to bottom|move-in ready|turn-?key/.test(t)) return 1;
  return 0;
}
function agCmaFacts(p) { return { beds: agCmaBeds(p), baths: agCmaBaths(p), storeys: agCmaStoreys((p.property || {}).style, (p.property || {}).stories), lot: agCmaLotSqft(p), cond: agCmaCond(p.remarks) }; }
/* the agent's words */
function agCmaStoreysIn(v) { if (v == null || v === "") return null; const n = Number(v); if (n > 0 && n < 5) return n; const s = String(v).toLowerCase(); const m = /^(\d(?:\.5)?)\b/.exec(s); return m && !/stor/.test(s) ? Number(m[1]) : agCmaStoreys(s.replace(/storey?s?|story|stories/, "storey")); }
function agCmaLotIn(v) {
  if (v == null || v === "") return null; if (typeof v === "number") return v <= 20 ? agCmaLotOk(v * 43560) : agCmaLotOk(v);
  const s = String(v).toLowerCase().replace(/,/g, ""), m = /(\d+(?:\.\d+)?)\s*(?:ft|feet|'|m|metres|meters)?\s*[x×by]+\s*(\d+(?:\.\d+)?)/.exec(s);
  if (m) return agCmaLotOk(Number(m[1]) * Number(m[2]) * (/\d\s*(m|metres|meters)\b/.test(s) && !/ft|feet/.test(s) ? 10.7639 : 1));
  const n = /(\d+(?:\.\d+)?)/.exec(s); if (!n) return null;
  return agCmaLotOk(/acre/.test(s) ? Number(n[1]) * 43560 : /hect/.test(s) ? Number(n[1]) * 107639 : /m2|sq m|square met/.test(s) ? Number(n[1]) * 10.7639 : Number(n[1]));
}
function agCmaCondIn(v) { const s = String(v || "").toLowerCase(); if (!s) return null; if (/need|tlc|fixer|handyman|poor|as is/.test(s)) return -1; if (/renovat|updat|remodel|upgrad|new/.test(s)) return 1; if (/original|average|dated|good|fair/.test(s)) return 0; return null; }
const AG_CMA_COND_LABEL = { "-1": "needs work", "0": "original / average", "1": "updated / renovated" };
const AG_CMA_ADJ_LABEL = { baths: "bathrooms", beds: "bedrooms", storeys: "storeys", condition: "condition", lot: "lot" };
function agCmaAdjustOne(s, f, lotMed) {
  const A = AG_CMA_ADJ, lines = [], cap = function(x) { return Math.max(-A.LINE_CAP, Math.min(A.LINE_CAP, x)); };
  if (!f) return { lines: lines, pct: 0 };
  if (s.baths != null && f.baths != null && s.baths !== f.baths) lines.push({ k: "baths", pct: cap(A.BATH * (s.baths - f.baths)) });
  if (s.beds != null && f.beds != null && s.beds !== f.beds) lines.push({ k: "beds", pct: cap(A.BED * (s.beds - f.beds)) });
  if (A.STOREY && s.storeys != null && f.storeys != null && s.storeys !== f.storeys) lines.push({ k: "storeys", pct: cap(A.STOREY * (s.storeys - f.storeys)) });
  if (A.COND && s.cond != null && s.cond !== (f.cond || 0)) lines.push({ k: "condition", pct: cap(A.COND * (s.cond - (f.cond || 0))) });
  const lotOk = function(v) { return v != null && lotMed && v >= lotMed / A.LOT_SPREAD && v <= lotMed * A.LOT_SPREAD; };
  if (A.LOT && lotOk(s.lot) && lotOk(f.lot)) { const x = A.LOT * Math.log(s.lot / f.lot); if (Math.abs(x) >= 0.005) lines.push({ k: "lot", pct: cap(x) }); }
  lines.forEach(function(l) { l.pct = Math.round(l.pct * 1000) / 1000; });
  const sum = lines.reduce(function(a, l) { return a + l.pct; }, 0);
  return { lines: lines.filter(function(l) { return l.pct; }), pct: Math.round(Math.max(-A.TOTAL_CAP, Math.min(A.TOTAL_CAP, sum)) * 1000) / 1000 };
}
/* adjusts the in-window sales of a CMA in place (adj, adj_pct, adj_price); a comparable without facts (documents made before 2026-12-14) is left as sold */
function agCmaApplyAdjust(comps, inWin, subject) {
  (comps || []).forEach(function(l) { l.adj = null; l.adj_pct = null; l.adj_price = null; });
  if (!subject || !AG_CMA_ADJ.ON) return 0;
  const s = { beds: subject.beds != null ? Number(subject.beds) : null, baths: subject.baths != null ? Number(subject.baths) : null, storeys: subject.storeys != null ? Number(subject.storeys) : null, lot: subject.lot != null ? Number(subject.lot) : null, cond: subject.cond != null ? Number(subject.cond) : null };
  const lots = inWin.map(function(l) { return l.f && l.f.lot; }).filter(Boolean), lotMed = lots.length >= 3 ? agMedian(lots) : null;
  let n = 0;
  inWin.forEach(function(l) { if (!l.f) return; const a = agCmaAdjustOne(s, l.f, lotMed), base = l.sold_price || l.price; if (!a.lines.length || !a.pct || !base) return; l.adj = a.lines; l.adj_pct = a.pct; l.adj_price = agRound(base * (1 + a.pct), 1000); n++; });
  return n;
}
function agCmaPctText(x) { return (x > 0 ? "+" : x < 0 ? "−" : "") + (Math.round(Math.abs(x) * 1000) / 10).toFixed(1) + "%"; }
function agCmaAdjMethod() { const A = AG_CMA_ADJ, parts = ["bathrooms (" + A.BATH * 100 + "% a bathroom)", "bedrooms (" + A.BED * 100 + "% a bedroom)"].concat(A.STOREY ? ["storeys (" + A.STOREY * 100 + "% a storey)"] : [], A.COND ? ["condition (" + A.COND * 100 + "% a step between needs work, average and updated)"] : [], A.LOT ? ["lot size (" + A.LOT * 100 + "% of the size ratio's logarithm, only when both lots are known and believable)"] : []);
  return " Each sale was adjusted toward the home for differences in " + parts.join(", ") + "; each line is capped at " + A.LINE_CAP * 100 + "% and a sale's total at " + A.TOTAL_CAP * 100 + "%. Interior size isn't in the MLS® feed, so it is not adjusted for."; }
'''

PAIRS = [
    ('const AG_CMA_SPREAD_MAX = 1.4; /* CMA-QUALITY C: P75/P25 above this = the comparables disagree too much for a suggested range */',
     'const AG_CMA_SPREAD_MAX = 1.4; /* CMA-QUALITY C: P75/P25 above this = the comparables disagree too much for a suggested range */' + FUNCS),
    # locate: the home's own facts
    ('''    group: agCmaGroup(p), beds: agCmaBeds(p), baths: agCmaBaths(p), sqft: Number((p.property || {}).area) || null, type_text: (p.property || {}).subTypeText || null, from_lease: agFeedIsLease(p), status: (p.mls || {}).status || null };''',
     '''    group: agCmaGroup(p), beds: agCmaBeds(p), baths: agCmaBaths(p), sqft: Number((p.property || {}).area) || null, type_text: (p.property || {}).subTypeText || null, from_lease: agFeedIsLease(p), status: (p.mls || {}).status || null, f: agCmaFacts(p) /* CMA-ADJUST */ };'''),
    # pick: facts, ranking, widening
    ('''    pool.push({ p: p, mls: String(p.listingId || ""), km: km == null ? null : Math.round(km * 100) / 100, ring: ring, same_street: sameStreet, sold: sold, price: price,''',
     '''    const f = agCmaFacts(p); /* CMA-ADJUST */
    pool.push({ p: p, f: f, sd: subject.storeys != null && f.storeys != null ? Math.abs(f.storeys - subject.storeys) : 0, cd: subject.cond != null ? Math.abs((f.cond || 0) - subject.cond) : 0, mls: String(p.listingId || ""), km: km == null ? null : Math.round(km * 100) / 100, ring: ring, same_street: sameStreet, sold: sold, price: price,'''),
    ('''(a.ring - b.ring) || (a.bd - b.bd) || (a.bt - b.bt) || b.sold.localeCompare(a.sold)''',
     '''(a.ring - b.ring) || (a.bd - b.bd) || (a.sd - b.sd) || (a.bt - b.bt) || (a.cd - b.cd) /* CMA-ADJUST */ || b.sold.localeCompare(a.sold)'''),
    ('''for (let i = 0; i < tries.length; i++) { out = attempt(tries[i][0], tries[i][1]); if (out.comps.filter(function(c) { return c.in_window; }).length >= R.MIN_COMPS) break; }''',
     '''const good = function(o) { const w = o.comps.filter(function(c) { return c.in_window; }); return w.length >= R.MIN_COMPS && (subject.storeys == null || !AG_CMA_ADJ.MATCH_MIN || w.filter(function(c) { return c.sd <= 0.5; }).length >= AG_CMA_ADJ.MATCH_MIN); }; /* CMA-ADJUST */
  for (let i = 0; i < tries.length; i++) { out = attempt(tries[i][0], tries[i][1]); if (good(out)) break; }'''),
    # select: the agent's facts, then the record
    ('''  const typeGroup = agCmaGroupFromType(input.type); if (typeGroup) subject.group = typeGroup;
  /* CMA-QUALITY B''',
     '''  const typeGroup = agCmaGroupFromType(input.type); if (typeGroup) subject.group = typeGroup;
  /* CMA-ADJUST: storeys, lot and condition, the agent's first; condition never from an old listing's remarks */
  const styIn = agCmaStoreysIn(input.storeys != null ? input.storeys : input.style), lotIn = agCmaLotIn(input.lot_sqft != null ? input.lot_sqft : input.lot), condIn = agCmaCondIn(input.condition);
  subject.storeys = styIn != null ? styIn : found && found.f ? found.f.storeys : null; subject.lot = lotIn != null ? lotIn : found && found.f ? found.f.lot : null; subject.cond = condIn;
  /* CMA-QUALITY B'''),
    ('''baths: Number(input.baths) ? "agent" : found && subject.baths != null ? "feed" : null };''',
     '''baths: Number(input.baths) ? "agent" : found && subject.baths != null ? "feed" : null, storeys: styIn != null ? "agent" : subject.storeys != null ? "feed" : null, lot: lotIn != null ? "agent" : subject.lot != null ? "feed" : null, cond: condIn != null ? "agent" : null }; /* CMA-ADJUST: storeys, lot, cond */'''),
    ('''I'll compare it only with that kind of home.", subject_found: false, need: ["type", "beds", "baths"]''',
     '''I'll compare it only with that kind of home. Its storeys, lot size and condition (original, updated or renovated) sharpen the comparison too.", subject_found: false, need: ["type", "beds", "baths", "storeys", "lot", "condition"] /* CMA-ADJUST */'''),
    ('''  const comps = pick.comps.map(function(c) { const l = agListingSimple(c.p, meta); l.km = c.km; l.same_street = c.same_street; l.in_window = c.in_window; l.ring = c.ring; return l; });''',
     '''  const comps = pick.comps.map(function(c) { const l = agListingSimple(c.p, meta); l.km = c.km; l.same_street = c.same_street; l.in_window = c.in_window; l.ring = c.ring; l.f = c.f; /* CMA-ADJUST */ return l; });'''),
    ('''beds: subject.beds, baths: subject.baths, sqft: subject.sqft, located_by:''',
     '''beds: subject.beds, baths: subject.baths, sqft: subject.sqft, storeys: subject.storeys, lot: subject.lot, cond: subject.cond /* CMA-ADJUST */, located_by:'''),
    # figures: range and spread on adjusted prices
    ('''function agCmaFigures(comps, actives, enough) {
  const inWin = comps.filter(function(l) { return l.in_window; });
  const soldPrices = inWin.map(function(l) { return l.sold_price || l.price; }).filter(Boolean);
  const spread = soldPrices.length >= 4 ? agPct(soldPrices, 0.75) / Math.max(1, agPct(soldPrices, 0.25)) : null; /* CMA-QUALITY C */''',
     '''function agCmaFigures(comps, actives, enough, subject) {
  const inWin = comps.filter(function(l) { return l.in_window; });
  const adjusted = agCmaApplyAdjust(comps, inWin, subject); /* CMA-ADJUST: the range and the spread guard use the adjusted prices */
  const soldPrices = inWin.map(function(l) { return l.sold_price || l.price; }).filter(Boolean);
  const basis = inWin.map(function(l) { return l.adj_price || l.sold_price || l.price; }).filter(Boolean);
  const spread = basis.length >= 4 ? agPct(basis, 0.75) / Math.max(1, agPct(basis, 0.25)) : null; /* CMA-QUALITY C */'''),
    ('''  const med = agMedian(soldPrices), lo = ranged ? agRound(soldPrices.length >= 4 ? agPct(soldPrices, 0.25) : med * 0.95, 5000) : null, hi = ranged ? agRound(soldPrices.length >= 4 ? agPct(soldPrices, 0.75) : med * 1.05, 5000) : null;''',
     '''  const med = agMedian(soldPrices), medB = agMedian(basis); /* CMA-ADJUST: centred on the adjusted prices, never narrower than the raw sales' middle half */
  const halfW = basis.length >= 4 ? Math.max((agPct(basis, 0.75) - agPct(basis, 0.25)) / 2, AG_CMA_ADJ.KEEP_WIDTH && adjusted ? (agPct(soldPrices, 0.75) - agPct(soldPrices, 0.25)) / 2 : 0) : medB * 0.05, mid = basis.length >= 4 ? (agPct(basis, 0.25) + agPct(basis, 0.75)) / 2 : medB;
  const lo = ranged ? agRound(mid - halfW, 5000) : null, hi = ranged ? agRound(mid + halfW, 5000) : null;'''),
    ('''exact_sold_prices: soldPrices.length === inWin.length && inWin.every(function(l) { return l.sold_price; }) };''',
     '''exact_sold_prices: soldPrices.length === inWin.length && inWin.every(function(l) { return l.sold_price; }), adjusted: adjusted, adj_median: adjusted ? agRound(medB, 1000) : null /* CMA-ADJUST */ };'''),
    ('''return { inWin: inWin, soldPrices: soldPrices, ranged: ranged, lo: lo, hi: hi, stats: stats, no_range: noRange, spread: spread }; /* CMA-QUALITY C */''',
     '''return { inWin: inWin, soldPrices: soldPrices, ranged: ranged, lo: lo, hi: hi, stats: stats, no_range: noRange, spread: spread, adjusted: adjusted /* CMA-ADJUST */ }; /* CMA-QUALITY C */'''),
    ('''  const fig = agCmaFigures(comps, actives, sel.enough_for_range), stats = fig.stats;''',
     '''  const fig = agCmaFigures(comps, actives, sel.enough_for_range, sel.subject /* CMA-ADJUST */), stats = fig.stats;'''),
    ('''  const fig = agCmaFigures(sel.comps, sel.actives, sel.enough_for_range), stats = fig.stats;''',
     '''  const fig = agCmaFigures(sel.comps, sel.actives, sel.enough_for_range, sel.subject /* CMA-ADJUST */), stats = fig.stats;'''),
    ('''l.in_window = true; l.ring = null; l.added = true;''',
     '''l.in_window = true; l.ring = null; l.added = true; l.f = agCmaFacts(p); /* CMA-ADJUST */'''),
    ('''sqft: Number(input.sqft) || null, months: Number(input.months) || null, notes: agentNotes }''',
     '''sqft: Number(input.sqft) || null, storeys: sel.subject.storeys != null ? sel.subject.storeys : null, lot: sel.subject.lot != null ? sel.subject.lot : null, condition: sel.subject.cond != null ? sel.subject.cond : null /* CMA-ADJUST */, months: Number(input.months) || null, notes: agentNotes }'''),
    # spec: sold table column, subject rows, adjustments section, method note
    ('''  const soldRows = comps.map(function(l) { return [l.address + (l.same_street ? " (same street)" : "") + (l.added ? " (added by the agent)" : "") + (l.in_window === false ? " (older, not in figures)" : "") + (l.mls ? "\\nMLS® " + l.mls : ""), l.sold_price ? money(l.sold_price) : "n/a", money(l.price),''',
     '''  const adjOn = !!fig.adjusted; /* CMA-ADJUST */
  const soldRows = comps.map(function(l) { return [l.address + (l.same_street ? " (same street)" : "") + (l.added ? " (added by the agent)" : "") + (l.in_window === false ? " (older, not in figures)" : "") + (l.mls ? "\\nMLS® " + l.mls : ""), l.sold_price ? money(l.sold_price) : "n/a"].concat(adjOn ? [l.in_window === false ? "" : money(l.adj_price || l.sold_price || l.price)] : [], [money(l.price),'''),
    ('''l.sold_date || "", l.km != null ? l.km.toFixed(1) : ""]; });
  const soldLinks''',
     '''l.sold_date || "", l.km != null ? l.km.toFixed(1) : ""]); });
  const adjRows = adjOn ? inWin.filter(function(l) { return l.adj && l.adj.length; }).map(function(l) { return [l.address, money(l.sold_price || l.price), l.adj.map(function(a) { return AG_CMA_ADJ_LABEL[a.k] + " " + agCmaPctText(a.pct); }).join(", "), agCmaPctText(l.adj_pct), money(l.adj_price)]; }) : [];
  const soldLinks'''),
    ('''subj.sqft ? [["Approx. size" + (af.sqft != null ? tag : ""), Number(subj.sqft).toLocaleString("en-CA") + " sq ft"]] : [], [["Located by", subj.located_by]]''',
     '''subj.sqft ? [["Approx. size" + (af.sqft != null ? tag : ""), Number(subj.sqft).toLocaleString("en-CA") + " sq ft"]] : [], subj.storeys != null ? [["Storeys" + ((sel.facts || {}).storeys === "agent" ? tag : ""), String(subj.storeys)]] : [], subj.lot != null ? [["Lot" + ((sel.facts || {}).lot === "agent" ? tag : ""), Number(subj.lot).toLocaleString("en-CA") + " sq ft"]] : [], subj.cond != null ? [["Condition" + tag, AG_CMA_COND_LABEL[String(subj.cond)]]] : [] /* CMA-ADJUST */, [["Located by", subj.located_by]]'''),
    ('''{ type: "table", columns: ["Address", "Sold", "List", "Beds", "Baths", "DOM", "Sold on", "Km"], rows: soldRows, links: soldLinks }]).concat([{ type: "bar", title: "Sold prices",''',
     '''{ type: "table", columns: ["Address", "Sold"].concat(adjOn ? ["Adjusted"] : [], ["List", "Beds", "Baths", "DOM", "Sold on", "Km"]) /* CMA-ADJUST */, rows: soldRows, links: soldLinks }]).concat(adjRows.length ? [{ type: "h", text: "Adjustments to each sale" }, { type: "table", columns: ["Address", "Sold", "Adjustments", "Total", "Adjusted"], rows: adjRows }, { type: "note", text: "Each sale is adjusted toward the home: a sale with fewer bathrooms, a lower condition or a smaller lot is adjusted up, and the reverse down." + agCmaAdjMethod() }] : []).concat([{ type: "bar", title: "Sold prices",'''),
    ('''(ranged ? " The suggested range is the middle half of the sold prices (or ±5% of the median when fewer than four sales qualify), rounded to $5,000." : "")''',
     '''(ranged ? (adjOn ? " The suggested range is the middle half of the adjusted sale prices (or ±5% of their median when fewer than four sales qualify), rounded to $5,000." + agCmaAdjMethod() : " The suggested range is the middle half of the sold prices (or ±5% of the median when fewer than four sales qualify), rounded to $5,000.") : "") /* CMA-ADJUST */'''),
    # facts note: the new facts
    ('''  ["type", "beds", "baths"].forEach(function(k) { const lab = k === "beds" ? "bedrooms" : k === "baths" ? "bathrooms" : "type"; if (f[k] && from[f[k]]) said.push(lab + " (" + from[f[k]] + ")"); else if (!f[k]) unknown.push(lab); });
  return " The home has no MLS® record" + (said.length ? "; " + said.join(", ") + " came from outside the feed" : "") + (unknown.length ? "; " + unknown.join(" and ") + " unknown, so comparables were not matched on " + (unknown.length > 1 ? "them" : "it") : "") + ". Size, condition, renovations and lot are not in the feed and are not reflected in the figures.";''',
     '''  const labs = { type: "type", beds: "bedrooms", baths: "bathrooms", storeys: "storeys", lot: "lot", cond: "condition" }; /* CMA-ADJUST */
  ["type", "beds", "baths", "storeys", "lot", "cond"].forEach(function(k) { const lab = labs[k]; if (f[k] && from[f[k]]) said.push(lab + " (" + from[f[k]] + ")"); else if (!f[k]) unknown.push(lab); });
  return " The home has no MLS® record" + (said.length ? "; " + said.join(", ") + " came from outside the feed" : "") + (unknown.length ? "; " + unknown.slice(0, -1).join(", ") + (unknown.length > 1 ? " and " : "") + unknown[unknown.length - 1] + " unknown, so comparables were not matched or adjusted on " + (unknown.length > 1 ? "them" : "it") : "") + ". Interior size is not in the feed and is not reflected in the figures.";'''),
]

APP_PAIRS = [
    ('''sqft: { type: "number" }, months: { type: "number", description: "look-back for sold comparables, default 6" }, client_name: { type: "string" }, notes: { type: "string", description: "condition, upgrades, anything the agent said about the home" }''',
     '''sqft: { type: "number" }, storeys: { type: "string", description: "only when the agent states it: bungalow, 1.5, 2-storey, 3-storey, split" }, lot: { type: "string", description: "lot size as the agent said it, e.g. 50 x 110 ft, 6,000 sq ft, 0.5 acre" }, condition: { type: "string", description: "only when the agent states it: needs work, original, updated or renovated" } /* CMA-ADJUST */, months: { type: "number", description: "look-back for sold comparables, default 6" }, client_name: { type: "string" }, notes: { type: "string", description: "condition, upgrades, anything the agent said about the home" }'''),
    ('''area is a fallback hint for a home the feed can't place; never derive it from the city in the address. Takes about a minute.";''',
     '''area is a fallback hint for a home the feed can't place; never derive it from the city in the address. Pass storeys, lot and condition only when the agent states them: each comparable sale is then adjusted toward the home for differences in bathrooms, bedrooms, condition and lot (capped, shown line by line in the report), and the range is the middle half of the adjusted prices. When the home isn't in the feed, ask the agent for its type, bedrooms, bathrooms, storeys, lot size and condition before building. Takes about a minute."; /* CMA-ADJUST */'''),
]

def run(path, pairs, mode):
    text = open(path, encoding="utf-8").read()
    applied = sum(1 for _, new in pairs if text.count(new) == 1)
    if mode == "--check":
        print("%s: %d/%d hunks applied in %s" % (MARK, applied, len(pairs), os.path.basename(path))); return applied in (0, len(pairs))
    if mode == "--remove":
        for old, new in reversed(pairs):
            if text.count(new) != 1: sys.exit("not applied (hunk starting %r)" % new[:60])
            text = text.replace(new, old)
    else:
        if applied == len(pairs): print("already applied: " + os.path.basename(path)); return True
        for old, new in pairs:
            if text.count(old) != 1: sys.exit("find text occurs %d times in %s: %r" % (text.count(old), os.path.basename(path), old[:100]))
            text = text.replace(old, new)
    open(path, "w", encoding="utf-8").write(text)
    print("%s %s: %s" % (MARK, "removed" if mode == "--remove" else "applied", os.path.basename(path))); return True

mode = "--check" if "--check" in sys.argv else "--remove" if "--remove" in sys.argv else "apply"
okd = run(DOCS, PAIRS, mode); oka = run(APP, APP_PAIRS, mode)
sys.exit(0 if okd and oka else 1)
