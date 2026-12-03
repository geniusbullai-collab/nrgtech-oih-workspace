// Phase B preview add-on to mock.js (load after it): the Today panel with SAMPLE DATA (OIH test names only) for
// /api/admin/today, plus the K badge (/api/admin/nrg-agent/badge) and the Inbox badge. Preview only.
//   ?state=full   (default) a busy day
//   ?state=empty  nothing anywhere: every empty state
//   ?state=fail   every source failed: each section's error state
(function () {
  var H = 3600000, D = 24 * H, now = Date.now();
  var q = new URLSearchParams(location.search), state = q.get('state') || 'full';
  function at(h, m) { var d = new Date(); d.setHours(h, m, 0, 0); return d.getTime(); }
  var inqB = { id: 9001, name: 'Client B', email: 'client.b@nrgtech.ca', phone: '', category: 'pre_approval_estimate', status: 'client_replied', folder: null, message: 'Sample inquiry', created_at: now - 6 * D, details_json: '{}' };
  var inqC = { id: 9002, name: 'Client C', email: 'client.c@nrgtech.ca', phone: '', category: 'home_valuation_compare', status: 'report_ready', folder: null, message: 'Sample comparison', created_at: now - 5 * H, details_json: JSON.stringify({ stage: 'ready', homes: [{ slot: 'A', address: '12 Sample Cres, Kanata' }, { slot: 'B', address: '27 Example Grove, Kanata' }] }) };
  var full = {
    v: 1, ok: true, sample: true, at: now, cached: false, admin: { firstName: 'Narges' },
    inquiries: { ok: true, cards: { newCount: { '7d': 12, '30d': 31, year: 214 }, notReplied: { '7d': 3, '30d': 4, year: 4 }, waiting: { count: 4, oldestAt: now - 2 * D } },
      stages: { new: 6, replied: 14, meeting: 3, waiting: 5, closedYear: 41 },
      sources: [{ category: 'home_evaluation', n: 9 }, { category: 'live_chat', n: 5 }, { category: 'listing_inquiry', n: 4 }, { category: 'pre_approval_estimate', n: 2 }, { category: 'contact', n: 1 }] },
    needs: { ok: true, partial: false, inquiries: { 9001: inqB, 9002: inqC }, rows: [
      { kind: 'new', rank: 1, tone: 'red', n: 3, oldestAt: now - 2 * D, categories: ['home_evaluation', 'live_chat', 'listing_inquiry'], moreCategories: 0, sort: 1000 },
      { kind: 'replied', rank: 2, tone: 'red', inquiryId: 9001, name: 'Client B', category: 'pre_approval_estimate', replyAt: now - 1 * H, sort: 2001 },
      { kind: 'report', rank: 4, tone: 'amber', inquiryId: 9002, name: 'Client C', homes: 2, at: now - 5 * H, sort: 4002 },
      { kind: 'haipa', rank: 7, tone: 'grey', n: 2, subject: 'Happy birthday, Client E', at: now - 3 * H, sort: 7003 },
      { kind: 'video', rank: 7, tone: 'grey', n: 1, title: 'December market video', at: now - 20 * H, sort: 7004 }] },
    schedule: { ok: true, events: [{ start: at(10, 0), name: 'Showing', client: 'Client 2' }, { start: at(13, 30), name: 'Listing appointment', client: 'Client 9' }, { start: at(16, 0), name: 'Home inspection', client: 'Client 5' }, { start: at(19, 0), name: 'Buyer consultation', client: 'Client 10' }] },
    listings: { ok: true, feedDown: false, activeCount: 3, over30: 1, daysKnown: true, items: [
      { address: '88 Example Ave', area: 'Westboro', listingId: 'X0000002', days: 12, comingSoon: false },
      { address: '301–40 Sample St', area: 'Centretown', listingId: 'X0000003', days: 34, comingSoon: false },
      { address: '5 Placeholder Way', area: 'Orléans', listingId: 'X0000004', days: null, comingSoon: true }] },
    marketing: { blog: { ok: true, n: 2, goal: null }, marketUpdate: { ok: true, state: 'none', month: '2026-11' }, video: { ok: true, waiting: 1 }, ads: { ok: true, spend: 184, leads: 5 } },
    touch: { ok: true, next7: 3, birthdaysWeek: 2, anniversariesMonth: 3 },
  };
  var empty = { v: 1, ok: true, sample: true, at: now, admin: { firstName: 'Narges' },
    inquiries: { ok: true, cards: { newCount: { '7d': 0, '30d': 0, year: 0 }, notReplied: { '7d': 0, '30d': 0, year: 0 }, waiting: { count: 0, oldestAt: null } }, stages: { new: 0, replied: 0, meeting: 0, waiting: 0, closedYear: 0 }, sources: [] },
    needs: { ok: true, partial: false, rows: [], inquiries: {} }, schedule: { ok: true, events: [] }, listings: { ok: true, items: [], activeCount: 0, over30: 0, daysKnown: true, feedDown: false },
    marketing: { blog: { ok: true, n: 0, goal: null }, marketUpdate: { ok: true, state: 'published', month: '2026-10' }, video: { ok: true, waiting: 0 }, ads: { ok: true, spend: 0, leads: 0 } },
    touch: { ok: true, next7: 0, birthdaysWeek: 0, anniversariesMonth: 0 } };
  var err = { ok: false, error: 'error' };
  var fail = { v: 1, ok: true, sample: true, at: now, admin: { firstName: 'Narges' }, inquiries: err, needs: { ok: false, partial: true, rows: [], inquiries: {} }, schedule: err,
    listings: { ok: true, feedDown: true, activeCount: 1, over30: 0, daysKnown: false, items: [{ address: '88 Example Ave', area: 'Westboro', listingId: 'X0000002', days: null, comingSoon: false }] },
    marketing: { blog: err, marketUpdate: err, video: err, ads: err }, touch: err };
  var prev = window.fetch;
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : input.url, p = url.split('?')[0], body = null;
    if (p === '/api/admin/today') body = state === 'empty' ? empty : (state === 'fail' ? fail : full);
    if (p === '/api/admin/nrg-agent/badge') body = { count: state === 'full' ? 2 : 0, more: false, mode: 'all', lastViewedAt: now - 4 * H };
    if (p === '/api/admin/inbox/needs-action') body = { count: state === 'full' ? 4 : 0, comparisons: 1 };
    if (body) { (window.__mockLog || []).push(((init && init.method) || 'GET') + ' ' + url); return new Promise(function (res) { setTimeout(function () { res(new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } })); }, 40); }); }
    return prev.apply(this, arguments);
  };
  window.addEventListener('load', function () {
    setTimeout(function () { var b = document.querySelector('.admin-nav-item[data-panel="today"]'); if (b) b.click(); }, 200);
  });
})();
