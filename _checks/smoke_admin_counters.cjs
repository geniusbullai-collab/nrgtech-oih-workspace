// OIH admin redesign phase G (2026-11-30): checks for _checks/patch_admin_redesign_g_counters.py (HAI chat counter and
// the first-email-reply median on Today). Runs only when G is applied. Offline: D1, KV, Anthropic and the DOM are mocked.
'use strict';
module.exports = async function adminCountersSmoke({ check, vm, assert, src, inlineScriptsParse }) {
  if (src.indexOf('ADMIN-REDESIGN-G:BEGIN') === -1) {
    console.log('  SKIP  Today counters (phase G): not applied to this worker.js (see _checks/patch_admin_redesign_g_counters.py)');
    return;
  }
  const NAMES = ['gOutboundByEmail', 'gIsAutoSend', 'gIsNewHaiSession', 'gCountHaiSession', 'gReplyStats', 'gLoad', 'handleChatApi', 'handleAdminToday', 'todayZone', 'TODAY_ADMIN_JS', 'BX_ADMIN_JS', 'CL_ADMIN_JS', 'G_ADMIN_JS', 'renderAdminDashboardPage', 'FALLBACK_CHROME'];
  const ctx = { console: { log() {}, error() {}, warn() {} }, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, crypto: require('crypto').webcrypto, Intl,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: {} },
    fetch: async () => { throw new Error('no network in smoke'); } };
  ctx.globalThis = ctx; vm.createContext(ctx);
  new vm.Script(src.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__T = {' + NAMES.map((n) => `${n}: typeof ${n} === "undefined" ? undefined : ${n}`).join(',') + '};\n', { filename: 'worker.js' }).runInContext(ctx);
  const T = ctx.__T;
  const block = (name) => { const b = src.indexOf('ADMIN-REDESIGN-G:BEGIN ' + name); const e = src.indexOf('ADMIN-REDESIGN-G:END ' + name); return b === -1 || e === -1 ? '' : src.slice(b, e); };
  const NOW = Date.parse('2026-11-30T14:00:00Z'), H = 3600000, D = 24 * H, M = 60000;
  const LOGIN = 'narges@ottawaidealhomes.ca';
  let kvWrites = 0, haiWrites = 0; const state = new Map();
  const kv = { async get(k) { if (k === 'admin:session:tok') return LOGIN; if (k === 'admin:user:' + LOGIN) return JSON.stringify({ name: 'Narges', email: LOGIN }); return null; }, async put() { kvWrites++; }, async delete() { kvWrites++; } };
  const db = { prepare(q) { let a = []; const st = {
    bind(...b) { a = b; return st; },
    async run() {
      if (/^INSERT INTO app_state/.test(q) && /CAST\(CAST\(app_state.value AS INTEGER\) \+ 1/.test(q)) { haiWrites++; const cur = state.get(a[0]); state.set(a[0], { value: String(cur ? (parseInt(cur.value, 10) || 0) + 1 : 1) }); }
      else if (/^INSERT INTO app_state/.test(q)) state.set(a[0], { value: a[1], expires_at: a[2] });
      return { meta: { changes: 1 } }; },
    async first() { if (/FROM app_state WHERE key = \?/.test(q)) return state.get(a[0]) || null; return null; },
    async all() {
      if (/SELECT key, value FROM app_state WHERE key >= \? AND key <= \?/.test(q)) return { results: Array.from(state.keys()).filter((k) => k >= a[0] && k <= a[1]).sort().map((k) => ({ key: k, value: state.get(k).value })) };
      return { results: [] }; } }; return st; } };
  const env = { BLOG_KV: kv, OIH_DB: db, ANTHROPIC_API_KEY: 'test-key' };
  const chat = (messages) => T.handleChatApi(new Request('https://ottawaidealhomes.ca/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ messages }) }), env);
  const pctx = { console: { log() {}, error() {} }, setTimeout() {}, window: { matchMedia: () => ({ matches: false }) }, MutationObserver: function () { return { observe() {} }; },
    document: { getElementById: () => null, querySelector: () => null, addEventListener() {}, visibilityState: 'visible' } };
  pctx.globalThis = pctx; vm.createContext(pctx);
  new vm.Script(T.TODAY_ADMIN_JS + '\n' + (T.BX_ADMIN_JS || '') + '\n' + (T.CL_ADMIN_JS || '') + '\n' + T.G_ADMIN_JS, { filename: 'today+g.js' }).runInContext(pctx);

  await check('Counters (G): blocks and swaps in place, dashboard inline scripts parse, page code template-safe, the HAI hook counts only a first user turn', () => {
    for (const n of ['server', 'hai-count', 'today-start', 'today-merge', 'admin-js', 'kpi', 'css']) assert(block(n), 'block missing: ' + n);
    for (const n of ['footnote', 'hai-line', 'hai-line-empty']) assert(src.indexOf('/* ADMIN-REDESIGN-G:BEGIN ' + n + ' */') !== -1, 'swap missing: ' + n);
    assert(inlineScriptsParse(T.renderAdminDashboardPage(T.FALLBACK_CHROME, { name: 'Narges' }), 'admin dashboard (G)') >= 1);
    for (const t of [T.G_ADMIN_JS, block('css'), block('kpi')]) assert(t.indexOf('\\') === -1 && t.indexOf('`') === -1 && t.indexOf('${') === -1, 'template-literal rule broken');
    assert(block('hai-count').indexOf('if (gIsNewHaiSession(messages)) await gCountHaiSession(env);') !== -1);
    assert(T.gIsNewHaiSession([{ role: 'assistant', content: 'Hi' }, { role: 'user', content: 'a' }]) && !T.gIsNewHaiSession([{ role: 'user', content: 'a' }, { role: 'assistant', content: 'b' }, { role: 'user', content: 'c' }]));
  });

  await check('Counters (G): write volume — one D1 upsert per new HAI chat, none for follow-up messages, none in KV; the day counter adds up', async () => {
    const key = 'hai_sessions:' + new Date(Date.now() - 5 * H).toISOString().slice(0, 10);
    for (let i = 0; i < 3; i++) await chat([{ role: 'user', content: 'Homes in Kanata under 700k?' }]);
    assert.equal(haiWrites, 3, 'three new chats, three writes');
    await chat([{ role: 'user', content: 'a' }, { role: 'assistant', content: 'b' }, { role: 'user', content: 'c' }]);
    await chat([{ role: 'user', content: 'a' }, { role: 'assistant', content: 'b' }, { role: 'user', content: 'c' }, { role: 'assistant', content: 'd' }, { role: 'user', content: 'e' }]);
    assert.equal(haiWrites, 3, 'follow-up messages must not write');
    const today = Array.from(state.keys()).filter((k) => k.indexOf('hai_sessions:') === 0);
    assert.equal(today.length, 1); assert.equal(state.get(today[0]).value, '3'); assert(today[0] === key || /^hai_sessions:\d{4}-\d{2}-\d{2}$/.test(today[0]));
    assert.equal(kvWrites, 0, 'KV write');
  });

  await check('Counters (G): median first email reply on fixtures (earliest of logged reply or outbound email after arrival; VOW and replies before arrival ignored) for 7 days / 30 days / this year', () => {
    const z = T.todayZone(NOW);
    const rows = [
      { id: 1, email: 'a@nrgtech.ca', category: 'contact', created_at: NOW - 1 * D },
      { id: 2, email: 'b@nrgtech.ca', category: 'home_evaluation', created_at: NOW - 2 * D },
      { id: 3, email: 'c@nrgtech.ca', category: 'listing_inquiry', created_at: NOW - 3 * D },
      { id: 4, email: 'd@nrgtech.ca', category: 'contact', created_at: NOW - 20 * D },
      { id: 5, email: 'e@nrgtech.ca', category: 'vow_registration', created_at: NOW - 1 * D },
      { id: 6, email: 'f@nrgtech.ca', category: 'contact', created_at: NOW - 4 * D },
    ];
    const act = { 1: [NOW - 1 * D + 10 * M], 3: [NOW - 3 * D + 3 * H, NOW - 3 * D + 2 * H], 5: [NOW - 1 * D + 1 * M] };
    const out = { 'b@nrgtech.ca': [NOW - 2 * D - 1 * H, NOW - 2 * D + 30 * M], 'd@nrgtech.ca': [NOW - 20 * D + 5 * H], 'e@nrgtech.ca': [NOW - 1 * D + 2 * M] };
    const r = T.gReplyStats(rows, act, out, z, NOW);
    assert.deepEqual([r['7d'].n, r['7d'].medianMs], [3, 30 * M], '7 days: 10 min, 30 min, 2 h');
    assert.deepEqual([r['30d'].n, r['30d'].medianMs], [4, 75 * M], '30 days adds 5 h: median of 10, 30, 120, 300 min');
    assert.equal(r.year.n, 4);
  });

  await check('Counters (G) QA G1/G3: automatic Ottawa Guide / Buyer Guide sends from her mailbox never count as a reply (a later real reply does); desktop shows seven cards as two rows of four', () => {
    const z = T.todayZone(NOW), at = NOW - 2 * D;
    const rows = [{ id: 7, email: 'g@nrgtech.ca', category: 'ottawa_guide', created_at: at }, { id: 8, email: 'h@nrgtech.ca', category: 'ideal_buyer_program', created_at: at }];
    const mail = [
      { e: 'g@nrgtech.ca', t: at + 30000, subject: 'Your Ultimate Ottawa Guide — Ottawa Ideal Homes' },
      { e: 'h@nrgtech.ca', t: at + 30000, subject: ' Your Ottawa First-Time  Buyer Guide — Ottawa Ideal Homes ' },
      { e: 'g@nrgtech.ca', t: at + 3 * H, subject: 'Re: Your Ultimate Ottawa Guide — Ottawa Ideal Homes' },
    ];
    const out = T.gOutboundByEmail(mail);
    assert.deepEqual(Object.keys(out), ['g@nrgtech.ca'], 'automatic sends must be left out');
    const r = T.gReplyStats(rows.concat([{ id: 9, email: 'x@nrgtech.ca', category: 'contact', created_at: at }, { id: 10, email: 'y@nrgtech.ca', category: 'contact', created_at: at }]), { 9: [at + 3 * H], 10: [at + 3 * H] }, out, z, NOW);
    assert.equal(r['7d'].n, 3, 'the Buyer Guide auto-send is not a reply'); assert.equal(r['7d'].medianMs, 3 * H, 'the 30-second robot never sets the median');
    assert(T.gIsAutoSend('Your Ultimate Ottawa Guide — Ottawa Ideal Homes') && !T.gIsAutoSend('Re: Your Ultimate Ottawa Guide — Ottawa Ideal Homes'));
    for (const subj of ['Your Ultimate Ottawa Guide — Ottawa Ideal Homes', 'Your Ottawa First-Time Buyer Guide — Ottawa Ideal Homes']) assert(src.indexOf('subject: "' + subj + '"') !== -1, 'automatic subject changed in the Worker: ' + subj);
    assert(/@media \(min-width: 861px\) \{ \.td-kpis\[style\*="--td-n:7"\], \.td-kpis\[style\*="--td-n:8"\] \{ grid-template-columns:repeat\(4, minmax\(0, 1fr\)\); \} \}/.test(block('css')), 'two rows of four on desktop');
  });

  await check('Counters (G): empty states — no replies: "–" + the deck line; fewer than 3: "–" + "Not enough replies yet"; enough: "1 h 15 m" and no goal line; footnote; HAI line in Where leads came from (also with no inquiries)', () => {
    const base = { ok: true, at: NOW, admin: { firstName: 'Narges' }, inquiries: { ok: true, cards: { newCount: { '7d': 1 }, notReplied: { '7d': 0 }, waiting: { count: 0 } }, stages: { new: 1 }, sources: [{ category: 'contact', n: 2 }] },
      needs: { ok: true, rows: [] }, schedule: { ok: true, events: [] }, listings: { ok: true, items: [], activeCount: 0 }, marketing: {}, touch: { ok: true, next7: 1 } };
    const page = (counters, extra) => pctx.tdPageHtml(Object.assign({}, base, { counters }, extra || {}), { now: NOW });
    const g = (r7) => ({ ok: true, reply: { '7d': r7, '30d': r7, year: r7 }, hai: { ok: true, '7d': 9, '30d': 40, year: 48, month: 48 } });
    let html = page(g({ n: 4, medianMs: 75 * M }));
    const at = (s) => { const i = html.indexOf(s); assert(i !== -1, 'missing: ' + s); return i; };
    assert(at('Waiting on you') < at('First email reply · median *') && at('First email reply · median *') < at('Birthdays &amp; anniversaries'), 'card order');
    at('<b>1 h 15 m</b>'); assert(!/Goal/i.test(html), 'no goal line'); at('*Email replies only. Calls and texts from your phone aren’t counted.');
    at('HAI chats started · 48'); at('Every chat on the site counts, not only the ones that became inquiries.');
    assert(at('HAI chats started · 48') < at('Most inquiries came from'), 'HAI line under the bars');
    html = page(g({ n: 2, medianMs: null })); at('<b>–</b>'); at('Not enough replies yet');
    html = page(g({ n: 0, medianMs: null })); at('No replies in this period');
    assert(page(g({ n: 3, medianMs: 12 * M })).indexOf('<b>12 min</b>') !== -1);
    html = page(g({ n: 0, medianMs: null }), { inquiries: Object.assign({}, base.inquiries, { sources: [] }) }); at('No new inquiries this month yet.'); at('HAI chats started · 48');
    for (const c of [g({ n: 2, medianMs: null }), g({ n: 0, medianMs: null }), { ok: false }]) assert(!/Goal/i.test(page(c)), 'no goal line in empty or error states');
    const off = page({ ok: false }); assert(off.indexOf('First email reply') === -1 && off.indexOf('HAI chats') === -1 && off.indexOf('Email replies only') === -1, 'a failed source drops its card, line and footnote');
  });

  await check('Counters (G): Today stays admin-only (401 signed out, no D1 read); signed in it carries the counters with HAI sums per period from the day keys', async () => {
    const reads = []; const db2 = Object.assign({}, db, { prepare(q) { reads.push(q); return db.prepare(q); } });
    assert.equal((await T.handleAdminToday(new Request('https://ottawaidealhomes.ca/api/admin/today'), Object.assign({}, env, { OIH_DB: db2 }), {})).status, 401);
    assert.equal(reads.filter((q) => q.indexOf('app_state') === -1).length, 0);
    const z = T.todayZone(NOW), ymd = (back) => new Date(Date.UTC(z.y, z.m - 1, z.d - back)).toISOString().slice(0, 10);
    state.clear(); state.set('hai_sessions:' + ymd(0), { value: '4' }); state.set('hai_sessions:' + ymd(10), { value: '6' }); state.set('hai_sessions:' + ymd(40), { value: '7' }); state.set('hai_sessions:2025-12-31', { value: '100' });
    const r = await T.gLoad(env, { z, now: NOW });
    assert(r.ok && r.hai.ok); assert.deepEqual([r.hai['7d'], r.hai['30d'], r.hai.month, r.hai.year], [4, 10, 10, 17]);
    ['fetchCalendlyEvents', 'fubUpcomingOccasions', 'fetchMyListingLive', 'handleAdminBlogPosts', 'googleAdsQuery', 'metaGraph', 'loadMarketUpdate'].forEach((f) => { ctx[f] = async () => { throw new Error('x'); }; });
    ctx.metaConfigured = () => false;
    const j = await (await T.handleAdminToday(new Request('https://ottawaidealhomes.ca/api/admin/today?fresh=1', { headers: { cookie: 'admin_session=tok' } }), env, {}, { now: NOW })).json();
    assert(j.counters && j.counters.ok && j.counters.hai.month === 10 && j.counters.reply['7d'].n === 0, JSON.stringify(j.counters));
  });
};
