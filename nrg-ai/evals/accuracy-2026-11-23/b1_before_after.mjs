// B1 before/after on the synthetic fixture (ai-model 2026-11-24). "Before" replays the LIVE agCmaCreate selection as written in
// b0_docs.js (area from the address text "Ottawa" = whole region, type any, Closed rows in -modified page order cut by the page
// budget, keep beds <= subject+1 and sold within 6 months, newest 10 by sold date). The page cut is simulated: run 1 sees the 10
// most recently modified Closed rows, run 2 the same after four older sales were touched (modified moves when a listing is edited).
// "After" = agCmaPick from cma_rank_reference.mjs. Usage: node b1_before_after.mjs
import { buildFixture, TODAY } from "./mock_feed_fixture.mjs";
import { agCmaLocate, agCmaPick, agSoldDate } from "./cma_rank_reference.mjs";
const F = buildFixture(TODAY);
const closed = F.SOLD_ROWS.concat(F.MARKET_ROWS).filter(function(p) { return p.mls.status === "Closed" && p.property.type !== "RNT" && !p.leaseType; });
const since = "2026-05-28"; // TODAY - 6 months as agCmaCreate computes it
const before = function(rows, pageCut) {
  const page = rows.slice().sort(function(a, b) { return b.modified.localeCompare(a.modified); }).slice(0, pageCut);
  return page.filter(function(p) { return p.property.bedrooms <= 4 && agSoldDate(p) >= since; })
    .sort(function(a, b) { return agSoldDate(b).localeCompare(agSoldDate(a)); }).slice(0, 10);
};
const touched = closed.map(function(p) { return /X88001(05|07|08|11)/.test(p.listingId) ? Object.assign({}, p, { modified: "2026-11-24T14:00:00Z" }) : p; });
const b1 = before(closed, 10), b2 = before(touched, 10);
const subj = agCmaLocate(F.SUBJECT_ROWS, "251 Tofino Private, Ottawa, ON");
const kanata = function(p) { return /^90\d{2}\b/.test(String((p.mls || {}).area || "")); };
const a1 = agCmaPick(subj, closed, { today: TODAY, areaTest: kanata }), a2 = agCmaPick(subj, touched.slice().reverse(), { today: TODAY, areaTest: kanata });
const med = function(xs) { const s = xs.slice().sort(function(x, y) { return x - y; }), m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const sum = function(label, rows) {
  const prices = rows.map(function(p) { return p.sales.closePrice; });
  return { run: label, n: rows.length, median: med(prices), orleans: rows.filter(function(p) { return /^1118/.test(p.mls.area); }).length, non_town: rows.filter(function(p) { return p.property.subType !== "Townhouse"; }).length,
    same_street: rows.filter(function(p) { return /Tofino/.test(p.address.streetName); }).length, mls: rows.map(function(p) { return p.listingId; }).join(" ") };
};
const table = [sum("before run 1", b1), sum("before run 2", b2), sum("after run 1", a1.stats_comps.map(function(c) { return c.p; })), sum("after run 2", a2.stats_comps.map(function(c) { return c.p; }))];
table.forEach(function(r) { console.log(JSON.stringify(r)); });
console.log("after: shown comps incl. out-of-window same-street = " + a1.comps.length + ", reach " + a1.reach_label + ", identical across runs: " + (table[2].mls === table[3].mls));
