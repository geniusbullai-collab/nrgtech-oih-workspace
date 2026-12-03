// Phase D preview add-on (load after mock_buyers.js): Closing soon in the Today answer, /api/admin/closings and the
// inquiry suggestions. SAMPLE DATA, OIH test names only, no prices. ?open=add opens the add sheet; ?open=edit the edit sheet.
(function () {
  var q = new URLSearchParams(location.search), open = q.get('open');
  function ymd(offset) { var d = new Date(); d.setDate(d.getDate() + offset); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  var today = ymd(0);
  var rows = [
    { id: 1, client: 'Client 3', address: '14 Sample Lane, Barrhaven', closeDate: ymd(2), status: 'lawyer', inquiryId: null, outcome: null, past: false },
    { id: 2, client: 'Client 5', address: '22 Sample Rd, Stittsville', closeDate: ymd(4), status: 'inspection', inquiryId: null, outcome: null, past: false },
    { id: 3, client: 'Client 7', address: '9 Example Way, Nepean', closeDate: ymd(15), status: 'firm', inquiryId: null, outcome: null, past: false },
    { id: 4, client: 'Client 8', address: '3 Placeholder Crt, Orléans', closeDate: ymd(39), status: 'conditional', inquiryId: null, outcome: null, past: false },
    { id: 5, client: 'Client 2', address: '7 Sample Ave, Kanata', closeDate: ymd(-4), status: 'firm', inquiryId: null, outcome: null, past: true },
  ];
  var closings = { ok: true, today: today, rows: rows, count30: 3, next: ymd(2) };
  var prev = window.fetch;
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : input.url, p = url.split('?')[0];
    function reply(body) { return new Promise(function (res) { setTimeout(function () { res(new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } })); }, 40); }); }
    if (p === '/api/admin/today') {
      return prev.apply(this, arguments).then(function (r) { return r.json(); }).then(function (d) {
        var st = q.get('state') || 'full';
        if (st === 'full') {
          d.closings = closings;
          d.needs.rows = d.needs.rows.concat([{ kind: 'closing', rank: 3, tone: 'amber', closingId: 1, client: 'Client 3', address: '14 Sample Lane, Barrhaven', status: 'lawyer', days: 2, sort: 3001 }])
            .sort(function (a, b) { return (a.rank - b.rank) || (a.sort - b.sort); });
        } else d.closings = st === 'fail' ? { ok: false, error: 'error' } : { ok: true, today: today, rows: [], count30: 0, next: null };
        return new Response(JSON.stringify(d), { headers: { 'content-type': 'application/json' } });
      });
    }
    if (p === '/api/admin/closings' && url.indexOf('?q=') !== -1) return reply({ ok: true, inquiries: [{ id: 9001, name: 'Client 3', category: 'pre_approval_estimate', createdAt: Date.now() - 12 * 86400000, address: '14 Sample Lane, Barrhaven' }] });
    if (p === '/api/admin/closings' && (!init || init.method !== 'POST')) return reply({ ok: true, rows: rows });
    if (p === '/api/admin/closings') return reply({ ok: true, id: 6 });
    return prev.apply(this, arguments);
  };
  if (open === 'add' || open === 'edit') window.addEventListener('load', function () {
    setTimeout(function () { var b = document.querySelector(open === 'add' ? '.cl-add' : '.cl-row'); if (b) b.click(); }, 1500);
  });
})();
