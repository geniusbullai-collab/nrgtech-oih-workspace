// VOW gate contract-date add-on (2026-11-29): checks for _checks/patch_vow_contract_date.py. Run only when it is applied;
// otherwise one SKIP line. Offline: SimplyRETS, KV, D1 and the popup DOM are mocked.
'use strict';
module.exports = async function vowContractDateSmoke({ check, vm, assert, src }) {
  if (src.indexOf('VOW-CONTRACT-DATE:BEGIN server') === -1) {
    console.log('  SKIP  VOW contract-date add-on: not applied to this worker.js (see _checks/patch_vow_contract_date.py)');
    return;
  }
  const NAMES = ['handleGetListing', 'handleListingPhotos', 'listingIsClosedRecord', 'simplifyListing', 'LISTING_MODAL_JS', 'handleSearchResults', 'handleCommercialSearchResults', 'vowStripSaleFields', 'vowListingClass', 'vowNoAgreedPrices', 'VOW_SOLD_MAX_RESULTS'];
  const ctx = { console: { log() {}, error() {}, warn() {} }, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, crypto: require('crypto').webcrypto,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: {} } };
  ctx.globalThis = ctx; vm.createContext(ctx);
  new vm.Script(src.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__T = {' + NAMES.map((n) => `${n}: typeof ${n} === "undefined" ? undefined : ${n}`).join(',') + '};\n', { filename: 'worker.js' }).runInContext(ctx);
  const T = ctx.__T;
  const base = (id, mls, sales, extra) => Object.assign({ listingId: 'X140' + id, mlsId: id, listPrice: 799000, address: { full: id + ' Test Street', city: 'Ottawa' }, mls, sales, property: { type: 'RES', bedrooms: 3 }, photos: ['https://img/' + id + '.jpg'] }, extra || {});
  const CD = { closePrice: null, closeDate: null, contractDate: '2026-11-20T00:00:00Z' };
  const FEED = {
    212: base(212, { status: 'Sold', statusText: 'Sold Conditional' }, CD),
    213: base(213, { status: 'Pending', statusText: 'Sold Conditional' }, CD),
    214: base(214, { status: 'Active', statusText: 'New' }, CD),
    215: base(215, { status: 'Pending', statusText: 'Conditional' }, {}),
    216: base(216, { status: 'Active', statusText: 'Conditional' }, {}),
    300: base(300, { status: 'Active', statusText: 'New' }, {}),
    301: base(301, { status: 'ActiveUnderContract', statusText: 'Price Change' }, {}),
  };
  ctx.fetch = async (u) => { const m = /properties\/(\d+)/.exec(String(u)); const r = m && FEED[m[1]]; return r ? new Response(JSON.stringify(r)) : new Response('{}', { status: 404 }); };
  const kv = { async get(k) { if (k === 'vow:session:fresh') return 'smoke-cd@nrgtech.ca'; if (k === 'vow:user:smoke-cd@nrgtech.ca') return JSON.stringify({ name: 'S', email: 'smoke-cd@nrgtech.ca', passwordSetAt: Date.now() - 86400000 }); return null; }, async put() { throw new Error('no KV writes'); } };
  // VOW hygiene (2026-11-29): the smoke account has confirmed its email (app_state vow:verified:<email>).
  const db = { prepare(sql) { let a = []; const st = { bind(...b) { a = b; return st; }, async first() { if (/FROM app_state WHERE key/.test(sql) && a[0] === 'vow:verified:smoke-cd@nrgtech.ca') return { value: '{"at":1,"via":"link"}', expires_at: null }; return null; }, async all() { return { results: [] }; }, async run() { if (/^CREATE TABLE IF NOT EXISTS app_state/.test(sql)) return {}; throw new Error('no D1 writes'); } }; return st; } };
  const env = { BLOG_KV: kv, OIH_DB: db, SIMPLYRETS_API_KEY: 'k', SIMPLYRETS_API_SECRET: 's' };
  const get = async (fn, path, cookie) => { const r = await T[fn](new Request('https://ottawaidealhomes.ca' + path, { headers: cookie ? { cookie } : {} }), env); const text = await r.text(); return { status: r.status, text }; };

  const own = { mlsId: 247860996 }; // MY_LISTINGS 251 Tofino: Narges's own listing
  Object.assign(FEED, {
    217: base(217, { status: 'Active', statusText: 'New' }, { closePrice: 3550, closeDate: '2026-12-01T00:00:00Z', contractDate: '2026-11-18T00:00:00Z' }, { property: { type: 'RNT', bedrooms: 2 }, listPrice: 3600 }),
    218: base(218, { status: 'Closed', statusText: 'Leased' }, { closePrice: 2400, closeDate: '2026-11-01T00:00:00Z', contractDate: '2026-10-20T00:00:00Z' }, { property: { type: 'RNT', bedrooms: 2 } }),
    219: base(219, { status: 'Closed', statusText: 'Rented' }, { closePrice: 2500, closeDate: '2026-11-02T00:00:00Z' }, { property: { type: 'RNT', bedrooms: 2 } }),
    501: base(501, { status: 'Expired', statusText: 'Expired' }, {}), 502: base(502, { status: 'Terminated', statusText: '' }, {}),
    503: base(503, { status: 'Withdrawn', statusText: '' }, {}), 504: base(504, { status: 'Hold', statusText: '' }, {}), 505: base(505, { status: 'Active', statusText: 'Suspended' }, {}), 506: base(506, { status: 'Delete', statusText: '' }, {}),
    247860996: base(247860996, { status: 'Closed', statusText: 'Leased' }, { closePrice: 3200, closeDate: '2026-12-01T00:00:00Z' }, { listingId: 'X13858066', property: { type: 'RNT', bedrooms: 4 } }),
  });
  const LOGIN = 'narges@ottawaidealhomes.ca';
  const kvGet = kv.get; kv.get = async (k) => (k === 'admin:session:adm' ? LOGIN : k === 'admin:user:' + LOGIN ? JSON.stringify({ name: 'Narges', email: LOGIN }) : kvGet(k));
  const J = (t) => { try { return JSON.parse(t); } catch (e) { return {}; } };

  await check('VOW classes, conditional: Sold Conditional / Pending / ActiveUnderContract / an Active record with sale fields stay public with list price and DOM; the contract and close dates are VOW-only; the agreed price never shows, even to VOW or admin', async () => {
    for (const id of [212, 213, 214, 215, 216, 301, 217]) {
      const a = await get('handleGetListing', '/search/api/listing?mlsId=' + id);
      assert.equal(a.status, 200, 'public ' + id); const l = J(a.text).listing;
      const hasSale = ['closePrice', 'closeDate', 'contractDate'].some((k) => FEED[id].sales[k] != null);
      if (hasSale) assert.equal(l.conditional, true, 'flag ' + id); else assert.deepEqual(J(a.text), JSON.parse(JSON.stringify({ listing: T.simplifyListing(FEED[id]) })), 'nothing to hide: same answer as before ' + id);
      assert.equal(l.price, FEED[id].listPrice, 'list price public ' + id);
      assert(l.closePrice === null && l.contractDate === null && l.closeDate === null, 'signed out sees no sale field ' + id + ': ' + a.text.slice(0, 200));
      assert.equal((await get('handleListingPhotos', '/search/api/listing-photos?mlsId=' + id)).status, 200, 'photos public ' + id);
      for (const cookie of ['vow_session=fresh', 'admin_session=adm']) {
        const v = J((await get('handleGetListing', '/search/api/listing?mlsId=' + id, cookie)).text).listing;
        assert.equal(v.closePrice, null, 'agreed price never shown (' + cookie + ') ' + id);
        if (FEED[id].sales.contractDate) assert.equal(v.contractDate, FEED[id].sales.contractDate, 'contract date for VOW/admin ' + id);
      }
    }
    assert.equal(FEED[217].sales.closePrice, 3550);
  });
  await check('VOW classes, never public: Expired / Terminated / Withdrawn / Hold / Suspended answer 404 on the listing and photos paths, signed out or VOW; an admin session still sees the record', async () => {
    for (const id of [501, 502, 503, 504, 505, 506]) {
      for (const cookie of ['', 'vow_session=fresh']) {
        const a = await get('handleGetListing', '/search/api/listing?mlsId=' + id, cookie);
        assert.equal(a.status, 404, id + ' ' + cookie); assert.equal(J(a.text).error, 'not_found'); assert(a.text.indexOf('Test Street') === -1);
        assert.equal((await get('handleListingPhotos', '/search/api/listing-photos?mlsId=' + id, cookie)).status, 404, 'photos ' + id);
      }
      const adm = await get('handleGetListing', '/search/api/listing?mlsId=' + id, 'admin_session=adm');
      assert.equal(adm.status, 200, 'admin ' + id); assert.equal(J(adm.text).notPublic, true);
    }
  });
  await check('VOW classes, closed leases: the gate keys on status Closed (or sale fields), not the word "Sold": Leased and an unusual "Rented" text are 401 signed out, 200 with the lease price for VOW', async () => {
    for (const id of [218, 219]) {
      const a = await get('handleGetListing', '/search/api/listing?mlsId=' + id);
      assert.equal(a.status, 401, String(id)); assert(a.text.indexOf(String(FEED[id].sales.closePrice)) === -1);
      assert.equal(J((await get('handleGetListing', '/search/api/listing?mlsId=' + id, 'vow_session=fresh')).text).listing.closePrice, FEED[id].sales.closePrice);
    }
    assert.equal(T.listingIsClosedRecord({ status: 'Closed', statusText: 'Leased' }), true);
    assert.equal(T.listingIsClosedRecord({ status: 'Active', statusText: 'New', contractDate: null }), false);
  });
  await check('VOW classes: Active records are unchanged (same body, no new headers); Narges\'s own closed sale stays public with its price (VOW_OWN_SALES_PUBLIC = true, as live), and false gates it like anyone\'s', async () => {
    const r = await T.handleGetListing(new Request('https://ottawaidealhomes.ca/search/api/listing?mlsId=300'), env);
    assert.equal(r.status, 200); assert.equal(r.headers.get('cache-control'), null);
    assert.deepEqual(JSON.parse(await r.text()), JSON.parse(JSON.stringify({ listing: T.simplifyListing(FEED[300]) })));
    assert(src.indexOf('const VOW_OWN_SALES_PUBLIC = true;') !== -1, 'the switch must stay true (Roozbeh, 2026-11-29)');
    const o = await get('handleGetListing', '/search/api/listing?mlsId=' + own.mlsId);
    assert.equal(o.status, 200); assert.equal(J(o.text).listing.closePrice, 3200);
    assert.equal((await get('handleListingPhotos', '/search/api/listing-photos?mlsId=' + own.mlsId)).status, 200);
    const flipped = src.replace('const VOW_OWN_SALES_PUBLIC = true;', 'const VOW_OWN_SALES_PUBLIC = false;');
    const c2 = { console: ctx.console, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, crypto: ctx.crypto, btoa: ctx.btoa, atob: ctx.atob, setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: {} } };
    c2.globalThis = c2; vm.createContext(c2);
    new vm.Script(flipped.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__T = { handleGetListing, handleListingPhotos };\n', { filename: 'worker.js' }).runInContext(c2);
    c2.fetch = ctx.fetch;
    const g = await c2.__T.handleGetListing(new Request('https://ottawaidealhomes.ca/search/api/listing?mlsId=' + own.mlsId), env);
    assert.equal(g.status, 401, 'switch false gates her own sale'); assert((await g.text()).indexOf('3200') === -1);
    assert.equal((await c2.__T.handleListingPhotos(new Request('https://ottawaidealhomes.ca/search/api/listing-photos?mlsId=' + own.mlsId), env)).status, 401);
    const gv = await c2.__T.handleGetListing(new Request('https://ottawaidealhomes.ca/search/api/listing?mlsId=' + own.mlsId, { headers: { cookie: 'vow_session=fresh' } }), env);
    assert.equal(gv.status, 200, 'and a VOW session still sees it');
  });
  await check('VOW classes: the popup treats conditional and closed records as not-for-sale and leaves Active ones alone', async () => {
    const m1 = /function lmIsConditionalRecord\(l\) \{[\s\S]*?\n  \}/.exec(T.LISTING_MODAL_JS); const m2 = /function lmIsClosed\(l\) \{[\s\S]*?\n  \}/.exec(T.LISTING_MODAL_JS);
    assert(m1 && m2, 'popup helpers not found');
    const lmIsClosed = new Function(m1[0] + '\n' + m2[0] + '; return lmIsClosed;')();
    for (const l of [{ status: 'Pending', statusText: 'Sold Conditional', contractDate: '2026-11-20' }, { status: 'Sold' }, { status: 'conditional' }, { status: 'Active', contractDate: '2026-11-20' }, { status: 'Active', statusText: 'Conditional' }, { status: 'ActiveUnderContract' }, { status: 'Active', conditional: true }]) assert.equal(lmIsClosed(l), true, JSON.stringify(l));
    for (const l of [{ status: 'Active', statusText: 'New' }, { status: 'Active', statusText: 'Price Change' }, {}]) assert.equal(lmIsClosed(l), false, JSON.stringify(l));
    for (const name of ['popup', 'popup-copy', 'popup-lease-date', 'popup-dom', 'popup-cond-guard', 'popup-conditional', 'popup-badges']) {
      const a = src.indexOf('// VOW-CONTRACT-DATE:BEGIN ' + name + '\n'); const z = src.indexOf('// VOW-CONTRACT-DATE:END ' + name + '\n');
      assert(a !== -1 && z > a, name + ' missing'); const b = src.slice(a, z);
      assert(b.indexOf('\\') === -1 && b.indexOf('`') === -1 && b.indexOf('${') === -1, 'template-literal hazard in ' + name);
    }
  });
  // ---- popup wording follow-up (Content's "Built placeholders"), driven with a small DOM stand-in ----
  const makeDom = () => {
    const els = {};
    const mk = () => { const cls = new Set(); const attrs = {}; const el = { style: {}, hidden: false, textContent: '', innerHTML: '', value: '', handlers: {},
      classList: { add: (c) => cls.add(c), remove: (c) => cls.delete(c), contains: (c) => cls.has(c), toggle() {} }, setAttribute: (k, v) => { attrs[k] = String(v); }, getAttribute: (k) => (k in attrs ? attrs[k] : null),
      addEventListener: (t, f) => { (el.handlers[t] = el.handlers[t] || []).push(f); }, querySelector: (q) => doc.querySelector(q), querySelectorAll: () => [], scrollIntoView() {}, reset() {}, focus() {} }; return el; };
    const doc = { readyState: 'complete', getElementById: (id) => (els['#' + id] = els['#' + id] || mk()), querySelector: (q) => (els[q] = els[q] || mk()), querySelectorAll: () => [], addEventListener() {}, body: mk(),
      createElement: () => { const d = { _t: '' }; Object.defineProperty(d, 'textContent', { set(v) { d._t = v; } }); Object.defineProperty(d, 'innerHTML', { get() { return String(d._t).split('&').join('&amp;').split('<').join('&lt;'); } }); return d; } };
    const w = { document: doc, URLSearchParams, location: { pathname: '/search', search: '', hash: '' }, history: { replaceState() {} }, console: { log() {}, error() {} },
      fetch: () => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ photos: [] }) }) };
    w.window = w; vm.createContext(w); new vm.Script(T.LISTING_MODAL_JS).runInContext(w);
    return { w, el: (id) => doc.getElementById(id), q: (sel) => doc.querySelector(sel) };
  };
  await check('VOW popup wording: a lease still to start reads "Lease starts", a past one "Leased"; 1 day on market is singular; the error card has Content\'s line', async () => {
    const d = makeDom();
    const lease = (date, dom) => ({ id: 'X1', mlsId: 1, address: 'A', status: 'Closed', statusText: 'Leased', listingType: 'RNT', price: 2500, closePrice: 2400, closeDate: date, daysOnMarket: dom });
    d.w.__openListingModal(lease('2099-03-01T00:00:00Z', 1));
    assert.equal(d.el('lm-sold-line').textContent, 'Listed $2,500/mo · Lease starts Mar 1, 2099 · 1 day on market');
    d.w.__openListingModal(lease('2026-11-01T00:00:00Z', 9));
    assert.equal(d.el('lm-sold-line').textContent, 'Listed $2,500/mo · Leased Nov 1, 2026 · 9 days on market');
    d.w.__openListingModal({ id: 'X2', mlsId: 2, address: 'B', status: 'Closed', statusText: 'Sold', listingType: 'RES', price: 849900, closePrice: 822000, closeDate: '2099-03-01T00:00:00Z', daysOnMarket: 22 });
    assert.equal(d.el('lm-sold-line').textContent, 'Listed $849,900 · Closes Mar 1, 2099 · 22 days on market');
    d.w.__openListingGate('error', {});
    const html = d.el('lm-sold-gate').innerHTML;
    assert(html.indexOf('This home couldn’t load right now') !== -1 && html.indexOf('Check your connection, then try again.') !== -1 && html.indexOf('>Close</button>') !== -1, html);
    d.w.__openListingGate('loading', {});
    assert(d.el('lm-sold-gate').innerHTML.indexOf('Loading this home…') !== -1);
  });

  await check('VOW follow-up (QA phase A 2): public search answers (buy, rent, commercial) carry no closePrice / closeDate / contractDate; the VOW-gated sold search keeps them', async () => {
    const LEASED_RENTAL = base(400, { status: 'Active', statusText: 'New' }, { closePrice: 3550, closeDate: '2026-12-01T00:00:00Z', contractDate: '2026-11-18T00:00:00Z' }, { property: { type: 'RNT', bedrooms: 2 }, listPrice: 3600, geo: { lat: 45.4, lng: -75.7 } });
    const realFetch = ctx.fetch;
    ctx.fetch = async (u) => { const url = String(u); if (url.indexOf('api.simplyrets.com/properties?') !== -1) return new Response(JSON.stringify([LEASED_RENTAL, base(401, { status: 'Active', statusText: 'New' }, {})])); return realFetch(u); };
    try {
      for (const q of ['transactionType=rent', 'transactionType=buy', '']) {
        const r = await get('handleSearchResults', '/search/api/results?' + q);
        assert.equal(r.status, 200, q); const j = JSON.parse(r.text);
        assert(j.listings.length >= 1, 'no listings for ' + q);
        assert(r.text.indexOf('3550') === -1 && r.text.indexOf('2026-12-01') === -1 && r.text.indexOf('2026-11-18') === -1, 'sale fields leaked for ' + q + ': ' + r.text.slice(0, 300));
        assert(j.listings.every((l) => l.closePrice === null && l.closeDate === null && l.contractDate === null), q);
      }
      const SOLD_RES = base(402, { status: 'Closed', statusText: 'Sold' }, { closePrice: 812000, closeDate: '2026-11-25T00:00:00Z', contractDate: '2026-11-10T00:00:00Z' }, { geo: { lat: 45.4, lng: -75.7 } });
      ctx.fetch = async (u) => { const url = String(u); if (url.indexOf('api.simplyrets.com/properties?') !== -1) return new Response(JSON.stringify([SOLD_RES])); return realFetch(u); };
      const sold = await get('handleSearchResults', '/search/api/results?transactionType=sold', 'vow_session=fresh');
      assert.equal(sold.status, 200); assert(JSON.parse(sold.text).listings.some((l) => l.closePrice === 812000 && l.contractDate), 'the gated sold search must keep sale fields: ' + sold.text.slice(0, 200));
      ctx.fetch = async (u) => { const url = String(u); if (url.indexOf('api.simplyrets.com/properties?') !== -1) return new Response(JSON.stringify([LEASED_RENTAL])); return realFetch(u); };
      assert.equal((await get('handleSearchResults', '/search/api/results?transactionType=sold')).status, 401, 'sold search still gated');
      ctx.fetch = async (u) => { const url = String(u); if (url.indexOf('api.simplyrets.com/properties?') !== -1) return new Response(JSON.stringify([FEED[218], FEED[217]])); return realFetch(u); };
      const lr = await get('handleSearchResults', '/search/api/results?transactionType=rent');
      assert(lr.text.indexOf('2400') === -1 && lr.text.indexOf('3550') === -1 && lr.text.indexOf('2026-10-20') === -1 && lr.text.indexOf('2026-11-18') === -1, 'leased / lease-agreed records leak on the public rent list: ' + lr.text.slice(0, 200));
      ctx.fetch = async (u) => { const url = String(u); if (url.indexOf('api.simplyrets.com/properties?') !== -1) return new Response(JSON.stringify([LEASED_RENTAL])); return realFetch(u); };
      const c = await get('handleCommercialSearchResults', '/search/api/commercial-results?mode=lease');
      assert(c.text.indexOf('3550') === -1 && c.text.indexOf('2026-11-18') === -1, 'commercial answer leaked: ' + c.text.slice(0, 200));
    } finally { ctx.fetch = realFetch; }
    assert.deepEqual(JSON.parse(JSON.stringify(T.vowStripSaleFields([{ closePrice: 1, closeDate: 'x', contractDate: 'y', price: 2 }]))), [{ closePrice: null, closeDate: null, contractDate: null, price: 2 }]);
    for (const line of ['listingsForClient = vowStripSaleFields(listings);', 'listingsForClient = vowStripSaleFields(commListings);', 'fetchSimplyRetsListings(env, Object.assign({}, block.input || {}, { status: "Active" }))'])
      assert(src.indexOf(line) !== -1, 'HAI path not covered: ' + line);
  });
  await check('VOW follow-up (QA phase A 1): a signed-in visitor on a Pending / Sold Conditional record sees the sold header with the contract date, no sign-in card, no Active badge; facts mode keeps the card', async () => {
    const d = makeDom();
    d.w.__openListingModal({ id: 'X140213', mlsId: 213, address: '213 Test Street', status: 'Pending', statusText: 'Sold Conditional', listingType: 'RES', price: 799000, closePrice: null, closeDate: null, contractDate: '2026-11-20T00:00:00Z', daysOnMarket: 1 });
    assert.equal(d.el('lm-price').textContent, '$799,000', 'list price stays public'); assert.equal(d.el('lm-status').textContent, 'Conditional'); assert.equal(d.el('lm-sold-gate').hidden, true, 'no sign-in card for a signed-in visitor');
    assert.equal(d.el('lm-sold-line').textContent, 'Conditional sale · Nov 20, 2026');
    assert.equal(d.q('.lm-cta-row').style.display, '', 'live inventory: the inquiry row shows'); assert.equal(d.el('lm-btn-showing').style.display, 'none'); assert.equal(d.el('lm-btn-info').textContent, 'Ask about this home');
    assert.equal(d.el('lm-mortgage-section').style.display, 'none', 'no mortgage calculator');
    d.w.__openListingModal({ id: 'X140213', mlsId: 213, address: '213 Test Street', status: 'Pending', statusText: 'Sold Conditional', conditional: true, listingType: 'RES', price: 799000, closePrice: 790000, contractDate: null, daysOnMarket: 4 });
    assert.equal(d.el('lm-sold-line').textContent, 'Conditional sale', 'signed out: just "Conditional sale"'); assert(d.el('lm-price').textContent.indexOf('790,000') === -1, 'an agreed price that slipped through never shows');
    d.w.__openListingModal({ id: 'X140213', mlsId: 213, address: '213 Test Street', status: 'Pending', statusText: 'Sold Conditional', listingType: 'RES', price: 799000, contractDate: '2026-11-20T00:00:00Z', daysOnMarket: 1 });
    const badges = d.el('lm-badges').innerHTML; assert(badges.indexOf('Active') === -1 && badges.indexOf('Conditional') !== -1, 'badges: ' + badges);
    d.w.__openListingModal({ id: 'X140212', mlsId: 212, address: '212', status: 'Sold', statusText: 'Sold Conditional', listingType: 'RES', price: 799000, contractDate: '2026-11-20T00:00:00Z' });
    assert(d.el('lm-badges').innerHTML.indexOf('>Conditional<') !== -1 && d.el('lm-badges').innerHTML.indexOf('Active') === -1);
    d.w.__openListingModal({ id: 'X140210', mlsId: 210, address: '210', status: 'Closed', statusText: 'Rented', listingType: 'RNT', price: 2500, closePrice: 2450, closeDate: '2026-11-01T00:00:00Z' });
    assert(d.el('lm-badges').innerHTML.indexOf('>Leased<') !== -1 && d.el('lm-badges').innerHTML.indexOf('Active') === -1, 'closed lease badge');
    d.w.__openListingModal({ id: 'X140213', mlsId: 213, address: '213 Test Street', status: 'Closed', statusText: 'Sold', soldHidden: true, price: null, closePrice: null });
    assert.equal(d.el('lm-sold-gate').hidden, false); assert.equal(d.el('lm-price').textContent, 'Sold price: sign in to see it');
    d.w.__openListingModal({ id: 'X1', mlsId: 300, address: 'Active', status: 'Active', statusText: 'New', listingType: 'RES', price: 500000 });
    assert(d.el('lm-badges').innerHTML.indexOf('Active') !== -1 && d.el('lm-status').textContent === 'For Sale', 'active listing unchanged');
    assert.equal(d.el('lm-btn-info').textContent, 'Request Information', 'label restored'); assert.equal(d.el('lm-btn-showing').style.display, ''); assert.equal(d.q('.lm-cta-row').style.display, '');
    for (const name of ['popup-conditional', 'popup-badges']) {
      const a = src.indexOf('// VOW-CONTRACT-DATE:BEGIN ' + name + '\n'); const z = src.indexOf('// VOW-CONTRACT-DATE:END ' + name + '\n');
      assert(a !== -1 && z > a, name); const b = src.slice(a, z);
      assert(b.indexOf('\\') === -1 && b.indexOf('`') === -1 && b.indexOf('${') === -1, 'template-literal hazard in ' + name);
    }
  });
  await check('VOW sold search cap (QA 4, PropTx para 28): a VOW sold search returns at most 100 listings from at most 3 feed calls; HAI search_sold_listings is capped the same way', async () => {
    const realFetch = ctx.fetch; let calls = 0;
    ctx.fetch = async (u) => { const url = String(u); if (url.indexOf('api.simplyrets.com/properties?') !== -1) { calls++; const off = Number(new URL(url).searchParams.get('offset') || 0);
      return new Response(JSON.stringify(Array.from({ length: 100 }, (_, i) => base(600000 + off + i + calls * 1000, { status: 'Closed', statusText: 'Sold' }, { closePrice: 700000 + i, closeDate: '2026-11-01T00:00:00Z' }, { geo: { lat: 45.4, lng: -75.7 } })))); } return realFetch(u); };
    try {
      const r = await get('handleSearchResults', '/search/api/results?transactionType=sold', 'vow_session=fresh');
      assert.equal(r.status, 200); const n = JSON.parse(r.text).listings.length;
      assert(n > 0 && n <= 100, 'returned ' + n); assert(calls <= 3, 'feed calls ' + calls);
    } finally { ctx.fetch = realFetch; }
    assert.equal(T.VOW_SOLD_MAX_RESULTS, 100);
    assert(src.indexOf('status: "Closed", vowCap: true });') !== -1 && src.indexOf('soldListings.filter((l) => l.closePrice != null).slice(0, VOW_SOLD_MAX_RESULTS);') !== -1, 'HAI sold search not capped');
  });
  await check('VOW HAI get_home_history: a conditional record\'s price never counts as a sale, for anyone; closed history keeps its price (VOW-only as today)', async () => {
    const list = T.vowNoAgreedPrices([{ status: 'Pending', statusText: 'Sold Conditional', closePrice: 640000 }, { status: 'Active', statusText: 'New', closePrice: 3550, contractDate: '2026-11-18' }, { status: 'Closed', statusText: 'Sold', closePrice: 700000 }]);
    assert.deepEqual(list.map((l) => l.closePrice), [null, null, 700000]);
    assert(src.indexOf('catch (e) { feed = []; } feed = vowNoAgreedPrices(feed);') !== -1, 'get_home_history not scrubbed');
  });
};
