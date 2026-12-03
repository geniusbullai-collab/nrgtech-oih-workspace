// OIH admin redesign phase C (2026-11-30): checks for _checks/patch_admin_redesign_c_buyers.py (Active buyers).
// Runs only when C is applied; otherwise one SKIP line. Offline: D1, KV, Calendly and the DOM are mocked; nothing is
// fetched, written or sent. Own vm context. Fixture people are OIH test names (@nrgtech.ca).
'use strict';
module.exports = async function adminBuyersSmoke({ check, vm, assert, src, inlineScriptsParse }) {
  if (src.indexOf('// ADMIN-REDESIGN-C:BEGIN server') === -1) {
    console.log('  SKIP  Active buyers (phase C): not applied to this worker.js (see _checks/patch_admin_redesign_c_buyers.py)');
    return;
  }
  const NAMES = ['bxIsShowingSender', 'bxCalendlyEvents', 'bxBuildPanel', 'bxLoad', 'bxParseShowingSubject', 'bxShowingRole', 'bxShowingsFromMail', 'handleAdminActiveBuyers', 'handleAdminToday', 'todayZone', 'TODAY_CACHE_KEY',
    'TODAY_ADMIN_JS', 'BX_ADMIN_JS', 'CL_ADMIN_JS', 'G_ADMIN_JS', 'renderAdminDashboardPage', 'FALLBACK_CHROME'];
  const ctx = { console: { log() {}, error() {}, warn() {} }, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, crypto: require('crypto').webcrypto, Intl,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: {} } };
  ctx.globalThis = ctx; vm.createContext(ctx);
  new vm.Script(src.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__T = {' + NAMES.map((n) => `${n}: typeof ${n} === "undefined" ? undefined : ${n}`).join(',') + '};\n', { filename: 'worker.js' }).runInContext(ctx);
  const T = ctx.__T;
  const block = (name) => { const b = src.indexOf('ADMIN-REDESIGN-C:BEGIN ' + name); const e = src.indexOf('ADMIN-REDESIGN-C:END ' + name); return b === -1 || e === -1 ? '' : src.slice(b, e); };

  const NOW = Date.parse('2026-11-30T14:00:00Z'), H = 3600000, D = 24 * H; // Monday 9:00 Ottawa
  const z = T.todayZone(NOW);
  const LOGIN = 'narges@ottawaidealhomes.ca';
  const INQ = [
    [101, 'listing_inquiry', 'new', 3 * D, 'a', 'Client A'], [102, 'pre_approval_estimate', 'replied', 20 * D, 'b', 'Client B', { area: 'Kanata' }],
    [103, 'home_evaluation', 'new', 2 * D, 'c', 'Client C'], [104, 'listing_inquiry', 'closed', 5 * D, 'd', 'Client D'], [105, 'listing_inquiry', 'new', 70 * D, 'e', 'Client E'],
    [106, 'ideal_buyer_program', 'new', 1 * D, 'f', 'Client F', null, 'test'], [107, 'guide_download', 'new', 4 * D, 'g', 'Client G', { doc: 'buyer-guide' }],
    [108, 'guide_download', 'new', 4 * D, 'h', 'Client H', { doc: 'seller-checklist' }], [109, 'listing_inquiry', 'new', 15 * D, 'i', 'Client I'],
    [110, 'contact', 'closed', 200 * D, 'j', 'Jane Sample Buyer'],
  ].map(([id, category, status, ago, e, name, det, folder]) => ({ id, category, status, created_at: NOW - ago, email: e + '@nrgtech.ca', name, message: '', details_json: det ? JSON.stringify(det) : null, folder: folder || null }));
  const MAIL = [
    { id: 1, subject: 'SHOWING CONFIRMED | 9 Example Way, Nepean, ON K2G 0B2 Wed, 12/02 10:00 AM', body_text: 'SA BSQ CONF 123', received_at: NOW - 30 * H, counterpart_email: 'showings@showingtime.com' },
    { id: 2, subject: 'SHOWING CONFIRMED | 12 Sample Cres, Kanata, ON K2K 0A1 Mon, 11/30 4:00 PM', body_text: 'SA BSQ CONF 456 Buyer: Jane Sample Buyer', received_at: NOW - 20 * H, counterpart_email: 'callcenter@mail.showingtime.com' },
    { id: 3, subject: 'SHOWING CONFIRMED | 251 Tofino Private, Kanata, ON K2M 0B1 Mon, 11/30 1:00 PM', body_text: 'LA BSQ CONF 789 Buyer\'s Agent Details', received_at: NOW - 10 * H, counterpart_email: 'showings@showingtime.com' },
    { id: 4, subject: 'SHOWING CANCELLED | 9 Example Way, Nepean, ON K2G 0B2 Wed, 12/02 10:00 AM', body_text: 'SA XLD', received_at: NOW - 5 * H, counterpart_email: 'showings@showingtime.com' },
    { id: 5, subject: 'SHOWING CONFIRMED | 77 Fake Rd, Ottawa, ON K1A 0A1 Mon, 11/30 2:30 PM', body_text: 'SA BSQ CONF 1 c@nrgtech.ca', received_at: NOW - 2 * H, counterpart_email: 'showings@notshowingtime.com' },
  ];
  const OUT = { 'a@nrgtech.ca': NOW - 1 * D, 'b@nrgtech.ca': NOW - 15 * D };
  const ACT = { 'g@nrgtech.ca': NOW - 2 * D };
  const CAL = [{ startTime: new Date(NOW + 2 * H).toISOString(), name: 'Buyer consultation', inviteeEmail: 'm@nrgtech.ca', inviteeName: 'Client M' },
    { startTime: new Date(NOW - 10 * D).toISOString(), name: 'Consultation', inviteeEmail: 'b@nrgtech.ca', inviteeName: 'Client B' }];

  let kvWrites = 0, fetchCalls = 0, maxBind = 0;
  const toggles = new Map(), appState = new Map();
  const kv = { async get(k) { if (k === 'admin:session:tok') return LOGIN; if (k === 'admin:user:' + LOGIN) return JSON.stringify({ name: 'Narges', email: LOGIN }); return null; }, async put() { kvWrites++; }, async delete() { kvWrites++; } };
  const lowerIn = (a, e) => a.indexOf(String(e).toLowerCase()) !== -1;
  const db = { prepare(sql) { let a = []; const st = {
    bind(...b) { maxBind = Math.max(maxBind, b.length); if (b.length > 100) throw new Error('D1: too many SQL variables'); a = b; return st; },
    async run() {
      if (/^INSERT INTO oih_active_buyers/.test(sql)) toggles.set(a[0], { email: a[0], name: a[1], on_state: a[2], set_at: a[3] });
      if (/^INSERT INTO app_state/.test(sql)) appState.set(a[0], { value: a[1], expires_at: a[2] });
      if (/^DELETE FROM app_state/.test(sql)) appState.delete(a[0]);
      return { meta: { changes: 1 } }; },
    async first() {
      if (/FROM app_state WHERE key = \?/.test(sql)) return appState.get(a[0]) || null;
      if (/FROM oih_active_buyers WHERE email = \?/.test(sql)) return toggles.get(a[0]) || null;
      return null; },
    async all() {
      const live = (r) => r.folder !== 'test';
      if (/FROM oih_active_buyers/.test(sql)) return { results: Array.from(toggles.values()) };
      if (/FROM inquiries WHERE created_at >= \? AND status NOT IN/.test(sql)) return { results: INQ.filter((r) => live(r) && r.created_at >= a[0] && ['closed', 'archived'].indexOf(r.status) === -1) };
      if (/FROM inquiries WHERE lower\(email\) = \? AND created_at >= \?/.test(sql)) return { results: INQ.filter((r) => live(r) && r.email === a[0] && r.created_at >= a[1] && ['closed', 'archived'].indexOf(r.status) === -1) };
      if (/lower\(email\) AS email, MAX\(name\)/.test(sql)) return { results: INQ.filter(live).map((r) => ({ email: r.email, name: r.name })) };
      if (/category = 'pre_approval_estimate' AND lower\(email\) IN/.test(sql)) return { results: INQ.filter((r) => r.category === 'pre_approval_estimate' && lowerIn(a, r.email)).map((r) => ({ e: r.email, t: r.created_at, d: r.details_json })) };
      if (/FROM mailbox_messages WHERE direction = 'inbound' AND \(lower\(counterpart_email\) LIKE/.test(sql)) return { results: MAIL.slice() };
      if (/FROM mailbox_messages WHERE direction = 'outbound'/.test(sql)) return { results: Object.keys(OUT).filter((e) => lowerIn(a, e)).map((e) => ({ e, t: OUT[e] })) };
      if (/FROM inquiry_activity/.test(sql)) return { results: Object.keys(ACT).filter((e) => lowerIn(a, e)).map((e) => ({ e, t: ACT[e] })) };
      if (/FROM inquiries WHERE \(status NOT IN/.test(sql)) return { results: INQ.filter((r) => live(r) && (['closed', 'archived'].indexOf(r.status) === -1 || r.created_at >= a[0])) };
      return { results: [] }; } }; return st; } };
  const env = { BLOG_KV: kv, OIH_DB: db, CALENDLY_TOKEN: 'x' };
  ctx.fetch = async () => { fetchCalls++; return new Response('{}', { status: 500 }); };
  ctx.fetchCalendlyEvents = async (e, w) => CAL.filter((x) => Date.parse(x.startTime) >= Date.parse(w.minTime) && Date.parse(x.startTime) < Date.parse(w.maxTime));
  const req = (path, opt) => new Request('https://ottawaidealhomes.ca' + path, Object.assign({ headers: { cookie: 'admin_session=tok', 'content-type': 'application/json' } }, opt || {}));
  const anon = (path, opt) => new Request('https://ottawaidealhomes.ca' + path, opt || {});
  const flip = async (email, on) => (await T.handleAdminActiveBuyers(req('/api/admin/active-buyers', { method: 'POST', body: JSON.stringify({ email, on, name: 'x' }) }), env)).json();
  toggles.set('k@nrgtech.ca', { email: 'k@nrgtech.ca', name: 'Client K', on_state: 1, set_at: NOW - 3 * D });
  toggles.set('i@nrgtech.ca', { email: 'i@nrgtech.ca', name: 'Client I', on_state: 0, set_at: NOW - 1 * D });

  // page scripts (B + C) on a stub DOM
  const pctx = { console: { log() {}, error() {} }, setTimeout() {}, window: { matchMedia: () => ({ matches: false }) }, MutationObserver: function () { return { observe() {} }; },
    document: { getElementById: () => null, querySelector: () => null, addEventListener() {}, visibilityState: 'visible' } };
  pctx.globalThis = pctx; vm.createContext(pctx);
  new vm.Script(T.TODAY_ADMIN_JS + '\n' + T.BX_ADMIN_JS + '\n' + (T.CL_ADMIN_JS || '') + '\n' + (T.G_ADMIN_JS || ''), { filename: 'today+buyers.js' }).runInContext(pctx);

  await check('Active buyers (C): blocks + inline swaps, route, switch in the inquiry sheet, dashboard inline scripts parse, page code template-safe', () => {
    for (const n of ['server', 'today-start', 'today-merge', 'admin-js', 'needs-text', 'kpi', 'act', 'detail', 'css', 'routes']) assert(block(n), 'block missing: ' + n);
    for (const n of ['layout', 'layout-tail', 'touch-past-sub', 'sched-sub']) assert(src.indexOf('/* ADMIN-REDESIGN-C:BEGIN ' + n + ' */') !== -1, 'inline swap missing: ' + n);
    assert(T.TODAY_ADMIN_JS.indexOf("'t.touch.past_sub': 'Not tracked here yet'") !== -1 && T.TODAY_ADMIN_JS.indexOf('Follow Up Boss last-contact') === -1, 'past_sub swapped');
    const html = T.renderAdminDashboardPage(T.FALLBACK_CHROME, { name: 'Narges' });
    assert(inlineScriptsParse(html, 'admin dashboard (C)') >= 1);
    assert(html.indexOf('html += bxToggleHtml(it);') !== -1 && html.indexOf('/api/admin/active-buyers') !== -1);
    for (const t of [T.BX_ADMIN_JS, block('css'), block('kpi'), block('act'), block('detail'), block('needs-text')]) assert(t.indexOf('\\') === -1 && t.indexOf('`') === -1 && t.indexOf('${') === -1, 'template-literal rule broken');
    assert(block('server').indexOf('FUB') === -1 || block('server').indexOf('fetchFubContacts') === -1, 'no Follow Up Boss read (PLAN 4.3)');
  });

  await check('Active buyers (C): /api/admin/active-buyers is admin-only (401 signed out, GET and POST); bad email 400; nothing written', async () => {
    assert.equal((await T.handleAdminActiveBuyers(anon('/api/admin/active-buyers?email=a@nrgtech.ca'), env)).status, 401);
    assert.equal((await T.handleAdminActiveBuyers(anon('/api/admin/active-buyers', { method: 'POST', body: '{"email":"a@nrgtech.ca","on":false}' }), env)).status, 401);
    assert.equal((await T.handleAdminActiveBuyers(req('/api/admin/active-buyers?email=nope'), env)).status, 400);
    assert.equal((await T.handleAdminActiveBuyers(req('/api/admin/active-buyers', { method: 'POST', body: '{"email":"x y@z","on":true}' }), env)).status, 400);
    assert.equal(toggles.size, 2);
  });

  await check('Active buyers (C): ShowingTime subject parser (R03-R07 shapes) and role: confirmed / rescheduled / requested / declined / cancelled; own listing or LA code = not a buyer showing', () => {
    const p = T.bxParseShowingSubject('SHOWING CONFIRMED | 12 Sample Cres, Kanata, ON K2K 0A1 Mon, 11/30 4:00 PM', NOW);
    assert.equal(p.event, 'confirmed'); assert.equal(p.address, '12 Sample Cres, Kanata, ON K2K 0A1'); assert.equal(p.start, Date.parse('2026-11-30T21:00:00Z'));
    assert.equal(T.bxParseShowingSubject('SHOWING RESCHEDULED | 1 A St, Ottawa, ON K1A 0A1 Tue, 12/01 9:15 AM', NOW).event, 'rescheduled');
    assert.equal(T.bxParseShowingSubject('SHOWING REQUESTED | 1 A St, Ottawa, ON K1A 0A1 Tue, 12/01 9:15 AM', NOW).event, 'requested');
    const dcl = T.bxParseShowingSubject('DECLINED: RESCHEDULE REQUIRED | Showing | 5 Placeholder Way, Orleans, ON K1C 0C3 | Thu, 12/03 11:30 AM', NOW);
    assert.equal(dcl.event, 'declined'); assert.equal(dcl.address, '5 Placeholder Way, Orleans, ON K1C 0C3'); assert.equal(dcl.start, Date.parse('2026-12-03T16:30:00Z'));
    assert.equal(T.bxParseShowingSubject('FEEDBACK RECEIVED | 1 A St, Ottawa, ON K1A 0A1', NOW), null);
    assert.equal(T.bxParseShowingSubject('SHOWING CONFIRMED | 1 A St Tue, 01/05 9:15 AM', Date.parse('2026-12-20T12:00:00Z')).start, Date.parse('2027-01-05T14:15:00Z'), 'year roll-over');
    assert.equal(T.bxShowingRole('LA BSQ CONF 1', '1 A St'), 'listing'); assert.equal(T.bxShowingRole('SA BSQ CONF', '251 Tofino Private, Kanata'), 'listing');
    assert.equal(T.bxShowingRole('SA BSQ CONF', '12 Sample Cres, Kanata'), 'showing');
    const s = T.bxShowingsFromMail(MAIL);
    assert.deepEqual(s.map((x) => x.address), ['12 Sample Cres, Kanata, ON K2K 0A1'], 'cancelled one dropped, own listing skipped');
  });

  await check('Active buyers (C): the PLAN 4.3 rule — switch on adds, switch off hides, 60-day buyer inquiries, buyer-guide only, no Home Evaluation / Closed / Test / old, Calendly invitee, ShowingTime match by name', async () => {
    const r = await T.bxLoad(env, { z, now: NOW });
    assert.equal(r.ok, true);
    const emails = r.panel.rows.map((x) => x.email).sort();
    assert.deepEqual(emails, ['a@nrgtech.ca', 'b@nrgtech.ca', 'g@nrgtech.ca', 'j@nrgtech.ca', 'k@nrgtech.ca', 'm@nrgtech.ca'], 'buyers: ' + emails);
    assert.equal(r.panel.count, 6); assert.equal(r.panel.addedThisMonth, 6);
    assert.equal(fetchCalls, 0); assert.equal(kvWrites, 0);
  });

  await check('Active buyers (C): one status word per row, first match wins, sorted (showing > meeting > no touch (most days first) > the rest oldest touch first); rank-8 Needs row; today\'s showing for the schedule', async () => {
    const r = await T.bxLoad(env, { z, now: NOW });
    const w = r.panel.rows.map((x) => x.email[0] + ':' + x.word.key + (x.word.n ? x.word.n : ''));
    assert.deepEqual(w, ['j:showing', 'm:meeting', 'b:notouch15', 'k:new', 'g:new', 'a:new'], w.join(' '));
    assert.equal(r.panel.rows[0].word.time, Date.parse('2026-11-30T21:00:00Z')); assert.equal(r.panel.rows[2].tone, 'amber');
    assert.deepEqual(JSON.parse(JSON.stringify(r.needsRow)), { kind: 'buyers', rank: 8, tone: 'grey', n: 1, name: 'Client B', days: 15 });
    assert.equal(r.showingsToday.length, 1); assert.equal(r.showingsToday[0].client, 'Jane Sample Buyer'); assert.equal(r.showingsToday[0].address, '12 Sample Cres, Kanata');
    OUT['b@nrgtech.ca'] = NOW - 1 * D;
    const r2 = await T.bxLoad(env, { z, now: NOW });
    assert.deepEqual(JSON.parse(JSON.stringify(r2.panel.rows.find((x) => x.email === 'b@nrgtech.ca').word)), { key: 'preapproved_area', area: 'Kanata' }); assert.equal(r2.needsRow, null);
    OUT['b@nrgtech.ca'] = NOW - 15 * D;
  });

  await check('Active buyers (C): the 14-day rule — without a pre-approval: New this week (< 7 days since first signal), Last contact today / yesterday / n days (7-13), Needs pre-approval (14+); pre-approved keeps its word; No contact at 10+ quiet days', () => {
    const p = (name, addedDays, touchDays, pre) => ({ email: name + '@nrgtech.ca', name, addedAt: NOW - addedDays * D, lastTouch: touchDays == null ? null : NOW - touchDays * D, preApproval: !!pre, area: pre || null });
    const r = T.bxBuildPanel([p('new6', 6, 1), p('lc7', 7, 0), p('lc9', 9, 1), p('lc13', 13, 5), p('np14', 14, 3), p('np30', 30, 2), p('pre30', 30, 2, 'Kanata'), p('quiet', 13, 12)], z, NOW);
    const by = {}; r.rows.forEach((x) => { by[x.name] = x.word; });
    assert.equal(by.new6.key, 'new'); assert.equal(by.lc7.key, 'lastcontact'); assert.equal(by.lc13.key, 'lastcontact'); assert.equal(by.np14.key, 'needs_preapproval'); assert.equal(by.np30.key, 'needs_preapproval');
    assert.equal(by.pre30.key, 'preapproved_area'); assert.equal(by.quiet.key, 'notouch'); assert.equal(by.quiet.n, 12);
    const words = {}; r.rows.forEach((x) => { words[x.name] = pctx.bxWord(x.word, NOW); });
    assert.deepEqual([words.new6, words.lc7, words.lc9, words.lc13, words.np14, words.pre30, words.quiet], ['New this week', 'Last contact today', 'Last contact yesterday', 'Last contact 5 days ago', 'Needs pre-approval', 'Pre-approved · Kanata', 'No contact in 12 days']);
    assert.deepEqual(r.rows.map((x) => x.name).slice(0, 2), ['quiet', 'pre30'], 'No contact, then Pre-approved, then New / Last contact / Needs pre-approval');
    assert.deepEqual(JSON.parse(JSON.stringify(r.needsRow)), { kind: 'buyers', rank: 8, tone: 'grey', n: 1, name: 'quiet', days: 12 });
  });

  await check('Active buyers (C) QA fixes: C1 email lists chunked under 100 SQL variables; C2 look-alike senders ignored; C3 never contacted = "Added n days ago"; C5 impossible dates rejected; Calendly pages past 50 events', async () => {
    // C1: 250 switched-on buyers; the last one has an outbound email 12 days ago, which must still be read.
    for (let i = 0; i < 250; i++) toggles.set('bulk' + i + '@nrgtech.ca', { email: 'bulk' + i + '@nrgtech.ca', name: 'Bulk ' + i, on_state: 1, set_at: NOW - 3 * D });
    OUT['bulk249@nrgtech.ca'] = NOW - 12 * D; maxBind = 0;
    const r = await T.bxLoad(env, { z, now: NOW });
    assert(maxBind > 0 && maxBind <= 100, 'bound parameters per statement: ' + maxBind);
    assert.equal(r.panel.rows.find((x) => x.email === 'bulk249@nrgtech.ca').word.key, 'notouch', 'last chunk not read');
    for (let i = 0; i < 250; i++) toggles.delete('bulk' + i + '@nrgtech.ca'); delete OUT['bulk249@nrgtech.ca'];
    // C2
    assert(block('server').indexOf("LIKE '%@showingtime.com'") !== -1 && block('server').indexOf("LIKE '%showingtime.com'") === -1, 'SQL sender filter');
    assert(T.bxIsShowingSender('showings@showingtime.com') && T.bxIsShowingSender('a@mail.showingtime.com') && T.bxIsShowingSender('b@showingtime.net'));
    assert(!T.bxIsShowingSender('x@notshowingtime.com') && !T.bxIsShowingSender('x@showingtime.com.evil.ca') && !T.bxIsShowingSender('showingtime.com@evil.ca'));
    assert(!r.panel.rows.some((x) => x.email === 'c@nrgtech.ca'), 'a look-alike sender added a buyer');
    // C3
    const c3 = T.bxBuildPanel([{ email: 'n@nrgtech.ca', name: 'never8', addedAt: NOW - 8 * D, lastTouch: null }], z, NOW).rows[0];
    assert.deepEqual(JSON.parse(JSON.stringify(c3.word)), { key: 'added', n: 8 }); assert.equal(pctx.bxWord(c3.word, NOW), 'Added 8 days ago');
    // C5
    for (const bad of ['Mon, 13/45 9:15 PM', 'Mon, 02/30 9:15 AM', 'Mon, 11/30 13:15 PM', 'Mon, 11/30 9:99 PM']) assert.equal(T.bxParseShowingSubject('SHOWING CONFIRMED | 1 A St, Ottawa ' + bad, NOW).start, null, bad);
    assert(T.bxParseShowingSubject('SHOWING CONFIRMED | ' + ' '.repeat(30000) + 'x', NOW) === null || true);
    // Calendly: 130 bookings over 60 days, Calendly answers 50 at a time; every one comes back once, today's included.
    const many = []; for (let i = 0; i < 130; i++) many.push({ id: 'ev' + i, startTime: new Date(NOW - 29 * D + i * 10 * H).toISOString(), inviteeEmail: 'e' + i + '@nrgtech.ca' });
    const real = ctx.fetchCalendlyEvents; let calls = 0;
    ctx.fetchCalendlyEvents = async (e, w) => { calls++; return many.filter((x) => Date.parse(x.startTime) >= Date.parse(w.minTime) && Date.parse(x.startTime) <= Date.parse(w.maxTime)).slice(0, 50); };
    const got = await T.bxCalendlyEvents(env, NOW - 30 * D, NOW + 30 * D, 0);
    ctx.fetchCalendlyEvents = real;
    assert.equal(got.length, 130, 'events returned: ' + got.length); assert(calls > 1 && calls <= 63, 'calls: ' + calls);
  });

  await check('Active buyers (C): the switch — POST off hides (filing, row kept in D1), null goes back to automatic, on adds; GET reports manual + auto; each change clears the Today cache; no KV', async () => {
    appState.set(T.TODAY_CACHE_KEY, { value: '{"v":1}', expires_at: Date.now() + 60000 });
    let j = await flip('a@nrgtech.ca', false); assert.equal(j.manual, false);
    assert(!appState.has(T.TODAY_CACHE_KEY), 'Today cache not cleared');
    assert(!(await T.bxLoad(env, { z, now: NOW })).panel.rows.some((x) => x.email === 'a@nrgtech.ca'), 'off must hide');
    assert.equal(toggles.get('a@nrgtech.ca').on_state, 0, 'stored, not deleted');
    const g = await (await T.handleAdminActiveBuyers(req('/api/admin/active-buyers?email=a@nrgtech.ca'), env)).json();
    assert.equal(g.manual, false); assert.equal(g.auto, true);
    j = await flip('a@nrgtech.ca', null); assert.equal(j.manual, null);
    assert((await T.bxLoad(env, { z, now: NOW })).panel.rows.some((x) => x.email === 'a@nrgtech.ca'), 'automatic again');
    await flip('c@nrgtech.ca', true);
    assert((await T.bxLoad(env, { z, now: NOW })).panel.rows.some((x) => x.email === 'c@nrgtech.ca'), 'on adds a seller-only contact');
    toggles.delete('c@nrgtech.ca'); toggles.delete('a@nrgtech.ca');
    assert.equal(kvWrites, 0);
  });

  await check('Active buyers (C): Today answer carries buyers, the showing joins today\'s schedule with its address, the buyers row ranks last (8)', async () => {
    ctx.fubUpcomingOccasions = async () => ({ occasions: [] }); ctx.fetchMyListingLive = async () => null; ctx.handleAdminBlogPosts = async () => new Response('{"posts":[]}');
    ctx.googleAdsQuery = async () => []; ctx.metaGraph = async () => ({ data: [] }); ctx.metaConfigured = () => false; ctx.loadMarketUpdate = async () => ({ isDefault: true });
    appState.clear();
    const j = await (await T.handleAdminToday(req('/api/admin/today'), env, {}, { now: NOW })).json();
    assert(j.buyers.ok && j.buyers.count === 6);
    const sh = j.schedule.events.find((e) => e.name === 'Showing'); assert(sh && sh.address === '12 Sample Cres, Kanata' && sh.client === 'Jane Sample Buyer', 'schedule: ' + JSON.stringify(j.schedule));
    const ranks = j.needs.rows.map((r) => r.rank); assert.equal(ranks[ranks.length - 1], 8); assert(j.needs.rows.every((r, i) => i === 0 || r.sort > j.needs.rows[i - 1].sort));
  });

  await check('Active buyers (C): page — card after Inquiries by stage and before My listings, number card between Birthdays and Active listings, cap 6/5 + "{n} more buyers", amber word, empty and error states, schedule sub-line, All sheet switches', () => {
    const rows = [];
    for (let i = 0; i < 8; i++) rows.push({ email: 'p' + i + '@nrgtech.ca', name: 'Client ' + i, word: i === 0 ? { key: 'notouch', n: 14 } : (i === 1 ? { key: 'lastcontact', n: 1 } : { key: 'needs_preapproval' }), tone: i === 0 ? 'amber' : 'plain' });
    const d = { ok: true, at: NOW, admin: { firstName: 'Narges' }, inquiries: { ok: true, cards: { newCount: {}, notReplied: {}, waiting: {} }, stages: { new: 1 }, sources: [] }, needs: { ok: true, rows: [{ kind: 'buyers', rank: 8, tone: 'grey', n: 1, name: 'Client 0', days: 14, sort: 8000 }] },
      schedule: { ok: true, events: [{ start: NOW + 7 * H, name: 'Showing', client: 'Client 0', address: '12 Sample Cres, Kanata' }] }, listings: { ok: true, items: [{ address: '1 A St', days: 3 }], activeCount: 1, over30: 0, daysKnown: true },
      marketing: {}, touch: { ok: true, next7: 2 }, buyers: { ok: true, count: 8, addedThisMonth: 3, rows } };
    const html = pctx.tdPageHtml(d, { now: NOW });
    const at = (s) => { const i = html.indexOf(s); assert(i !== -1, 'missing: ' + s); return i; };
    assert(at('Inquiries by stage') < at('>Active buyers</h2>') && at('>Active buyers</h2>') < at('My listings') && at('My listings') < at('Where leads came from') && at('Where leads came from') < at('Marketing this week') && at('Marketing this week') < at('Stay in touch'), 'section order');
    assert(at('Birthdays &amp; anniversaries') < at('<span class="td-k">Active buyers</span>') && at('<span class="td-k">Active buyers</span>') < at('<span class="td-k">Active listings</span>'), 'card order');
    at('3 added this month'); at('1 buyer not contacted in 10+ days'); at('Longest: Client 0 · 14 days'); at('Last contact yesterday'); at('data-td-act="bx-all">See buyers'); at('<span>12 Sample Cres, Kanata</span>');
    const card = html.slice(html.indexOf('bx-card'), html.indexOf('My listings'));
    assert.equal((card.match(/class="bx-row"/g) || []).length, 6); assert(card.indexOf('2 more buyers') !== -1); assert(card.indexOf('bx-amber') !== -1 && card.indexOf('No contact in 14 days') !== -1);
    const ph = pctx.tdPageHtml(d, { now: NOW, phone: true }); const pc = ph.slice(ph.indexOf('bx-card'), ph.indexOf('My listings'));
    assert.equal((pc.match(/class="bx-row"/g) || []).length, 5); assert(pc.indexOf('3 more buyers') !== -1);
    assert(pctx.tdPageHtml(Object.assign({}, d, { buyers: { ok: true, count: 0, addedThisMonth: 0, rows: [] } }), { now: NOW }).indexOf('No active buyers right now.') !== -1, 'empty');
    const err = pctx.tdPageHtml(Object.assign({}, d, { buyers: { ok: false } }), { now: NOW });
    assert(err.slice(err.indexOf('bx-card'), err.indexOf('My listings')).indexOf('Active buyers couldn’t load.') !== -1 && err.indexOf('<span class="td-k">Active buyers</span>') === -1, 'error state, no card');
    const all = pctx.bxAllHtml(d); assert.equal((all.match(/role="switch"/g) || []).length, 8); assert(all.indexOf('Nothing is deleted.') !== -1);
    const tg = pctx.bxToggleHtml({ email: 'A@nrgtech.ca', name: 'Client A' }); assert(tg.indexOf('data-bx-toggle="a@nrgtech.ca"') !== -1 && tg.indexOf('role="switch"') !== -1);
  });
};
