// Phase G preview add-on (load after mock_closings.js): the Today counters (first email reply median and HAI chats),
// SAMPLE DATA. Preview only.
(function () {
  var M = 60000, prev = window.fetch;
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : input.url, p = url.split('?')[0];
    if (p !== '/api/admin/today') return prev.apply(this, arguments);
    return prev.apply(this, arguments).then(function (r) { return r.json(); }).then(function (d) {
      d.counters = { ok: true, goalMin: 5, reply: { '7d': { n: 9, medianMs: 100 * M }, '30d': { n: 27, medianMs: 84 * M }, year: { n: 190, medianMs: 132 * M } }, hai: { ok: true, '7d': 11, '30d': 46, year: 212, month: 48 } };
      return new Response(JSON.stringify(d), { headers: { 'content-type': 'application/json' } });
    });
  };
})();
