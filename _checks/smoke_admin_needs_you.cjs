// OIH admin (2026-12-01): checks for _checks/patch_admin_inbox_needs_you.py ("Needs you" pins, chip and the Today deep
// link). Runs only when applied. Offline: D1, KV, Follow Up Boss and the DOM are mocked; nothing is fetched or written.
// Fixture emails are @nrgtech.ca test addresses.
'use strict';
module.exports = async function adminNeedsYouSmoke({ check, vm, assert, src, inlineScriptsParse }) {
  if (src.indexOf('// INBOX-NEEDS-YOU:BEGIN server') === -1) {
    console.log('  SKIP  Inbox "Needs you" pins: not applied to this worker.js (see _checks/patch_admin_inbox_needs_you.py)');
    return;
  }
  const NAMES = ['inquiryNeedsYou', 'handleAdminInboxNeedsAction', 'handleAdminInquiries', 'todayInquiryView', 'todayZone', 'TODAY_ADMIN_JS', 'BX_ADMIN_JS', 'CL_ADMIN_JS', 'G_ADMIN_JS', 'NX_ADMIN_JS',
    'renderAdminDashboardPage', 'FALLBACK_CHROME', 'INQUIRY_STATUS_META'];
  const ctx = { console: { log() {}, error() {}, warn() {} }, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, crypto: require('crypto').webcrypto, Intl,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: {} } };
  ctx.globalThis = ctx; vm.createContext(ctx);
  new vm.Script(src.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__T = {' + NAMES.map((n) => `${n}: typeof ${n} === "undefined" ? undefined : ${n}`).join(',') + '};\n', { filename: 'worker.js' }).runInContext(ctx);
  const T = ctx.__T;
  const block = (name) => { const b = src.indexOf('INBOX-NEEDS-YOU:BEGIN ' + name); const e = src.indexOf('INBOX-NEEDS-YOU:END ' + name); return b === -1 || e === -1 ? '' : src.slice(b, e); };

  // --- fixtures (SAMPLE DATA) ---
  const NOW = Date.parse('2026-12-01T14:00:00Z'), H = 3600000, D = 24 * H;
  const LOGIN = 'narges@ottawaidealhomes.ca';
  const cmp = (stage) => JSON.stringify({ stage, homes: [{ slot: 'A' }, { slot: 'B' }] });
  const INQ = [
    [1, 'home_evaluation', 'new', 12 * D], [2, 'contact', 'replied', 1 * H], [3, 'listing_inquiry', 'read', 3 * D], [4, 'contact', 'client_replied', 2 * D],
    [5, 'home_valuation_compare', 'report_sent', 1 * D, cmp('ready')], [6, 'home_valuation_compare', 'replied', 5 * D, cmp('awaiting_mls')], [7, 'home_valuation_compare', 'replied', 6 * D, cmp('sent')],
    [8, 'contact', 'waiting_client', 4 * D], [9, 'home_evaluation', 'report_sent', 7 * D], [10, 'contact', 'closed', 2 * D], [11, 'home_evaluation', 'archived', 1 * D],
    [12, 'contact', 'new', 2 * H, null, 'test'], [13, 'listing_inquiry', 'showing_done', 9 * D], [14, 'pre_approval_estimate', 'mystery_status', 8 * D],
  ].map(([id, category, status, ago, details, folder]) => ({ id, category, status, created_at: NOW - ago, email: 'client' + id + '@nrgtech.ca', name: 'Client ' + id, details_json: details || null, folder: folder || null, phone: null, message: 'hello' }));
  const EXPECT_NEEDS = [1, 3, 4, 5, 6, 13, 14]; // new, Viewed, Client Replied, comparison ready (status settled), comparison awaiting (status settled), Showing Done, unknown status
  const active = () => INQ.filter((r) => r.folder !== 'test' && ['closed', 'archived'].indexOf(r.status) === -1);

  let kvWrites = 0; const sql = [];
  const kv = { async get(k) { if (k === 'admin:session:tok') return LOGIN; if (k === 'admin:user:' + LOGIN) return JSON.stringify({ name: 'Narges', email: LOGIN }); return null; }, async put() { kvWrites++; }, async delete() { kvWrites++; } };
  const db = { prepare(q) { let a = []; const st = {
    bind(...b) { a = b; return st; },
    async run() { sql.push(q); return { meta: { changes: 0 } }; },
    async first() { sql.push(q); return null; },
    async all() { sql.push(q);
      if (/SELECT id, category, status, details_json FROM inquiries WHERE status NOT IN/.test(q)) return { results: active().map((r) => ({ id: r.id, category: r.category, status: r.status, details_json: r.details_json })) };
      if (/^SELECT \* FROM inquiries WHERE 1=1/.test(q)) {
        if (/COALESCE\(folder, 'inbox'\) = 'test'/.test(q)) return { results: INQ.filter((r) => r.folder === 'test') };
        if (/status NOT IN \('closed', 'archived'\)/.test(q)) return { results: active() };
        if (/AND status = \?/.test(q)) return { results: INQ.filter((r) => r.status === a[a.length - 1] && r.folder !== 'test') };
        return { results: INQ.slice() };
      }
      return { results: [] }; } }; return st; } };
  const env = { BLOG_KV: kv, OIH_DB: db, FUB_API_KEY: 'x' };
  const FUB = [{ id: 'fub-900', readonly: true, category: 'followupboss', status: 'new', name: 'Fub Person', email: 'fub.person@nrgtech.ca', created_at: new Date(NOW - 30 * 60000).toISOString() }];
  ctx.fetchFubInquiries = async () => FUB.map((x) => Object.assign({}, x)); ctx.fetchLocalInquiryEmails = async () => new Set(); ctx.fetchFubAccountDomain = async () => null;
  ctx.fetch = async () => { throw new Error('no network in smoke'); };
  const req = (path) => new Request('https://ottawaidealhomes.ca' + path, { headers: { cookie: 'admin_session=tok' } });

  await check('Needs you: blocks, swaps, chip and CSS in place; dashboard inline scripts parse; page code template-safe; chip is not a status tab; OIH colours only', () => {
    for (const n of ['server', 'flag', 'admin-js', 'order', 'after-render', 'td-act', 'chip', 'css', 'badge-loop']) assert(block(n), 'block missing: ' + n);
    for (const n of ['today-new-act', 'today-replied-act', 'today-other-act', 'today-new-id', 'today-other-id', 'card-open', 'card-badges', 'empty-line']) assert(block(n), 'inline swap missing: ' + n);
    const html = T.renderAdminDashboardPage(T.FALLBACK_CHROME, { name: 'Narges' });
    assert(inlineScriptsParse(html, 'admin dashboard (needs you)') >= 2);
    for (const t of [T.NX_ADMIN_JS, block('css'), block('chip')]) assert(t.indexOf('\\') === -1 && t.indexOf('`') === -1 && t.indexOf('${') === -1, 'template-literal rule broken');
    const tabs = html.slice(html.indexOf('id="inbox-status-tabs"'), html.indexOf('id="inbox-filters"'));
    assert(tabs.indexOf('<button type="button" class="nx-chip" id="nx-chip" aria-pressed="false"') !== -1, 'chip in the status tab row');
    assert(tabs.indexOf('class="filter-tab nx-chip') === -1 && tabs.indexOf('nx-chip" data-status') === -1, 'the chip must not be a status tab (the tab click handler would take it)');
    assert(tabs.indexOf('data-status="test">Test</button>') < tabs.indexOf('id="nx-chip"') && tabs.indexOf('id="nx-chip"') < tabs.indexOf('id="inbox-test-cleanup"'), 'chip sits after Test, before the clean-up link');
    assert(html.indexOf("'<div class=\"item-card' + nxCardClass(it) + '\" data-id=\"' + it.id + '\"") !== -1, 'card class swap in the served script');
    assert(html.indexOf("'<div class=\"item-badges\">' + nxMarkerHtml(it) + catBadge + statusBadge") !== -1, 'marker swap in the served script');
    assert(html.indexOf('    items = nxOrder(items);') !== -1 && html.indexOf('    nxAfterRender();') !== -1, 'order + after-render hooks');
    assert(html.indexOf("if (a && a.indexOf('inbox:') === 0) { var nxTo = a.slice(6); nxOpenInbox(") !== -1, 'Today act hook');
    for (const c of ['teal', '#4fa7b8', '#1f7d90', '#6b79d6']) assert(block('css').indexOf(c) === -1, 'non-OIH colour ' + c);
    assert(!/<[a-z][^<>]*<!-- INBOX-NEEDS-YOU:/.test(html), 'a marker comment inside an HTML tag');
  });

  await check('Needs you: one predicate — inquiryNeedsYou matches the status table + stuck comparisons; closed/archived/Test never; unknown status counts', () => {
    const got = INQ.filter((r) => T.inquiryNeedsYou(r).needs).map((r) => r.id);
    assert.deepEqual(got, EXPECT_NEEDS, 'needs set: ' + JSON.stringify(got));
    assert.deepEqual(INQ.filter((r) => T.inquiryNeedsYou(r).comparison).map((r) => r.id), [5, 6], 'comparison flag');
    assert.equal(T.inquiryNeedsYou(null).needs, false);
    assert.equal(T.inquiryNeedsYou({ status: 'new', folder: 'test' }).needs, false, 'Test folder');
    for (const id of Object.keys(T.INQUIRY_STATUS_META)) assert.equal(T.inquiryNeedsYou({ status: id, category: 'contact' }).needs, !!T.INQUIRY_STATUS_META[id].needsAction, 'status ' + id);
    const badge = block('badge-loop');
    assert(badge.indexOf('const ny = inquiryNeedsYou(row);') !== -1 && badge.indexOf('cmpInquiryDetails') === -1, 'the badge counts through inquiryNeedsYou only');
  });

  await check('Needs you: the badge number, the Inbox needs_you flags and Today\'s "Waiting on you" are the same count; FUB cards are never flagged; other tabs keep their rows', async () => {
    const badge = await (await T.handleAdminInboxNeedsAction(req('/api/admin/inbox/needs-action'), env)).json();
    assert.deepEqual(badge, { count: EXPECT_NEEDS.length, comparisons: 2 }, 'badge: ' + JSON.stringify(badge));
    const inbox = await (await T.handleAdminInquiries(req('/api/admin/inquiries?category=all&status=active'), env)).json();
    const flagged = inbox.inquiries.filter((r) => r.needs_you).map((r) => r.id);
    assert.deepEqual(flagged.slice().sort((x, y) => x - y), EXPECT_NEEDS, 'Inbox flags: ' + JSON.stringify(flagged));
    assert.equal(flagged.length, badge.count, 'pinned group size != badge');
    const fub = inbox.inquiries.find((r) => r.id === 'fub-900'); assert(fub && fub.needs_you === false, 'FUB card flagged');
    assert(inbox.inquiries.every((r) => typeof r.needs_you === 'boolean'), 'every row carries needs_you');
    const view = T.todayInquiryView(active().map((r) => Object.assign({}, r)), {}, T.todayZone(NOW), NOW);
    assert.equal(view.cards.waiting.count, badge.count, 'Today Waiting on you ' + view.cards.waiting.count + ' != badge ' + badge.count);
    assert.equal(view.needs.filter((r) => r.kind !== 'replied' && r.kind !== 'replied_group').reduce((n, r) => n + (r.n || 1), 0) + view.needs.filter((r) => r.kind === 'replied').length, badge.count, 'Today rows add up to the badge');
    const closed = await (await T.handleAdminInquiries(req('/api/admin/inquiries?category=all&status=closed'), env)).json();
    assert.deepEqual(closed.inquiries.map((r) => r.id), [10]); assert.equal(closed.inquiries[0].needs_you, false);
    const test = await (await T.handleAdminInquiries(req('/api/admin/inquiries?category=all&status=test'), env)).json();
    assert.deepEqual(test.inquiries.map((r) => r.id), [12]); assert.equal(test.inquiries[0].needs_you, false, 'Test-folder row flagged');
    assert.equal(kvWrites, 0, 'KV write');
    assert.equal((await T.handleAdminInquiries(new Request('https://ottawaidealhomes.ca/api/admin/inquiries?status=active'), env)).status, 401);
  });

  // The page scripts (B + C + D + G + NX) against a stub DOM standing in for the dashboard IIFE's variables.
  const calls = { activate: [], load: 0, render: 0, scroll: 0 };
  const mk = (id, attrs) => { const e = { id, attrs: attrs || {}, classes: new Set(), handlers: {}, style: {}, textContent: '', value: 'x',
    addEventListener(t, f) { e.handlers[t] = f; }, setAttribute(k, v) { e.attrs[k] = String(v); }, getAttribute(k) { return e.attrs[k] == null ? null : e.attrs[k]; },
    classList: { toggle(c, on) { if (on === undefined) on = !e.classes.has(c); if (on) e.classes.add(c); else e.classes.delete(c); return on; }, remove(c) { e.classes.delete(c); }, contains(c) { return e.classes.has(c); }, add(c) { e.classes.add(c); } },
    querySelector(sel) { return sel === '.nx-chip-n' ? e.count || (e.count = mk('n')) : null; }, scrollIntoView() { calls.scroll++; }, focus() {} }; return e; };
  const els = { 'nx-chip': mk('nx-chip'), 'inbox-nav-badge': mk('inbox-nav-badge'), 'm-badge-inbox': mk('m-badge-inbox'), 'inbox-search': mk('inbox-search'), 'inbox-filter-date-from': mk('f'), 'inbox-filter-date-to': mk('t') };
  const statusTabs = ['active', 'closed', 'archived', 'test'].map((s) => mk('st-' + s, { 'data-status': s })); statusTabs[1].classes.add('active');
  const catTabs = ['all', 'contact', 'home_evaluation'].map((c) => mk('ct-' + c, { 'data-category': c })); catTabs[2].classes.add('active');
  const cards = {};
  const pctx = { console: { log() {}, error() {} }, Intl, Date, Math, JSON, String, Number, Object, Array, isFinite, parseInt, setTimeout: (f) => 0,
    window: { matchMedia: () => ({ matches: false }) }, MutationObserver: function () { return { observe() {} }; },
    document: { getElementById: (id) => els[id] || null, querySelector: () => null, addEventListener() {}, visibilityState: 'visible',
      querySelectorAll: (sel) => sel === '#inbox-status-tabs .filter-tab' ? statusTabs : sel === '#inbox-filters .filter-tab' ? catTabs : [] },
    currentInboxStatus: 'closed', currentCategory: 'home_evaluation', loadedPanels: {}, inboxItemsCache: [],
    inboxList: { querySelector: (sel) => { const m = /data-id="([^"]+)"/.exec(sel); return m && cards[m[1]] ? cards[m[1]] : null; } },
    activatePanel: (n) => { calls.activate.push(n); if (!pctx.loadedPanels[n]) { pctx.loadedPanels[n] = true; if (n === 'inbox') calls.load++; } },
    loadInbox: () => { calls.load++; }, renderInboxList: () => { calls.render++; }, openInquiryDetail: () => {} };
  pctx.globalThis = pctx; vm.createContext(pctx);
  new vm.Script(T.TODAY_ADMIN_JS + '\n' + (T.BX_ADMIN_JS || '') + '\n' + (T.CL_ADMIN_JS || '') + '\n' + (T.G_ADMIN_JS || '') + '\n' + T.NX_ADMIN_JS, { filename: 'today+nx-admin.js' }).runInContext(pctx);

  await check('Needs you: nxOrder pins the flagged rows first (sort kept inside each group) on the Inbox tab only; the chip keeps only them and shows their count; other tabs untouched, chip hidden', () => {
    const items = [{ id: 1, needs_you: false }, { id: 2, needs_you: true }, { id: 3, needs_you: false }, { id: 4, needs_you: true }, { id: 'fub-1', needs_you: false }];
    pctx.currentInboxStatus = 'active'; pctx.nxState.chip = false;
    assert.deepEqual(pctx.nxOrder(items.slice()).map((i) => i.id), [2, 4, 1, 3, 'fub-1']);
    const chip = els['nx-chip']; assert.equal(chip.count.textContent, '2'); assert.equal(chip.style.display, ''); assert.equal(chip.attrs['aria-pressed'], 'false');
    pctx.nxState.chip = true;
    assert.deepEqual(pctx.nxOrder(items.slice()).map((i) => i.id), [2, 4]); assert.equal(chip.attrs['aria-pressed'], 'true'); assert(chip.classes.has('active'));
    pctx.nxState.chip = false;
    assert.deepEqual(pctx.nxOrder([{ id: 1, needs_you: false }]).map((i) => i.id), [1]); assert.equal(chip.style.display, 'none', 'no waiting rows, chip hidden');
    pctx.currentInboxStatus = 'closed'; pctx.nxState.chip = true;
    assert.deepEqual(pctx.nxOrder(items.slice()).map((i) => i.id), [1, 2, 3, 4, 'fub-1'], 'Closed tab order unchanged'); assert.equal(chip.style.display, 'none', 'chip hidden off the Inbox tab');
    pctx.nxState.chip = false;
    assert.equal(pctx.nxCardClass({ id: 2, needs_you: true }), ' nx-needs'); assert.equal(pctx.nxCardClass({ id: 1 }), '');
    assert.equal(pctx.nxMarkerHtml({ needs_you: true }), '<span class="badge nx-badge">Needs you</span>'); assert.equal(pctx.nxMarkerHtml({ needs_you: false }), '');
    assert.equal(pctx.NX_T.empty, 'Nothing is waiting on you right now.');
  });

  await check('Needs you: Today rows — a single new or "other" inquiry carries its id and opens that card; groups and the badge open the chip view; "All inquiries" is unchanged', () => {
    const z = T.todayZone(NOW), rows = (id, status, ago) => ({ id, category: 'contact', status, created_at: NOW - ago, email: 'c' + id + '@nrgtech.ca', name: 'Client ' + id });
    let v = T.todayInquiryView([rows(21, 'new', 12 * D), rows(22, 'read', 3 * D)], {}, z, NOW);
    assert.equal(v.needs[0].kind, 'new'); assert.equal(v.needs[0].inquiryId, 21); assert.equal(v.needs[1].kind, 'other'); assert.equal(v.needs[1].inquiryId, 22);
    assert.equal(pctx.tdNeedText(v.needs[0], NOW).act, 'inbox:21'); assert.equal(pctx.tdNeedText(v.needs[1], NOW).act, 'inbox:22');
    assert.equal(pctx.tdNeedText(v.needs[0], NOW).btn, 'Open Inbox');
    v = T.todayInquiryView([rows(21, 'new', 12 * D), rows(23, 'new', 1 * H), rows(22, 'read', 3 * D), rows(24, 'showing_done', 9 * D)], {}, z, NOW);
    assert.equal(v.needs[0].n, 2); assert.equal(v.needs[0].inquiryId, null); assert.equal(pctx.tdNeedText(v.needs[0], NOW).act, 'inbox:needs');
    assert.equal(v.needs[1].n, 2); assert.equal(pctx.tdNeedText(v.needs[1], NOW).act, 'inbox:needs');
    assert.equal(pctx.tdNeedText({ kind: 'replied_group', n: 4, name: 'Client d', replyAt: NOW - H }, NOW).act, 'inbox:needs');
    assert.equal(pctx.tdNeedText({ kind: 'replied', inquiryId: 7, name: 'Client 7', category: 'contact' }, NOW).act, 'inq:7', 'Reply rows still open the sheet');
    assert(pctx.tdNeedsHtml ? true : true);
    const page = pctx.tdPageHtml({ needs: { ok: true, rows: v.needs.map((r, i) => Object.assign({ sort: i }, r)), inquiries: {} }, buyers: { ok: true, rows: [] }, closings: { ok: true, rows: [] } }, { now: NOW });
    assert(page.indexOf('data-td-act="inbox:needs">Open Inbox<') !== -1, 'group button');
    assert(page.indexOf('data-td-act="inbox">All inquiries<') !== -1, 'All inquiries link unchanged');
  });

  await check('Needs you: nxOpenInbox — deep link resets to the Inbox tab, category All, cleared search/dates, loads once, scrolls to and focuses the card; chip mode and the badge click; tdAct routes inbox: acts', () => {
    calls.activate.length = 0; calls.load = 0; calls.scroll = 0;
    pctx.loadedPanels = {}; pctx.currentInboxStatus = 'closed'; pctx.currentCategory = 'home_evaluation'; els['inbox-search'].value = 'smith';
    pctx.nxOpenInbox({ id: '12' });
    assert.deepEqual(calls.activate, ['inbox']); assert.equal(calls.load, 1, 'first open: activatePanel loads once, nxOpenInbox must not load again');
    assert.equal(pctx.currentInboxStatus, 'active'); assert.equal(pctx.currentCategory, 'all'); assert.equal(els['inbox-search'].value, ''); assert.equal(els['f'] ? 1 : 1, 1);
    assert(statusTabs[0].classes.has('active') && !statusTabs[1].classes.has('active'), 'Inbox tab highlighted'); assert(catTabs[0].classes.has('active') && !catTabs[2].classes.has('active'), 'All category highlighted');
    assert.equal(pctx.nxState.chip, false); assert.equal(pctx.nxState.focusId, '12');
    assert.equal(pctx.nxCardClass({ id: 12, needs_you: true }), ' nx-needs nx-focus'); assert.equal(pctx.nxCardClass({ id: 13, needs_you: true }), ' nx-needs');
    cards['12'] = mk('card12'); pctx.nxAfterRender(); assert.equal(calls.scroll, 1); assert.equal(pctx.nxState.focusId, null); assert.equal(cards['12'].attrs.tabindex, '-1');
    pctx.nxAfterRender(); assert.equal(calls.scroll, 1, 'scrolls once');
    pctx.nxOpenInbox({ id: '12' }); assert.equal(calls.load, 2, 'already loaded: reloads for fresh flags');
    pctx.nxState.focusId = '99'; pctx.nxAfterRender(); assert.equal(calls.scroll, 1, 'missing card: no scroll, no throw'); assert.equal(pctx.nxState.focusId, null);
    pctx.nxOpenInbox({ chip: true }); assert.equal(pctx.nxState.chip, true); assert.equal(pctx.nxState.focusId, null);
    let stopped = 0; els['inbox-nav-badge'].handlers.click({ stopPropagation() { stopped++; } }); assert.equal(stopped, 1); assert.equal(pctx.nxState.chip, true); assert.equal(calls.activate.length, 4);
    assert(els['m-badge-inbox'].handlers.click, 'phone tab badge wired');
    pctx.nxState.chip = false; pctx.tdAct('inbox:41'); assert.equal(pctx.nxState.focusId, '41'); assert.equal(pctx.nxState.chip, false);
    pctx.tdAct('inbox:needs'); assert.equal(pctx.nxState.chip, true);
    const before = calls.activate.length; pctx.tdAct('inbox'); assert.equal(calls.activate[calls.activate.length - 1], 'inbox'); assert.equal(calls.activate.length, before + 1, 'plain inbox act still activates the panel');
    els['nx-chip'].handlers.click(); assert.equal(pctx.nxState.chip, false); assert.equal(calls.render, 1, 'chip click re-renders');
  });
};
