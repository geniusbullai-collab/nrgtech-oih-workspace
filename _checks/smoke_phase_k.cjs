// OIH admin redesign phase K (2026-11-29): checks for _checks/patch_admin_redesign_k_nrg_tab.py (the "NRG Agent" tab).
// They run only when the add-on is applied; otherwise one SKIP line. Offline: NRG Agent, D1, KV and the admin DOM are
// mocked; nothing is fetched, written or sent. Evaluates its own copy of worker.js so the shared smoke context is untouched.
'use strict';
module.exports = async function phaseKSmoke({ check, vm, assert, src, inlineScriptsParse }) {
  if (src.indexOf('// ADMIN-REDESIGN-K:BEGIN server') === -1) {
    console.log('  SKIP  NRG Agent tab (phase K): not applied to this worker.js (see _checks/patch_admin_redesign_k_nrg_tab.py)');
    return;
  }
  const NAMES = ['handleAdminNrgAgentTab', 'handleAdminNrgAgentBadge', 'handleAdminNrgAgentSeen', 'nrgkUpstream', 'nrgkLoadPage', 'nrgkMatchDocuments', 'nrgkCache',
    'nrgkDocRow', 'nrgkNewCount', 'nrgkPlacesAgree', 'nrgkAddressKey', 'NRGK_ADMIN_JS', 'NRG_DOCS_ADMIN_JS', 'renderAdminDashboardPage', 'FALLBACK_CHROME', 'NRG_AGENT_OWNER_EMAIL'];
  const ctx = { console: { log() {}, error() {}, warn() {} }, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, crypto: require('crypto').webcrypto,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: {} } };
  ctx.globalThis = ctx; vm.createContext(ctx);
  new vm.Script(src.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__T = {' + NAMES.map((n) => `${n}: typeof ${n} === "undefined" ? undefined : ${n}`).join(',') + '};\n', { filename: 'worker.js' }).runInContext(ctx);
  const T = ctx.__T;
  const block = (name) => { const b = src.indexOf('ADMIN-REDESIGN-K:BEGIN ' + name); const e = src.indexOf('ADMIN-REDESIGN-K:END ' + name); return b === -1 || e === -1 ? '' : src.slice(b, e); };

  // --- fixtures: tenant-1 shapes (ag_documents, 2026-11-29) plus older filler rows for paging. SAMPLE DATA. ---
  const LOGIN = 'narges@ottawaidealhomes.ca';
  const NOW = Date.now(), H = 3600000, D = 24 * H;
  const FIX = [
    { id: 306, title: 'CMA – 251 Tofino Private, Ottawa', kind: 'cma', clientEmail: null, address: '251 Tofino Private, Ottawa', version: 2, parent_id: 300, createdAt: NOW - 1 * H },
    { id: 305, title: 'Letter to a client with no OIH record', kind: 'letter', clientEmail: 'nobody@nrgtech.ca', createdAt: NOW - 2 * H },
    { id: 304, title: 'Note to self', kind: 'letter', clientEmail: 'nshahsavarani@gmail.com', createdAt: NOW - 3 * H },
    { id: 303, title: 'Kanata Listing Comparison for Roozbeh Abbasi', kind: 'report', clientEmail: 'roozbehabbasi.b@gmail.com', createdAt: NOW - 4 * H },
    { id: 302, title: 'Sold Comparison: 6524 Tooney Drive vs 91 Christopher Hamilton Street', kind: 'report', clientEmail: null, createdAt: NOW - 5 * H },
    { id: 301, title: 'Living in Ottawa', kind: 'guide', clientEmail: null, createdAt: NOW - 10 * D },
    { id: 300, title: 'CMA – 251 Tofino Private, Ottawa', kind: 'cma', clientEmail: null, address: '251 Tofino Private, Ottawa', version: 1, parent_id: null, createdAt: NOW - 11 * D },
  ];
  const FILL = []; for (let i = 55; i >= 1; i--) FILL.push({ id: i, title: 'Older document ' + i, kind: 'mystery', clientEmail: null, createdAt: NOW - (20 + (56 - i)) * D });
  const ROWS = FIX.concat(FILL).map((r) => Object.assign({ contentType: 'application/pdf', bytes: 1000, oihInquiryId: null, clientName: null }, r));
  const OWNER_ROWS = ROWS.filter((r) => !r.clientEmail && r.id >= 300).map((r) => { const c = Object.assign({}, r); delete c.version; delete c.parent_id; return c; });
  const INQ = [
    { id: 101, name: 'Roozbeh Abbasi', email: 'roozbehabbasi.b@gmail.com', category: 'contact', status: 'new', folder: null, created_at: '2026-11-20T10:00:00Z', details_json: '{}' },
    { id: 102, name: 'Roozbeh Abbasi', email: 'RoozbehAbbasi.b@gmail.com', category: 'contact', status: 'new', folder: 'test', created_at: '2026-11-25T10:00:00Z', details_json: '{}' },
    { id: 77, name: 'Narges', email: 'narges@royallepage.ca', category: 'home_evaluation', status: 'viewed', folder: 'test', created_at: '2026-10-15T15:00:00Z', details_json: JSON.stringify({ address: '251, Tofino Private, Kanata, Ottawa, Ontario, K2M 0B1, Canada' }) },
    { id: 78, name: 'Other', email: 'other@nrgtech.ca', category: 'home_evaluation', status: 'new', folder: null, created_at: '2026-11-01T15:00:00Z', details_json: JSON.stringify({ address: '25 Tofino Private, Kanata' }) },
  ];
  const SUBS = [{ email: 'nshahsavarani@gmail.com', name: 'Narges Shahsavarani', phone: '613-000-0000' }];

  // --- mocks ---
  let kvWrites = 0;
  const kv = { async get(k) { if (k === 'admin:session:tok') return LOGIN; if (k === 'admin:user:' + LOGIN) return JSON.stringify({ name: 'Narges', email: LOGIN }); return null; }, async put() { kvWrites++; }, async delete() { kvWrites++; } };
  const appState = new Map(); let sqlLog = [];
  const db = { prepare(sql) { let a = []; const st = {
    bind(...b) { a = b; return st; },
    async run() { sqlLog.push(sql); if (/^INSERT INTO app_state/.test(sql)) appState.set(a[0], { value: a[1], expires_at: a[2] }); return { meta: { changes: 1 } }; },
    async first() { sqlLog.push(sql); if (/FROM app_state WHERE key = \?/.test(sql)) return appState.get(a[0]) || null; return null; },
    async all() { sqlLog.push(sql);
      if (/FROM inquiries WHERE lower\(email\) IN/.test(sql)) return { results: INQ.filter((r) => a.indexOf(String(r.email).toLowerCase()) !== -1) };
      if (/FROM subscribers WHERE lower\(email\) IN/.test(sql)) return { results: SUBS.filter((r) => a.indexOf(r.email) !== -1) };
      if (/FROM inquiries WHERE details_json IS NOT NULL/.test(sql)) return { results: INQ.filter((r) => a.some((p) => r.details_json.toLowerCase().indexOf(p.split('%').join('')) !== -1)) };
      return { results: [] }; } }; return st; } };
  const env = { BLOG_KV: kv, OIH_DB: db, NRG_AGENT_LEAD_KEY: 'lead-key' };
  let mode = 'notlive', calls = [];
  ctx.fetch = async (u, o) => {
    const url = new URL(String(u)); calls.push(url);
    assert.equal(o.headers.Authorization, 'Bearer lead-key');
    const p = url.searchParams, json = (b, s) => new Response(JSON.stringify(b), { status: s || 200, headers: { 'content-type': 'application/json' } });
    if (mode === '401') return json({ ok: false, error: 'unauthorized' }, 401);
    if (mode === '429') return new Response('{}', { status: 429, headers: { 'retry-after': '120' } });
    if (p.get('all') === '1') {
      if (mode === 'notlive') return json({ ok: false, error: 'Give email or address (or ?mine=1 / ?staff=1)' }, 400);
      const lim = Math.min(100, Number(p.get('limit')) || 50), before = Number(p.get('before')) || Infinity;
      const rows = ROWS.filter((r) => r.id < before).slice(0, lim);
      return json({ ok: true, documents: rows, next_before: rows.length === lim && ROWS.some((r) => r.id < rows[rows.length - 1].id) ? rows[rows.length - 1].id : null });
    }
    if (p.get('email') === LOGIN) return json({ ok: true, documents: OWNER_ROWS });
    return json({ ok: true, documents: [] });
  };
  const req = (path, opt) => new Request('https://ottawaidealhomes.ca' + path, Object.assign({ headers: { cookie: 'admin_session=tok' } }, opt || {}));
  const anon = (path, opt) => new Request('https://ottawaidealhomes.ca' + path, opt || {});
  const reset = (m) => { mode = m; calls = []; sqlLog = []; T.nrgkCache.clear(); };
  const list = async (q) => (await T.handleAdminNrgAgentTab(req('/api/admin/nrg-agent/documents' + (q || '')), env)).json();
  const badge = async () => (await T.handleAdminNrgAgentBadge(req('/api/admin/nrg-agent/badge'), env)).json();
  const ids = (j) => j.documents.map((d) => Number(d.id));

  try {
    await check('NRG Agent tab (K): blocks, three routes wired, sidebar item right below Inbox, phone chip, panel; dashboard inline scripts parse; page code template-safe', () => {
      for (const r of ['"/api/admin/nrg-agent/documents" && request.method === "GET") return handleAdminNrgAgentTab(request, env);', '"/api/admin/nrg-agent/badge" && request.method === "GET") return handleAdminNrgAgentBadge(request, env);', '"/api/admin/nrg-agent/seen" && request.method === "POST") return handleAdminNrgAgentSeen(request, env);']) assert(block('routes').indexOf(r) !== -1, 'route missing: ' + r);
      const html = T.renderAdminDashboardPage(T.FALLBACK_CHROME, { name: 'Narges' });
      const n = inlineScriptsParse(html, 'admin dashboard (K)'); assert(n >= 1);
      const inbox = html.indexOf('data-panel="inbox">Inbox'), nav = html.indexOf('data-panel="nrgAgent">NRG Agent<span class="admin-nav-badge" id="nrgk-nav-badge"');
      assert(inbox !== -1 && nav > inbox && html.slice(inbox, nav).split('<button').length === 2, 'NRG Agent is not the item right below Inbox');
      assert(html.indexOf('id="nrgk-inbox-chip"') > html.indexOf('id="inbox-status-tabs"') && html.indexOf('id="nrgk-inbox-chip"') < html.indexOf('id="inbox-filters"'), 'chip not in the Inbox filter strip');
      assert(html.indexOf('data-panel-content="nrgAgent"') !== -1 && html.indexOf('id="nrgk-list"') !== -1 && html.indexOf('id="nrgk-more"') !== -1, 'panel');
      assert(html.indexOf('For now this shows documents not saved to a client. Ones saved to a client in NRG Agent will appear here once the connection is updated.') !== -1, 'quiet not-live line');
      assert(html.indexOf("if (name === 'nrgAgent') nrgkOnOpen();") !== -1, 'activatePanel hook');
      for (const t of [T.NRGK_ADMIN_JS, block('nav'), block('chip'), block('panel'), block('css'), block('activate')]) { assert(t.length > 10); assert(t.indexOf('\\') === -1 && t.indexOf('`') === -1 && t.indexOf('${') === -1, 'template-literal rule broken'); }
    });

    await check('NRG Agent tab (K): all three routes are admin-only (401 signed out) and never call NRG Agent or D1 first', async () => {
      reset('live');
      assert.equal((await T.handleAdminNrgAgentTab(anon('/api/admin/nrg-agent/documents'), env)).status, 401);
      assert.equal((await T.handleAdminNrgAgentBadge(anon('/api/admin/nrg-agent/badge'), env)).status, 401);
      assert.equal((await T.handleAdminNrgAgentSeen(anon('/api/admin/nrg-agent/seen', { method: 'POST' }), env)).status, 401);
      const bad = new Request('https://ottawaidealhomes.ca/api/admin/nrg-agent/documents', { headers: { cookie: 'admin_session=nope' } });
      assert.equal((await T.handleAdminNrgAgentTab(bad, env)).status, 401);
      assert.equal(calls.length, 0, 'upstream called while signed out'); assert.equal(sqlLog.filter((q) => q.indexOf('app_state') === -1).length, 0, 'D1 read beyond the admin session lookup while signed out');
      assert.equal((await T.handleAdminNrgAgentTab(req('/api/admin/nrg-agent/documents?before=1%27%20OR'), env)).status, 400, 'bad cursor');
    });

    await check('NRG Agent tab (K): probe ?all=1 answering 400 "Give email or address" = not live -> B5b owner path (her unattached docs), one page, quiet-line mode', async () => {
      reset('notlive');
      const j = await list();
      assert.equal(j.mode, 'owner'); assert.equal(j.ok, true); assert.equal(j.nextBefore, null);
      assert.deepEqual(calls.map((c) => c.searchParams.toString()), ['all=1&limit=50', 'email=' + encodeURIComponent(LOGIN) + '&limit=50']);
      assert.deepEqual(ids(j), [306, 302, 301, 300], 'owner docs newest first: ' + ids(j));
      assert.equal(j.documents[0].version, null, 'the owner path today carries no version');
      const t = j.documents.find((d) => d.id === '306'); assert(t.match && t.match.type === 'inquiry' && t.match.id === 77 && t.match.by === 'address', 'CMA not matched by address: ' + JSON.stringify(t.match));
      assert(j.inquiries['77'] && j.inquiries['77'].category === 'home_evaluation', 'matched inquiry row returned for opening');
      assert.equal(j.documents.find((d) => d.id === '302').match, null);
      assert(!JSON.stringify(j).includes('lead-key'), 'key leaked');
      const p2 = await list('?before=300'); assert.equal(p2.mode, 'owner'); assert.equal(p2.documents.length, 0);
    });

    await check('NRG Agent tab (K): 60 s cache — list + badge (+ a second list) = ONE upstream call when live, two (probe + owner) when not; expiry calls again', async () => {
      reset('live');
      const [a, b] = await Promise.all([list(), badge()]);
      assert.equal(calls.length, 1, 'live list + badge made ' + calls.length + ' calls'); assert.equal(a.mode, 'all'); assert.equal(b.mode, 'all');
      await list(); await badge(); assert.equal(calls.length, 1, 'second round hit NRG Agent again');
      reset('notlive');
      await Promise.all([list(), badge(), list()]); await badge();
      assert.equal(calls.length, 2, 'not-live round made ' + calls.length + ' calls');
      for (const e of T.nrgkCache.values()) e.until = Date.now() - 1;
      await badge(); assert.equal(calls.length, 4, 'expired cache was not refreshed');
      assert.equal(T.nrgkCache.size, 2);
    });

    await check('NRG Agent tab (K): live ?all=1 pages by the before cursor (50, then the rest, next null); versions and parent ids survive; key never sent to the browser', async () => {
      reset('live');
      const p1 = await list();
      assert.equal(p1.mode, 'all'); assert.equal(p1.documents.length, 50); assert.equal(p1.nextBefore, '13');
      assert.equal(calls[0].pathname, '/api/leads/documents'); assert.equal(calls[0].searchParams.get('all'), '1'); assert.equal(calls[0].searchParams.get('before'), null);
      const v2 = p1.documents.find((d) => d.id === '306'); assert.equal(v2.version, 2); assert.equal(v2.parentId, '300');
      assert.equal(p1.documents.find((d) => d.id === '300').parentId, null);
      assert.equal(p1.documents.find((d) => d.id === '55').kind, 'other', 'unknown kind becomes other');
      const p2 = await list('?before=' + p1.nextBefore);
      assert.equal(calls[1].searchParams.get('before'), '13'); assert.equal(p2.documents.length, 12); assert.equal(p2.nextBefore, null);
      assert.equal(p2.lastViewedAt, null); assert.equal(p2.newCount, null, 'later pages do not recount');
      assert(!JSON.stringify(p1).includes('lead-key') && !JSON.stringify(p2).includes('lead-key'));
    });

    await check('NRG Agent tab (K): matching is clientEmail first (inquiry, preferring one outside Test), then contact, then the CMA address (comma form); otherwise none; read-only SQL', async () => {
      reset('live');
      const j = await list(); const m = (id) => j.documents.find((d) => d.id === String(id)).match;
      assert.deepEqual([m(303).type, m(303).id, m(303).by], ['inquiry', 101, 'email'], 'email -> the non-Test inquiry (101), not the newer Test one (102)');
      assert.deepEqual([m(304).type, m(304).email, m(304).name], ['contact', 'nshahsavarani@gmail.com', 'Narges Shahsavarani']);
      assert(j.contacts['nshahsavarani@gmail.com'] && j.contacts['nshahsavarani@gmail.com'].phone === '613-000-0000');
      assert.deepEqual([m(306).id, m(306).by, m(300).id], [77, 'address', 77], '251 Tofino CMA (v1 and v2) -> the 15 Oct inquiry, not 25 Tofino');
      assert.equal(m(305), null, 'unknown email: not linked'); assert.equal(m(302), null); assert.equal(m(55), null);
      assert.deepEqual(Object.keys(j.inquiries).sort(), ['101', '77'], 'only matched rows go to the browser');
      const writes = sqlLog.filter((s) => !/^\s*SELECT/i.test(s) && !/^CREATE TABLE IF NOT EXISTS app_state/.test(s));
      assert.equal(writes.length, 0, 'matching wrote: ' + writes.join(' | '));
      const nm = sqlLog.filter((s) => /FROM (inquiries|subscribers)/.test(s)); assert.equal(nm.length, 3, 'one read each for email, contact, street: ' + nm.length);
    });

    await check('NRG Agent tab (K): an address link needs the towns / postal codes to agree when both sides name one (QA finding 1, 2026-11-29); in doubt, no link', async () => {
      // QA's two repro pairs -> no link; Kanata vs Ottawa -> link; postal-code (FSA) mismatch -> no link; one side without a town -> link as before.
      const rows = [
        { id: 501, email: 'm@nrgtech.ca', category: 'home_evaluation', status: 'new', folder: null, created_at: '2026-11-01T00:00:00Z', details_json: JSON.stringify({ address: '1150 Main Street, Manotick, ON' }) },
        { id: 502, email: 'o@nrgtech.ca', category: 'home_evaluation', status: 'new', folder: null, created_at: '2026-11-01T00:00:00Z', details_json: JSON.stringify({ address: '200 Main Street, Ottawa' }) },
        { id: 503, email: 'k@nrgtech.ca', category: 'home_evaluation', status: 'new', folder: null, created_at: '2026-11-01T00:00:00Z', details_json: JSON.stringify({ address: '251, Tofino Private, Kanata, Ottawa, Eastern Ontario, Ontario, K2M 0B1, Canada' }) },
        { id: 504, email: 'p@nrgtech.ca', category: 'home_evaluation', status: 'new', folder: null, created_at: '2026-11-01T00:00:00Z', details_json: JSON.stringify({ address: '77 Elm Street, Ottawa, ON K1S 2A1' }) },
        { id: 505, email: 'n@nrgtech.ca', category: 'home_evaluation', status: 'new', folder: null, created_at: '2026-11-01T00:00:00Z', details_json: JSON.stringify({ address: '9 Birch Lane' }) },
      ];
      const db2 = { prepare(sql) { let a = []; const st = { bind(...b) { a = b; return st; }, async all() { if (/details_json IS NOT NULL/.test(sql)) return { results: rows.filter((r) => a.some((p) => r.details_json.toLowerCase().indexOf(p.split('%').join('')) !== -1)) }; return { results: [] }; } }; return st; } };
      const docs = [
        { id: '1', address: '1150 Main Street, Ottawa, ON' },        // QA repro: Ottawa vs Manotick -> no link
        { id: '2', address: '200 Main Street, Kemptville, ON' },     // QA repro: Kemptville vs Ottawa -> no link
        { id: '3', address: '251 Tofino Private, Ottawa' },          // Kanata (City of Ottawa) vs Ottawa -> link
        { id: '4', address: '77 Elm Street, Ottawa, ON K2P 1A1' },   // same town, FSA K2P vs K1S -> no link
        { id: '5', address: '9 Birch Lane, Kanata, ON' },            // only one side names a town -> link
      ];
      await T.nrgkMatchDocuments({ OIH_DB: db2 }, docs);
      const m = Object.fromEntries(docs.map((d) => [d.id, d.match ? d.match.id : null]));
      assert.deepEqual(m, { 1: null, 2: null, 3: 503, 4: null, 5: 505 }, JSON.stringify(m));
      const agree = T.nrgkPlacesAgree;
      assert.equal(agree('1 Main St, Orléans, ON', '1 Main St, Ottawa'), true, 'Orléans (accent) = Ottawa');
      assert.equal(agree('1 Main St, Nepean, ON K2G 1A1', '1 Main St, Ottawa, ON K2G 5Z9'), true, 'same urban FSA');
      assert.equal(agree('1 Main St, Kanata, ON K2M 1A1', '1 Main St, Ottawa, ON K2K 1A1'), false, 'FSA wins over agreeing towns');
      assert.equal(agree('1 Main St, Ottawa, ON K2M 1A1', '1 Main St, Kemptville, ON K2M 9Z9'), true, 'FSA wins over the town names');
      assert.equal(agree('5 Rural Rd, Carp, ON K0A 1L0', '5 Rural Rd, Richmond, ON K0A 2Z0'), false, 'rural FSA K0A: full codes must match');
      assert.equal(agree('5 Rural Rd, Carp, ON K0A', '5 Rural Rd, Richmond, ON K0A'), false, 'rural FSA only: towns must agree too');
      assert.equal(agree('1150 Main St, Manotick, Ottawa, Ontario', '1150 Main St, Ottawa'), false, 'a village named alongside Ottawa is that village');
      assert.equal(agree('3 King St, Brockville, ON', '3 King St, Brockville'), true); assert.equal(agree('3 King St, Perth', '3 King St, Smiths Falls'), false);
      assert.equal(agree('3 King St, Lanark', '3 King St, Ottawa'), false, 'unknown town vs Ottawa: no link');
      assert.equal(agree('12, Maple Street', '12 Maple Street, Ottawa, ON'), true, 'one side without a town');
    });

    await check('NRG Agent tab (K): units count wherever they are written (own segment, street part, Ottawa dash form); different or one-sided units never link (QA 2026-11-29)', async () => {
      const mk = (id, address) => ({ id, email: 'u' + id + '@nrgtech.ca', category: 'home_evaluation', status: 'new', folder: null, created_at: '2026-11-01T00:00:00Z', details_json: JSON.stringify({ address }) });
      const rows = [mk(601, '88 Riverside Dr, Unit 504, Ottawa'), mk(602, '1203-77 Riverside Dr, Ottawa'), mk(603, '66 Riverside Dr, Ottawa'), mk(604, '55 Riverside Dr, Unit 9, Ottawa'), mk(605, '44 Riverside Dr #1203, Ottawa'), mk(606, '1203-33 Riverside Dr, Ottawa')];
      const db2 = { prepare(sql) { let a = []; const st = { bind(...b) { a = b; return st; }, async all() { if (/details_json IS NOT NULL/.test(sql)) return { results: rows.filter((r) => a.some((p) => r.details_json.toLowerCase().indexOf(p.split('%').join('')) !== -1)) }; return { results: [] }; } }; return st; } };
      const docs = [
        { id: '1', address: '88 Riverside Dr, Unit 1203, Ottawa' },  // QA pair: Unit 1203 vs Unit 504 -> no link
        { id: '2', address: '77 Riverside Dr, Unit 1203, Ottawa' },  // same unit, segment vs dash form "1203-77" -> link
        { id: '3', address: '66 Riverside Dr, Unit 9, Ottawa' },     // unit on the CMA only -> no link
        { id: '4', address: '55 Riverside Dr, Ottawa' },             // unit on the inquiry only -> no link
        { id: '5', address: '44 Riverside Dr, Unit 1203, Ottawa' },  // segment vs "#1203" in the street part -> link
        { id: '6', address: '504-33 Riverside Dr, Ottawa' },         // dash form, different units -> no link
      ];
      await T.nrgkMatchDocuments({ OIH_DB: db2 }, docs);
      const m = Object.fromEntries(docs.map((d) => [d.id, d.match ? d.match.id : null]));
      assert.deepEqual(m, { 1: null, 2: 602, 3: null, 4: null, 5: 605, 6: null }, JSON.stringify(m));
      const k = T.nrgkAddressKey;
      for (const a of ['88 Riverside Dr, Unit 1203, Ottawa', '1203-88 Riverside Dr, Ottawa', '88 Riverside Dr #1203, Ottawa', '88 Riverside Dr Unit 1203', '88 Riverside Dr, #1203']) assert.equal(k(a), '88riversidedr#1203', a + ' -> ' + k(a));
      assert.equal(k('88 Riverside Dr, PH 3, Ottawa'), k('88 Riverside Dr PH3')); assert.equal(k('88 Riverside Dr, Unit PH3'), '88riversidedr#ph3');
      assert.equal(k('88 Riverside Dr, Apt. 4B, Ottawa'), '88riversidedr#4b');
      assert.equal(k('88 Riverside Dr, Suite, Ottawa'), null, 'a unit it cannot read: no key');
      assert.equal(k('88 Riverside Dr #1203, Unit 504'), null, 'two different units: no key');
      assert.equal(k('251, Tofino Private, Kanata, Ottawa, Eastern Ontario, Ontario, K2M 0B1, Canada'), '251tofinoprivate', 'comma form, no unit');
    });

    await check('NRG Agent tab (K): 401 from NRG Agent = admin-only error (HTTP 200, ok:false, reason unauthorized), cached so it is never retried in a loop; 429 = busy; no key = not_configured', async () => {
      reset('401');
      let j = await list(); assert.equal(j.mode, 'error'); assert.equal(j.ok, false); assert.equal(j.reason, 'unauthorized'); assert.equal(j.documents.length, 0);
      await list(); await badge(); assert.equal(calls.length, 1, '401 retried: ' + calls.length);
      const b = await badge(); assert.equal(b.count, 0); assert.equal(b.mode, 'error');
      reset('429'); j = await list(); assert.equal(j.reason, 'busy');
      const e = Array.from(T.nrgkCache.values())[0]; assert(e.until - Date.now() > 100 * 1000, 'retry-after 120 s not honoured');
      reset('live'); j = await (await T.handleAdminNrgAgentTab(req('/api/admin/nrg-agent/documents'), Object.assign({}, env, { NRG_AGENT_LEAD_KEY: '' }))).json();
      assert.equal(j.reason, 'not_configured'); assert.equal(calls.length, 0);
    });

    await check('NRG Agent tab (K): badge = documents since the last visit (first visit: last 7 days), last-viewed per admin in D1 app_state, and no KV writes anywhere', async () => {
      reset('live'); appState.clear();
      let b = await badge(); assert.equal(b.lastViewedAt, null); assert.equal(b.count, 5, 'first visit, last 7 days: ' + b.count);
      const s = await (await T.handleAdminNrgAgentSeen(req('/api/admin/nrg-agent/seen', { method: 'POST' }), env)).json();
      assert.equal(s.ok, true); assert(appState.has('nrg_agent_tab:seen:' + LOGIN), 'seen not stored under the admin key');
      b = await badge(); assert.equal(b.count, 0); assert.equal(b.lastViewedAt, s.lastViewedAt);
      appState.set('nrg_agent_tab:seen:' + LOGIN, { value: String(NOW - 2.5 * H), expires_at: null });
      b = await badge(); assert.equal(b.count, 2); assert.equal(b.more, false);
      const l = await list(); assert.equal(l.newCount, 2); assert.equal(l.lastViewedAt, NOW - 2.5 * H);
      assert.equal(T.nrgkNewCount([{ createdAt: 5 }, { createdAt: 10 }], 6, 100), 1);
      assert.equal(kvWrites, 0, 'KV writes: ' + kvWrites);
      const server = block('server');
      assert(server.length > 1000 && server.indexOf('BLOG_KV') === -1 && server.indexOf('.put(') === -1, 'K server block must not touch KV');
    });

    // --- client side: B5's card JS + K's JS in a small DOM stand-in ---
    const els = {}; const fetches = [];
    const cctx = { console, Date, Number, String, Object, Array, isFinite, isNaN, encodeURIComponent, setTimeout() {}, setInterval() {}, CATEGORY_LABELS: { home_evaluation: 'Home Evaluation', contact: 'Contact Form' },
      document: { getElementById: (id) => els[id] || null, visibilityState: 'visible', addEventListener() {} }, openInquiryDetail() {}, openSubscriberDetail() {}, activatePanel() {} };
    cctx.fetch = (u, o) => { fetches.push([u, o]); const r = cctx.__answer(u, o); return Promise.resolve({ status: r.status || 200, ok: (r.status || 200) < 400, json: () => Promise.resolve(r.body) }); };
    vm.createContext(cctx);
    new vm.Script(T.NRG_DOCS_ADMIN_JS + T.NRGK_ADMIN_JS, { filename: 'admin-k.js' }).runInContext(cctx);
    const doc = (id, o) => Object.assign({ id: String(id), title: 'CMA – 251 Tofino Private, Ottawa', kind: 'cma', address: '251 Tofino Private, Ottawa', createdAt: NOW, version: null, parentId: null, match: null }, o || {});

    await check('NRG Agent tab (K) client: CMA versions grouped newest first ("v2 of 251 Tofino Private CMA", earlier versions expandable), chains across pages, Ottawa time', () => {
      const docs = [doc(306, { version: 2, parentId: '300', createdAt: NOW - H }), doc(302, { kind: 'report', title: 'Sold Comparison', address: null, createdAt: NOW - 2 * H }), doc(300, { version: 1, createdAt: NOW - 11 * D })];
      const g = cctx.nrgkGroup(docs);
      assert.equal(g.length, 2); assert.equal(g[0].head.id, '306'); assert.deepEqual(g[0].older.map((d) => d.id), ['300']); assert.equal(g[1].head.id, '302');
      assert.equal(cctx.nrgkVersionLabel(g[0]), 'v2 of 251 Tofino Private CMA'); assert.equal(cctx.nrgkVersionLabel(g[1]), '');
      const chain = cctx.nrgkGroup([doc(9, { parentId: '8', createdAt: 3 }), doc(7, { createdAt: 1 }), doc(8, { parentId: '7', createdAt: 2 })]);
      assert.equal(chain.length, 1); assert.deepEqual([chain[0].head.id].concat(chain[0].older.map((d) => d.id)), ['9', '8', '7']); assert.equal(cctx.nrgkVersionLabel(chain[0]), 'v3 of 251 Tofino Private CMA');
      const orphan = cctx.nrgkGroup([doc(20, { parentId: '19' }), doc(21, { parentId: '19', createdAt: NOW + 1 })]);
      assert.equal(orphan.length, 1, 'two revisions whose parent is on a later page still group');
      assert.equal(cctx.nrgkWhen(Date.UTC(2026, 10, 28, 4, 50)), 'Nov 27, 2026, 11:50 p.m.', 'Ottawa time: ' + cctx.nrgkWhen(Date.UTC(2026, 10, 28, 4, 50)));
      assert.equal(cctx.nrgkWhen(Date.UTC(2026, 6, 1, 16, 5)), 'Jul 1, 2026, 12:05 p.m.', 'summer time: ' + cctx.nrgkWhen(Date.UTC(2026, 6, 1, 16, 5)));
      const card = cctx.nrgkCardHtml(g[0], NOW - 2 * H);
      for (const k of ['<span class="nrgk-kind">CMA</span>', '<span class="nrgk-new">New</span>', '251 Tofino Private, Ottawa', 'v2 of 251 Tofino Private CMA', 'Earlier version (1)', 'href="/api/admin/nrg-agent-documents/file?id=306" target="_blank"', 'href="/api/admin/nrg-agent-documents/file?id=306&amp;download=1"', 'file?id=300&amp;download=1', 'Not linked to a client']) assert(card.indexOf(k) !== -1, 'card lacks ' + k);
      assert(cctx.nrgkCardHtml(g[1], NOW).indexOf('nrgk-new') === -1, 'seen card marked new');
      assert(cctx.nrgkCardHtml({ head: doc(7, { kind: 'listing', address: null }), older: [] }, NOW).indexOf('<span class="nrgk-kind">Listing sheet</span>') !== -1, 'listing label');
      assert(cctx.nrgkCardHtml({ head: doc(8, { kind: 'deal', address: null }), older: [] }, NOW).indexOf('<span class="nrgk-kind">Deal sheet</span>') !== -1, 'deal label');
      assert(cctx.nrgkCardHtml({ head: doc(6), older: [doc(5), doc(4)] }, NOW).indexOf('Earlier versions (2)') !== -1, 'plural older label');
      assert.equal(cctx.NRG_DOC_KIND_LABELS.listing, 'Listing', 'B5 shared map must stay unchanged'); assert.equal(cctx.NRG_DOC_KIND_LABELS.deal, 'Deal');
    });

    await check('NRG Agent tab (K) client: matched inquiry / contact links (labelled with the address), escaping, error / empty states (401 has no Try again)', () => {
      const m = cctx.nrgkMatchHtml(doc(1, { match: { type: 'inquiry', id: 77, address: '251, Tofino Private, Kanata', category: 'home_evaluation', folder: 'test' } }));
      assert(m.indexOf('data-nrgk-inquiry="77"') !== -1 && m.indexOf('251, Tofino Private, Kanata · Home Evaluation · Test folder') !== -1, m);
      const c = cctx.nrgkMatchHtml(doc(1, { match: { type: 'contact', email: 'a@nrgtech.ca', name: '<b>A</b>' } }));
      assert(c.indexOf('data-nrgk-contact="a@nrgtech.ca"') !== -1 && c.indexOf('&lt;b&gt;A&lt;/b&gt; (a@nrgtech.ca)') !== -1 && c.indexOf('<b>') === -1, c);
      assert(cctx.nrgkCardHtml({ head: doc(2, { title: '<img src=x onerror=1>' }), older: [] }, NOW).indexOf('<img') === -1, 'title not escaped');
      const st = (o) => cctx.nrgkListHtml(Object.assign({ docs: [], mode: 'all', reason: null, lastViewedAt: null }, o));
      const e401 = st({ mode: 'error', reason: 'unauthorized' }); assert(e401.indexOf('didn’t accept this site’s connection') !== -1 && e401.indexOf('data-nrgk-retry') === -1, e401);
      assert(st({ mode: 'error', reason: 'busy' }).indexOf('data-nrgk-retry') !== -1);
      assert(st({}).indexOf('No NRG Agent documents yet.') !== -1);
    });

    await check('NRG Agent tab (K) client: open loads page 1, shows the quiet line in owner mode, marks seen (badge 0), Load more appends page 2 and hides itself', async () => {
      for (const id of ['nrgk-list', 'nrgk-note', 'nrgk-more', 'nrgk-nav-badge', 'nrgk-chip-badge']) els[id] = { innerHTML: '', hidden: true, textContent: '', style: {}, disabled: false };
      const flush = () => new Promise((r) => setImmediate(r));
      cctx.__answer = (u) => u === '/api/admin/nrg-agent/documents' ? { body: { mode: 'owner', documents: [doc(306, { version: 2, parentId: '300' }), doc(300, { version: 1, createdAt: NOW - D })], inquiries: {}, contacts: {}, nextBefore: null, lastViewedAt: null } } : { body: { ok: true } };
      await cctx.nrgkOnOpen(); await flush(); await flush();
      assert.equal(els['nrgk-note'].hidden, false, 'quiet line hidden in owner mode'); assert.equal(els['nrgk-more'].hidden, true);
      assert((els['nrgk-list'].innerHTML.match(/class="item-card nrgk-card"/g) || []).length, 1);
      assert(fetches.some((f) => f[0] === '/api/admin/nrg-agent/seen' && f[1] && f[1].method === 'POST'), 'not marked seen');
      assert.equal(els['nrgk-nav-badge'].style.display, 'none');
      fetches.length = 0; cctx.nrgkOnOpen(); assert.equal(fetches.filter((f) => f[0].indexOf('/documents') !== -1).length, 0, 're-open within a minute reloads');
      cctx.__answer = (u) => u.indexOf('before=') !== -1 ? { body: { mode: 'all', documents: [doc(5, { title: 'Older', kind: 'guide', address: null, createdAt: NOW - 30 * D })], inquiries: {}, contacts: {}, nextBefore: null } }
        : { body: { mode: 'all', documents: [doc(306)], inquiries: {}, contacts: {}, nextBefore: '6', lastViewedAt: NOW } };
      await cctx.nrgkLoad(false); await flush();
      assert.equal(els['nrgk-note'].hidden, true, 'quiet line shown when live'); assert.equal(els['nrgk-more'].hidden, false);
      await cctx.nrgkLoad(true); await flush();
      assert(fetches.some((f) => f[0] === '/api/admin/nrg-agent/documents?before=6'));
      assert.equal((els['nrgk-list'].innerHTML.match(/class="item-card nrgk-card"/g) || []).length, 2); assert.equal(els['nrgk-more'].hidden, true);
      cctx.nrgkSetBadge(3, true); assert.equal(els['nrgk-nav-badge'].textContent, '3+'); assert.equal(els['nrgk-chip-badge'].textContent, '3+ new'); assert.equal(els['nrgk-chip-badge'].style.display, 'inline-block');
      els['nrgk-inbox-chip'] = { attrs: {}, setAttribute(k, v) { this.attrs[k] = v; } };
      cctx.nrgkSetBadge(1, false); assert.equal(els['nrgk-chip-badge'].textContent, '1 new'); assert.equal(els['nrgk-inbox-chip'].attrs['aria-label'], 'NRG Agent documents, 1 new');
      cctx.nrgkSetBadge(4, false); assert.equal(els['nrgk-chip-badge'].textContent, '4 new'); assert.equal(els['nrgk-nav-badge'].textContent, '4');
      cctx.nrgkSetBadge(0, false); assert.equal(els['nrgk-inbox-chip'].attrs['aria-label'], 'NRG Agent documents'); assert.equal(els['nrgk-chip-badge'].style.display, 'none');
      cctx.__answer = () => ({ status: 401, body: { error: 'unauthorized' } }); await cctx.nrgkLoad(false); await flush();
      assert(els['nrgk-list'].innerHTML.indexOf('You’ve been signed out.') !== -1);
    });
  } finally { T.nrgkCache.clear(); }
};
