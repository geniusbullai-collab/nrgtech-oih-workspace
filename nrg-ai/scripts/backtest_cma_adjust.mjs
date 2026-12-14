/* CMA-ADJUST backtest (2026-12-14). Prices real Ottawa sales with the live CMA engine and with the adjusted one, each home only from the
   sales reported before it (as the engine would have seen them that day), and compares the errors.
   Inputs (never committed): a pool of sales exported from OIH's learning_sales (pool.json) and two harness builds of b0_docs.js:
     OLD_BUILD = build.mjs of the live tree, NEW_BUILD = build.mjs with CMA-ADJUST (scripts/test_cma_revise_local.mjs writes both).
   Usage: node scripts/backtest_cma_adjust.mjs <pool.json> <old build.mjs> <new build.mjs> [--calibrate]
   Split: sales whose listing id hashes even = calibration set, odd = test set (deterministic). Reported on the TEST set only. */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const [poolFile, oldBuild, newBuild] = process.argv.slice(2);
const CAL = process.argv.includes("--calibrate");
const load = async (f, tag) => { const t = fs.readFileSync(f, "utf8") + "\nexport { agCmaPick as __pick };\n"; const out = path.join(path.dirname(f), "bt_" + tag + ".mjs"); fs.writeFileSync(out, t); return import(pathToFileURL(out).href); };
const OLD = await load(oldBuild, "old"), NEW = await load(newBuild, "new");

const DAY = 86400000, FROM = Date.parse("2025-06-01"), TO = Date.parse("2026-12-14");
const subText = { SingleFamilyResidence: "Detached", Townhouse: "Att/Row/Townhouse", Duplex: "Duplex", Triplex: "Triplex" };
const pool = JSON.parse(fs.readFileSync(poolFile, "utf8")).filter((r) => r.close_price > 50000 && r.lat && r.lng && r.close_date > Date.parse("2024-06-01") && r.close_date < TO && !r.exclusion && r.grp !== "condo");
const rows = pool.map((r, i) => { const iso = new Date(r.close_date).toISOString();
  return { r: r, t: r.close_date, day: iso.slice(0, 10), p: { listingId: r.listing_id, mlsId: 900000 + i, listPrice: r.list_price || r.close_price, modified: iso, address: { full: "" },
    property: { type: "RES", subType: r.sub_type, subTypeText: subText[r.sub_type] || r.sub_type, bedrooms: r.beds, bathsFull: r.baths, bathsHalf: r.half_hint || 0, style: r.style, lotSizeArea: r.lot_sqft || null },
    remarks: r.condition_hint === 4 ? "renovated" : r.condition_hint === 2 ? "needs work" : "listing", mls: { status: "Closed", statusText: "Sold", area: r.area_code, daysOnMarket: r.dom }, geo: { lat: r.lat, lng: r.lng }, sales: { closePrice: r.close_price, closeDate: iso.slice(0, 10) } } }; });
rows.sort((a, b) => a.t - b.t);
const hash = (s) => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };
const subjects = rows.filter((x) => x.t >= FROM && x.r.beds != null && x.r.baths != null);
const pick = (want) => subjects.filter((x) => hash(x.r.listing_id) % 2 === want);
let cal = pick(0), test = pick(1);
const N = Number(process.env.BT_N || 600); const thin = (a) => a.filter((_, i) => i % Math.max(1, Math.floor(a.length / N)) === 0).slice(0, N);
cal = thin(cal); test = thin(test);

const near = (x) => rows.filter((y) => y.t < x.t - DAY / 2 && Math.abs(y.r.lat - x.r.lat) < 0.04 && Math.abs(y.r.lng - x.r.lng) < 0.055 && y.r.listing_id !== x.r.listing_id).map((y) => y.p);
const subjOf = (M, x, adj) => { const f = adj ? M.agCmaFacts(x.p) : null; const code = (/^(\d{4})\b/.exec(String(x.r.area_code || "")) || [])[1] || null;
  return { mls: x.r.listing_id, lat: x.r.lat, lng: x.r.lng, district: x.r.area_code, district_code: code, street: null, number: null, group: OLD_GROUP(x.p), beds: x.r.beds, baths: (x.r.baths || 0) + 0.5 * (x.r.half_hint || 0),
    storeys: f ? f.storeys : undefined, lot: f ? f.lot : undefined, cond: f ? (x.r.condition_hint === 4 ? 1 : x.r.condition_hint === 2 ? -1 : null) : undefined }; };
const OLD_GROUP = (p) => p.property.subType === "Townhouse" ? "town" : p.property.subType === "SingleFamilyResidence" ? "detached" : "multi";
const compsOf = (pk) => pk.comps.map((c) => ({ sold_price: Number(c.p.sales.closePrice), price: Number(c.p.listPrice), in_window: c.in_window, f: c.f, dom: null }));

/* picks once per subject (the grid search only changes the figures; MATCH_MIN changes the pick, so it gets its own pass) */
const run = (set, matchMin) => set.map((x) => { const rowsN = near(x), today = x.day;
  NEW.AG_CMA_ADJ.MATCH_MIN = matchMin;
  const po = OLD.__pick(subjOf(OLD, x, false), rowsN, { today: today }), pn = NEW.__pick(subjOf(NEW, x, true), rowsN, { today: today });
  return { x: x, actual: x.r.close_price, old: { comps: compsOf(po), enough: po.enough_for_range }, nu: { comps: compsOf(pn), enough: pn.enough_for_range, subj: subjOf(NEW, x, true) } }; });
const score = (picked, figOf) => { const e = [], hit = [], width = []; let none = 0;
  picked.forEach((s) => { const f = figOf(s); if (!f.ranged) { none++; return; } const mid = (f.lo + f.hi) / 2; e.push(Math.abs(mid - s.actual) / s.actual); hit.push(s.actual >= f.lo && s.actual <= f.hi ? 1 : 0); width.push((f.hi - f.lo) / mid); });
  const med = (a) => { const b = a.slice().sort((p, q) => p - q); return b.length ? b[Math.floor(b.length / 2)] : null; };
  return { n: picked.length, ranged: e.length, no_range: none, median_err: med(e), mean_err: e.reduce((a, b) => a + b, 0) / (e.length || 1), within_5: e.filter((v) => v <= 0.05).length / (e.length || 1), within_10: e.filter((v) => v <= 0.1).length / (e.length || 1), inside_range: hit.reduce((a, b) => a + b, 0) / (hit.length || 1), width: med(width) }; };
const oldFig = (s) => OLD.agCmaFigures(s.old.comps, [], s.old.enough);
const newFig = (s) => NEW.agCmaFigures(s.nu.comps, [], s.nu.enough, s.nu.subj);
const pctf = (v) => v == null ? "n/a" : (v * 100).toFixed(1) + "%";
const show = (label, r) => console.log(label.padEnd(34) + " n " + r.n + "  ranged " + r.ranged + "  median err " + pctf(r.median_err) + "  mean err " + pctf(r.mean_err) + "  ≤5% " + pctf(r.within_5) + "  ≤10% " + pctf(r.within_10) + "  sale inside range " + pctf(r.inside_range) + "  range width " + pctf(r.width));

const A = NEW.AG_CMA_ADJ; if (process.env.BT_SET) Object.assign(A, JSON.parse(process.env.BT_SET)); /* e.g. BT_SET='{"COND":0.03}' */
const base = Object.assign({}, A);
if (CAL) {
  const grid = { BATH: [0, 0.02, 0.03, 0.04, 0.05], BED: [0, 0.01, 0.02, 0.03], COND: [0, 0.03, 0.05, 0.08], LOT: [0, 0.05, 0.1, 0.15], STOREY: [-0.03, 0, 0.03] };
  const results = [];
  for (const mm of [0, 4]) {
    const set = run(cal, mm);
    for (const bath of grid.BATH) for (const bed of grid.BED) for (const cond of grid.COND) for (const lot of grid.LOT) for (const st of grid.STOREY) {
      Object.assign(A, { BATH: bath, BED: bed, COND: cond, LOT: lot, STOREY: st });
      const r = score(set, newFig); results.push({ mm, bath, bed, cond, lot, st, r });
    }
    if (mm === 0) show("calibration: live engine", score(set, oldFig));
  }
  results.sort((a, b) => (a.r.median_err - b.r.median_err) || (b.r.inside_range - a.r.inside_range));
  results.slice(0, 12).forEach((x) => show("MATCH " + x.mm + " BATH " + x.bath + " BED " + x.bed + " COND " + x.cond + " LOT " + x.lot + " ST " + x.st, x.r));
  Object.assign(A, base);
} else {
  const set0 = run(test, A.MATCH_MIN);
  console.log("TEST set (held out), coefficients " + JSON.stringify({ BATH: A.BATH, BED: A.BED, STOREY: A.STOREY, COND: A.COND, LOT: A.LOT, MATCH_MIN: A.MATCH_MIN }));
  show("live engine", score(set0, oldFig));
  show("adjusted engine", score(set0, newFig));
  for (const g of ["detached", "town"]) { const sub = set0.filter((s) => OLD_GROUP(s.x.p) === g); show("  " + g + ": live", score(sub, oldFig)); show("  " + g + ": adjusted", score(sub, newFig)); }
}
