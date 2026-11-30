// Phase K preview add-on to mock.js (load after it): the "NRG Agent" tab with mock answers for
// /api/admin/nrg-agent/documents, /badge and /seen. SAMPLE DATA shaped like tenant 1's ag_documents. Preview only.
//   ?mode=all     (default) NRG Agent's all-documents mode is live: every document, paged, Load more
//   ?mode=owner   not live yet: only Narges's unattached documents + the quiet line
//   ?mode=error   NRG Agent refused the key (401): the admin-only error
//   ?mode=empty   live but no documents
//   ?panel=inbox  stay on the Inbox (to see the phone chip in the filter strip)
(function () {
  var H = 3600000, D = 24 * H, now = Date.now();
  var q = new URLSearchParams(location.search), mode = q.get('mode') || 'all';
  var inq77 = { id: 77, name: 'Roozbeh Abbasi', email: 'roozbeh@nrgtech.ca', phone: '', category: 'home_evaluation', status: 'viewed', folder: 'test', message: 'Home evaluation request (sample)', created_at: new Date(now - 45 * D).toISOString(),
    details_json: JSON.stringify({ address: '251, Tofino Private, Kanata, Ottawa, Ontario, K2M 0B1, Canada', propertyType: 'Townhouse', beds: 3, baths: 3 }) };
  var inq101 = { id: 101, name: 'Alexandra Montgomery-Fitzgerald', email: 'alexandra.sample@nrgtech.ca', phone: '613-555-0101', category: 'contact', status: 'new', folder: null, message: 'Looking in Barrhaven (sample)', created_at: new Date(now - 6 * D).toISOString(), details_json: '{}' };
  function m77() { return { type: 'inquiry', by: 'address', id: 77, name: inq77.name, email: inq77.email, address: '251, Tofino Private, Kanata, Ottawa, Ontario, K2M 0B1, Canada', category: 'home_evaluation', status: 'viewed', folder: 'test' }; }
  function doc(id, o) { return Object.assign({ source: 'nrg-agent', id: String(id), title: 'Document', kind: 'other', createdAt: now, contentType: 'application/pdf', bytes: 120000, address: null, clientEmail: null, clientName: null, version: null, parentId: null, match: null }, o); }
  var all = [
    doc(306, { title: 'CMA – 251 Tofino Private, Ottawa', kind: 'cma', address: '251 Tofino Private, Ottawa', version: 2, parentId: '300', createdAt: now - 40 * 60000, match: m77() }),
    doc(305, { title: 'Buyer consultation follow-up letter', kind: 'letter', clientEmail: 'alexandra.sample@nrgtech.ca', clientName: 'Alexandra Montgomery-Fitzgerald', createdAt: now - 3 * H, match: { type: 'inquiry', by: 'email', id: 101, name: inq101.name, email: inq101.email, address: null, category: 'contact', status: 'new', folder: null } }),
    doc(304, { title: 'Kanata Listing Comparison for a returning client with a very long name and email address', kind: 'report', clientEmail: 'maria.kowalczyk@rogers.com', clientName: 'Maria Kowalczyk', createdAt: now - 5 * H, match: { type: 'contact', by: 'email', email: 'maria.kowalczyk@rogers.com', name: 'Maria Kowalczyk' } }),
    doc(303, { title: 'Sold Comparison: 6524 Tooney Drive vs 91 Christopher Hamilton Street', kind: 'report', createdAt: now - 26 * H }),
    doc(302, { title: 'CMA – 1234 Extraordinarily-Long-Street-Name Boulevard North, Unit 1207, Orléans', kind: 'cma', address: '1234 Extraordinarily-Long-Street-Name Boulevard North, Unit 1207, Orléans, Ottawa, Ontario', clientEmail: 'nobody.sample@nrgtech.ca', createdAt: now - 3 * D }),
    doc(301, { title: 'Living in Ottawa', kind: 'guide', createdAt: now - 10 * D }),
    doc(300, { title: 'CMA – 251 Tofino Private, Ottawa', kind: 'cma', address: '251 Tofino Private, Ottawa', version: 1, createdAt: now - 11 * D, match: m77() }),
    doc(299, { title: 'Ottawa at a Glance', kind: 'presentation', createdAt: now - 12 * D }),
    doc(298, { title: 'Seller checklist', kind: 'checklist', createdAt: now - 14 * D }),
    doc(297, { title: 'December newsletter draft', kind: 'newsletter', createdAt: now - 18 * D }),
    doc(296, { title: 'Listing presentation: 12 Glenarden Drive', kind: 'listing', address: '12 Glenarden Drive, Nepean', createdAt: now - 25 * D }),
    doc(295, { title: 'Offer summary', kind: 'deal', createdAt: now - 31 * D }),
    doc(294, { title: 'First-time buyer guide (short)', kind: 'guide', createdAt: now - 40 * D }),
  ];
  var owner = all.filter(function (d) { return !d.clientEmail; }).map(function (d) { var c = Object.assign({}, d); c.version = null; c.parentId = null; return c; });
  var lastViewedAt = now - 4 * H;
  if (mode === 'xss') {
    var X = '<img src=x onerror="window.__xss=(window.__xss||0)+1">';
    all = [
      doc(400, { title: X + ' title', kind: 'cma', address: '"><svg onload="window.__xss=9"></svg>12 Evil St', clientName: X, createdAt: now - 60000,
        match: { type: 'inquiry', by: 'address', id: 77, name: X, email: 'a@b.c', address: '<script>window.__xss=5</script>', category: '"><img src=x onerror="window.__xss=7">', status: 'new', folder: null } }),
      doc(401, { title: 'Contact match', kind: 'letter', createdAt: now - 120000, match: { type: 'contact', by: 'email', email: '"><img src=x onerror="window.__xss=8">@x.ca', name: X } }),
      doc(402, { title: 'javascript:alert(1)', kind: '<b>kind</b>', createdAt: now - 180000, version: 2, parentId: '400' }),
    ];
  }
  function page(before) {
    if (mode === 'error') return { ok: false, mode: 'error', reason: 'unauthorized', documents: [], inquiries: {}, contacts: {}, nextBefore: null, lastViewedAt: lastViewedAt, newCount: 0 };
    if (mode === 'xss') return { ok: true, mode: 'all', reason: null, documents: all, inquiries: { 77: inq77 }, contacts: {}, nextBefore: null, lastViewedAt: lastViewedAt, newCount: 3 };
    if (mode === 'empty') return { ok: true, mode: 'all', reason: null, documents: [], inquiries: {}, contacts: {}, nextBefore: null, lastViewedAt: lastViewedAt, newCount: 0 };
    if (mode === 'owner') return { ok: true, mode: 'owner', reason: null, documents: before ? [] : owner, inquiries: { 77: inq77 }, contacts: {}, nextBefore: null, lastViewedAt: lastViewedAt, newCount: 1 };
    var rows = all.filter(function (d) { return !before || Number(d.id) < Number(before); }).slice(0, 9);
    var last = rows[rows.length - 1];
    var more = last && all.some(function (d) { return Number(d.id) < Number(last.id); });
    return { ok: true, mode: 'all', reason: null, documents: rows, inquiries: { 77: inq77, 101: inq101 }, contacts: { 'maria.kowalczyk@rogers.com': { email: 'maria.kowalczyk@rogers.com', name: 'Maria Kowalczyk', phone: '' } }, nextBefore: more ? last.id : null, lastViewedAt: before ? null : lastViewedAt, newCount: before ? null : 2 };
  }
  var prev = window.fetch;
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : input.url, p = url.split('?')[0];
    var body = null;
    if (p === '/api/admin/nrg-agent/documents') body = page(new URLSearchParams(url.split('?')[1] || '').get('before'));
    if (p === '/api/admin/nrg-agent/badge') body = { count: mode === 'all' ? 2 : (mode === 'owner' ? 1 : 0), more: false, mode: mode === 'owner' ? 'owner' : 'all', lastViewedAt: lastViewedAt };
    if (p === '/api/admin/nrg-agent/seen') body = { ok: true, lastViewedAt: Date.now() };
    if (body) { (window.__mockLog || []).push(((init && init.method) || 'GET') + ' ' + url); return new Promise(function (res) { setTimeout(function () { res(new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } })); }, 150); }); }
    return prev.apply(this, arguments);
  };
  if (q.get('panel') !== 'inbox') {
    window.addEventListener('load', function () {
      setTimeout(function () { var b = document.querySelector('.admin-nav-item[data-panel="nrgAgent"]'); if (b) b.click(); }, 3200);
    });
  }
})();
