// Phase A preview add-on to mock.js (load after it): Edit & Regenerate comps with real-shaped ids (listingId +
// numeric mlsId), an agent-supplied sale, an older comp with no mlsId, and the Documents card with an OIH CMA entry.
// SAMPLE DATA except 5607 Trudeau Avenue (the live Closed record checked 2026-11-29). Preview only.
(function () {
  var D = 86400000, now = Date.now();
  function iso(ms) { return new Date(ms).toISOString(); }
  var cands = [
    { id: 'X14141344', mlsId: '249855138', address: '5607 Trudeau Avenue', city: 'Ottawa', closePrice: 822000, closeDate: '2027-03-01T00:00:00Z', daysAgo: 5, distanceKm: 0.4, beds: 4, baths: 3.5, similarity: 88, matchLabel: 'Strong', status: 'selected', statusReason: 'used by HAI', weightShare: 41 },
    { id: 'X14100001', mlsId: '249800001', address: '12 Sample Crescent', city: 'Ottawa', closePrice: 805000, closeDate: iso(now - 40 * D), daysAgo: 40, distanceKm: 0.9, beds: 4, baths: 3, similarity: 81, matchLabel: 'Good', status: 'selected', statusReason: 'pinned by agent', weightShare: 33 },
    { id: 'manual-1', mlsId: null, manual: true, address: '22 Private Sale Road', city: 'Ottawa', closePrice: 815000, closeDate: iso(now - 107 * D), daysAgo: 107, distanceKm: null, beds: null, baths: null, similarity: 70, matchLabel: 'Agent', status: 'selected', statusReason: 'agent-supplied', weightShare: 26 },
    { id: '101', mlsId: null, address: '9 Older Record Road', city: 'Ottawa', closePrice: 740000, closeDate: iso(now - 120 * D), daysAgo: 120, distanceKm: 1.4, beds: 3, baths: 1, similarity: 73, matchLabel: 'Fair', status: 'rejected', statusReason: 'older than the window' },
    { id: 'X14100003', mlsId: '249800003', address: '45 Rejected Way', city: 'Ottawa', closePrice: 865000, closeDate: iso(now - 200 * D), daysAgo: 200, distanceKm: 2.6, beds: 4, baths: 3, similarity: 58, matchLabel: 'Weak', status: 'rejected', statusReason: 'below match threshold' },
  ];
  var docs = { ok: true, nrgAgent: 'ok', documents: [
    { source: 'oih', id: 'oih-v31', title: 'Home Evaluation CMA — 12 Example Drive, Kanata (version 2)', kind: 'cma', createdAt: now - 2 * D, url: '/downloads/cma-sample.pdf' },
    { source: 'oih', id: 'oih-i9', title: 'Home Evaluation CMA — 12 Example Drive, Kanata', kind: 'cma', createdAt: now - 40 * D, url: '/downloads/cma-older.pdf' },
    { source: 'nrg-agent', id: 51, title: 'Sold Comparison: 6524 Tooney Drive vs 91 Christopher Hamilton Street', kind: 'report', createdAt: now - 3 * D } ] };
  var compsList = { stored: true, comps: cands.filter(function (c) { return c.status === 'selected'; }).map(function (c) { return { address: c.address, mlsId: c.mlsId, id: c.id, mlsNumber: /^X/.test(c.id) ? c.id : null, closePrice: c.closePrice, closeDate: c.closeDate, manual: !!c.manual, url: c.mlsId ? '/search?mlsId=' + c.mlsId + '&mls=' + c.id : null }; }) };
  var prev = window.fetch;
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : input.url, p = url.split('?')[0];
    var body = null;
    if (p === '/api/admin/valuations') {
      return prev(input, init).then(function (r) { return r.json(); }).then(function (j) { j.latest.candidates = cands; j.latest.engine.selectedIds = ['X14141344', 'X14100001', 'manual-1']; return new Response(JSON.stringify(j), { headers: { 'content-type': 'application/json' } }); });
    }
    if (p === '/api/admin/nrg-agent-documents') body = docs;
    if (p === '/api/admin/valuations/comps') body = compsList;
    if (body) return new Promise(function (res) { setTimeout(function () { res(new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } })); }, 120); });
    return prev(input, init);
  };
})();
