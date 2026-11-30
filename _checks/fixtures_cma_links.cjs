// Phase A (CMA comparable links) fixture, shared by _checks/smoke_cma_links.cjs and
// _checks/preview/render_cma_links.cjs. SAMPLE DATA: the first comp is the real live Closed record checked
// 2026-11-29 (5607 Trudeau Avenue, MLS X14141344, mlsId 249855138); the others are invented and labelled so.
'use strict';
const DAY = 86400000;
function iso(daysAgo) { return new Date(Date.UTC(2026, 10, 29) - daysAgo * DAY).toISOString(); }
function adj(n) { return { net: n, gross: Math.abs(n) + 4000, netPct: Math.round(n / 8000) / 10, grossPct: Math.round((Math.abs(n) + 4000) / 8000) / 10, overAdjusted: false, lines: [{ key: 'time', amount: 3000 }, { key: 'beds', amount: n > 0 ? 5000 : -5000 }, { key: 'location', amount: -2000 }] }; }
function sold(o) {
  return Object.assign({ city: 'Orleans', beds: 4, baths: 3.5, style: '2-Storey', subTypeText: 'Detached', construction: 'Brick, Vinyl Siding', heating: 'Forced Air', cooling: 'Central Air', parkingSpaces: 4,
    daysOnMarket: 22, photo: null, lat: 45.36, lng: -75.35, status: 'selected', statusText: 'Sold', listingType: 'RES', similarity: 88, matchLabel: 'Strong', why: 'Same street type, same size, sold in the last month.' }, o);
}
function comps() {
  const a = sold({ id: 'X14141344', mlsId: 249855138, address: '5607 Trudeau Avenue', price: 849900, closePrice: 822000, closeDate: '2027-03-01T00:00:00Z', contractDate: '2026-11-02T00:00:00Z', daysAgo: 5, distanceKm: 0.4, weight: 0.41, weightShare: 41, adjustedPrice: 826000, adjustment: adj(4000) });
  const b = sold({ id: 'X14100001', mlsId: 249800001, address: '12 Sample Crescent (sample)', price: 799000, closePrice: 805000, closeDate: '2026-10-20T00:00:00Z', daysAgo: 40, distanceKm: 0.9, similarity: 81, matchLabel: 'Good', weight: 0.33, weightShare: 33, adjustedPrice: 812000, adjustment: adj(7000) });
  // a sale Narges added from the feed before the lookup carried mlsId: resolved from learning_sales by MLS number
  const c = sold({ id: 'X14100002', mlsId: null, manual: true, address: '30 Lookup Lane (sample)', price: 780000, closePrice: 776000, closeDate: '2026-09-30T00:00:00Z', daysAgo: 60, distanceKm: 1.6, similarity: 72, matchLabel: 'Fair', status: 'selected', statusReason: 'agent-supplied', weight: 0.26, weightShare: 26, adjustedPrice: 790000, adjustment: adj(14000) });
  // agent-supplied (no MLS record): stays plain text
  const d = sold({ id: 'manual-1', mlsId: null, manual: true, address: '22 Private Sale Road (sample)', price: null, closePrice: 815000, closeDate: '2026-08-14T12:00:00Z', daysAgo: 107, distanceKm: null, similarity: 70, matchLabel: 'Agent', weight: 0.15, status: 'selected', statusReason: 'agent-supplied', weightShare: null, adjustedPrice: 815000, adjustment: adj(0) });
  // rejected by the engine (Also Considered)
  const e = sold({ id: 'X14100003', mlsId: 249800003, address: '45 Rejected Way (sample)', price: 899000, closePrice: 865000, closeDate: '2026-05-10T00:00:00Z', daysAgo: 200, distanceKm: 2.6, similarity: 58, matchLabel: 'Weak', status: 'rejected', statusReason: 'below match threshold', weightShare: null });
  return { a, b, c, d, e };
}
function cmaInput() {
  const { a, b, c, d, e } = comps();
  const candidates = [a, b, c, d, e];
  const active = { id: 'X14200001', mlsId: 249900001, address: '8 Listed Lane (sample)', city: 'Orleans', price: 829900, beds: 4, baths: 3, subTypeText: 'Detached', style: '2-Storey', statusText: 'New', listingType: 'RES', modified: '2026-11-25T00:00:00Z', photo: null };
  const engineResult = { engineVersion: 'sample', status: 'OK', withheld: false, value: 818000, mostLikely: 818000, conservative: 796000, upper: 840000, halfWidth: 22000,
    confidence: { score: 76, band: 'Good', reason: 'Four comparables within 2 km in the last four months.' }, confidenceScore: 76, confidenceBand: 'Good', cautions: [], tierName: 'Tier 1',
    candidates, selectedIds: [a.id, b.id, c.id, d.id], nEff: 3.4, trend: { used: false, g: 0 }, coefficients: null, unknowns: ['square footage', 'year built'], disclosure: 'SAMPLE disclosure line (preview fixture).', activity: null, subject: {} };
  return {
    inputs: { address: '5600 Sample Street, Orleans, ON', propertyType: 'single-family', beds: 4, baths: 3, bathsFull: 3, bathsHalf: 0, storeys: '2', condition: 'Good', basement: 'Finished', upgrades: [] },
    estimate: { estimateLow: 796000, estimateHigh: 840000, mostLikely: 818000, rationale: 'SAMPLE: phase A preview of the comparable links.', engine: engineResult, propertySummary: null },
    competition: [active], soldComps: [a, b, c, d], soldCompsMonthsBack: 6, engineResult, marketBenchmark: null, preparedFor: 'Sample Client (preview)', point: { lat: 45.36, lng: -75.35 },
  };
}
// D1 stand-in: learning_sales knows X14100002 -> 249800002; valuations row 31 holds a stored snapshot.
function d1(opts) {
  opts = opts || {};
  const reads = []; const writes = [];
  const snapshot = { engine: { candidates: comps() ? Object.values(comps()) : [], selectedIds: ['X14141344', 'X14100001', 'X14100002', 'manual-1'] } };
  return { reads, writes, db: { prepare(sql) { let a = []; const st = { bind(...b) { a = b; return st; },
    async all() { reads.push(sql); if (opts.fail) throw new Error('D1 down'); if (/FROM learning_sales/.test(sql)) return { results: a.includes('X14100002') ? [{ listing_id: 'X14100002', mls_id: '249800002' }] : [] }; return { results: [] }; },
    async first() { reads.push(sql); if (/FROM valuations WHERE id/.test(sql)) return a[0] === 31 ? { snapshot_json: JSON.stringify(snapshot) } : a[0] === 32 ? { snapshot_json: JSON.stringify({ estimate: {} }) } : null; return null; },
    async run() { writes.push(sql); return { meta: {} }; } }; return st; } } };
}
module.exports = { comps, cmaInput, d1 };
