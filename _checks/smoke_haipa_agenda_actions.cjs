// OIH admin (2026-12-07): checks for _checks/patch_haipa_agenda_actions.py (HAIPA Today / This Week "Needs Attention"
// cards open and act). Runs only when applied. Offline: D1, KV and the DOM are mocked; nothing is fetched or written.
// Fixture emails are @nrgtech.ca test addresses.
'use strict';
module.exports = async function haipaAgendaActionsSmoke({ check, vm, assert, src, inlineScriptsParse }) {
  if (src.indexOf('// HAIPA-AGENDA-ACTIONS:BEGIN client') === -1) {
    console.log('  SKIP  HAIPA agenda actions: not applied to this worker.js (see _checks/patch_haipa_agenda_actions.py)');
    return;
  }
  const NAMES = ['handleHaipaAgenda', 'inquiryNeedsYou', 'computeOttawaRange', 'renderAdminDashboardPage', 'FALLBACK_CHROME', 'INQUIRY_NOT_TEST_SQL'];
  const ctx = { console: { log() {}, error() {}, warn() {} }, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, crypto: require('crypto').webcrypto, Intl,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: {} } };
  ctx.globalThis = ctx; vm.createContext(ctx);
  new vm.Script(src.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__T = {' + NAMES.map((n) => `${n}: typeof ${n} === "undefined" ? undefined : ${n}`).join(',') + '};\n', { filename: 'worker.js' }).runInContext(ctx);
  const T = ctx.__T;
  const block = (name) => { const b = src.indexOf('HAIPA-AGENDA-ACTIONS:BEGIN ' + name); const e = src.indexOf('HAIPA-AGENDA-ACTIONS:END ' + name); return b === -1 || e === -1 ? '' : src.slice(src.indexOf('\n', b) + 1, src.lastIndexOf('\n', e)); };

  // --- fixtures (SAMPLE DATA) ---
  const NOW = Date.parse('2026-12-07T15:00:00Z'), H = 3600000, D = 24 * H;
  const LOGIN = 'narges@ottawaidealhomes.ca';
  const ROWS = [
    { id: 301, category: 'contact', name: 'Test Client A', email: 'client-a@nrgtech.ca', phone: '613-555-0101', message: 'Hello, I would like to see 12 Test Street this weekend.', status: 'new', created_at: NOW - 2 * H, details_json: null, folder: null },
    { id: 302, category: 'listing_inquiry', name: 'Test Client B', email: 'client-b@nrgtech.ca', phone: null, message: 'Is this still available?', status: 'replied', created_at: NOW - 5 * H, details_json: JSON.stringify({ address: '251 Tofino Private, Ottawa', price: 650000, beds: 3, baths: 2, listingId: 'X1234567' }), folder: 'inbox' },
    { id: 303, category: 'home_evaluation', name: 'Test Client C', email: 'client-c@nrgtech.ca', phone: null, message: 'Evaluate my home please. '.repeat(20), status: 'new', created_at: NOW - 3 * D, details_json: null, folder: null },
  ];

  await check('HAIPA agenda: all seven blocks in place; page blocks template-safe; admin dashboard inline scripts parse; no hard delete added', () => {
    for (const n of ['client', 'css', 'query', 'flag', 'cards', 'render', 'tabs']) assert(src.indexOf('HAIPA-AGENDA-ACTIONS:BEGIN ' + n) !== -1, 'block missing: ' + n);
    for (const n of ['client', 'cards', 'render', 'tabs', 'css']) { const t = block(n); assert(t.length > 0, n); assert(t.indexOf('\\') === -1 && t.indexOf('`') === -1 && t.indexOf('${') === -1, 'template-literal rule broken in ' + n); }
    const html = T.renderAdminDashboardPage(T.FALLBACK_CHROME, { name: 'Narges' });
    assert(inlineScriptsParse(html, 'admin dashboard (HAIPA agenda)') >= 1);
    assert(html.indexOf('function haInquiryCardHtml(inq)') !== -1 && html.indexOf('function haWireAgendaInquiries(el, range)') !== -1, 'page helpers not rendered');
    assert(html.indexOf('.haipa-agenda-list .ha-inq { cursor:pointer; }') !== -1, 'css not rendered');
    assert(block('client').indexOf('inquiries/delete') === -1 && block('query').indexOf('DELETE') === -1, 'no delete path is part of this add-on');
    assert(block('tabs').indexOf("if (name === 'today' || name === 'week') { haipaSubLoaded[name] = true; loadHaipaAgenda(name); }") !== -1, 'agenda tabs reload on every visit');
  });

  await check('HAIPA agenda API: full rows, open items only (no closed / archived / Test folder), needs_you from the badge rule, drafts + subscribers untouched', async () => {
    const sqls = [];
    const kv = { async get(k) { if (k === 'admin:session:tok') return LOGIN; if (k === 'admin:user:' + LOGIN) return JSON.stringify({ name: 'Narges', email: LOGIN }); return null; }, async put() { throw new Error('KV write'); }, async delete() { throw new Error('KV write'); } };
    const db = { prepare(q) { sqls.push(q); let a = []; const st = { bind(...b) { a = b; return st; },
      async run() { return { meta: { changes: 0 } }; },
      async first() { if (/FROM subscribers/.test(q)) return { n: 4 }; if (/PRAGMA|sqlite_master/.test(q)) return null; return null; },
      async all() {
        if (/^SELECT \* FROM inquiries/.test(q)) { assert.equal(a.length, 2, 'two time binds'); return { results: ROWS }; }
        if (/FROM haipa_drafts/.test(q)) return { results: [{ id: 9, type: 'follow_up_email', target_email: 'client-a@nrgtech.ca', subject: 'Following up', status: 'pending', created_at: NOW - H }] };
        if (/PRAGMA table_info/.test(q)) return { results: [{ name: 'folder' }] };
        return { results: [] };
      } }; return st; } };
    const env = { BLOG_KV: kv, OIH_DB: db };
    const req = new Request('https://ottawaidealhomes.ca/api/admin/haipa/agenda?range=today', { headers: { cookie: 'admin_session=tok' } });
    const res = await T.handleHaipaAgenda(req, env);
    assert.equal(res.status, 200);
    const j = await res.json();
    const inqSql = sqls.filter((q) => /^SELECT \* FROM inquiries/.test(q))[0];
    assert(inqSql, 'inquiry query ran: ' + JSON.stringify(sqls));
    assert(inqSql.indexOf("(status = 'new' OR (created_at >= ? AND created_at <= ?))") !== -1, 'new-or-in-range kept: ' + inqSql);
    assert(inqSql.indexOf("status NOT IN ('closed', 'archived')") !== -1, 'closed/archived excluded: ' + inqSql);
    assert(inqSql.indexOf(T.INQUIRY_NOT_TEST_SQL) !== -1, 'Test folder excluded: ' + inqSql);
    assert(inqSql.indexOf('ORDER BY created_at DESC LIMIT 30') !== -1);
    assert.equal(j.newInquiries.length, 3);
    assert.deepEqual(j.newInquiries.map((r) => r.needs_you), [true, false, true], 'needs_you per row: ' + JSON.stringify(j.newInquiries.map((r) => [r.id, r.status, r.needs_you])));
    for (const k of ['phone', 'details_json', 'folder', 'email', 'message', 'status', 'created_at']) assert(k in j.newInquiries[0], 'full row carries ' + k);
    assert.equal(j.newInquiries[1].details_json, ROWS[1].details_json);
    assert.equal(j.pendingDrafts.length, 1); assert.equal(j.newSubscriberCount, 4); assert.equal(j.range, 'today');
    assert.equal(T.inquiryNeedsYou(ROWS[1]).needs, false);
    // Signed out: 401, nothing queried.
    sqls.length = 0;
    const out = await T.handleHaipaAgenda(new Request('https://ottawaidealhomes.ca/api/admin/haipa/agenda?range=week'), env);
    assert.equal(out.status, 401); assert.equal(sqls.length, 0);
  });

  // --- page script: run the client block with the dashboard helpers stubbed ---
  const calls = [];
  const fakeOverlay = { style: { display: 'none' } };
  let observerCb = null;
  const pctx = { console: { log() {}, error() {} }, Array, String, Object, JSON, Date, Math, Number, Boolean, parseInt, isFinite,
    document: { getElementById: (id) => (id === 'inquiry-detail-overlay' ? fakeOverlay : null) },
    MutationObserver: function (cb) { observerCb = cb; return { observe(node, opts) { calls.push(['observe', node === fakeOverlay, JSON.stringify(opts)]); } }; },
    parseDetails: (it) => { if (!it.details_json) return null; try { return JSON.parse(it.details_json); } catch (e) { return null; } },
    escHtmlAdmin: (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'),
    fmtDate: (ts) => 'DATE(' + ts + ')',
    CATEGORY_LABELS: { contact: 'Contact Form', listing_inquiry: 'Listing Inquiry', home_evaluation: 'Home Evaluation' },
    statusBadgeHtml: (it) => '<span class="badge">STATUS:' + it.status + '</span>',
    statusSelectHtml: (it, domId) => '<select class="inq-status-select" data-stop="1" data-inquiry-id="' + it.id + '"><option>' + it.status + '</option></select>',
    listingCardPreview: (d) => (d && d.address ? '<div class="preview">' + d.address + '</div>' : ''),
    haipaSubLoaded: { today: true, week: false },
    loadHaipaAgenda: (r) => calls.push(['loadHaipaAgenda', r]),
    openInquiryDetail: (it) => { calls.push(['openInquiryDetail', it.id]); fakeOverlay.style.display = 'flex'; },
    openReplyComposer: (email, done) => calls.push(['openReplyComposer', email, typeof done]),
    setInquiryStatus: (id, status, done) => { calls.push(['setInquiryStatus', id, status]); done(); },
    moveInquiryFolder: (ids, folder, done) => { calls.push(['moveInquiryFolder', JSON.stringify(ids), folder]); done(); },
    nxOpenInbox: (opts) => calls.push(['nxOpenInbox', JSON.stringify(opts)]),
    activatePanel: (p) => calls.push(['activatePanel', p]),
    openHaipaPopup: (title, context) => calls.push(['openHaipaPopup', title, context]),
    haipaContextForInquiry: (it, d) => 'CTX#' + it.id + (d && d.address ? '@' + d.address : ''),
  };
  pctx.globalThis = pctx; vm.createContext(pctx);
  new vm.Script(block('client'), { filename: 'haipa-agenda-client.js' }).runInContext(pctx);

  await check('HAIPA agenda cards: name, contact line, Needs-you marker, category + status badges, listing preview, 220-char message, Open / Reply / Call / status / Archive / Move to Test / Show in Inbox / HAIPA; no email = no Reply; no phone = no Call', () => {
    const rows = JSON.parse(JSON.stringify(ROWS)); rows[0].needs_you = true; rows[1].needs_you = false; rows[2].needs_you = true;
    const a = pctx.haInquiryCardHtml(rows[0]);
    assert(a.indexOf('class="item-card ha-inq nx-needs" data-ha-id="301" tabindex="0" role="button"') !== -1, 'card open: ' + a.slice(0, 160));
    assert(a.indexOf('<p class="item-name">Test Client A</p>') !== -1);
    assert(a.indexOf('client-a@nrgtech.ca &middot; 613-555-0101 &middot; DATE(' + rows[0].created_at + ')') !== -1, 'contact line');
    assert(a.indexOf('<span class="badge nx-badge">Needs you</span>') !== -1, 'needs-you marker');
    assert(a.indexOf('<span class="badge badge-cat">Contact Form</span><span class="badge">STATUS:new</span>') !== -1, 'badges');
    assert(a.indexOf('12 Test Street this weekend.') !== -1 && a.indexOf('&hellip;') === -1, 'short message in full');
    for (const act of ['open', 'reply', 'archive', 'test', 'inbox', 'haipa']) assert(a.indexOf('data-ha-act="' + act + '" data-stop="1"') !== -1, 'button ' + act);
    assert(a.indexOf('<button type="button" class="primary" data-ha-act="open" data-stop="1">Open</button>') !== -1);
    assert(a.indexOf('<a class="m-only" data-stop="1" href="tel:6135550101">Call</a>') !== -1, 'phone call link');
    assert(a.indexOf('class="inq-status-select" data-stop="1" data-inquiry-id="301"') !== -1, 'status dropdown');
    assert(a.indexOf('class="haipa-item-btn" data-ha-act="haipa"') !== -1);
    const b = pctx.haInquiryCardHtml(rows[1]);
    assert(b.indexOf('ha-inq nx-needs') === -1 && b.indexOf('nx-badge') === -1, 'replied row carries no marker');
    assert(b.indexOf('<div class="preview">251 Tofino Private, Ottawa</div>') !== -1, 'listing preview');
    assert(b.indexOf('tel:') === -1, 'no phone, no Call');
    assert(b.indexOf('Listing Inquiry') !== -1);
    const c = pctx.haInquiryCardHtml(rows[2]);
    assert(c.indexOf('&hellip;</p>') !== -1, 'long message is cut with an ellipsis');
    assert(c.split('Evaluate my home please.').length - 1 <= 9, 'cut at 220 characters');
    const noEmail = pctx.haInquiryCardHtml(Object.assign({}, rows[0], { email: null, name: null }));
    assert(noEmail.indexOf('data-ha-act="reply"') === -1, 'no email, no Reply');
    assert(noEmail.indexOf('<p class="item-name">Unknown</p>') !== -1);
    const xss = pctx.haInquiryCardHtml(Object.assign({}, rows[0], { name: '<img src=x onerror=alert(1)>', message: '<script>bad()</script>' }));
    assert(xss.indexOf('<img') === -1 && xss.indexOf('<script>') === -1, 'escaped');
  });

  await check('HAIPA agenda wiring: card click / Enter opens the Inbox popup and the popup closing re-reads the open agenda tabs; buttons: Open, Reply (re-read on sent), Archive -> archived, Move to Test, Show in Inbox deep link, HAIPA with context; status change re-reads; data-stop buttons do not open the card', () => {
    const rows = JSON.parse(JSON.stringify(ROWS)); rows[0].needs_you = true;
    pctx.haAgendaRows.today = rows;
    const mkNode = (attrs, card) => { const n = { attrs, h: {}, disabled: false, addEventListener(t, f) { n.h[t] = f; }, getAttribute(k) { return attrs[k] == null ? null : attrs[k]; }, closest() { return card || n; } }; return n; };
    const card = mkNode({ 'data-ha-id': '301' });
    const btn = {}; for (const act of ['open', 'reply', 'archive', 'test', 'inbox', 'haipa']) btn[act] = mkNode({ 'data-ha-act': act, 'data-stop': '1' }, card);
    const sel = mkNode({ 'data-inquiry-id': '301', 'data-stop': '1' }, card); sel.value = 'replied';
    const el = { querySelectorAll(q) {
      if (q === '.ha-inq') return [card];
      if (q === '.ha-inq [data-stop="1"]') return Object.keys(btn).map((k) => btn[k]).concat([sel]);
      if (q === '.ha-inq [data-ha-act]') return Object.keys(btn).map((k) => btn[k]);
      if (q === '.ha-inq .inq-status-select') return [sel];
      throw new Error('unexpected selector ' + q);
    } };
    calls.length = 0;
    pctx.haWireAgendaInquiries(el, 'today');
    assert(card.h.click && card.h.keydown && sel.h.change, 'handlers attached');
    for (const k of Object.keys(btn)) assert(btn[k].h.click, 'button handler ' + k);
    // Card click: popup opens; overlay observed; closing it re-reads Today (the only loaded agenda tab).
    card.h.click();
    assert.deepEqual(calls.slice(0, 2), [['observe', true, '{"attributes":true,"attributeFilter":["style"]}'], ['openInquiryDetail', 301]], JSON.stringify(calls));
    assert(observerCb, 'observer wired');
    observerCb(); // open -> stays open: nothing
    fakeOverlay.style.display = 'none'; observerCb();
    assert.deepEqual(calls.slice(2), [['loadHaipaAgenda', 'today']], 'popup close re-reads: ' + JSON.stringify(calls.slice(2)));
    fakeOverlay.style.display = 'none'; observerCb(); // closed again with no popup from here: nothing
    assert.equal(calls.length, 3);
    // A popup opened from the Inbox itself (not from here) closing must not re-read.
    fakeOverlay.style.display = 'flex'; observerCb(); fakeOverlay.style.display = 'none'; observerCb();
    assert.equal(calls.length, 3, 'foreign popup close ignored');
    // Enter / Space on the card itself opens; a key on a child does not; other keys do nothing.
    calls.length = 0; let prevented = 0;
    card.h.keydown({ key: 'Enter', target: card, preventDefault() { prevented++; } });
    card.h.keydown({ key: ' ', target: btn.open, preventDefault() { prevented++; } });
    card.h.keydown({ key: 'a', target: card, preventDefault() { prevented++; } });
    assert.deepEqual(calls, [['openInquiryDetail', 301]]); assert.equal(prevented, 1);
    // Buttons.
    calls.length = 0; fakeOverlay.style.display = 'none';
    btn.open.h.click(); assert.deepEqual(calls, [['openInquiryDetail', 301]]);
    calls.length = 0; btn.reply.h.click(); assert.deepEqual(calls, [['openReplyComposer', 'client-a@nrgtech.ca', 'function']]);
    calls.length = 0; btn.archive.h.click(); assert.deepEqual(calls, [['setInquiryStatus', 301, 'archived'], ['loadHaipaAgenda', 'today']]); assert.equal(btn.archive.disabled, true);
    calls.length = 0; btn.test.h.click(); assert.deepEqual(calls, [['moveInquiryFolder', '[301]', 'test'], ['loadHaipaAgenda', 'today']]); assert.equal(btn.test.disabled, true);
    calls.length = 0; btn.inbox.h.click(); assert.deepEqual(calls, [['nxOpenInbox', '{"id":301}']]);
    calls.length = 0; btn.haipa.h.click(); assert.deepEqual(calls, [['openHaipaPopup', 'Inquiry from Test Client A', 'CTX#301']]);
    calls.length = 0; sel.h.change(); assert.deepEqual(calls, [['setInquiryStatus', '301', 'replied'], ['loadHaipaAgenda', 'today']]);
    // Both agenda tabs loaded: a re-read hits both. Without nxOpenInbox: Show in Inbox falls back to the Inbox panel.
    pctx.haipaSubLoaded.week = true; calls.length = 0; pctx.haReloadAgendas(); assert.deepEqual(calls, [['loadHaipaAgenda', 'today'], ['loadHaipaAgenda', 'week']]);
    const saved = pctx.nxOpenInbox; pctx.nxOpenInbox = undefined; calls.length = 0; btn.inbox.h.click(); assert.deepEqual(calls, [['activatePanel', 'inbox']]); pctx.nxOpenInbox = saved;
    // A card whose id is not in the list (the list is captured when the cards are wired; a re-read replaces the cards) does nothing.
    const ghost = mkNode({ 'data-ha-id': '999' }); const ghostBtn = mkNode({ 'data-ha-act': 'archive', 'data-stop': '1' }, ghost);
    pctx.haWireAgendaInquiries({ querySelectorAll(q) { return q === '.ha-inq' ? [ghost] : q === '.ha-inq [data-ha-act]' ? [ghostBtn] : []; } }, 'today');
    calls.length = 0; ghost.h.click(); ghostBtn.h.click(); assert.equal(calls.length, 0, 'unknown card ignored');
    // data-stop handlers stop propagation.
    let stopped = 0; btn.reply.h.click.call(btn.reply); // the act handler, already covered
    const stopH = (function () { const n = mkNode({ 'data-stop': '1' }, card); el.querySelectorAll = (q) => (q === '.ha-inq [data-stop="1"]' ? [n] : []); pctx.haWireAgendaInquiries(el, 'today'); return n; })();
    stopH.h.click({ stopPropagation() { stopped++; } }); assert.equal(stopped, 1);
  });
};
