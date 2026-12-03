// Phase J preview add-on (load after mock.js): Inbox with SAMPLE cards from four sources (website form, Home Evaluation,
// HAI report, Follow Up Boss), the quick-action APIs and an M365 strip. Opens the Inbox panel.
// ?open=undo taps Archive on the first card so the Undo toast shows. Preview only, OIH test names only.
(function () {
  var H = 3600000, D = 24 * H, now = Date.now(), q = new URLSearchParams(location.search);
  function iso(ms) { return new Date(ms).toISOString(); }
  var items = [
    { id: 9201, name: 'Client 21', email: 'client21@nrgtech.ca', phone: '613-555-0121', category: 'contact', status: 'new', folder: null, message: 'Hi Narges, we are thinking of selling in the spring. Can we talk? (sample)', created_at: now - 2 * H, details_json: '{}' },
    { id: 'fub-88123', readonly: true, name: 'Client 22', email: 'client22@nrgtech.ca', phone: '613-555-0122', category: 'followupboss', status: 'new', message: 'Property Inquiry · realtor.ca (sample)', created_at: iso(now - 5 * H), fub_synced: true, fub_person_id: 4411 },
    { id: 9202, name: 'Client 23', email: 'client23@nrgtech.ca', phone: '', category: 'home_evaluation', status: 'read', folder: null, message: 'Home evaluation request (sample)', created_at: now - 1 * D, details_json: JSON.stringify({ address: '14 Sample Lane, Barrhaven' }) },
    { id: 9203, name: 'Client 24', email: 'client24@nrgtech.ca', phone: '613-555-0124', category: 'hai_report', status: 'replied', folder: null, message: 'HAI report: 3-bed townhomes in Kanata under $650k (sample)', created_at: now - 2 * D, details_json: '{}' },
  ];
  var prev = window.fetch;
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : input.url, p = url.split('?')[0], body = null;
    if (p === '/api/admin/inquiries') body = { inquiries: items, fubDomain: 'ottawaidealhomes' };
    if (p === '/api/admin/inquiries/status' || p === '/api/admin/inquiries/folder' || p === '/api/admin/inquiries/fub-state' || p === '/api/admin/mail-sync/unignore') body = { ok: true };
    if (p === '/api/admin/mail-sync/status') body = { configured: true, mailbox: 'narges@ottawaidealhomes.ca', status: { ok: true, lastRunAt: now - 10 * 60000, inboxNew: 3, sentNew: 1, matched: 2 }, unmatchedCount: 2 };
    if (body) return new Promise(function (res) { setTimeout(function () { res(new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } })); }, 40); });
    return prev.apply(this, arguments);
  };
  window.addEventListener('load', function () {
    setTimeout(function () { var b = document.querySelector('.admin-nav-item[data-panel="inbox"]'); if (b) b.click(); }, 600);
    if (q.get('open') === 'undo') setTimeout(function () { var x = document.querySelector('#inbox-list .jx-btn[data-jx="archived"]'); if (x) x.click(); }, 2200);
  });
})();
