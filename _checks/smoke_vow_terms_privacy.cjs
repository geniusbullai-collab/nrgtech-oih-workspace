// VOW terms + privacy (2026-11-30): checks for _checks/patch_vow_terms_privacy.py. Run only when the add-on is applied;
// otherwise one SKIP line. Offline: KV and D1 are in-memory stand-ins, SimplyRETS / Anthropic / Resend are stubbed; no
// email is sent, nothing leaves the machine. Test addresses @nrgtech.ca. The re-accept flow is tested on a copy of the
// source with VOW_TERMS_FINAL_VERSION set (ON) and as shipped (OFF).
'use strict';
module.exports = async function vowTermsPrivacySmoke({ check, vm, assert, src, inlineScriptsParse }) {
  if (src.indexOf('VOW-TERMS-PRIVACY:BEGIN server') === -1) {
    console.log('  SKIP  VOW terms + privacy: not applied to this worker.js (see _checks/patch_vow_terms_privacy.py)');
    return;
  }
  const NAMES = ['handleVowRegister', 'handleChatApi', 'handleAdminVowActivity', 'handleVowTermsStatus', 'handleVowTermsAccept', 'vowTermsNeedReaccept', 'vowTermsAfterResponse',
    'vowActivityPruneTick', 'vowActivityPrune', 'vowActivityRecord', 'vowTermsBodyHtml', 'vowTermsPanelHtml', 'homeEvalWidgetMarkup', 'renderHomeEvaluationPage', 'renderVowAccessPage',
    'renderPrivacyPolicyPage', 'brandedEmailShell', 'emailSignatureHtml', 'FALLBACK_CHROME', 'HOME_EVAL_WIDGET_JS', 'VOW_TERMS_PANEL_JS', 'VOW_TERMS_CLIENT_JS', 'VOW_TERMS_VERSION',
    'VOW_TERMS_FINAL_VERSION', 'VOW_ACTIVITY_RETENTION_DAYS', 'VOW_TERMS_COPY', 'renderSearchPage', 'handleScheduledHealthCheck', 'handleHomeEvaluation', 'vowTermsReacceptPayload'];
  const load = (code) => {
    const c = { console: { log() {}, error() {}, warn() {} }, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, crypto: require('crypto').webcrypto, structuredClone, WeakMap,
      btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: { match: async () => undefined, put: async () => {} } } };
    c.globalThis = c; vm.createContext(c);
    new vm.Script(code.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__T = {' + NAMES.map((n) => `${n}: typeof ${n} === "undefined" ? undefined : ${n}`).join(',') + '};\n', { filename: 'worker.js' }).runInContext(c);
    return c;
  };
  const FINAL = '2027-01-15';
  const srcOn = src.replace('const VOW_TERMS_FINAL_VERSION = "";', 'const VOW_TERMS_FINAL_VERSION = "' + FINAL + '";');
  const OFF = load(src); const ON = load(srcOn);
  const DAY = 86400000;
  const CLOSED = { listingId: 'X14141344', mlsId: 249855138, listPrice: 849900, address: { full: '5607 Trudeau Avenue', city: 'Orleans' }, mls: { status: 'Closed', statusText: 'Sold', daysOnMarket: 22 },
    sales: { closePrice: 822000, closeDate: '2027-03-01T00:00:00Z' }, property: { type: 'RES', bedrooms: 4 }, geo: { lat: 45.4, lng: -75.7 }, photos: ['https://img/1.jpg', 'https://img/2.jpg'] };
  const ACTIVE = { listingId: 'X15550001', mlsId: 250000001, listPrice: 699900, address: { full: '1 Active Road', city: 'Kanata' }, mls: { status: 'Active', statusText: 'For Sale', daysOnMarket: 3 },
    sales: {}, property: { type: 'RES', bedrooms: 3 }, geo: { lat: 45.3, lng: -75.9 }, photos: ['https://img/a.jpg'] };
  const U = { ok: 'smoke-terms-ok@nrgtech.ca', unver: 'smoke-terms-unver@nrgtech.ca', stale: 'smoke-terms-stale@nrgtech.ca', admin: 'smoke-terms-admin@nrgtech.ca' };

  // ---- in-memory KV + D1 ----
  function world(opts) {
    opts = opts || {};
    const kv = new Map(); const kvPuts = []; const app = new Map(); const activity = []; const log = []; const sql = []; let logId = 0;
    const user = (email, extra) => kv.set('vow:user:' + email, JSON.stringify(Object.assign({ name: 'Smoke', email, passwordSetAt: Date.now() - DAY, createdAt: Date.now() - 30 * DAY, termsVersion: 'draft-2026-08-17' }, extra || {})));
    user(U.ok); user(U.unver); user(U.stale, { passwordSetAt: Date.now() - 200 * DAY });
    for (const t of ['ok', 'unver', 'stale']) kv.set('vow:session:' + t, U[t]);
    kv.set('admin:session:adm', U.admin); kv.set('admin:user:' + U.admin, JSON.stringify({ name: 'Admin', email: U.admin }));
    app.set('vow:verified:' + U.ok, { value: '{"at":1,"via":"link"}', expires_at: null });
    app.set('vow:verified:' + U.stale, { value: '{"at":1,"via":"link"}', expires_at: null });
    const KV = { async get(k) { if (opts.kvFail) throw new Error('KV down'); return kv.has(k) ? kv.get(k) : null; }, async put(k, v) { kvPuts.push(k); kv.set(k, v); }, async delete(k) { kv.delete(k); }, async list() { return { keys: [] }; } };
    const filterLog = (q, a) => {
      let i = 0; let rows = log.slice();
      if (/email = \?/.test(q)) { const v = a[i++]; rows = rows.filter((r) => r.email === v); }
      if (/at >= \?/.test(q)) { const v = a[i++]; rows = rows.filter((r) => r.at >= v); }
      if (/at <= \?/.test(q)) { const v = a[i++]; rows = rows.filter((r) => r.at <= v); }
      rows.sort((x, y) => x.at - y.at || x.id - y.id);
      return rows.slice(0, a[i]);
    };
    const D1 = { prepare(q) { let a = []; const st = { bind(...b) { a = b; return st; },
      async first() { sql.push(q); if (opts.d1Fail && opts.d1Fail(q)) throw new Error('D1 down');
        if (/FROM app_state WHERE key = \?/.test(q)) { const r = app.get(a[0]); return r ? { value: r.value, expires_at: r.expires_at } : null; }
        if (/^SELECT COUNT\(\*\) AS n, SUM\(CASE WHEN action = \? AND detail = \? AND at >= \?/.test(q)) {
          const [act, det, since10, em, since24] = a; const mine = log.filter((r) => r.email === em && r.at >= since24);
          return { n: mine.length, dup: mine.filter((r) => r.action === act && r.detail === det && r.at >= since10).length }; }
        return null; },
      async run() { sql.push(q); if (opts.d1Fail && opts.d1Fail(q)) throw new Error('D1 down');
        if (/^INSERT INTO app_state \(key, value, expires_at, updated_at\) VALUES \(\?, \?, \?, \?\)/.test(q)) { app.set(a[0], { value: a[1], expires_at: a[2] }); return { meta: { changes: 1 } }; }
        if (/^INSERT INTO vow_activity_log/.test(q)) { log.push({ id: ++logId, at: a[0], email: a[1], action: a[2], detail: a[3], ip_hash: a[4] }); return { meta: { changes: 1, last_row_id: logId } }; }
        if (/^DELETE FROM vow_activity_log WHERE at < \?/.test(q)) { const before = log.length; for (let i = log.length - 1; i >= 0; i--) if (log[i].at < a[0]) log.splice(i, 1); return { meta: { changes: before - log.length } }; }
        if (/^INSERT INTO inquiry_activity/.test(q)) { activity.push({ email: a[1], type: a[2], detail: a[3] }); return { meta: { last_row_id: activity.length } }; }
        if (/^INSERT INTO inquiries /.test(q)) return { meta: { last_row_id: 1, changes: 1 } };
        return { meta: { changes: 0 } }; },
      async all() { sql.push(q); if (opts.d1Fail && opts.d1Fail(q)) throw new Error('D1 down');
        if (/FROM vow_activity_log/.test(q)) return { results: filterLog(q, a) };
        return { results: [] }; } }; return st; } };
    const env = { BLOG_KV: KV, OIH_DB: D1, SIMPLYRETS_API_KEY: 'k', SIMPLYRETS_API_SECRET: 's', ANTHROPIC_API_KEY: 'k', RESEND_API_KEY: 're_smoke' };
    return { env, kv, kvPuts, app, activity, log, sql };
  }
  function stubFetch(C, hai) {
    C.fetch = async (u, init) => {
      const url = String(u);
      if (url.indexOf('api.simplyrets.com/properties/' + CLOSED.mlsId) !== -1) return new Response(JSON.stringify(CLOSED));
      if (url.indexOf('api.simplyrets.com/properties/' + ACTIVE.mlsId) !== -1) return new Response(JSON.stringify(ACTIVE));
      if (url.indexOf('api.simplyrets.com/properties?') !== -1) return new Response(JSON.stringify(url.indexOf('status=Closed') !== -1 ? [CLOSED] : [ACTIVE]));
      if (url.indexOf('api.anthropic.com') !== -1) {
        hai.calls++;
        if (hai.calls === 1) return new Response(JSON.stringify({ stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'tu1', name: hai.name || 'search_sold_listings', input: hai.input || { area: 'Orleans', months: 6 } }] }));
        const body = JSON.parse(init.body); const last = body.messages[body.messages.length - 1];
        hai.tool = JSON.parse(last.content[0].content);
        return new Response(JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'ok' }] }));
      }
      if (url.indexOf('api.resend.com') !== -1) return new Response('{"id":"r1"}');
      return new Response('{}');
    };
  }
  // Through the real fetch() entry point, with a ctx whose waitUntil promises are collected and then awaited.
  async function via(C, W, path, { cookie, ip = '203.0.113.9', ctxMode = 'wait' } = {}) {
    const waits = [];
    const ctx = ctxMode === 'none' ? undefined : ctxMode === 'throw' ? { waitUntil() { throw new Error('no waitUntil'); } } : { waitUntil(p) { waits.push(p); } };
    const h = { 'CF-Connecting-IP': ip }; if (cookie) h.cookie = cookie;
    const r = await C.__wk.fetch(new Request('https://ottawaidealhomes.ca' + path, { headers: h }), W.env, ctx);
    const settled = await Promise.all(waits);
    const text = await r.text(); let j = null; try { j = JSON.parse(text); } catch (e) { j = null; }
    return { r, status: r.status, j, text, waits: waits.length, settled };
  }
  async function hai(C, W, cookie, name, input) {
    const h = { calls: 0, tool: null, name, input }; stubFetch(C, h);
    const r = await C.__T.handleChatApi(new Request('https://ottawaidealhomes.ca/api/chat', { method: 'POST', headers: Object.assign({ 'content-type': 'application/json', 'CF-Connecting-IP': '203.0.113.9' }, cookie ? { cookie } : {}), body: JSON.stringify({ messages: [{ role: 'user', content: 'what sold in Orleans?' }] }) }), W.env);
    assert.equal(r.status, 200);
    return h.tool;
  }
  const SOLD = '/search/api/results?transactionType=sold&area=Orleans&minPrice=500000&beds=3';
  const T = OFF.__T;

  await check('VOW terms T1 (para 19): a signed-in, confirmed VOW search for sold homes writes ONE log row (email, criteria, 16-hex ip hash) through ctx.waitUntil; the answer is unchanged', async () => {
    const W = world(); stubFetch(OFF, { calls: 0 });
    const a = await via(OFF, W, SOLD, { cookie: 'vow_session=ok' });
    assert.equal(a.status, 200); assert(a.j.listings.some((l) => l.closePrice === 822000), 'sold data served');
    assert.equal(a.waits, 1, 'written through waitUntil'); assert.equal(W.log.length, 1);
    const row = W.log[0];
    assert.equal(row.email, U.ok); assert.equal(row.action, 'sold_search');
    assert(row.detail.indexOf('area=Orleans') !== -1 && row.detail.indexOf('minPrice=500000') !== -1 && row.detail.indexOf('beds=3') !== -1, row.detail);
    assert(/^[0-9a-f]{16}$/.test(row.ip_hash), 'ip hash ' + row.ip_hash); assert(row.ip_hash.indexOf('203') === -1);
    assert.deepEqual(W.kvPuts, [], 'no KV writes');
    assert(W.sql.some((q) => /CREATE TABLE IF NOT EXISTS vow_activity_log/.test(q)), 'table created lazily');
  });
  await check('VOW terms T2: sold listing by ID (sold:true) and its Closed photos each write a row; an Active listing, an active search and HAI with no sold data write none', async () => {
    const W = world(); stubFetch(OFF, { calls: 0 });
    const l = await via(OFF, W, '/search/api/listing?mlsId=' + CLOSED.mlsId, { cookie: 'vow_session=ok' });
    assert.equal(l.status, 200); assert.equal(l.j.sold, true);
    const p = await via(OFF, W, '/search/api/listing-photos?mlsId=' + CLOSED.mlsId, { cookie: 'vow_session=ok' });
    assert.equal(p.status, 200); assert.equal(p.j.photos.length, 2);
    assert.deepEqual(W.log.map((r) => r.action), ['sold_listing', 'sold_listing_photos']);
    assert(W.log[0].detail.indexOf('mlsId=' + CLOSED.mlsId) !== -1 && W.log[0].detail.indexOf('X14141344') !== -1, W.log[0].detail);
    await via(OFF, W, '/search/api/listing?mlsId=' + ACTIVE.mlsId, { cookie: 'vow_session=ok' });
    await via(OFF, W, '/search/api/listing-photos?mlsId=' + ACTIVE.mlsId, { cookie: 'vow_session=ok' });
    await via(OFF, W, '/search/api/results?transactionType=buy&area=Kanata', { cookie: 'vow_session=ok' });
    assert.equal(W.log.length, 2, 'active records and searches are not VOW activity');
  });
  await check('VOW terms T3: HAI search_sold_listings by a confirmed VOW user writes a hai_sold_search row (criteria + result count); signed out / unconfirmed / stale write none', async () => {
    const W = world();
    const t = await hai(OFF, W, 'vow_session=ok');
    assert.equal(t.authenticated, true);
    assert.equal(W.log.length, 1); assert.equal(W.log[0].action, 'hai_sold_search'); assert.equal(W.log[0].email, U.ok);
    assert(W.log[0].detail.indexOf('area=Orleans') !== -1 && /results=\d+/.test(W.log[0].detail), W.log[0].detail);
    for (const c of [null, 'vow_session=unver', 'vow_session=stale']) { const r = await hai(OFF, W, c); assert.equal(r.authenticated, false); }
    assert.equal(W.log.length, 1, 'no row for refused HAI calls');
  });
  await check('VOW terms T4: no row for signed-out, unconfirmed, stale-password or admin-session requests (admin sessions are skipped, not consumers)', async () => {
    const W = world(); stubFetch(OFF, { calls: 0 });
    assert.equal((await via(OFF, W, SOLD)).status, 401);
    assert.equal((await via(OFF, W, SOLD, { cookie: 'vow_session=unver' })).status, 403);
    assert.equal((await via(OFF, W, SOLD, { cookie: 'vow_session=stale' })).status, 401);
    assert.equal((await via(OFF, W, '/search/api/listing?mlsId=' + CLOSED.mlsId)).status, 401);
    assert.equal((await via(OFF, W, '/search/api/listing-photos?mlsId=' + CLOSED.mlsId)).status, 401);
    assert.equal((await via(OFF, W, '/search/api/listing?mlsId=' + CLOSED.mlsId, { cookie: 'vow_session=unver' })).status, 403);
    const adm = await via(OFF, W, SOLD, { cookie: 'admin_session=adm' });
    assert.equal(adm.status, 200, 'admin sees sold data');
    assert.equal((await via(OFF, W, '/search/api/listing?mlsId=' + CLOSED.mlsId, { cookie: 'admin_session=adm; vow_session=ok' })).status, 200);
    assert.equal(W.log.length, 0, 'nothing logged: ' + JSON.stringify(W.log));
  });
  await check('VOW terms T5: a log failure never breaks the answer (D1 insert throws, ctx.waitUntil throws, no ctx at all)', async () => {
    const W = world({ d1Fail: (q) => /vow_activity_log/.test(q) }); stubFetch(OFF, { calls: 0 });
    const a = await via(OFF, W, SOLD, { cookie: 'vow_session=ok' });
    assert.equal(a.status, 200); assert(a.j.listings.length > 0); assert.deepEqual(a.settled, [false], 'the waitUntil promise resolves (false), never rejects');
    const b = await via(OFF, W, '/search/api/listing?mlsId=' + CLOSED.mlsId, { cookie: 'vow_session=ok', ctxMode: 'throw' });
    assert.equal(b.status, 200); assert.equal(b.j.listing.closePrice, 822000);
    const W2 = world(); stubFetch(OFF, { calls: 0 });
    const c = await via(OFF, W2, SOLD, { cookie: 'vow_session=ok', ctxMode: 'none' });
    assert.equal(c.status, 200); assert.equal(W2.log.length, 1, 'awaited when there is no ctx');
    const Wh = world({ d1Fail: (q) => /vow_activity_log/.test(q) });
    assert.equal((await hai(OFF, Wh, 'vow_session=ok')).authenticated, true, 'HAI answers although the log failed');
  });
  await check('VOW terms T6: prune deletes rows older than VOW_ACTIVITY_RETENTION_DAYS (730) on the 08:00-08:09 UTC tick only; the cron calls it', async () => {
    assert.equal(T.VOW_ACTIVITY_RETENTION_DAYS, 730);
    const W = world(); const now = Date.UTC(2027, 0, 10, 8, 5);
    W.log.push({ id: 1, at: now - 731 * DAY, email: U.ok, action: 'sold_search' }, { id: 2, at: now - 729 * DAY, email: U.ok, action: 'sold_search' }, { id: 3, at: now - DAY, email: U.ok, action: 'sold_listing' });
    assert.equal(await T.vowActivityPruneTick(W.env, Date.UTC(2027, 0, 10, 9, 0)), null, 'other hours: nothing');
    assert.equal(W.log.length, 3);
    assert.equal(await T.vowActivityPruneTick(W.env, now), 1);
    assert.deepEqual(W.log.map((r) => r.id), [2, 3]);
    assert(/async function handleScheduledHealthCheck\(env\) \{\n\s*\/\/ VOW-TERMS-PRIVACY:BEGIN cron-prune\n\s*try \{ await vowActivityPruneTick\(env\);/.test(src), 'wired into the 5-minute cron');
    const Wf = world({ d1Fail: (q) => /DELETE FROM vow_activity_log/.test(q) });
    assert.equal(await T.vowActivityPruneTick(Wf.env, now), null, 'a failed prune is swallowed');
  });
  await check('VOW terms T7: GET /api/admin/vow-activity -> 401 signed out (and for a VOW session); JSON + CSV for the admin, filters email/from/to, formula-safe CSV, bad dates 400', async () => {
    const W = world(); stubFetch(OFF, { calls: 0 });
    const base = Date.UTC(2026, 11, 1, 12);
    W.log.push({ id: 1, at: base, email: U.ok, action: 'sold_search', detail: 'area=Kanata', ip_hash: 'aa' }, { id: 2, at: base + DAY, email: 'other@nrgtech.ca', action: 'sold_listing', detail: '=HYPERLINK("x")', ip_hash: 'bb' },
      { id: 3, at: base + 3 * DAY, email: U.ok, action: 'hai_sold_search', detail: 'say "hi"', ip_hash: 'cc' });
    const get = async (qs, cookie) => via(OFF, W, '/api/admin/vow-activity' + qs, { cookie });
    assert.equal((await get('')).status, 401);
    assert.equal((await get('', 'vow_session=ok')).status, 401, 'a client session is not an admin');
    const all = await get('', 'admin_session=adm');
    assert.equal(all.status, 200); assert.equal(all.j.count, 3); assert.equal(all.j.rows[0].time, new Date(base).toISOString()); assert.equal(all.j.retentionDays, 730); assert.equal(all.r.headers.get('cache-control'), 'no-store');
    const one = await get('?email=' + encodeURIComponent(U.ok.toUpperCase()) + '&from=2026-12-01&to=2026-12-02', 'admin_session=adm');
    assert.deepEqual(one.j.rows.map((r) => r.id), [1]);
    const csv = await get('?format=csv', 'admin_session=adm');
    assert.equal(csv.status, 200); assert(csv.r.headers.get('content-type').indexOf('text/csv') === 0); assert(/attachment; filename="vow-activity-\d{4}-\d{2}-\d{2}\.csv"/.test(csv.r.headers.get('content-disposition')));
    const lines = csv.text.trim().split('\r\n');
    assert.equal(lines[0], 'time_utc,email,action,detail,ip_hash'); assert.equal(lines.length, 4);
    assert(lines[2].indexOf('"\'=HYPERLINK(""x"")"') !== -1, 'formula guarded + quotes doubled: ' + lines[2]);
    assert(lines[3].indexOf('"say ""hi"""') !== -1);
    assert.equal((await get('?from=yesterday', 'admin_session=adm')).status, 400);
    assert.equal(W.log.length, 3, 'reading the log writes nothing');
  });
  await check('VOW terms T8 (P6): sign-up stores termsVersion + termsAcceptedVersion = VOW_TERMS_VERSION with termsAcceptedAt, logs vow_terms_accepted; the old literal is gone', async () => {
    assert.equal(T.VOW_TERMS_VERSION, 'draft-2026-08-17'); assert.equal(T.VOW_TERMS_FINAL_VERSION, '', 'ships with the re-accept flow OFF');
    const W = world(); stubFetch(OFF, { calls: 0 });
    const r = await T.handleVowRegister(new Request('https://ottawaidealhomes.ca/api/vow/register', { method: 'POST', headers: { 'content-type': 'application/json', 'CF-Connecting-IP': '198.51.100.20' },
      body: JSON.stringify({ name: 'Smoke Terms', email: 'smoke-terms-new@nrgtech.ca', password: 'correct horse', agreedTerms: true, context: 'home_evaluation' }) }), W.env);
    assert.equal(r.status, 200);
    const u = JSON.parse(W.kv.get('vow:user:smoke-terms-new@nrgtech.ca'));
    assert.equal(u.termsAcceptedVersion, 'draft-2026-08-17'); assert.equal(u.termsVersion, 'draft-2026-08-17'); assert(u.termsAcceptedAt > Date.now() - 60000);
    const act = W.activity.find((x) => x.type === 'vow_terms_accepted');
    assert(act && act.detail === 'Accepted Terms of Use vdraft-2026-08-17 at sign-up.', JSON.stringify(W.activity));
    assert.equal(src.indexOf('termsVersion: "draft-2026-08-17"'), -1, 'the version is one constant');
  });
  await check('VOW terms T9 (re-accept OFF, as shipped): no extra reads, status says not required, accept refuses, no client injected, sold paths unchanged', async () => {
    const W = world({ kvFail: true, d1Fail: () => true });
    assert.equal(await T.vowTermsNeedReaccept(W.env, U.ok), false, 'no I/O while the final version is empty');
    const W2 = world(); stubFetch(OFF, { calls: 0 });
    const st = await T.handleVowTermsStatus(new Request('https://ottawaidealhomes.ca/api/vow/terms/status', { headers: { cookie: 'vow_session=ok' } }), W2.env);
    assert.deepEqual(JSON.parse(await st.text()), { required: false });
    const ac = await T.handleVowTermsAccept(new Request('https://ottawaidealhomes.ca/api/vow/terms/accept', { method: 'POST', headers: { cookie: 'vow_session=ok', 'content-type': 'application/json' }, body: JSON.stringify({ decision: 'accept', version: '' }) }), W2.env);
    assert.equal(ac.status, 409);
    const page = new Response('<html><body><p>x</p></body></html>', { headers: { 'content-type': 'text/html' } });
    const out = await T.vowTermsAfterResponse(new Request('https://ottawaidealhomes.ca/search'), W2.env, undefined, page);
    assert.equal(out, page, 'no injection while off');
    assert.equal((await via(OFF, W2, SOLD, { cookie: 'vow_session=ok' })).status, 200);
  });
  await check('VOW terms T10 (re-accept ON): terms come first (even before the confirm-email card) on search, listing, photos and HAI; no sold data, no log row; status/accept/decline; then sold data + a row', async () => {
    const C = ON; const TT = C.__T; const W = world(); stubFetch(C, { calls: 0 });
    assert.equal(TT.VOW_TERMS_FINAL_VERSION, FINAL);
    const s = await via(C, W, SOLD, { cookie: 'vow_session=ok' });
    assert.equal(s.status, 403); assert.equal(s.j.error, 'terms_reaccept_required'); assert.equal(s.r.headers.get('x-oih-terms'), 'reaccept'); assert.equal(s.j.version, FINAL);
    assert(s.text.indexOf('822000') === -1, 'no sold price'); assert(s.j.panelHtml.indexOf('data-vow-terms-check') !== -1 && s.j.panelHtml.indexOf(TT.vowTermsBodyHtml()) !== -1, 'the same terms body');
    const un = await via(C, W, SOLD, { cookie: 'vow_session=unver' });
    assert.equal(un.j.error, 'terms_reaccept_required', 'terms sheet before the confirm-email card');
    const l = await via(C, W, '/search/api/listing?mlsId=' + CLOSED.mlsId, { cookie: 'vow_session=ok' });
    assert.equal(l.status, 403); assert(l.text.indexOf('822000') === -1 && l.text.indexOf('Trudeau') === -1);
    const p = await via(C, W, '/search/api/listing-photos?mlsId=' + CLOSED.mlsId, { cookie: 'vow_session=ok' });
    assert.equal(p.status, 403); assert.deepEqual(p.j.photos, []);
    assert.equal((await via(C, W, '/search/api/listing?mlsId=' + ACTIVE.mlsId, { cookie: 'vow_session=ok' })).status, 200, 'active listings stay open');
    assert.equal((await via(C, W, SOLD, { cookie: 'admin_session=adm' })).status, 200, 'admin unaffected');
    const h = await hai(C, W, 'vow_session=ok'); assert.equal(h.authenticated, false); assert.equal(h.reason, 'terms_reaccept_required');
    assert.equal(W.log.length, 0);
    const req = (body, cookie) => new Request('https://ottawaidealhomes.ca/api/vow/terms/accept', { method: 'POST', headers: { cookie: cookie || 'vow_session=ok', 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const st = JSON.parse(await (await TT.handleVowTermsStatus(new Request('https://ottawaidealhomes.ca/api/vow/terms/status', { headers: { cookie: 'vow_session=ok' } }), W.env)).text());
    assert.equal(st.required, true); assert.equal(st.version, FINAL);
    assert.equal((await TT.handleVowTermsAccept(req({ decision: 'accept', version: 'old' }), W.env)).status, 409);
    assert.equal((await TT.handleVowTermsAccept(new Request('https://ottawaidealhomes.ca/api/vow/terms/accept', { method: 'POST', headers: { cookie: 'vow_session=ok', 'content-type': 'text/plain' }, body: '{}' }), W.env)).status, 403, 'JSON same-origin only');
    assert.equal((await TT.handleVowTermsAccept(req({ decision: 'decline', version: FINAL }), W.env)).status, 200);
    assert.equal((await TT.handleVowTermsAccept(req({ decision: 'decline', version: FINAL }), W.env)).status, 200);
    assert.equal(W.activity.filter((x) => x.type === 'vow_terms_declined').length, 1, 'decline logged once per version');
    assert.equal((await via(C, W, SOLD, { cookie: 'vow_session=ok' })).status, 403, 'declined: still no sold data');
    assert.equal((await TT.handleVowTermsAccept(req({ decision: 'accept', version: FINAL }), W.env)).status, 200);
    assert.equal(JSON.parse(W.app.get('vow:terms:' + U.ok).value).version, FINAL, 'recorded in D1');
    assert(W.activity.some((x) => x.type === 'vow_terms_accepted' && x.detail === 'Accepted Terms of Use v' + FINAL + ' at sign-in.'));
    assert.deepEqual(W.kvPuts, [], 'no KV writes for the re-acceptance');
    const ok = await via(C, W, SOLD, { cookie: 'vow_session=ok' });
    assert.equal(ok.status, 200); assert.equal(W.log.length, 1);
    assert.equal((await hai(C, W, 'vow_session=ok')).authenticated, true);
    const unv = await via(C, W, SOLD, { cookie: 'vow_session=unver' });
    assert.equal(unv.j.error, 'terms_reaccept_required');
    W.app.set('vow:terms:' + U.unver, { value: JSON.stringify({ version: FINAL }), expires_at: null });
    assert.equal((await via(C, W, SOLD, { cookie: 'vow_session=unver' })).j.error, 'email_unverified', 'then the confirm-email card');
    W.kv.set('vow:user:smoke-terms-fresh@nrgtech.ca', JSON.stringify({ email: 'smoke-terms-fresh@nrgtech.ca', termsAcceptedVersion: FINAL }));
    assert.equal(await TT.vowTermsNeedReaccept(W.env, 'smoke-terms-fresh@nrgtech.ca'), false, 'a sign-up after approval is not asked again');
    assert.equal(await TT.vowTermsNeedReaccept(world({ kvFail: true }).env, U.ok), true, 'a read failure fails closed');
    assert(/const vowHeReaccept = await vowTermsNeedReaccept\(env, vowUser && vowUser\.email\); const soldDataActive = !vowPasswordStaleForSoldData\(vowUser\) && !vowHeReaccept;/.test(srcOn), 'Home Evaluation sold comps wait too');
  });
  await check('VOW terms T11 (re-accept ON): /search and /vow-access get the sheet client; it and the panel script parse; the search, popup and sign-in hooks are in place', async () => {
    const C = ON; const TT = C.__T; const W = world();
    for (const path of ['/search', '/vow-access']) {
      const out = await TT.vowTermsAfterResponse(new Request('https://ottawaidealhomes.ca' + path), W.env, undefined, new Response('<html><body><p>x</p></body></html>', { headers: { 'content-type': 'text/html' } }));
      const html = await out.text();
      assert(html.indexOf('window.__oihTerms') !== -1 && html.indexOf('</script></body>') !== -1, path);
      assert.equal(inlineScriptsParse(html, path + ' (terms client)'), 1);
    }
    const json = await TT.vowTermsAfterResponse(new Request('https://ottawaidealhomes.ca/api/x'), W.env, undefined, new Response('{}'));
    assert.equal(await json.text(), '{}');
    new Function(TT.VOW_TERMS_CLIENT_JS); new Function(TT.VOW_TERMS_PANEL_JS);
    for (const js of [TT.VOW_TERMS_CLIENT_JS, TT.VOW_TERMS_PANEL_JS]) assert(js.indexOf('\\') === -1 && js.indexOf('`') === -1 && js.indexOf('${') === -1, 'template-literal safe');
    const search = TT.renderSearchPage(TT.FALLBACK_CHROME);
    assert(search.indexOf("r.headers.get('x-oih-terms') === 'reaccept'") !== -1 && search.indexOf("res.data.error === 'terms_reaccept_required'") !== -1);
    assert(inlineScriptsParse(search, 'search (terms hooks)') > 0);
    const vow = TT.renderVowAccessPage(TT.FALLBACK_CHROME);
    assert.equal((vow.match(/window\.__oihTerms\.beforeContinue/g) || []).length, 2, 'after sign-in and after the expired-password refresh');
    assert(inlineScriptsParse(vow, 'vow-access (terms hooks)') > 0);
  });
  await check('VOW terms T12 (P5): both Home Evaluation sign-up steps show the /vow-access terms body (one source) in an expandable panel + the consent box with the Privacy Policy link; pages and widget script parse', async () => {
    const body = T.vowTermsBodyHtml();
    assert(body.indexOf('DRAFT') !== -1 && body.indexOf('personal, non-commercial use only') !== -1);
    const widget = T.homeEvalWidgetMarkup();
    const page = T.renderHomeEvaluationPage(T.FALLBACK_CHROME);
    const vow = T.renderVowAccessPage(T.FALLBACK_CHROME);
    for (const [name, html] of [['widget', widget], ['page', page]]) {
      assert.equal((html.match(/<details data-vow-terms/g) || []).length, 1, name + ': one panel');
      assert(html.indexOf(body) !== -1, name + ': same terms body as /vow-access');
      assert(html.indexOf('data-vow-terms-check') !== -1 && html.indexOf('href="/privacy-policy" target="_blank"') !== -1 && html.indexOf('data-vow-terms-open') !== -1, name);
      assert(html.indexOf('account terms</a> for verified sold-price access') === -1, name + ': old box gone');
      assert(html.indexOf('I have read and agree to the') !== -1 && html.indexOf('Read the Terms of Use') !== -1, name);
    }
    assert(widget.indexOf('data-hew="reg-agree" data-vow-terms-check') !== -1 && page.indexOf('id="reg-agree" data-vow-terms-check') !== -1);
    assert(vow.indexOf(body) !== -1, '/vow-access renders the same body');
    assert(widget.indexOf('<script') === -1, 'no script inside the innerHTML widget markup');
    assert(T.HOME_EVAL_WIDGET_JS.indexOf('window.__oihTermsPanel') !== -1, 'the widget script carries the panel script');
    new Function(T.HOME_EVAL_WIDGET_JS);
    assert(page.indexOf('window.__oihTermsPanel') !== -1); assert(inlineScriptsParse(page, 'home-evaluation (terms panel)') > 0);
    assert((page.match(/Please accept the Terms of Use to continue\./g) || []).length === 1 && (T.HOME_EVAL_WIDGET_JS.match(/Please accept the Terms of Use to continue\./g) || []).length === 1);
    assert(T.VOW_TERMS_PANEL_JS.indexOf('Please open and read the Terms of Use first.') !== -1);
    // P3 on /vow-access
    assert(vow.indexOf('I have read and agree to the Terms of Use above, and I consent to the collection and use of my information as described in the <a href="/privacy-policy"') !== -1);
    assert(vow.indexOf('Our Privacy Policy explains how we collect, use and protect your information.') === -1 && vow.indexOf('Our <a href="/privacy-policy" style="color:#1d1d1f;">Privacy Policy</a> explains') !== -1);
    assert(inlineScriptsParse(vow, 'vow-access (P3)') > 0);
  });
  await check('VOW terms T13 (P7): Privacy Policy carries the fixes (long 4.1 (live Q1), 4.2-4.6, 4.8) and the activity-log paragraph; no "confirm" claim, no CREA ownership; 4.7 left alone', async () => {
    const pp = T.renderPrivacyPolicyPage(T.FALLBACK_CHROME);
    const has = (s) => assert(pp.indexOf(s) !== -1, 'missing: ' + s.slice(0, 80));
    has('You confirm your address by opening a confirmation link we email you, or by resetting your password with an emailed link;');
    has('or by resetting your password with an emailed link; either one also opens your Client Portal.');   // 4.1 long, adapted to live Q1 (Rome, QA F6)
    has('If you have emailed Narges from that address and your email is in her inbox, matched to your inquiry, that unlocks sold prices too. Your Client Portal still opens only after you tap the confirmation link or reset your password with an emailed link.');
    has('Once you confirm your email address, this unlocks sold and leased prices');
    has('PropTx owns the MLS&reg; database, the MLS&reg; data and the listing information, and holds the copyright in them.');
    has('7. MLS&reg; Data &amp; Sold Prices'); has('and the real estate board (PropTx) for real estate transactions');
    has('<li><strong>FormSubmit.co</strong> &mdash; a form-to-email service');
    has('<p id="vow-activity"><strong>We keep a record of your sold-data activity.</strong>'); has('We keep this record for 2 years, then delete it.');
    has('Records of sold-data activity on password-protected accounts are kept for 2 years, then deleted.'); has('November 30, 2026');
    assert(pp.indexOf('owned by the Canadian Real Estate Association') === -1 && pp.indexOf('register for and confirm a password-protected account') === -1);
    // 4.7 not in this package (Rome, 2026-11-30); admin redesign phase B (_checks/patch_admin_redesign_b_today.py) carries it.
    if (pp.indexOf('ADMIN-REDESIGN-B:BEGIN privacy-intro') === -1) has('Orleans, and Gatineau.'); else has('serving Ottawa, including Kanata, Nepean, Barrhaven and Orl&eacute;ans.');
    assert(inlineScriptsParse(pp, 'privacy') >= 0);
  });
  await check('VOW terms T14: 0 "Gatineau" in rendered OIH email footers and the signature; the new service-area line is there', async () => {
    const shells = [T.brandedEmailShell({ preheader: 'p', heading: 'h', bodyHtml: '<p>b</p>' }), T.brandedEmailShell({ preheader: 'p', heading: 'h', bodyHtml: '<p>b</p>', ctaText: 'Go', ctaUrl: 'https://ottawaidealhomes.ca/', unsubscribeUrl: 'https://ottawaidealhomes.ca/unsubscribe?e=x' })];
    for (const h of shells.concat([T.emailSignatureHtml(), T.emailSignatureHtml({ topMargin: 0 })])) assert.equal((h.match(/Gatineau/gi) || []).length, 0);
    for (const h of shells) assert(h.indexOf('Serving Ottawa, including Kanata, Nepean, Barrhaven and Orl&eacute;ans.<br />') !== -1);
  });

  // ---- 2026-11-30 (Rome): two more consumer paths, mutation checks, the sheet on /vow-access for a signed-in visitor ----
  const evalBody = { address: '5607 Trudeau Avenue, Ottawa, ON', propertyType: 'single-family', beds: 4, baths: 2, bathsFull: 2, bathsHalf: 0, storeys: '2', condition: 'Good', basement: 'Finished', upgrades: [] };
  async function heDirect(C, W, cookie) {
    stubFetch(C, { calls: 0 });
    // The valuation engine is stubbed (its own tests live elsewhere): two selected sold comparables, result withheld so no
    // AI call is made. What matters here is that sold comps reach a VOW account and the log sees it.
    C.computeEngineValuation = async () => ({ engine: { candidates: [{ id: 1, address: '9 Comp Road', closePrice: 801000, daysAgo: 40 }, { id: 2, address: '11 Comp Road', closePrice: 815000, daysAgo: 70 }, { id: 3, address: 'not picked', closePrice: 1, daysAgo: 1 }],
      selectedIds: [1, 2], withheld: true, confidence: { reason: 'smoke', limitingMessage: 'smoke' } }, competition: [], subjectListing: null, point: null });
    const r = await C.__T.handleHomeEvaluation(new Request('https://ottawaidealhomes.ca/api/home-evaluation', { method: 'POST', headers: { cookie, 'content-type': 'application/json', 'CF-Connecting-IP': '203.0.113.9' }, body: JSON.stringify(evalBody) }), W.env);
    const text = await r.text(); let j = null; try { j = JSON.parse(text); } catch (e) { j = null; }
    return { status: r.status, j, text };
  }
  const PENDING = (email, soldComps) => JSON.stringify({ estimate: { estimateLow: 800000, estimateHigh: 850000, rationale: 'x' }, comps: [], soldComps, address: '12 Smoke Street, Ottawa', isLand: false, vowAuthenticated: true, cmaReportUrl: null, email, sid: '' });
  async function heConfirm(C, W, { tap, token = 'tok1' } = {}) {
    stubFetch(C, { calls: 0 }); const waits = [];
    const req = tap
      ? new Request('https://ottawaidealhomes.ca/api/home-evaluation/confirm', { method: 'POST', headers: { cookie: 'vow_session=ok', 'content-type': 'application/json', 'CF-Connecting-IP': '203.0.113.9' }, body: JSON.stringify({ token }) })
      : new Request('https://ottawaidealhomes.ca/api/home-evaluation/confirm?token=' + token, { headers: { 'CF-Connecting-IP': '203.0.113.9' } });
    const r = await C.__wk.fetch(req, W.env, { waitUntil(p) { waits.push(p); } });
    await Promise.all(waits);
    return { status: r.status, j: JSON.parse(await r.text()) };
  }
  await check('VOW terms T15 (para 19): Home Evaluation sold comps shown to a VOW account write home_eval_sold_comps (direct reveal, and the emailed-link reveal by tap or later open); none without sold comps or with an unconfirmed account', async () => {
    const W = world();
    const d = await heDirect(OFF, W, 'vow_session=ok');
    assert.equal(d.status, 200, d.text.slice(0, 200));
    assert(Array.isArray(d.j.soldComps) && d.j.soldComps.length > 0 && d.j.vowAuthenticated === true, 'fixture gives sold comps: ' + d.text.slice(0, 160));
    assert.equal(W.log.length, 1); assert.equal(W.log[0].action, 'home_eval_sold_comps'); assert.equal(W.log[0].email, U.ok);
    assert(W.log[0].detail.indexOf('address=5607 Trudeau Avenue') !== -1 && /soldComps=\d+/.test(W.log[0].detail), W.log[0].detail);
    const st = await heDirect(OFF, W, 'vow_session=stale');
    assert.equal(st.status, 200); assert(!(st.j.soldComps || []).length, 'stale: no sold comps');
    await heDirect(OFF, W, 'vow_session=unver');
    assert.equal(W.log.length, 1, 'stale and unconfirmed accounts write nothing');
    const W2 = world();
    W2.kv.set('home_eval_pending:tok1', PENDING(U.ok, [{ address: '9 Comp Road', closePrice: 801000 }]));
    W2.kv.set('home_eval_pending:tok0', PENDING(U.ok, []));
    const g = await heConfirm(OFF, W2, {});
    assert.equal(g.status, 200); assert.equal(g.j.soldComps.length, 1); assert.equal(g.j.email, undefined, 'email still not echoed');
    const t = await heConfirm(OFF, W2, { tap: true });
    assert.equal(t.status, 200); assert.equal(t.j.soldComps.length, 1);
    await heConfirm(OFF, W2, { token: 'tok0' }); await heConfirm(OFF, W2, { token: 'nope' });
    assert.deepEqual(W2.log.map((r) => [r.action, r.email]), [['home_eval_sold_comps', U.ok]], 'the tap right after the open is the same row inside 10 minutes (QA F7 de-dupe)');
    W2.log[0].at -= 11 * 60 * 1000; await heConfirm(OFF, W2, { tap: true });
    assert.equal(W2.log.length, 2, 'a reveal 10+ minutes later is a new row');
    assert(W2.log.every((r) => r.detail.indexOf('12 Smoke Street') !== -1 && r.detail.indexOf('via=emailed link') !== -1), W2.log[0].detail);
    const Wf = world({ d1Fail: (q) => /vow_activity_log/.test(q) });
    const f = await heDirect(OFF, Wf, 'vow_session=ok');
    assert.equal(f.status, 200); assert(f.j.soldComps.length > 0, 'a failed log never blocks the evaluation');
  });
  await check('VOW terms T16 (para 19): HAI get_home_history with sale history for a confirmed VOW user writes hai_home_history; signed out / unconfirmed / stale (no sale history) write none; a log failure does not break HAI', async () => {
    const W = world(); const ask = { address: '5607 Trudeau Avenue, Orleans' };
    const t = await hai(OFF, W, 'vow_session=ok', 'get_home_history', ask);
    assert(t && Array.isArray(t.listings) && t.listings.some((l) => /sold/i.test(String(l.outcome))), 'sale history returned: ' + JSON.stringify(t).slice(0, 200));
    assert.equal(W.log.length, 1); assert.equal(W.log[0].action, 'hai_home_history'); assert.equal(W.log[0].email, U.ok);
    assert(W.log[0].detail.indexOf('address=5607 Trudeau Avenue') !== -1 && /episodes=\d+/.test(W.log[0].detail), W.log[0].detail);
    for (const c of [null, 'vow_session=unver', 'vow_session=stale']) { const r = await hai(OFF, W, c, 'get_home_history', ask); assert(r.soldHistory, 'no sale history for ' + c); }
    assert.equal(W.log.length, 1);
    const Wf = world({ d1Fail: (q) => /vow_activity_log/.test(q) });
    const tf = await hai(OFF, Wf, 'vow_session=ok', 'get_home_history', ask);
    assert(tf.listings.length > 0, 'HAI answers although the log failed');
    const Won = world(); const ton = await hai(ON, Won, 'vow_session=ok', 'get_home_history', ask);
    assert(ton.soldHistory && ton.soldHistory.indexOf('/vow-access') !== -1 && !ton.listings.some((l) => /sold/i.test(String(l.outcome))), 're-accept ON: no sale history, the re-accept message');
    assert.equal(Won.log.length, 0);
  });
  await check('VOW terms T17 (mutation): with each log hook switched off, the checks above would fail (no row), so they really test the hooks', async () => {
    const MUT = [
      ['sold search gate note', 'return vowActivityNote(request, { ok: true, via: "vow", email: vowUser.email });', 'return { ok: true, via: "vow", email: vowUser.email };', async (C, W) => { stubFetch(C, { calls: 0 }); await via(C, W, SOLD, { cookie: 'vow_session=ok' }); }],
      ['HAI sold search', 'await vowActivityRecord(request, env, { email: vowUser.email, action: "hai_sold_search"', 'void ({ email: vowUser.email, action: "hai_sold_search"', async (C, W) => { await hai(C, W, 'vow_session=ok'); }],
      ['HAI home history', 'if (soldAllowed && !vowHaiReaccept && visible.some(', 'if (false && soldAllowed && !vowHaiReaccept && visible.some(', async (C, W) => { await hai(C, W, 'vow_session=ok', 'get_home_history', { address: '5607 Trudeau Avenue, Orleans' }); }],
      ['Home Evaluation direct', 'if (soldDataActive && Array.isArray(soldComps) && soldComps.length && vowUser', 'if (false && soldDataActive && Array.isArray(soldComps) && soldComps.length && vowUser', async (C, W) => { await heDirect(C, W, 'vow_session=ok'); }],
      ['Home Evaluation emailed link', 'if (!rec || !rec.email) return;', 'return;', async (C, W) => { W.kv.set('home_eval_pending:tok1', PENDING(U.ok, [{ address: '9 Comp Road' }])); await heConfirm(C, W, {}); }],
      ['the write itself', '"INSERT INTO vow_activity_log (at, email, action, detail, ip_hash) VALUES (?, ?, ?, ?, ?)"', '"INSERT INTO vow_mutant_table (at) VALUES (?)"', async (C, W) => { stubFetch(C, { calls: 0 }); await via(C, W, SOLD, { cookie: 'vow_session=ok' }); }],
    ];
    for (const [name, from, to, run] of MUT) {
      assert.equal(src.split(from).length, 2, name + ': mutation site found once');
      const W0 = world(); await run(OFF, W0); assert(W0.log.length >= 1, name + ': the original writes a row');
      const C = load(src.replace(from, to)); const W = world(); await run(C, W);
      assert.equal(W.log.length, 0, name + ': the mutant must write no row (else the check is blind)');
    }
  });
  await check('VOW terms T18 (re-accept ON): a visitor already signed in who opens /vow-access gets the sheet on load; accepting returns to ?redirect= (same-site only); signed out or not required: no sheet; other pages: no status call', async () => {
    const js = ON.__T.VOW_TERMS_CLIENT_JS;
    const run = async ({ pathname = '/vow-access', search = '?tab=signin&redirect=/home-evaluation', status }) => {
      const calls = []; const check = { checked: true };
      const mk = (tag) => ({ tagName: String(tag).toUpperCase(), children: [], style: {}, attrs: {}, parentNode: null, textContent: '', id: '', listeners: {}, _html: '',
        setAttribute(k, v) { this.attrs[k] = String(v); }, getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }, hasAttribute(k) { return k in this.attrs; },
        appendChild(c) { c.parentNode = this; this.children.push(c); return c; }, removeChild(c) { this.children = this.children.filter((x) => x !== c); c.parentNode = null; },
        addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }, querySelector(sel) { return sel === '[data-vow-terms-check]' ? check : null; }, querySelectorAll() { return []; }, focus() {},
        set innerHTML(v) { this._html = v; }, get innerHTML() { return this._html; } });
      const body = mk('body');
      const find = (n, id) => { if (n.id === id) return n; for (const c of n.children) { const r = find(c, id); if (r) return r; } return null; };
      const win = { location: { pathname, search, href: 'https://ottawaidealhomes.ca' + pathname + search, origin: 'https://ottawaidealhomes.ca' }, matchMedia: () => ({ matches: false }), URLSearchParams, URL, JSON, Promise, setTimeout,
        document: { body, createElement: mk, getElementById: (id) => find(body, id), addEventListener() {}, removeEventListener() {} },
        fetch: async (u, o) => { calls.push([String(u), o && o.body ? JSON.parse(o.body) : null]); return { ok: true, json: async () => (String(u).indexOf('/status') !== -1 ? status : { ok: true }) }; } };
      win.window = win; vm.createContext(win); new vm.Script(js).runInContext(win);
      for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
      const sheet = win.document.getElementById('oih-terms-sheet');
      return { win, calls, sheet };
    };
    const payload = ON.__T.vowTermsReacceptPayload ? ON.__T.vowTermsReacceptPayload() : { required: true, version: FINAL, panelHtml: '' };
    const a = await run({ status: Object.assign({}, payload, { required: true, version: FINAL }) });
    assert(a.sheet, 'the sheet opens on load'); assert.equal(a.calls[0][0], '/api/vow/terms/status');
    const card = a.sheet.children[0]; const accept = card.children.find((c) => c.textContent === 'Accept and continue');
    accept.listeners.click[0](); for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
    assert.deepEqual(a.calls[1], ['/api/vow/terms/accept', { decision: 'accept', version: FINAL }]);
    assert.equal(a.win.location.href, '/home-evaluation', 'back to Home Evaluation'); assert.equal(a.win.document.getElementById('oih-terms-sheet'), null);
    // QA F2: everything that resolves off-site is refused ('/%5Cevil.com' -> '/\\evil.com', '/%09/evil.com' -> tab).
    for (const bad of ['//evil.example', '/%5Cevil.com', '/%09/evil.com', 'https://evil.com/x', 'javascript:alert(1)', '%2F%2Fevil.com']) {
      const evil = await run({ search: '?redirect=' + bad, status: { required: true, version: FINAL, panelHtml: '' } });
      evil.sheet.children[0].children.find((c) => c.textContent === 'Accept and continue').listeners.click[0](); for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
      assert.equal(evil.win.location.href, 'https://ottawaidealhomes.ca/vow-access?redirect=' + bad, 'no off-site redirect for ' + bad);
    }
    const q = await run({ search: '?redirect=' + encodeURIComponent('/search?transactionType=sold&area=Kanata#x'), status: { required: true, version: FINAL, panelHtml: '' } });
    q.sheet.children[0].children.find((c) => c.textContent === 'Accept and continue').listeners.click[0](); for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
    assert.equal(q.win.location.href, '/search?transactionType=sold&area=Kanata#x', 'same-site path, query and hash kept');
    assert.equal((await run({ status: { required: false } })).sheet, null, 'signed out / up to date: no sheet');
    const other = await run({ pathname: '/search', status: { required: true } });
    assert.equal(other.sheet, null); assert.equal(other.calls.length, 0, 'no status call on other pages');
    // And the server side of it: a signed-in visitor on /vow-access gets the client, and status says required.
    const W = world();
    const st = JSON.parse(await (await ON.__T.handleVowTermsStatus(new Request('https://ottawaidealhomes.ca/api/vow/terms/status', { headers: { cookie: 'vow_session=ok' } }), W.env)).text());
    assert.equal(st.required, true);
    assert(ON.__T.VOW_TERMS_COPY.he_withheld.indexOf('ottawaidealhomes.ca/vow-access') !== -1);
  });

  await check('VOW terms T19 (QA F7): an identical row inside 10 minutes is not written again; each email is capped at 500 rows in 24 h; a failed check still writes', async () => {
    const W = world(); stubFetch(OFF, { calls: 0 });
    await via(OFF, W, SOLD, { cookie: 'vow_session=ok' }); await via(OFF, W, SOLD, { cookie: 'vow_session=ok' });
    assert.equal(W.log.length, 1, 'same search twice: one row');
    await via(OFF, W, SOLD.replace('beds=3', 'beds=4'), { cookie: 'vow_session=ok' });
    assert.equal(W.log.length, 2, 'different criteria: a new row');
    for (const r of W.log) r.at -= 11 * 60 * 1000;
    await via(OFF, W, SOLD, { cookie: 'vow_session=ok' });
    assert.equal(W.log.length, 3, 'the same search 10+ minutes later: a new row');
    const Wc = world(); const now = Date.now();
    for (let i = 0; i < 500; i++) Wc.log.push({ id: i + 1, at: now - 3600 * 1000 - i, email: U.ok, action: 'sold_listing', detail: 'mlsId=' + i });
    Wc.log.push({ id: 900, at: now - 25 * 3600 * 1000, email: U.ok, action: 'sold_listing', detail: 'old' });
    stubFetch(OFF, { calls: 0 });
    const capped = await via(OFF, Wc, SOLD, { cookie: 'vow_session=ok' });
    assert.equal(capped.status, 200, 'the answer is unaffected'); assert.equal(Wc.log.length, 501, '500 in 24 h: no more rows');
    Wc.log.splice(0, 1);
    await via(OFF, Wc, SOLD, { cookie: 'vow_session=ok' }); assert.equal(Wc.log.length, 501, 'under the cap again: written');
    const Wf = world({ d1Fail: (q) => /^SELECT COUNT\(\*\) AS n/.test(q) }); stubFetch(OFF, { calls: 0 });
    await via(OFF, Wf, SOLD, { cookie: 'vow_session=ok' }); assert.equal(Wf.log.length, 1, 'the check failed: the row is written anyway');
    assert(/const VOW_ACTIVITY_DEDUPE_MS = 10 \* 60 \* 1000;/.test(src) && /const VOW_ACTIVITY_DAILY_CAP = 500;/.test(src));
  });
  await check('VOW terms T20 (QA F1): no VOW-TERMS-PRIVACY marker text is visible (outside HTML comments and scripts) on /privacy-policy, the email shell and signature, /vow-access, Home Evaluation (page + widget) and /search', async () => {
    const visible = (html) => html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<!--[\s\S]*?-->/g, '');
    const C = T.FALLBACK_CHROME;
    const pages = { privacy: T.renderPrivacyPolicyPage(C), shell: T.brandedEmailShell({ preheader: 'p', heading: 'h', bodyHtml: '<p>b</p>' }), shellUnsub: T.brandedEmailShell({ preheader: 'p', heading: 'h', bodyHtml: '<p>b</p>', unsubscribeUrl: 'https://x/u' }),
      signature: T.emailSignatureHtml(), vow: T.renderVowAccessPage(C), he: T.renderHomeEvaluationPage(C), widget: T.homeEvalWidgetMarkup(), search: T.renderSearchPage(C) };
    for (const [name, html] of Object.entries(pages)) {
      const v = visible(html);
      assert.equal(v.indexOf('VOW-TERMS-PRIVACY'), -1, name + ': marker text visible near ' + JSON.stringify(v.slice(Math.max(0, v.indexOf('VOW-TERMS-PRIVACY') - 60), v.indexOf('VOW-TERMS-PRIVACY') + 40)));
      assert.equal(v.indexOf('// VOW-'), -1, name + ': no // marker of any add-on in visible text');
    }
    assert(pages.privacy.indexOf('<!-- VOW-TERMS-PRIVACY:BEGIN email-footer') === -1 && pages.shell.indexOf('<!-- VOW-TERMS-PRIVACY:BEGIN email-footer -->') !== -1, 'the footer hunk uses an HTML comment');
    assert(pages.privacy.indexOf('the date and time, and a scrambled (one-way hashed) form of your IP address.') !== -1, 'QA F5: the hashed IP is disclosed');
  });
  await check('VOW terms T21 (QA F3): on /search the 401 sign-in card and the 403 confirm card stay on screen (the catch no longer wipes them); a real error still clears', async () => {
    const page = T.renderSearchPage(T.FALLBACK_CHROME);
    const start = page.indexOf('  function runSearchFetch() {');
    const end = page.indexOf('\n  }\n', start);
    assert(start !== -1 && end !== -1, 'runSearchFetch found');
    const fnSrc = page.slice(start, end + 4);
    const runIt = async (code, status, body) => {
      const els = {};
      const el = (id) => els[id] || (els[id] = { id, innerHTML: '', textContent: '', style: {} });
      const win = { state: { transactionType: 'sold', area: 'Ottawa' }, URLSearchParams, JSON, Promise, Error,
        document: { getElementById: el },
        fetch: async () => ({ status, ok: status === 200, headers: { get: () => null }, json: async () => body }),
        renderListings: () => { el('list-pane').innerHTML = 'LISTINGS'; }, nearSetAreaOption() {},
        window: {} };
      win.window.__oihVerify = { mount(box) { box.innerHTML = 'CONFIRM CARD'; }, adminPill() {} };
      win.window.__oihTerms = undefined;
      vm.createContext(win);
      new vm.Script(code + '\nrunSearchFetch();').runInContext(win);
      for (let i = 0; i < 10; i++) await new Promise((r) => setImmediate(r));
      return els;
    };
    const s401 = await runIt(fnSrc, 401, { error: 'sign_in_required', reason: 'Sold prices are available to clients with a free account.', signInUrl: '/vow-access' });
    assert(s401['list-pane'].innerHTML.indexOf('Sold prices are available to clients with a free account.') !== -1, '401 card kept: ' + s401['list-pane'].innerHTML.slice(0, 80));
    const s403 = await runIt(fnSrc, 403, { error: 'email_unverified', maskedEmail: 's\u2022\u2022\u2022@nrgtech.ca' });
    assert(s403['list-pane'].innerHTML.indexOf('oih-sold-verify') !== -1 && s403['oih-sold-verify'].innerHTML === 'CONFIRM CARD', '403 confirm card kept');
    const s502 = await runIt(fnSrc, 502, {});
    assert.equal(s502['list-pane'].innerHTML, '', 'an upstream error still clears the pane');
    // The unpatched function wiped both cards (the bug QA reproduced): proves the check can see it.
    const old = fnSrc.split('return new Promise(function () {});').join("throw new Error('x');");
    assert.equal((await runIt(old, 401, { reason: 'r' }))['list-pane'].innerHTML, '', 'the old code wipes the 401 card');
  });
};
