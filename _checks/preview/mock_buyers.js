// Phase C preview add-on (load after mock.js and mock_today.js): Active buyers in the Today answer, the switch API and
// inquiries-by-email. SAMPLE DATA, OIH test names only. ?open=all opens the All list; ?open=toggle opens a buyer's
// inquiry sheet (with the Active buyer switch). Preview only.
(function () {
  var H = 3600000, D = 24 * H, now = Date.now();
  var q = new URLSearchParams(location.search), open = q.get('open');
  function at(h, m) { var d = new Date(); d.setHours(h, m, 0, 0); return d.getTime(); }
  var rows = [
    { email: 'client2@nrgtech.ca', name: 'Client 2', word: { key: 'showing', time: at(16, 0) }, tone: 'plain' },
    { email: 'client10@nrgtech.ca', name: 'Client 10', word: { key: 'meeting', time: at(19, 0) }, tone: 'plain' },
    { email: 'client4@nrgtech.ca', name: 'Client 4', word: { key: 'notouch', n: 14 }, tone: 'amber' },
    { email: 'client1@nrgtech.ca', name: 'Client 1', word: { key: 'preapproved_area', area: 'Barrhaven' }, tone: 'plain' },
    { email: 'client12@nrgtech.ca', name: 'Client 12', word: { key: 'new' }, tone: 'plain' },
    { email: 'client13@nrgtech.ca', name: 'Client 13', word: { key: 'lastcontact', n: 3 }, tone: 'plain' },
    { email: 'client6@nrgtech.ca', name: 'Client 6', word: { key: 'needs_preapproval' }, tone: 'plain' },
    { email: 'client11@nrgtech.ca', name: 'Client 11', word: { key: 'preapproved' }, tone: 'plain' },
  ];
  var buyers = { ok: true, count: rows.length, addedThisMonth: 2, rows: rows, calendlyOk: true };
  var inq = { id: 9101, name: 'Client 2', email: 'client2@nrgtech.ca', phone: '613-555-0102', category: 'listing_inquiry', status: 'replied', folder: null, message: 'Can we see 12 Sample Cres this week? (sample)', created_at: now - 6 * D,
    details_json: JSON.stringify({ address: '12 Sample Cres, Kanata', requestType: 'Showing request', price: 689000, beds: 3, baths: 3, listingId: 'X0000001' }) };
  var manual = {};
  var prev = window.fetch;
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : input.url, p = url.split('?')[0];
    function reply(body) { return new Promise(function (res) { setTimeout(function () { res(new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } })); }, 40); }); }
    if (p === '/api/admin/today') {
      return prev.apply(this, arguments).then(function (r) { return r.json(); }).then(function (d) {
        if ((q.get('state') || 'full') === 'full') {
          d.buyers = buyers;
          d.schedule.events = d.schedule.events.concat([{ start: at(16, 0), name: 'Showing', client: 'Client 2', address: '12 Sample Cres, Kanata' }]).sort(function (a, b) { return a.start - b.start; });
          d.needs.rows = d.needs.rows.concat([{ kind: 'buyers', rank: 8, tone: 'grey', n: 1, name: 'Client 4', days: 14, sort: 8005 }]);
        } else d.buyers = q.get('state') === 'fail' ? { ok: false, error: 'error' } : { ok: true, count: 0, addedThisMonth: 0, rows: [] };
        return new Response(JSON.stringify(d), { headers: { 'content-type': 'application/json' } });
      });
    }
    if (p === '/api/admin/active-buyers' && (!init || !init.method || init.method === 'GET')) { var e = new URLSearchParams(url.split('?')[1] || '').get('email'); return reply({ ok: true, email: e, manual: manual[e] == null ? null : manual[e], auto: true }); }
    if (p === '/api/admin/active-buyers') { var b = JSON.parse(init.body); manual[b.email] = b.on; return reply({ ok: true, email: b.email, manual: b.on }); }
    if (p === '/api/admin/inquiries-by-email') return reply({ inquiries: [inq] });
    if (p === '/api/admin/inquiries/activity') return reply({ activity: [] });
    return prev.apply(this, arguments);
  };
  if (open === 'all' || open === 'toggle') window.addEventListener('load', function () {
    setTimeout(function () {
      var sel = open === 'all' ? '[data-td-act="bx-all"]' : '.bx-row[data-td-act^="bx-open:"]';
      var b = document.querySelector(sel); if (b) b.click();
    }, 1500);
  });
})();
