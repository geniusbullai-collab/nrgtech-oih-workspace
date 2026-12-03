// Contact tags preview add-on to mock.js (load after it): the Contacts & Occasions panel with SAMPLE DATA
// (@nrgtech.ca test addresses only) for the three contact sources and an in-memory /api/admin/contact-tags store,
// so Add / Remove / View Details work in the preview without a sign-in or a database. Preview only.
//   (no query)        opens the Contacts tab and ticks 3 contacts so the selection bar shows
//   ?open=add         ... and opens the Add tag modal
//   ?open=remove      ... and opens the Remove tag modal
//   ?open=details     ... and opens View Details of the 5-tag contact (&who=<email> for another one)
//   ?tagfail=1        the tag map request fails: "Tags could not be loaded · Retry"
//   ?quoted=1         adds tags with quotes / an apostrophe (QA 2026-12-02): hers 'q" data-pwn="1' and "Narges's list",
//                     a Follow Up Boss tag '"onmouseover="window.__pwned=1'; they must render as text, never as markup
//   ?merge=1          tag-filter merge preview (2026-12-02): "agent" also on a Mailchimp contact and "AGENT" on two FUB
//                     contacts, so the merged filter must list Agent once (her casing) with a distinct-contact count
//   ?filteropen=1     shows the tag filter as an open list (size = options) so a screenshot can capture its options
(function () {
  var D = 86400000, now = Date.now();
  function iso(ms) { return new Date(ms).toISOString(); }
  var q = new URLSearchParams(location.search), open = q.get('open') || '', who = q.get('who') || 'client.d@nrgtech.ca', tagFail = q.get('tagfail') === '1';
  var website = [
    { name: 'Maria Example', email: 'maria.example@nrgtech.ca', phone: '613-555-0101', source: 'Contact Form', created_at: iso(now - 7 * D) },
    { name: 'Hand-added Client', email: 'hand.added@nrgtech.ca', phone: '', source: 'Added by hand — open house', created_at: iso(now - 12 * D), consent_method: 'in_person', consent_note: 'Signed the open-house sheet', consent_at: iso(now - 12 * D), added_by: 'narges@ottawaidealhomes.ca' },
    { name: 'Client E', email: 'client.e@nrgtech.ca', phone: '', source: 'Ottawa Guide', created_at: iso(now - 2 * D) }
  ];
  function fub(id, name, email, phone, tags, ago, stage) {
    return { id: id, name: name, email: email, phone: phone, source: 'Website', stage: stage || 'Lead', createdAt: iso(now - ago * D), tags: tags, emails: email ? [{ value: email, type: 'home', isPrimary: true }] : [], phones: phone ? [{ value: phone, type: 'mobile', isPrimary: true }] : [], addresses: [], occasions: [], custom: [], other: [], nextOccasion: null };
  }
  var fubContacts = [
    fub(101, 'Client A', 'client.a@nrgtech.ca', '613-555-0102', ['Kanata', 'Buyer'], 40, 'Active Client'),
    fub(102, 'Client B', 'client.b@nrgtech.ca', '613-555-0103', ['Seller'], 90),
    fub(103, 'Client C', 'client.c@nrgtech.ca', '', ['Investor'], 200, 'Past Client'),
    fub(104, 'Client D', 'client.d@nrgtech.ca', '613-555-0104', ['Referral', 'Buyer'], 15, 'Active Client'),
    fub(105, 'Walk-in Visitor', '', '613-555-0105', ['Open house'], 3),
    fub(106, 'Client F', 'client.f@nrgtech.ca', '613-555-0106', [], 300, 'Past Client'),
    fub(107, 'Client G', 'client.g@nrgtech.ca', '', ['Buyer'], 5)
  ];
  var mcContacts = [
    { name: 'Client C', email: 'client.c@nrgtech.ca', phone: '', status: 'subscribed', createdAt: iso(now - 150 * D), tags: ['Newsletter'] },
    { name: 'Client D', email: 'client.d@nrgtech.ca', phone: '613-555-0104', status: 'subscribed', createdAt: iso(now - 10 * D), tags: ['Newsletter'] },
    { name: 'Client H', email: 'client.h@nrgtech.ca', phone: '', status: 'subscribed', createdAt: iso(now - 1 * D), tags: ['Newsletter', 'Ottawa Guide 2026'] },
    { name: 'Client E', email: 'client.e@nrgtech.ca', phone: '', status: 'unsubscribed', createdAt: iso(now - 60 * D), tags: [] }
  ];
  // in-memory contact_tags rows (email, key, tag) in save order: the first casing saved wins
  var rows = [
    ['maria.example@nrgtech.ca', 'past client', 'Past client'],
    ['client.a@nrgtech.ca', 'agent', 'Agent'],
    ['client.d@nrgtech.ca', 'agent', 'Agent'],
    ['client.d@nrgtech.ca', 'lender', 'Lender'],
    ['client.f@nrgtech.ca', 'agent', 'Agent']
  ];
  if (q.get('merge') === '1') {
    mcContacts[0].tags = mcContacts[0].tags.concat(['agent']);          // Client C: Mailchimp "agent" (lowercase)
    fubContacts[1].tags = fubContacts[1].tags.concat(['AGENT']);        // Client B: FUB "AGENT"
    fubContacts[3].tags = fubContacts[3].tags.concat(['AGENT']);        // Client D: FUB "AGENT" on a contact she already tagged Agent -> counted once
  }
  if (q.get('quoted') === '1') {
    rows.push(['client.a@nrgtech.ca', 'q" data-pwn="1', 'q" data-pwn="1'], ['client.d@nrgtech.ca', 'q" data-pwn="1', 'q" data-pwn="1'], ['client.a@nrgtech.ca', "narges's list", "Narges's list"]);
    fubContacts[1].tags = fubContacts[1].tags.concat(['"onmouseover="window.__pwned=1']);
  }
  function summary() {
    var byKey = {}, byEmail = {};
    rows.forEach(function (r) { if (!byKey[r[1]]) byKey[r[1]] = { name: r[2], key: r[1], count: 0 }; byKey[r[1]].count += 1; (byEmail[r[0]] = byEmail[r[0]] || []).push(byKey[r[1]].name); });
    return { ok: true, tags: Object.keys(byKey).map(function (k) { return byKey[k]; }).sort(function (a, b) { return a.name.localeCompare(b.name); }), byEmail: byEmail };
  }
  function norm(s) { var n = String(s || '').split(',').join(' ').split(' ').filter(Boolean).join(' '); return n && n.length <= 30 ? { name: n, key: n.toLowerCase() } : null; }
  function post(body) {
    var emails = (body.emails || []).map(function (e) { return String(e).toLowerCase(); });
    if (!emails.length) return { status: 400, body: { error: 'bad_request' } };
    var s = summary(), tooMany = [], updated = 0;
    emails.forEach(function (email) {
      var have = (s.byEmail[email] || []).map(function (n) { return n.toLowerCase(); });
      var add = (body.add || []).map(norm).filter(function (t) { return t && have.indexOf(t.key) === -1; });
      var rm = (body.remove || []).map(norm).filter(function (t) { return t && have.indexOf(t.key) !== -1; });
      if (have.length - rm.length + add.length > 20) { tooMany.push(email); return; }
      add.forEach(function (t) { var existing = s.tags.filter(function (x) { return x.key === t.key; })[0]; rows.push([email, t.key, existing ? existing.name : t.name]); });
      rm.forEach(function (t) { rows = rows.filter(function (r) { return !(r[0] === email && r[1] === t.key); }); });
      if (add.length || rm.length) updated += 1;
    });
    var after = summary(), byEmail = {};
    emails.forEach(function (e) { byEmail[e] = after.byEmail[e] || []; });
    return { status: 200, body: { ok: true, updated: updated, tooMany: tooMany, tags: after.tags, byEmail: byEmail } };
  }
  var prev = window.fetch;
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : input.url, p = url.split('?')[0];
    var out = null;
    if (p === '/api/admin/subscribers') out = { status: 200, body: { subscribers: website } };
    else if (p === '/api/admin/subscribers/fub') out = { status: 200, body: { contacts: fubContacts, total: fubContacts.length, cachedAt: now - 5 * 60000, stale: false } };
    else if (p === '/api/admin/subscribers/mailchimp') out = { status: 200, body: { contacts: mcContacts, total: mcContacts.length } };
    else if (p === '/api/admin/contact-tags') out = (window.__ctTagFail != null ? window.__ctTagFail : tagFail) ? { status: 503, body: { error: 'upstream_error' } } : (init && init.method === 'POST' ? post(JSON.parse(init.body || '{}')) : { status: 200, body: summary() });
    else if (p === '/api/admin/notes') out = { status: 200, body: init && init.method === 'POST' ? { ok: true } : { notes: [] } };
    else if (p === '/api/admin/inquiries-by-email') out = { status: 200, body: { inquiries: [] } };
    else if (p === '/api/admin/nrg-agent-documents') out = { status: 200, body: { ok: true, documents: [], nrgAgent: 'unavailable' } };
    if (!out) return prev.apply(this, arguments);
    return new Promise(function (res) { setTimeout(function () { res(new Response(JSON.stringify(out.body), { status: out.status, headers: { 'content-type': 'application/json' } })); }, 60); });
  };
  // open the Contacts tab, tick three contacts, then whatever ?open= asks for
  function tick(email) { var cb = document.querySelector('.sub-select[data-email="' + email + '"]'); if (cb && !cb.checked) { cb.click(); } }
  // the filter has filled in when it carries optgroups (contact tags) or named options (tag filter merge)
  function ready() { return document.querySelectorAll('.sub-select[data-email]').length >= 8 && (document.querySelector('#sub-filter-tag optgroup') || document.querySelector('#sub-filter-tag option[data-name]')); }
  // the Today landing page activates itself shortly after load (phase E): keep asking for Contacts until it is the active panel
  var tries = 0;
  var timer = setInterval(function () {
    tries++;
    if (!document.querySelector('.admin-panel.active[data-panel-content="subscribers"]')) { var b = document.querySelector('.admin-nav-item[data-panel="subscribers"]'); if (b) b.click(); if (tries < 60) return; }
    if (!ready() && tries < 60) return;
    clearInterval(timer);
    ['client.a@nrgtech.ca', 'client.b@nrgtech.ca', 'client.d@nrgtech.ca'].forEach(tick);
    setTimeout(function () {
      if (open === 'add') document.getElementById('sub-tag-add-btn').click();
      if (open === 'remove') document.getElementById('sub-tag-remove-btn').click();
      if (open === 'details') {
        var cb = document.querySelector('.sub-select[data-email="' + who + '"]');
        var row = cb && cb.closest('tr');
        var btn = row && row.querySelector('[data-view-sub]');
        if (btn) btn.click();
      }
      if (q.get('tag')) { var pick = document.getElementById('sub-filter-tag'); if (pick) { pick.value = q.get('tag'); pick.dispatchEvent(new Event('change')); } }
      if (q.get('filteropen') === '1') {
        // preview only: a native <select> popup is not part of the page, so show the options as a list for the screenshot
        var sel = document.getElementById('sub-filter-tag');
        if (sel) { sel.size = sel.options.length; sel.style.height = 'auto'; sel.style.minHeight = '0'; sel.style.padding = '6px 12px'; }
      }
      window.__ctPreviewReady = true;
    }, 250);
  }, 100);
})();
