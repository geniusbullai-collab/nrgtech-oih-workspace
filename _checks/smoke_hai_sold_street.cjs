// HAI sold search by street (2026-11-30): checks for _checks/patch_hai_sold_street.py. Run only when it is applied;
// otherwise one SKIP line. Offline: the Anthropic API, SimplyRETS, KV and D1 are mocked (fake fixtures, no real feed).
'use strict';
module.exports = async function haiSoldStreetSmoke({ check, vm, assert, src }) {
  if (src.indexOf('HAI-SOLD-STREET:BEGIN helpers') === -1) {
    console.log('  SKIP  HAI sold search by street: not applied to this worker.js (see _checks/patch_hai_sold_street.py)');
    return;
  }
  const NAMES = ['handleChatApi', 'haiSoldParseStreet', 'haiSoldStreetAsk', 'haiSoldStreetFilter', 'haiSoldStreetNote', 'SYSTEM_PROMPT', 'SEARCH_SOLD_LISTINGS_TOOL', 'VOW_SOLD_MAX_RESULTS'];
  const ctx = { console: { log() {}, error() {}, warn() {} }, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, crypto: require('crypto').webcrypto,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: {} } };
  ctx.globalThis = ctx; vm.createContext(ctx);
  new vm.Script(src.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__T = {' + NAMES.map((n) => `${n}: typeof ${n} === "undefined" ? undefined : ${n}`).join(',') + '};\n', { filename: 'worker.js' }).runInContext(ctx);
  const T = ctx.__T;

  const DAY = 86400000;
  const ago = (days) => new Date(Date.now() - days * DAY).toISOString();
  // Fake fixtures shaped like the two D1 sold-cache sales near Palsen (X13735610 $850,000; X13785162 $945,000).
  const row = (id, num, street, closePrice, closeDate, extra) => Object.assign({ listingId: 'X' + id, mlsId: id, listPrice: closePrice ? closePrice - 10000 : 700000,
    address: { full: num + ' ' + street, streetName: street, streetNumber: num, city: 'Meadowlands - Crestview and Area' },
    mls: { status: 'Closed', statusText: 'Sold' }, sales: { closePrice, closeDate, contractDate: null }, property: { type: 'RES', bedrooms: 3, subTypeText: 'Detached' }, geo: { lat: 45.36, lng: -75.74 }, photos: [] }, extra || {});
  const PALSEN_A = row(13735610, 12, 'Palsen Street', 850000, ago(89));
  const PALSEN_B = row(13785162, 88, 'Palsen Street', 945000, ago(76), { address: { full: '88 Palsen Street #5', streetName: 'Palsen Street', streetNumber: 88, unit: '5', city: 'Meadowlands - Crestview and Area' } });
  const PALSEN_OLD = row(13000001, 20, 'Palsen Street', 610000, ago(396)); // about 13 months ago
  const PALSEN_NOPRICE = row(13000002, 30, 'Palsen Street', null, ago(40));
  const OTHER = [row(13000003, 91, 'Meadowlands Drive', 720000, ago(30)), row(13000004, 15, 'Palsenview Crescent', 700000, ago(31)), row(13000005, 40, 'Palsen Avenue', 690000, ago(32))];
  const FIXTURES = [PALSEN_A, PALSEN_B, PALSEN_OLD, PALSEN_NOPRICE].concat(OTHER);

  const USERS = { fresh: 'smoke-street@nrgtech.ca', unver: 'smoke-street-unverified@nrgtech.ca', stale: 'smoke-street-stale@nrgtech.ca' };
  const kv = { async get(k) {
    for (const t in USERS) { if (k === 'vow:session:' + t) return USERS[t]; if (k === 'vow:user:' + USERS[t]) return JSON.stringify({ name: 'S', email: USERS[t], passwordSetAt: Date.now() - (t === 'stale' ? 200 : 1) * DAY }); }
    return null; }, async put() { throw new Error('no KV writes'); } };
  const verified = ['vow:verified:' + USERS.fresh, 'vow:verified:' + USERS.stale];
  const db = { prepare(sql) { let a = []; const st = { bind(...b) { a = b; return st; }, async first() { if (/FROM app_state WHERE key/.test(sql) && verified.indexOf(a[0]) !== -1) return { value: '{"at":1,"via":"link"}', expires_at: null }; return null; }, async all() { return { results: [] }; }, async run() { if (/^CREATE TABLE IF NOT EXISTS app_state/.test(sql)) return {}; throw new Error('no D1 writes'); } }; return st; } };
  const env = { BLOG_KV: kv, OIH_DB: db, SIMPLYRETS_API_KEY: 'k', SIMPLYRETS_API_SECRET: 's', ANTHROPIC_API_KEY: 'test' };

  // One HAI turn: the model calls search_sold_listings with `input`, then answers. Returns the tool result, the
  // listings sent to the client and every feed URL called.
  async function ask(input, cookie, feedRows) {
    const feed = []; let aiCalls = 0; let toolResult = null;
    ctx.fetch = async (u, init) => {
      const url = String(u);
      if (url.indexOf('api.anthropic.com') !== -1) {
        aiCalls++;
        if (aiCalls === 1) return new Response(JSON.stringify({ stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'tu1', name: 'search_sold_listings', input }] }));
        const body = JSON.parse(init.body); const last = body.messages[body.messages.length - 1];
        toolResult = JSON.parse(last.content[0].content);
        return new Response(JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'ok' }] }));
      }
      if (url.indexOf('api.simplyrets.com/properties?') !== -1) {
        const p = new URL(url).searchParams; feed.push(p);
        const rows = typeof feedRows === 'function' ? feedRows(p) : (feedRows || FIXTURES);
        return new Response(JSON.stringify(p.get('type') === 'CND' ? [] : rows));
      }
      return new Response('{}', { status: 404 });
    };
    const r = await T.handleChatApi(new Request('https://ottawaidealhomes.ca/api/chat', { method: 'POST', headers: Object.assign({ 'content-type': 'application/json' }, cookie ? { cookie } : {}), body: JSON.stringify({ messages: [{ role: 'user', content: 'sold houses on Palsen St, Ottawa, past 12 months' }] }) }), env);
    assert.equal(r.status, 200, 'chat answered ' + r.status);
    const out = JSON.parse(await r.text());
    return { toolResult, listings: out.listings, feed, aiCalls };
  }
  const ids = (list) => (list || []).map((l) => l.id);

  await check('HAI sold by street (a): a verified VOW session asking with street "Palsen St" sends q=Palsen Street to the feed (Closed, no area box) and gets the Palsen sales back, newest close first, priced at the sale price', async () => {
    const a = await ask({ street: 'Palsen St' }, 'vow_session=fresh');
    assert(a.feed.length >= 1 && a.feed.length <= 3, 'feed calls ' + a.feed.length);
    for (const p of a.feed) {
      assert.equal(p.get('q'), 'Palsen Street', 'q= ' + p.get('q')); assert.equal(p.get('status'), 'Closed');
      assert.equal(p.getAll('points').length, 0, 'a street search must not be boxed to an area'); assert.equal(p.get('sort'), '-modified');
    }
    assert.deepEqual(ids(a.listings), ['X13785162', 'X13735610']);
    assert.deepEqual(a.listings.map((l) => l.price), [945000, 850000]);
    assert.equal(a.toolResult.authenticated, true); assert.equal(a.toolResult.matchCount, 2); assert.equal(a.toolResult.street, 'Palsen Street'); assert.equal(a.toolResult.months, 12);
    assert.equal(a.toolResult.note, undefined);
    const b = await ask({ street: 'palsen street', area: 'Palsen Street' }, 'vow_session=fresh');
    assert.deepEqual(ids(b.listings), ['X13785162', 'X13735610'], 'either spelling, and a street left in area is ignored');
    assert(b.feed.every((p) => p.get('q') === 'Palsen Street' && !p.getAll('points').length));
  });
  await check('HAI sold by street (b): signed out gets authenticated:false, no listings and no feed call', async () => {
    const a = await ask({ street: 'Palsen St' }, '');
    assert.equal(a.toolResult.authenticated, false); assert.equal(a.listings, null); assert.equal(a.feed.length, 0);
    assert(JSON.stringify(a.toolResult).indexOf('850') === -1);
  });
  await check('HAI sold by street (c): a signed-in but unverified email gets no sold data (hygiene gate), and a stale password neither; no feed call', async () => {
    const u = await ask({ street: 'Palsen St' }, 'vow_session=unver');
    assert.equal(u.toolResult.authenticated, false); assert.equal(u.toolResult.reason, 'email_unverified'); assert.equal(u.listings, null); assert.equal(u.feed.length, 0);
    const s = await ask({ street: 'Palsen St' }, 'vow_session=stale');
    assert.equal(s.toolResult.authenticated, false); assert.equal(s.listings, null); assert.equal(s.feed.length, 0);
  });
  await check('HAI sold by street (d): rows the feed returns for other streets (Meadowlands Drive, Palsenview Crescent, Palsen Avenue) and a sale with no released price are filtered out', async () => {
    const a = await ask({ street: 'Palsen St' }, 'vow_session=fresh');
    for (const id of ['X13000003', 'X13000004', 'X13000005', 'X13000002']) assert(ids(a.listings).indexOf(id) === -1, id + ' leaked');
    const av = await ask({ street: 'Palsen Ave' }, 'vow_session=fresh');
    assert.deepEqual(ids(av.listings), ['X13000005'], 'the suffix still tells Palsen Avenue from Palsen Street');
    assert(av.feed.every((p) => p.get('q') === 'Palsen Avenue'));
    const bare = await ask({ street: 'Palsen' }, 'vow_session=fresh');
    assert.deepEqual(ids(bare.listings).sort(), ['X13000005', 'X13735610', 'X13785162'].sort(), 'no suffix given: any Palsen suffix');
  });
  await check('HAI sold by street (e): a 13-month-old sale is dropped with the default 12 months, kept with months 24; months is capped at 24', async () => {
    const a = await ask({ street: 'Palsen Street' }, 'vow_session=fresh');
    assert(ids(a.listings).indexOf('X13000001') === -1, '13-month-old sale kept');
    const b = await ask({ street: 'Palsen Street', months: 24 }, 'vow_session=fresh');
    assert.deepEqual(ids(b.listings), ['X13785162', 'X13735610', 'X13000001']); assert.equal(b.toolResult.months, 24);
    assert.equal(T.haiSoldStreetAsk({ months: 60 }).months, 24); assert.equal(T.haiSoldStreetAsk({}).months, 12); assert.equal(T.haiSoldStreetAsk({ months: 'x' }).months, 12);
  });
  await check('HAI sold by street (f): a unit in the street input ("Palsen St unit 5", "unit 5 - 91 Palsen St", "#5 91 Palsen St., Ottawa") never reaches q=', async () => {
    for (const street of ['Palsen St unit 5', 'unit 5 - 91 Palsen St', '#5 91 Palsen St., Ottawa', '91 Palsen St #5', 'Suite 5, 91 Palsen Street', 'Palsen St apt5']) {
      const a = await ask({ street }, 'vow_session=fresh');
      assert(a.feed.length >= 1, street);
      for (const p of a.feed) { const q = p.get('q'); assert.equal(q, 'Palsen Street', street + ' -> q=' + q); assert(!/unit|apt|suite|#|5/i.test(q)); }
    }
    assert.equal(T.haiSoldStreetAsk({ street: '91 Palsen St unit 5' }).numberFrom, 91, 'a house number in the street text becomes the number filter');
  });
  await check('HAI sold by street: house-number range, a direction suffix, and a street with no sales answers with the "none found" note (no guessing)', async () => {
    const r = await ask({ street: 'Palsen St', numberFrom: 50, numberTo: 10 }, 'vow_session=fresh');
    assert.deepEqual(ids(r.listings), ['X13735610'], 'range 10-50 (swapped) keeps no. 12 only'); assert.equal(r.toolResult.houseNumbers, '10-50');
    const none = await ask({ street: 'Nowhere Lane' }, 'vow_session=fresh');
    assert.equal(none.toolResult.authenticated, true); assert.equal(none.toolResult.matchCount, 0); assert.equal(none.toolResult.street, 'Nowhere Lane');
    assert(/No closed sales were found on Nowhere Lane in the past 12 months/.test(none.toolResult.note) && /never guess or estimate a price/.test(none.toolResult.note), none.toolResult.note);
    const p = T.haiSoldParseStreet('570 Laurier Ave. West');
    assert.deepEqual(JSON.parse(JSON.stringify(p)), { number: 570, numberEnd: null, name: 'Laurier', key: 'laurier', suffix: 'Avenue', dir: 'W' });
    const rows = [row(14000001, 570, 'Laurier Avenue W', 500000, ago(10), { address: { full: '570 Laurier Avenue W #2301' } }), row(14000002, 100, 'Laurier Avenue E', 510000, ago(11), { address: { full: '100 Laurier Avenue E' } })];
    const w = await ask({ street: 'Laurier Ave West' }, 'vow_session=fresh', rows);
    assert.deepEqual(ids(w.listings), ['X14000001']); assert(w.feed.every((q) => q.get('q') === 'Laurier Avenue'), 'direction stays out of q=');
    assert.equal(T.haiSoldParseStreet('St Laurent Blvd').name, 'St Laurent', 'a leading "St" (Saint) is part of the name'); assert.equal(T.haiSoldParseStreet('St Laurent Blvd').suffix, 'Boulevard');
    assert.equal(T.haiSoldParseStreet('unit 5'), null); assert.equal(T.haiSoldParseStreet(''), null);
  });
  await check('HAI sold by street: the cap holds on the street path (<= 3 feed calls, <= 100 listings); an area question still runs exactly as before (no q=)', async () => {
    const many = (p) => Array.from({ length: 100 }, (_, i) => row(15000000 + Number(p.get('offset') || 0) + i, i + 1, 'Palsen Street', 700000 + i, ago(5 + (i % 300))));
    const a = await ask({ street: 'Palsen St', months: 24 }, 'vow_session=fresh', many);
    assert(a.feed.length <= 3, 'feed calls ' + a.feed.length); assert(a.listings.length > 0 && a.listings.length <= T.VOW_SOLD_MAX_RESULTS, 'listings ' + a.listings.length);
    const dates = a.listings.map((l) => new Date(l.closeDate).getTime()); assert(dates.every((d, i) => !i || dates[i - 1] >= d), 'newest close first');
    const area = T.haiSoldStreetAsk({ area: 'Kanata', beds: 3 });
    assert.equal(area.street, null); assert.equal(area.monthsGiven, false); assert.deepEqual(JSON.parse(JSON.stringify(area.input)), { area: 'Kanata', beds: 3 }, 'no street: the model input passes through untouched');
    const s = T.haiSoldStreetAsk({ street: 'Palsen St', area: 'Kanata', near: 'x', minPrice: 1, propertyType: 'detached', beds: 3 });
    assert.deepEqual(JSON.parse(JSON.stringify(s.input)), { addressQuery: 'Palsen Street', sortBy: 'newest', feedHealth: { failed: 0 }, propertyType: 'detached', beds: 3 });
  });
  await check('HAI sold by street: an area-only search with no months is unchanged except that non-closed rows are dropped (QA F8): keeps a 13-month-old sale and the order the feed returned, no extra fields on the tool result; months on an area search applies the window', async () => {
    const order = [PALSEN_OLD, row(16000001, 5, 'Meadowlands Drive', 650000, ago(20)), row(16000003, 6, 'Meadowlands Drive', 640000, ago(25), { mls: { status: 'Pending', statusText: 'Sold Conditional' } }), PALSEN_A, row(16000002, 7, 'Meadowlands Drive', 660000, ago(200))];
    const a = await ask({ area: 'Meadowlands' }, 'vow_session=fresh', order);
    assert(a.feed.length >= 1 && a.feed.every((p) => p.get('q') === null), 'no q= on an area search');
    assert.deepEqual(ids(a.listings), ['X13000001', 'X16000001', 'X13735610', 'X16000002'], 'feed order kept, 13-month-old sale kept, the Pending row dropped: ' + ids(a.listings));
    assert.deepEqual(Object.keys(a.toolResult).sort(), ['authenticated', 'matchCount', 'shown'], 'tool result as before: ' + Object.keys(a.toolResult));
    const area = T.haiSoldStreetAsk({ area: 'Meadowlands' }); const list = [{ closeDate: null }, { closeDate: ago(900) }];
    assert.strictEqual(T.haiSoldStreetFilter(list, area), list, 'same array back'); assert.deepEqual(JSON.parse(JSON.stringify(T.haiSoldStreetNote(area, 0))), {});
    const m = await ask({ area: 'Meadowlands', months: 12 }, 'vow_session=fresh', order);
    assert.deepEqual(ids(m.listings), ['X16000001', 'X13735610', 'X16000002'], 'explicit months: window + newest first: ' + ids(m.listings));
    assert.equal(m.toolResult.months, 12); assert.equal(m.toolResult.street, undefined);
  });
  await check('HAI sold by street, QA F1: a feed outage on a street search (every page fails on 2 passes, or the single pass throws) says sold data is temporarily unavailable, never "no sales were found"; a partial outage with results says the list may be incomplete', async () => {
    const realAsk = ask;
    const outage = async (input, failWhen) => {
      const feed = []; let n = 0; let tr = null;
      ctx.fetch = async (u, init) => { const url = String(u);
        if (url.indexOf('api.anthropic.com') !== -1) { n++; if (n === 1) return new Response(JSON.stringify({ stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'tu1', name: 'search_sold_listings', input }] })); const b = JSON.parse(init.body); tr = JSON.parse(b.messages[b.messages.length - 1].content[0].content); return new Response(JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'ok' }] })); }
        if (url.indexOf('api.simplyrets.com/properties?') !== -1) { const p = new URL(url).searchParams; feed.push(p); if (failWhen(p)) return new Response('upstream', { status: 502 }); return new Response(JSON.stringify(p.get('type') === 'CND' ? [] : FIXTURES)); }
        return new Response('{}', { status: 404 }); };
      const r = await T.handleChatApi(new Request('https://ottawaidealhomes.ca/api/chat', { method: 'POST', headers: { 'content-type': 'application/json', cookie: 'vow_session=fresh' }, body: JSON.stringify({ messages: [{ role: 'user', content: 'sold on Palsen St' }] }) }), env);
      assert.equal(r.status, 200); return { tr, feed, out: JSON.parse(await r.text()) };
    };
    for (const [input, label] of [[{ street: 'Palsen St' }, '2 passes return null'], [{ street: 'Palsen St', propertyType: 'condo' }, 'single pass throws']]) {
      const o = await outage(input, () => true);
      assert(o.feed.length >= 1 && o.feed.length <= 3, label + ': feed calls ' + o.feed.length);
      assert.equal(o.tr.authenticated, true); assert.equal(o.tr.matchCount, 0); assert.equal(o.tr.unavailable, true, label + ': ' + JSON.stringify(o.tr));
      assert(/temporarily unavailable/.test(o.tr.note) && /try again shortly/.test(o.tr.note) && !/No closed sales were found/.test(o.tr.note), label + ': ' + o.tr.note);
    }
    const part = await outage({ street: 'Palsen St' }, (p) => p.get('type') === 'CND');
    assert.equal(part.tr.matchCount, 2); assert.equal(part.tr.incomplete, true); assert(/may be incomplete/.test(part.tr.note), part.tr.note);
    const fine = await realAsk({ street: 'Palsen St' }, 'vow_session=fresh');
    assert.equal(fine.toolResult.unavailable, undefined); assert.equal(fine.toolResult.incomplete, undefined);
    const none = await realAsk({ street: 'Nowhere Lane' }, 'vow_session=fresh');
    assert(/No closed sales were found/.test(none.toolResult.note) && none.toolResult.unavailable === undefined, 'a healthy 0 still says none found');
  });
  await check('HAI sold by street, QA F2: a street with no street name in it ("123", "#5", "unit 5", a non-string) and no neighbourhood makes no feed call and asks for the street name; with a neighbourhood the area search runs as before', async () => {
    for (const street of ['123', '#5', 'unit 5', 'Unit 5, Ottawa', 5, ['Palsen St'], { a: 1 }]) {
      for (const area of [undefined, 'Ottawa', '']) {
        const input = area === undefined ? { street } : { street, area };
        const r = await ask(input, 'vow_session=fresh');
        assert.equal(r.feed.length, 0, JSON.stringify(input) + ': feed called'); assert.equal(r.toolResult.authenticated, true); assert.equal(r.toolResult.matchCount, 0);
        assert.equal(r.toolResult.street, null); assert(/No street name could be read/.test(r.toolResult.note) && /Do not show, guess or estimate any price/.test(r.toolResult.note), JSON.stringify(r.toolResult));
        assert(!r.listings || r.listings.length === 0);
      }
    }
    const withArea = await ask({ street: '#5', area: 'Meadowlands' }, 'vow_session=fresh');
    assert(withArea.feed.length >= 1 && withArea.feed.every((p) => p.get('q') === null), 'street ignored, area search runs');
    assert.deepEqual(Object.keys(withArea.toolResult).sort(), ['authenticated', 'matchCount', 'shown']);
    for (const street of ['', '   ', null]) { const r = await ask({ street, area: 'Meadowlands' }, 'vow_session=fresh'); assert(r.feed.length >= 1 && r.toolResult.note === undefined, 'empty street = no street'); }
  });
  await check('HAI sold by street, QA F3: names that start with Unit / Apt / Suite stay whole ("Unity Place" -> q=Unity Place); a unit word is only stripped before a unit value', async () => {
    const cases = [['Unity Place', 'Unity Place'], ['114 Unity Pl', 'Unity Place'], ['Aptos Street', 'Aptos Street'], ['Suiteview Drive', 'Suiteview Drive'], ['Suite Road', 'Suite Road'], ['Unity Place unit 4', 'Unity Place'], ['Apt B 9 Unity Place', 'Unity Place'], ['PH3 9 Unity Place', 'Unity Place']];
    for (const [street, q] of cases) { const r = await ask({ street }, 'vow_session=fresh'); assert(r.feed.length >= 1 && r.feed.every((p) => p.get('q') === q), street + ' -> q=' + r.feed.map((p) => p.get('q'))); }
    const rows = [row(17000001, 114, 'Unity Place', 640000, ago(9)), row(17000002, 3, 'Place Street', 630000, ago(8))];
    const r = await ask({ street: 'Unity Place' }, 'vow_session=fresh', rows);
    assert.deepEqual(ids(r.listings), ['X17000001']);
    assert(src.indexOf('function stripUnitFromStreetPart(streetPart) {\n  return (streetPart || "").split("#")[0].replace(') !== -1, 'the shared helper is unchanged');
  });
  await check('HAI sold by street, QA F4: hyphenated house-number ranges ("183-185 Belmont Avenue", "24-26 CONCORD Street N") and a leading direction ("S Scrivens Drive S") still match; "5-91" reads as unit 5 at 91', async () => {
    const rows = [row(18000001, '183-185', 'Belmont Avenue', 990000, ago(10)), row(18000002, '2026-2028', 'Carling Avenue', 1200000, ago(11)), row(18000003, '24-26', 'CONCORD Street N', 900000, ago(12)), row(18000004, '0000', 'S Scrivens Drive S', 800000, ago(13))];
    const b = await ask({ street: 'Belmont Ave' }, 'vow_session=fresh', rows); assert.deepEqual(ids(b.listings), ['X18000001']);
    const b2 = await ask({ street: 'Belmont Ave', numberFrom: 185, numberTo: 185 }, 'vow_session=fresh', rows); assert.deepEqual(ids(b2.listings), ['X18000001'], 'a number inside the range matches');
    const b3 = await ask({ street: 'Belmont Ave', numberFrom: 186 }, 'vow_session=fresh', rows); assert.deepEqual(ids(b3.listings), []);
    assert.deepEqual(ids((await ask({ street: 'Carling Avenue' }, 'vow_session=fresh', rows)).listings), ['X18000002']);
    assert.deepEqual(ids((await ask({ street: 'Concord St N' }, 'vow_session=fresh', rows)).listings), ['X18000003']);
    const sc = await ask({ street: 'Scrivens Dr' }, 'vow_session=fresh', rows); assert.deepEqual(ids(sc.listings), ['X18000004']); assert(sc.feed.every((p) => p.get('q') === 'Scrivens Drive'));
    assert.deepEqual(ids((await ask({ street: 'S Scrivens Drive S' }, 'vow_session=fresh', rows)).listings), ['X18000004']);
    const u = T.haiSoldStreetAsk({ street: '5-91 Palsen St' }); assert.equal(u.numberFrom, 91); assert.equal(u.numberTo, 91); assert.equal(u.q, 'Palsen Street');
    const g = T.haiSoldStreetAsk({ street: '183-185 Belmont Ave' }); assert.equal(g.numberFrom, 183); assert.equal(g.numberTo, 185); assert.equal(g.q, 'Belmont Avenue');
    assert.equal(T.haiSoldParseStreet('North River Road').name, 'North River', 'a spelled-out leading word stays');
  });
  await check('HAI sold by street, QA F8: only closed records reach the visitor, street or area, even from a feed that ignores status=Closed (Pending / Conditional / Expired / Withdrawn / Active dropped)', async () => {
    const mixed = [row(19000001, 50, 'Palsen Street', 800000, ago(10), { mls: { status: 'Pending', statusText: 'Sold Conditional' } }), row(19000002, 51, 'Palsen Street', 790000, ago(11), { mls: { status: 'Expired', statusText: 'Expired' } }),
      row(19000003, 52, 'Palsen Street', 780000, ago(12), { mls: { status: 'Withdrawn', statusText: 'Withdrawn' } }), row(19000004, 54, 'Palsen Street', 775000, ago(13), { mls: { status: 'Active', statusText: 'New' } }),
      row(19000005, 55, 'Palsen Street', 772000, ago(14), { mls: { status: 'ActiveUnderContract', statusText: 'Price Change' } }), row(19000006, 53, 'Palsen Street', 770000, ago(15))];
    for (const input of [{ street: 'Palsen St' }, { area: 'Meadowlands' }, { area: 'Meadowlands', months: 6 }, {}]) {
      const r = await ask(input, 'vow_session=fresh', mixed);
      assert.deepEqual(ids(r.listings), ['X19000006'], JSON.stringify(input) + ': ' + ids(r.listings));
      assert(r.feed.every((p) => p.get('status') === 'Closed'));
    }
    const pf = src.slice(src.indexOf('// HAI-SOLD-STREET:BEGIN post-filter'), src.indexOf('// HAI-SOLD-STREET:END post-filter'));
    assert(pf.indexOf('soldListings = soldListings.filter((l) => vowListingClass(l) === "closed");') !== -1);
  });
  await check('HAI sold by street, QA F5 / F6 / F7: --check says partial (exit 2) on a BEGIN without END or a doubled prompt line, apply and remove refuse there; the months schema text no longer promises a 12-month default for area searches', async () => {
    const m = T.SEARCH_SOLD_LISTINGS_TOOL.input_schema.properties.months.description;
    assert(/A street search looks back 12 months unless you pass months; an area search has no time limit unless you pass months/.test(m) && m.indexOf('Default 12') === -1, m);
    const cp = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
    const py = cp.spawnSync('python3', ['--version']); if (py.status !== 0) { console.log('        (python3 not found: patch-script tooling checks skipped)'); return; }
    const script = path.join(__dirname, 'patch_hai_sold_street.py');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hai-street-')); const f = path.join(dir, 'w.js');
    const run = (...a) => cp.spawnSync('python3', [script, f, ...a], { encoding: 'utf8' });
    try {
      fs.writeFileSync(f, src); assert.equal(run('--check').status, 0, 'applied');
      fs.writeFileSync(f, src.replace('// HAI-SOLD-STREET:END post-filter\n', ''));
      let r = run('--check'); assert.equal(r.status, 2, 'BEGIN without END: ' + r.status + ' ' + r.stdout + r.stderr); assert(r.stderr.indexOf('Traceback') === -1);
      const before = fs.readFileSync(f, 'utf8'); assert.equal(run().status, 1); assert.equal(run('--remove').status, 1); assert.equal(fs.readFileSync(f, 'utf8'), before, 'nothing written');
      const line = T.SYSTEM_PROMPT.split('\n').find((l) => l.indexOf('Sold prices on one street:') === 0);
      fs.writeFileSync(f, src.replace(line + '\n', line + '\n' + line + '\n'));
      r = run('--check'); assert.equal(r.status, 2, 'doubled prompt line: ' + r.status + ' ' + r.stdout);
      const before2 = fs.readFileSync(f, 'utf8'); assert.equal(run().status, 1); assert.equal(run('--remove').status, 1); assert.equal(fs.readFileSync(f, 'utf8'), before2);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });
  await check('HAI sold by street: schema, prompt line and markers are in place; the street path sits inside the same VOW gate branch; no template-literal hazards', async () => {
    const props = T.SEARCH_SOLD_LISTINGS_TOOL.input_schema.properties;
    for (const k of ['street', 'numberFrom', 'numberTo', 'months', 'area', 'propertyType', 'beds', 'baths']) assert(props[k], 'schema ' + k);
    assert.deepEqual(T.SEARCH_SOLD_LISTINGS_TOOL.input_schema.required, []);
    const line = T.SYSTEM_PROMPT.split('\n').filter((l) => l.indexOf('Sold prices on one street:') === 0);
    assert.equal(line.length, 1, 'prompt line'); assert(/never guess or estimate a price/.test(line[0]));
    assert(T.SYSTEM_PROMPT.indexOf('HAI-SOLD-STREET') === -1, 'no marker text inside the prompt');
    const gate = src.indexOf('// VOW-HYGIENE:BEGIN hai-sold'); const ask0 = src.indexOf('// HAI-SOLD-STREET:BEGIN ask'); const cap = src.indexOf('// VOW-CONTRACT-DATE:BEGIN hai-sold-cap');
    const scope = src.indexOf('// HAI-SOLD-STREET:BEGIN scope'); const post = src.indexOf('// HAI-SOLD-STREET:BEGIN post-filter'); const slice = src.indexOf('// VOW-CONTRACT-DATE:BEGIN hai-sold-slice');
    assert(gate !== -1 && gate < ask0 && ask0 < scope && scope < cap && cap < post && post < slice, 'order: gate -> ask -> scope -> cap -> post-filter -> slice');
    assert.equal(src.slice(gate, slice).split('fetchSimplyRetsListings(').length - 1, 1, 'one feed fetch in the gated branch');
    assert(src.indexOf('soldListings = await fetchSimplyRetsListings(env, { ...(block.input || {}), transactionType: "buy", status: "Closed", vowCap: true });') !== -1, 'capped fetch line unchanged');
    for (const name of ['helpers', 'schema', 'ask', 'scope', 'post-filter', 'result', 'feed-health']) {
      const a = src.indexOf('// HAI-SOLD-STREET:BEGIN ' + name + '\n'); const z = src.indexOf('// HAI-SOLD-STREET:END ' + name + '\n');
      assert(a !== -1 && z > a && src.indexOf('// HAI-SOLD-STREET:BEGIN ' + name + '\n', a + 1) === -1, name);
      if (name !== 'helpers') { const b = src.slice(a, z); assert(b.indexOf('`') === -1 && b.indexOf('${') === -1 && b.indexOf('\\') === -1, 'hazard in ' + name); }
    }
    assert(line[0].indexOf('`') === -1 && line[0].indexOf('${') === -1 && line[0].indexOf('\\') === -1);
  });
};
