// OIH admin (2026-12-01): checks for _checks/patch_admin_buyers_fub_tag.py (Active buyers signal 5: the Follow Up Boss
// "Active buyer" tag, read from the KV contact cache). Runs only when applied. Offline: D1, KV and Follow Up Boss are
// mocked; nothing is fetched or written. Fixture emails are @nrgtech.ca test addresses.
'use strict';
module.exports = async function adminBuyersFubTagSmoke({ check, vm, assert, src }) {
  if (src.indexOf('// BUYERS-FUB-TAG:BEGIN server') === -1) {
    console.log('  SKIP  Active buyers FUB tag: not applied to this worker.js (see _checks/patch_admin_buyers_fub_tag.py)');
    return;
  }
  const NAMES = ['bxIsActiveBuyerTag', 'bxFubTaggedFromRaw', 'bxFubTaggedBuyers', 'bxLoad', 'handleAdminActiveBuyers', 'todayZone', 'FUB_CONTACTS_CACHE_KEY'];
  const ctx = { console: { log() {}, error() {}, warn() {} }, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, crypto: require('crypto').webcrypto, Intl,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: {} } };
  ctx.globalThis = ctx; vm.createContext(ctx);
  new vm.Script(src.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__T = {' + NAMES.map((n) => `${n}: typeof ${n} === "undefined" ? undefined : ${n}`).join(',') + '};\n', { filename: 'worker.js' }).runInContext(ctx);
  const T = ctx.__T;

  const NOW = Date.parse('2026-12-01T14:00:00Z'), H = 3600000, D = 24 * H;
  const LOGIN = 'narges@ottawaidealhomes.ca';
  const iso = (t) => new Date(t).toISOString();
  // Raw Follow Up Boss people as the contact cache stores them (SAMPLE DATA).
  const PEOPLE = [
    { id: 1, name: 'Tagged Primary', emails: [{ value: 'other@nrgtech.ca' }, { value: 'Tagged.Primary@nrgtech.ca', isPrimary: true }], tags: ['Buyer', 'Active Buyer'], stage: 'Lead', created: iso(NOW - 20 * D) },
    { id: 2, firstName: 'Tagged', lastName: 'New', emails: [{ value: 'tagged.new@nrgtech.ca' }], tags: ['active-buyer'], created: iso(NOW - 2 * D) },
    { id: 3, name: 'Tagged No Email', emails: [], tags: ['Active buyer'], created: iso(NOW - 5 * D) },
    { id: 4, name: 'Untagged', emails: [{ value: 'untagged@nrgtech.ca' }], tags: ['Past Client'], stage: 'Active Buyer', created: iso(NOW - 5 * D) },
    { id: 5, name: 'Tagged Bad Email', emails: [{ value: 'not-an-email' }], tags: ['ACTIVE  BUYER'], created: iso(NOW - 5 * D) },
    { id: 6, name: 'Tagged Future', emails: [{ value: 'tagged.future@nrgtech.ca' }], tags: ['active_buyer'], created: iso(NOW + 3 * D) },
    { id: 7, name: 'Tagged No Created', emails: [{ value: 'tagged.nocreated@nrgtech.ca' }], tags: ['Active buyer'] },
    { id: 8, name: 'Tagged Off', emails: [{ value: 'tagged.off@nrgtech.ca' }], tags: ['Active buyer'], created: iso(NOW - 30 * D) },
    { id: 9, name: 'Also Inquired', emails: [{ value: 'ALSO.Inquired@nrgtech.ca' }], tags: ['Active buyer'], created: iso(NOW - 40 * D) },
  ];

  await check('FUB tag: the tag matcher is case/space/dash/underscore-insensitive and matches only "Active buyer" (not the FUB stage, not other tags)', () => {
    for (const t of ['Active buyer', 'Active Buyer', ' active-buyer ', 'active_buyer', 'ACTIVE  BUYER', 'activebuyer']) assert.equal(T.bxIsActiveBuyerTag(t), true, t);
    for (const t of ['Buyer', 'Active', 'Past Client', 'Inactive buyer', 'Active buyers', 'Active seller', '', null, undefined, 42]) assert.equal(T.bxIsActiveBuyerTag(t), false, String(t));
  });

  await check('FUB tag: bxFubTaggedFromRaw keeps tagged contacts with a usable email (primary wins, lower-cased), first-signal = FUB created (clamped to now; now when missing), skips no-email / bad-email / untagged; empty or missing cache -> []', () => {
    const out = T.bxFubTaggedFromRaw({ people: PEOPLE }, NOW);
    assert.deepEqual(out.map((x) => x.email), ['tagged.primary@nrgtech.ca', 'tagged.new@nrgtech.ca', 'tagged.future@nrgtech.ca', 'tagged.nocreated@nrgtech.ca', 'tagged.off@nrgtech.ca', 'also.inquired@nrgtech.ca']);
    assert.equal(out[0].name, 'Tagged Primary'); assert.equal(out[0].at, NOW - 20 * D);
    assert.equal(out[1].name, 'Tagged New', 'first + last name fallback'); assert.equal(out[1].at, NOW - 2 * D);
    assert.equal(out[2].at, NOW, 'future created clamps to now'); assert.equal(out[3].at, NOW, 'missing created = now');
    assert.deepEqual(T.bxFubTaggedFromRaw(null, NOW), []); assert.deepEqual(T.bxFubTaggedFromRaw({}, NOW), []); assert.deepEqual(T.bxFubTaggedFromRaw({ people: [{ tags: null }, null] }, NOW), []);
  });

  // bxLoad end to end: D1 + the KV contact cache mocked; Calendly and the mailbox empty.
  let kvWrites = 0, kvReads = [], fetchCalls = 0, cacheRaw = JSON.stringify({ fetchedAt: NOW - 5 * 60000, data: { people: PEOPLE, defs: [] } });
  const kv = { async get(k) { kvReads.push(k); if (k === 'admin:session:tok') return LOGIN; if (k === 'admin:user:' + LOGIN) return JSON.stringify({ name: 'Narges', email: LOGIN }); if (k === T.FUB_CONTACTS_CACHE_KEY) { if (cacheRaw === 'throw') throw new Error('kv down'); return cacheRaw; } return null; }, async put() { kvWrites++; }, async delete() { kvWrites++; } };
  const toggles = [{ email: 'tagged.off@nrgtech.ca', name: 'Tagged Off', on_state: 0, set_at: NOW - D }];
  const INQ = [{ id: 1, category: 'listing_inquiry', name: 'Also Inquired', email: 'also.inquired@nrgtech.ca', status: 'new', message: '', created_at: NOW - 3 * D, details_json: null }];
  const db = { prepare(q) { let a = []; const st = { bind(...b) { a = b; return st; },
    async run() { return { meta: { changes: 1 } }; },
    async first() { if (/SELECT on_state FROM oih_active_buyers WHERE email = \?/.test(q)) { const t = toggles.find((x) => x.email === a[0]); return t ? { on_state: t.on_state } : null; } return null; },
    async all() {
      if (/FROM oih_active_buyers/.test(q)) return { results: toggles.slice() };
      if (/FROM inquiries WHERE created_at >= \? AND status NOT IN/.test(q)) return { results: INQ.slice() };
      if (/FROM inquiries WHERE lower\(email\) = \?/.test(q)) return { results: INQ.filter((r) => r.email === a[0]) };
      return { results: [] }; } }; return st; } };
  const env = { BLOG_KV: kv, OIH_DB: db, FUB_API_KEY: 'x' };
  ctx.fetch = async () => { fetchCalls++; throw new Error('no network in smoke'); };
  const z = T.todayZone(NOW);

  await check('FUB tag: bxLoad lists tagged contacts as active buyers, de-duplicated by email with an inquiry (earliest first signal kept), the "off" switch still hides one, status words fall through the existing list; cache read only (no KV write, no FUB call)', async () => {
    kvWrites = 0; kvReads = []; fetchCalls = 0;
    const r = await T.bxLoad(env, { z, now: NOW });
    assert.equal(r.ok, true);
    const rows = r.panel.rows, by = (e) => rows.find((x) => x.email === e);
    assert.deepEqual(rows.map((x) => x.email).sort(), ['also.inquired@nrgtech.ca', 'tagged.future@nrgtech.ca', 'tagged.new@nrgtech.ca', 'tagged.nocreated@nrgtech.ca', 'tagged.primary@nrgtech.ca'], 'rows: ' + JSON.stringify(rows.map((x) => x.email)));
    assert.equal(r.panel.count, 5);
    assert(!by('tagged.off@nrgtech.ca'), 'the off switch must hide a tagged contact');
    assert(!by('untagged@nrgtech.ca'), 'FUB stage alone must not count');
    assert.equal(rows.filter((x) => x.email === 'also.inquired@nrgtech.ca').length, 1, 'one row for inquiry + tag');
    assert.equal(by('tagged.primary@nrgtech.ca').word.key, 'notouch', '20 days, never contacted -> No contact in 20 days'); assert.equal(by('tagged.primary@nrgtech.ca').word.n, 20);
    assert.equal(by('tagged.new@nrgtech.ca').word.key, 'new', '2 days old -> New this week');
    assert.equal(by('tagged.nocreated@nrgtech.ca').word.key, 'new');
    assert.equal(r.panel.addedThisMonth, 2, 'added this month (1 Dec): future (now) and no-created (now); "new" was 29 Nov; also.inquired first seen 40 d ago by its tag');
    assert.equal(z.monthStart, Date.parse('2026-12-01T05:00:00Z'), 'fixture: month starts 1 Dec 00:00 Ottawa');
    assert.equal(kvWrites, 0, 'KV write'); assert.equal(fetchCalls, 0, 'network call');
    assert.equal(kvReads.filter((k) => k === T.FUB_CONTACTS_CACHE_KEY).length, 1, 'one cache read');
  });

  await check('FUB tag: an empty, expired or unreadable contact cache adds nobody and never throws; the rest of the panel still loads', async () => {
    for (const v of [null, '', '{bad json', JSON.stringify({ fetchedAt: 1, data: null }), 'throw']) {
      cacheRaw = v;
      const r = await T.bxLoad(env, { z, now: NOW });
      assert.equal(r.ok, true, 'cache ' + JSON.stringify(v));
      assert.deepEqual(r.panel.rows.map((x) => x.email), ['also.inquired@nrgtech.ca'], 'cache ' + JSON.stringify(v) + ': ' + JSON.stringify(r.panel.rows.map((x) => x.email)));
      assert.deepEqual(await T.bxFubTaggedBuyers(env, NOW), []);
    }
    cacheRaw = JSON.stringify({ fetchedAt: NOW - 5 * 60000, data: { people: PEOPLE, defs: [] } });
    assert.equal(fetchCalls, 0);
  });

  await check('FUB tag: the switch endpoint reports auto = true for a tagged contact (so the sheet does not say "Turn on to add"), false otherwise; still admin-only', async () => {
    const get = async (email, cookie) => T.handleAdminActiveBuyers(new Request('https://ottawaidealhomes.ca/api/admin/active-buyers?email=' + encodeURIComponent(email), { headers: cookie === false ? {} : { cookie: 'admin_session=tok' } }), env);
    assert.equal((await get('tagged.new@nrgtech.ca', false)).status, 401);
    let j = await (await get('tagged.new@nrgtech.ca')).json(); assert.deepEqual([j.ok, j.manual, j.auto], [true, null, true]);
    j = await (await get('Tagged.Primary@nrgtech.ca')).json(); assert.equal(j.auto, true, 'case-insensitive');
    j = await (await get('untagged@nrgtech.ca')).json(); assert.equal(j.auto, false);
    j = await (await get('also.inquired@nrgtech.ca')).json(); assert.equal(j.auto, true, 'inquiry signal still answers first');
    j = await (await get('tagged.off@nrgtech.ca')).json(); assert.deepEqual([j.manual, j.auto], [false, true], 'manual off is reported as off while the tag still shows as the automatic answer');
    assert.equal(kvWrites, 0); assert.equal(fetchCalls, 0);
  });
};
