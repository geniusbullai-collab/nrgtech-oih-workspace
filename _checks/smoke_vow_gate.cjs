// VOW listing gate (2026-11-29): checks for _checks/patch_vow_listing_api_gate.py. They run only when the add-on is
// applied (listingIsClosedRecord exists in worker.js); otherwise one SKIP line. Offline only: SimplyRETS, KV and the
// browser DOM are mocked, nothing is fetched or written. Evaluates its own copy of worker.js in a fresh context so it
// never disturbs the shared smoke context.
'use strict';
module.exports = async function vowGateSmoke({ check, vm, assert, src, inlineScriptsParse }) {
  if (src.indexOf('VOW-LISTING-GATE:BEGIN server') === -1) {
    console.log('  SKIP  VOW listing gate: not applied to this worker.js (see _checks/patch_vow_listing_api_gate.py)');
    return;
  }
  const NAMES = ['handleGetListing', 'handleListingPhotos', 'simplifyListing', 'listingIsClosedRecord', 'vowSoldListingAccess', 'VOW_CLOSED_LISTING_MODE',
    'LISTING_MODAL_JS', 'LISTING_MODAL_HTML', 'renderSearchPage', 'renderVowAccessPage', 'FALLBACK_CHROME'];
  const load = (code) => {
    const ctx = { console: { log() {}, error() {}, warn() {} }, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, crypto: require('crypto').webcrypto,
      btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: {} } };
    ctx.globalThis = ctx; vm.createContext(ctx);
    const body = code.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__T = {' + NAMES.map((n) => `${n}: typeof ${n} === "undefined" ? undefined : ${n}`).join(',') + '};\n';
    new vm.Script(body, { filename: 'worker.js' }).runInContext(ctx);
    return ctx;
  };
  const ctx = load(src); const T = ctx.__T;

  // Feed records shaped like SimplyRETS /properties/<mlsId> (the Closed one is the live record checked 2026-11-29).
  const CLOSED = { listingId: 'X14141344', mlsId: 249855138, listPrice: 849900, address: { full: '5607 Trudeau Avenue', city: 'Orleans - Cumberland and Area' },
    mls: { status: 'Closed', statusText: 'Sold', daysOnMarket: 22 }, sales: { closePrice: 822000, closeDate: '2027-03-01T00:00:00Z', contractDate: '2026-11-02T00:00:00Z' },
    property: { type: 'RES', bedrooms: 4, bathsFull: 3, bathsHalf: 2 }, photos: ['https://img/1.jpg', 'https://img/2.jpg'] };
  const ACTIVE = { listingId: 'X13858066', mlsId: 247860996, listPrice: 849900, address: { full: '12 Active Way', city: 'Kanata' },
    mls: { status: 'Active', statusText: 'New' }, property: { type: 'RES', bedrooms: 3, bathsFull: 2, bathsHalf: 1 }, photos: ['https://img/a.jpg'] };
  const LEASED = Object.assign({}, CLOSED, { mlsId: 249000001, listingId: 'X1', mls: { status: 'Closed', statusText: 'Leased' }, property: { type: 'RNT', bedrooms: 2 }, sales: { closePrice: 2400, closeDate: '2026-11-01T00:00:00Z' } });
  const OWN_D1 = Object.assign({}, CLOSED, { mlsId: 249777777, listingId: 'X14999999', address: { full: '1 Her Own Sale', city: 'Kanata' }, sales: { closePrice: 901000, closeDate: '2026-10-01T00:00:00Z' } });
  const OWN_MLSNO = Object.assign({}, CLOSED, { mlsId: 249888888, listingId: 'X15000000', address: { full: '2 Her Hand Added', city: 'Kanata' }, sales: { closePrice: 655000, closeDate: '2026-09-01T00:00:00Z' } });
  const OWN_CURATED = Object.assign({}, CLOSED, { mlsId: 247860996, listingId: 'X13858066', address: { full: '251 Tofino Private', city: 'Kanata' }, mls: { status: 'Closed', statusText: 'Leased' }, property: { type: 'RNT', bedrooms: 4 }, sales: { closePrice: 3200, closeDate: '2026-12-01T00:00:00Z' } });
  const FEED = { 249855138: CLOSED, 247860996: ACTIVE, 249000001: LEASED, 249777777: OWN_D1, 249888888: OWN_MLSNO };
  let upstream = [];
  const UPSTREAM_STATUS = { 500000503: 503, 500000429: 429, 500000500: 500, 500000400: 400 };
  ctx.fetch = async (u) => { const m = /properties\/(\d+)/.exec(String(u)); upstream.push(String(u)); if (m && UPSTREAM_STATUS[m[1]]) return new Response('{}', { status: UPSTREAM_STATUS[m[1]] }); const rec = m && FEED[m[1]]; return rec ? new Response(JSON.stringify(rec)) : new Response('{"error":"no"}', { status: 404 }); };
  const DAY = 86400000;
  const kvReads = [];
  const kv = { async get(k) { kvReads.push(k);
    if (k === 'vow:session:fresh') return 'smoke-vow-fresh@nrgtech.ca';
    if (k === 'vow:session:stale') return 'smoke-vow-stale@nrgtech.ca';
    if (k === 'vow:user:smoke-vow-fresh@nrgtech.ca') return JSON.stringify({ name: 'Smoke Fresh', email: 'smoke-vow-fresh@nrgtech.ca', passwordSetAt: Date.now() - 5 * DAY });
    if (k === 'vow:user:smoke-vow-stale@nrgtech.ca') return JSON.stringify({ name: 'Smoke Stale', email: 'smoke-vow-stale@nrgtech.ca', passwordSetAt: Date.now() - 120 * DAY });
    if (k === 'admin:session:adm') return 'narges@ottawaidealhomes.ca';
    if (k === 'admin:user:narges@ottawaidealhomes.ca') return JSON.stringify({ name: 'Narges', email: 'narges@ottawaidealhomes.ca' });
    return null; }, async put() { throw new Error('the gate must never write KV'); }, async delete() { throw new Error('no deletes'); } };
  // agent_sold_listings (Narges's own sales, added in the admin): one row matched by mls_id, one by MLS number.
  const OWN_ROWS = [{ id: 7, mls_id: '249777777', mls: '' }, { id: 8, mls_id: '', mls: 'X15000000' }];
  const d1Reads = [];
  const db = { prepare(sql) { let a = []; const st = { bind(...b) { a = b; return st; },
    // VOW hygiene (2026-11-29): these smoke accounts have confirmed their email (app_state vow:verified:<email>).
    async first() { if (/FROM app_state WHERE key/.test(sql) && /^vow:verified:smoke-vow-/.test(String(a[0]))) return { value: '{"at":1,"via":"link"}', expires_at: null }; d1Reads.push(sql); if (/FROM agent_sold_listings/.test(sql)) { const r = OWN_ROWS.find((x) => (x.mls_id && x.mls_id === a[0]) || (x.mls && x.mls.toUpperCase() === a[1])); return r ? { id: r.id } : null; } return null; },
    async run() { if (/^CREATE TABLE IF NOT EXISTS app_state/.test(sql)) return {}; throw new Error('the gate must never write D1'); }, async all() { return { results: [] }; } }; return st; } };
  const env = { BLOG_KV: kv, OIH_DB: db, SIMPLYRETS_API_KEY: 'k', SIMPLYRETS_API_SECRET: 's' };
  const get = async (fn, path, cookie) => { const r = await T[fn](new Request('https://ottawaidealhomes.ca' + path, { headers: cookie ? { cookie } : {} }), env); let j = null; try { j = await r.clone().json(); } catch (e) { j = null; } return { r, j, text: await r.text() }; };

  await check('VOW gate: a Closed listing signed out is 401 sign_in_required with no sold price, date or record, and a sign-in link back to the same listing', async () => {
    const { r, j, text } = await get('handleGetListing', '/search/api/listing?mlsId=249855138');
    assert.equal(r.status, 401); assert.equal(j.error, 'sign_in_required'); assert.equal(j.listing, undefined, 'no record at all in sign_in mode');
    assert(text.indexOf('822000') === -1 && text.indexOf('closePrice') === -1 && text.indexOf('2027-03-01') === -1 && text.indexOf('Trudeau') === -1, 'sold data leaked: ' + text);
    assert.equal(j.signInUrl, '/vow-access?tab=signin&redirect=%2Fsearch%3FmlsId%3D249855138'); assert.equal(j.returnTo, '/search?mlsId=249855138');
    assert.equal(r.headers.get('cache-control'), 'private, no-store'); assert.equal(r.headers.get('vary'), 'Cookie');
  });
  await check('VOW gate: a Closed listing with a fresh VOW session or an admin session returns the sold price and date (no-store)', async () => {
    for (const cookie of ['vow_session=fresh', 'admin_session=adm']) {
      const { r, j } = await get('handleGetListing', '/search/api/listing?mlsId=249855138', cookie);
      assert.equal(r.status, 200, cookie); assert.equal(j.listing.closePrice, 822000, cookie); assert.equal(j.listing.closeDate, '2027-03-01T00:00:00Z', cookie); assert.equal(j.sold, true);
      assert.equal(r.headers.get('cache-control'), 'private, no-store');
    }
  });
  await check('VOW gate: a VOW session with a password older than 90 days gets 401 password_refresh_required with the expired=1 link; a leased record is gated too', async () => {
    const a = await get('handleGetListing', '/search/api/listing?mlsId=249855138', 'vow_session=stale');
    assert.equal(a.r.status, 401); assert.equal(a.j.error, 'password_refresh_required'); assert.equal(a.j.signInUrl, '/vow-access?expired=1&redirect=%2Fsearch%3FmlsId%3D249855138'); assert.equal(a.j.reason, 'Sold prices need a password set within the last 90 days.');
    assert(a.text.indexOf('822000') === -1);
    const b = await get('handleGetListing', '/search/api/listing?mlsId=249000001');
    assert.equal(b.r.status, 401); assert(b.text.indexOf('2400') === -1, 'lease price leaked');
    const c = await get('handleGetListing', '/search/api/listing?mlsId=249855138', 'vow_session=nobody');
    assert.equal(c.r.status, 401, 'an unknown session token is signed out');
  });
  await check('VOW gate: an Active listing is returned exactly as before (same body as simplifyListing, no session KV reads, no new headers)', async () => {
    kvReads.length = 0;
    const { r, j } = await get('handleGetListing', '/search/api/listing?mlsId=247860996');
    assert.equal(r.status, 200); assert.deepEqual(JSON.parse(JSON.stringify(j)), JSON.parse(JSON.stringify({ listing: T.simplifyListing(ACTIVE) })));
    assert.equal(kvReads.length, 0, 'an Active lookup must not read sessions: ' + kvReads.join(','));
    assert.equal(r.headers.get('cache-control'), null); assert.equal(r.headers.get('vary'), null);
    const p = await get('handleListingPhotos', '/search/api/listing-photos?mlsId=247860996');
    assert.equal(p.r.status, 200); assert.deepEqual(p.j.photos, ACTIVE.photos); assert.equal(kvReads.length, 0);
  });
  await check('VOW gate: Narges\'s own Closed listings stay public signed out (agent_sold_listings by mls_id or MLS number, and MY_LISTINGS): sold price shown, no session reads', async () => {
    for (const [mlsId, price] of [[249777777, 901000], [249888888, 655000]]) {
      kvReads.length = 0;
      const { r, j } = await get('handleGetListing', '/search/api/listing?mlsId=' + mlsId);
      assert.equal(r.status, 200, String(mlsId)); assert.equal(j.listing.closePrice, price, String(mlsId)); assert.equal(kvReads.length, 0, 'no session lookup for her own sale');
      const p = await get('handleListingPhotos', '/search/api/listing-photos?mlsId=' + mlsId);
      assert.equal(p.r.status, 200, 'photos ' + mlsId);
    }
    FEED[247860996] = OWN_CURATED;
    try {
      const c = await get('handleGetListing', '/search/api/listing?mlsId=247860996');
      assert.equal(c.r.status, 200, 'MY_LISTINGS (251 Tofino) once leased'); assert.equal(c.j.listing.closePrice, 3200);
    } finally { FEED[247860996] = ACTIVE; }
  });
  await check('VOW gate: another agent\'s Closed listing is still 401 signed out (the own-sale check reads D1 once and does not match)', async () => {
    d1Reads.length = 0;
    const { r, text } = await get('handleGetListing', '/search/api/listing?mlsId=249855138');
    assert.equal(r.status, 401); assert(text.indexOf('822000') === -1);
    assert.equal(d1Reads.filter((q) => /agent_sold_listings/.test(q)).length, 1);
    const p = await get('handleListingPhotos', '/search/api/listing-photos?mlsId=249855138');
    assert.equal(p.r.status, 401);
  });
  await check('VOW gate: unknown mlsId is 404 not_found, a listingId (not numeric) is 400; the feed is called once per lookup', async () => {
    upstream = [];
    assert.equal((await get('handleGetListing', '/search/api/listing?mlsId=111')).r.status, 404);
    assert.equal((await get('handleGetListing', '/search/api/listing?mlsId=X14141344')).r.status, 400);
    assert.equal(upstream.length, 1);
  });
  await check('VOW gate (QA 1): SimplyRETS 404/400 -> 404 not_found; 429/500/503 -> 502 upstream_error (popup "Try again", not "gone")', async () => {
    assert.equal((await get('handleGetListing', '/search/api/listing?mlsId=111')).r.status, 404);
    assert.equal((await get('handleGetListing', '/search/api/listing?mlsId=500000400')).j.error, 'not_found');
    for (const id of ['500000503', '500000429', '500000500']) {
      const { r, j } = await get('handleGetListing', '/search/api/listing?mlsId=' + id);
      assert.equal(r.status, 502, id); assert.equal(j.error, 'upstream_error', id);
    }
  });
  await check('VOW gate (QA 3): a cookie with a broken %-escape is treated as absent: Closed record 401 sign-in (not 502), Active record still 200', async () => {
    for (const cookie of ['admin_session=%E0%A4%A', 'vow_session=%zz; admin_session=%']) {
      const a = await get('handleGetListing', '/search/api/listing?mlsId=249855138', cookie);
      assert.equal(a.r.status, 401, cookie); assert.equal(a.j.error, 'sign_in_required');
      const p = await get('handleListingPhotos', '/search/api/listing-photos?mlsId=249855138', cookie);
      assert.equal(p.r.status, 401, 'photos ' + cookie);
    }
    assert.equal((await get('handleGetListing', '/search/api/listing?mlsId=247860996', 'admin_session=%E0%A4%A')).r.status, 200);
    assert.equal((await get('handleGetListing', '/search/api/listing?mlsId=249855138', 'vow_session=fresh; junk=%E0%A4%A')).r.status, 200, 'a broken unrelated cookie does not sign anyone out');
  });
  await check('VOW gate: listing-photos for a Closed record is 401 with no photos signed out, full gallery with a VOW or admin session', async () => {
    const a = await get('handleListingPhotos', '/search/api/listing-photos?mlsId=249855138');
    assert.equal(a.r.status, 401); assert.deepEqual(a.j.photos, []); assert.equal(a.r.headers.get('cache-control'), 'private, no-store');
    for (const cookie of ['vow_session=fresh', 'admin_session=adm']) {
      const b = await get('handleListingPhotos', '/search/api/listing-photos?mlsId=249855138', cookie);
      assert.equal(b.r.status, 200, cookie); assert.deepEqual(b.j.photos, CLOSED.photos);
    }
  });
  await check('VOW gate: decision-1 switch flips in one constant: "facts_without_price" returns the facts with every price and date removed', async () => {
    assert.equal(T.VOW_CLOSED_LISTING_MODE, 'sign_in', 'decision 1 = the whole record behind sign-in');
    const flipped = src.replace('const VOW_CLOSED_LISTING_MODE = "sign_in";', 'const VOW_CLOSED_LISTING_MODE = "facts_without_price";');
    assert(flipped !== src, 'constant not found');
    const c2 = load(flipped); c2.fetch = ctx.fetch;
    const r = await c2.__T.handleGetListing(new Request('https://ottawaidealhomes.ca/search/api/listing?mlsId=249855138'), env);
    const j = await r.json();
    assert.equal(r.status, 200); assert.equal(j.listing.soldHidden, true); assert.equal(j.listing.address, '5607 Trudeau Avenue');
    for (const k of ['closePrice', 'closeDate', 'contractDate', 'price', 'originalListPrice', 'daysOnMarket']) assert.equal(j.listing[k], null, k);
    assert.equal(j.listing.signInUrl, '/vow-access?tab=signin&redirect=%2Fsearch%3FmlsId%3D249855138');
    const p = await c2.__T.handleListingPhotos(new Request('https://ottawaidealhomes.ca/search/api/listing-photos?mlsId=249855138'), env);
    assert.equal(p.status, 200, 'facts mode shows the photos');
  });

  // ---- The shared popup, driven with a small DOM stand-in -------------------------------------------------
  const makeDom = (fetchImpl) => {
    const els = {};
    const mk = (key) => { const cls = new Set(); const attrs = {}; const el = { key, style: {}, hidden: false, textContent: '', innerHTML: '', value: '', disabled: false, checked: false, handlers: {}, focused: 0,
      classList: { add: (c) => cls.add(c), remove: (c) => cls.delete(c), contains: (c) => cls.has(c), toggle: (c, on) => (on === undefined ? (cls.has(c) ? cls.delete(c) : cls.add(c)) : on ? cls.add(c) : cls.delete(c)) },
      setAttribute: (k, v) => { attrs[k] = String(v); }, getAttribute: (k) => (k in attrs ? attrs[k] : null), addEventListener: (t, f) => { (el.handlers[t] = el.handlers[t] || []).push(f); },
      querySelector: (s) => doc.querySelector(s), querySelectorAll: () => [], scrollIntoView() {}, reset() {}, focus() { el.focused++; } }; return el; };
    const docHandlers = {};
    const doc = { readyState: 'complete', getElementById: (id) => (els['#' + id] = els['#' + id] || mk('#' + id)), querySelector: (s) => (els[s] = els[s] || mk(s)), querySelectorAll: () => [],
      addEventListener: (t, f) => { (docHandlers[t] = docHandlers[t] || []).push(f); }, body: mk('body'),
      createElement: () => { const d = { _t: '' }; Object.defineProperty(d, 'textContent', { set(v) { d._t = v; } }); Object.defineProperty(d, 'innerHTML', { get() { return String(d._t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); } }); return d; } };
    const w = { document: doc, URLSearchParams, location: { pathname: '/search', search: '?mlsId=249855138&mls=X14141344', hash: '' }, console: { log() {}, error() {} },
      history: { replaceState: (a, b, u) => { w.replaced = u; } },
      fetch: fetchImpl || (() => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ photos: [] }) })) };
    w.window = w; vm.createContext(w);
    new vm.Script(T.LISTING_MODAL_JS, { filename: 'LISTING_MODAL_JS' }).runInContext(w);
    const el = (id) => doc.getElementById(id);
    const gate = () => el('lm-sold-gate');
    const href = (id) => { const m = new RegExp('id="' + id + '" href="([^"]*)"').exec(gate().innerHTML); return m ? m[1].replace(/&amp;/g, '&') : null; };
    const click = (act) => gate().handlers.click[0]({ target: { closest: () => ({ getAttribute: () => act }) }, preventDefault() {} });
    const key = (k) => (docHandlers.keydown || []).forEach((f) => f({ key: k }));
    return { w, el, q: (s) => doc.querySelector(s), gate, href, click, key };
  };
  const apiListing = async (mlsId, cookie) => (await get('handleGetListing', '/search/api/listing?mlsId=' + mlsId, cookie)).j.listing;
  const tick = () => new Promise((r) => setTimeout(r, 5));

  await check('VOW gate popup: a sold record (admin/VOW) shows the sold header: "Sold $822,000", listed . closing date . days on market; no For Sale, no showing/inquiry row, no mortgage calculator', async () => {
    const d = makeDom(); d.w.__openListingModal(await apiListing(249855138, 'vow_session=fresh'));
    assert.equal(d.el('lm-price').textContent, 'Sold $822,000'); assert.equal(d.el('lm-status').textContent, 'Sold');
    assert.equal(d.el('lm-sold-line').hidden, false);
    assert(/^Listed \$849,900 · Closes Mar 1, 2027 · 22 days on market$/.test(d.el('lm-sold-line').textContent), 'sub-line: ' + d.el('lm-sold-line').textContent);
    assert.equal(d.q('.lm-cta-row').style.display, 'none'); assert.equal(d.el('lm-mortgage-section').style.display, 'none'); assert.equal(d.el('lm-form-section').style.display, 'none');
    assert.equal(d.gate().hidden, true);
    d.w.__openListingModal(Object.assign(await apiListing(249855138, 'admin_session=adm'), { closeDate: '2026-11-03T00:00:00Z' }));
    assert(d.el('lm-sold-line').textContent.indexOf('Sold Nov 3, 2026') !== -1, 'a past close date reads Sold: ' + d.el('lm-sold-line').textContent);
    d.w.__openListingModal(await apiListing(249000001, 'admin_session=adm'));
    assert.equal(d.el('lm-price').textContent, 'Leased $2,400/mo'); assert.equal(d.el('lm-status').textContent, 'Leased');
    assert(d.el('lm-sold-line').textContent.indexOf('Leased Nov 1, 2026') !== -1 && d.el('lm-sold-line').textContent.indexOf('Sold') === -1, 'leased sub-line (QA 2): ' + d.el('lm-sold-line').textContent);
  });
  await check('VOW gate popup: an Active record renders exactly as before (list price, For Sale, buttons and mortgage calculator shown, no card, no sold line)', async () => {
    const d = makeDom(); const l = await apiListing(247860996);
    d.w.__openListingModal(l);
    assert.equal(d.el('lm-price').textContent, '$849,900'); assert.equal(d.el('lm-status').textContent, 'For Sale');
    assert.equal(d.q('.lm-cta-row').style.display, ''); assert.equal(d.el('lm-mortgage-section').style.display, ''); assert.equal(d.gate().hidden, true); assert.equal(d.el('lm-sold-line').hidden, true);
    d.w.__openListingModal(await apiListing(249855138, 'admin_session=adm')); d.w.__openListingModal(l);
    assert.equal(d.q('.lm-cta-row').style.display, ''); assert.equal(d.el('lm-status').textContent, 'For Sale'); assert.equal(d.el('lm-sold-line').hidden, true);
  });
  await check('VOW gate popup: a sold record without its price (facts mode, or a list record) shows the sign-in card in the popup, back to the same listing', async () => {
    const d = makeDom();
    d.w.__openListingModal({ id: 'X14141344', mlsId: 249855138, address: '5607 Trudeau Avenue', status: 'Closed', statusText: 'Sold', soldHidden: true, price: null, closePrice: null });
    assert.equal(d.el('lm-price').textContent, 'Sold price: sign in to see it'); assert.equal(d.gate().hidden, false); assert.equal(d.q('.lm-cta-row').style.display, 'none');
    assert.equal(d.href('lm-sold-gate-primary'), '/vow-access?tab=signin&redirect=%2Fsearch%3FmlsId%3D249855138');
    assert.equal(d.href('lm-sold-gate-secondary'), '/vow-access?tab=register&redirect=%2Fsearch%3FmlsId%3D249855138');
  });
  await check('VOW gate popup: deep-link lookup walks loading -> sign-in / refresh / sold / active / gone (with the MLS number) / error, and Try again re-runs it', async () => {
    let answer = null; let calls = 0;
    const d = makeDom((u) => { if (String(u).indexOf('listing-photos') !== -1) return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ photos: [] }) }); calls++; return answer(); });
    const reply = (status, body) => () => Promise.resolve({ status, ok: status === 200, json: () => Promise.resolve(body) });
    answer = () => new Promise(() => {});
    d.w.__openListingByMlsId('249855138', 'X14141344');
    assert.equal(d.gate().getAttribute('data-state'), 'loading'); assert.equal(d.gate().getAttribute('aria-busy'), 'true'); assert(d.q('.lm-panel').classList.contains('lm-gate-only'));
    assert(d.gate().innerHTML.indexOf('Loading this home') !== -1);
    const run = async (status, body) => { answer = status ? reply(status, body) : () => Promise.reject(new Error('offline')); d.w.__openListingByMlsId('249855138', 'X14141344'); await tick(); return d.gate().getAttribute('data-state'); };
    const signedOut = (await get('handleGetListing', '/search/api/listing?mlsId=249855138')).j;
    assert.equal(await run(401, signedOut), 'sign_in'); assert.equal(d.href('lm-sold-gate-primary'), '/vow-access?tab=signin&redirect=%2Fsearch%3FmlsId%3D249855138');
    assert(d.gate().innerHTML.indexOf('Sign in to see this sale') !== -1 && d.gate().innerHTML.indexOf('Trudeau') === -1);
    assert(d.el('lm-sold-gate-title').focused > 0, 'focus moves to the card title');
    const stale = (await get('handleGetListing', '/search/api/listing?mlsId=249855138', 'vow_session=stale')).j;
    assert.equal(await run(401, stale), 'refresh'); assert.equal(d.href('lm-sold-gate-primary'), '/vow-access?expired=1&redirect=%2Fsearch%3FmlsId%3D249855138');
    assert.equal(await run(200, { listing: await apiListing(249855138, 'admin_session=adm') }), '', 'a sold record opens the popup, not a card');
    assert.equal(d.el('lm-price').textContent, 'Sold $822,000'); assert(!d.q('.lm-panel').classList.contains('lm-gate-only'));
    assert.equal(await run(200, { listing: await apiListing(247860996) }), ''); assert.equal(d.el('lm-status').textContent, 'For Sale');
    assert.equal(await run(404, { error: 'not_found' }), 'gone');
    assert(d.gate().innerHTML.indexOf('MLS® X14141344 has left the feed') !== -1, 'gone names the MLS number'); assert.equal(d.href('lm-sold-gate-link'), '/contact');
    d.w.__openListingByMlsId('1', '<b>x</b>'); answer = reply(404, {}); await tick();
    assert.equal(d.gate().getAttribute('data-state'), 'gone'); assert(d.gate().innerHTML.indexOf('<b>') === -1, 'the mls parameter is never rendered as markup');
    assert.equal(await run(400, { error: 'bad_request' }), 'gone');
    assert.equal(await run(502, { error: 'upstream_error' }), 'error'); assert.equal(await run(0), 'error');
    const before = calls; answer = reply(200, { listing: await apiListing(247860996) }); d.click('retry'); await tick();
    assert.equal(calls, before + 1, 'Try again fetches again'); assert.equal(d.el('lm-status').textContent, 'For Sale');
  });
  await check('VOW gate popup: closing a deep-linked popup (Close, x, Escape, backdrop) drops mlsId from the address; a late answer after closing does not reopen it', async () => {
    let resolveLate = null;
    const d = makeDom((u) => (String(u).indexOf('listing-photos') !== -1 ? Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ photos: [] }) }) : new Promise((r) => { resolveLate = r; })));
    d.w.__openListingByMlsId('249855138', '');
    d.click('close');
    assert(!d.el('lm-overlay').classList.contains('active')); assert.equal(d.w.replaced, '/search');
    resolveLate({ status: 401, ok: false, json: () => Promise.resolve({ error: 'sign_in_required' }) }); await tick();
    assert(!d.el('lm-overlay').classList.contains('active'), 'the late 401 must not reopen a closed popup');
    d.w.replaced = null; d.w.__openListingByMlsId('249855138', ''); d.key('Escape'); assert.equal(d.w.replaced, '/search', 'Escape forgets the deep link');
    d.w.replaced = null; d.w.__openListingModal({ id: 'X', mlsId: 1, price: 1, status: 'Active' }); d.key('Escape'); assert.equal(d.w.replaced, null, 'a popup opened from a card leaves the address alone');
  });
  await check('VOW gate deep link: /search?mlsId=N&mls=X calls the popup lookup with both ids once the page has loaded (no bare wizard)', async () => {
    const html = T.renderSearchPage(T.FALLBACK_CHROME, {});
    const a = html.indexOf('  var deepLinkMlsId'); const b = html.indexOf('\n  }\n', a);
    assert(a !== -1 && b !== -1, 'deep-link block not found');
    const snippet = html.slice(a, b + 4);
    assert(snippet.indexOf("fetch('/search/api/listing") === -1, 'the old silent fetch is gone');
    for (const ready of ['complete', 'loading']) {
      let got = null; const handlers = [];
      const w = { URLSearchParams, location: { search: '?mlsId=249855138&mls=X14141344' }, document: { readyState: ready, addEventListener: (t, f) => handlers.push([t, f]) } };
      w.window = w; vm.createContext(w);
      new vm.Script('(function(){' + snippet + '})();').runInContext(w);
      w.__openListingByMlsId = (id, mls) => { got = [id, mls]; };
      if (ready === 'loading') { assert.equal(got, null); assert.equal(handlers[0][0], 'DOMContentLoaded'); handlers[0][1](); }
      else { assert.equal(got, null, 'with the page loaded it runs at once; the stub was attached after'); w.__openListingByMlsId = (id, mls) => { got = [id, mls]; }; new vm.Script('(function(){' + snippet + '})();').runInContext(w); }
      assert.deepEqual(got, ['249855138', 'X14141344'], ready);
    }
  });
  await check('VOW gate: /vow-access?tab=signin opens on Sign In with the listing context line; no tab = Create account as before; redirect kept; scripts parse', async () => {
    const back = '/search?mlsId=249855138';
    const on = T.renderVowAccessPage(T.FALLBACK_CHROME, { tab: 'signin', redirect: back });
    assert(/class="tab-btn active" type="button" data-tab="login"/.test(on), 'Sign In tab not active');
    assert(on.indexOf('vow-listing-context') !== -1 && on.indexOf('Sign in to see the sold home you opened') !== -1);
    assert(on.indexOf(JSON.stringify(back).slice(1, -1)) !== -1 || on.indexOf(back) !== -1, 'redirect lost');
    inlineScriptsParse(on, 'vow-access tab=signin');
    const off = T.renderVowAccessPage(T.FALLBACK_CHROME, { redirect: '/client-portal' });
    assert(/class="tab-btn active" type="button" data-tab="register"/.test(off), 'default tab changed'); assert(off.indexOf('vow-listing-context') === -1);
    const reg = T.renderVowAccessPage(T.FALLBACK_CHROME, { tab: 'register', redirect: back });
    assert(/class="tab-btn active" type="button" data-tab="register"/.test(reg));
    assert(src.indexOf('tab: url.searchParams.get("tab")') !== -1, 'the route does not pass tab');
  });
  await check('VOW gate: /search renders the popup markup once and every inline script parses; the popup script has no template-literal hazards', async () => {
    const html = T.renderSearchPage(T.FALLBACK_CHROME, {});
    assert.equal(html.split('id="lm-sold-gate"').length - 1, 1); assert.equal(html.split('id="lm-sold-line"').length - 1, 1); assert(html.indexOf('.lm-sold-gate {') !== -1);
    assert(inlineScriptsParse(html, '/search') > 0);
    for (const name of ['modal-js', 'deeplink']) {
      const s = src.slice(src.indexOf('// VOW-LISTING-GATE:BEGIN ' + name), src.indexOf('// VOW-LISTING-GATE:END ' + name));
      assert(s.length > 100 && s.indexOf('\\') === -1 && s.indexOf('`') === -1 && s.indexOf('${') === -1, 'backslash, backtick or ${ inside ' + name);
    }
  });
};
