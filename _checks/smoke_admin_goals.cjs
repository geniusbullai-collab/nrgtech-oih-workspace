// OIH admin redesign round 2, phase N (2026-12-02): checks for _checks/patch_admin_redesign_n_goals.py (Goals & GCI).
// Runs only when N is applied; otherwise one SKIP line. Offline: D1 is a real in-memory SQLite (node:sqlite) behind a
// D1-shaped wrapper, KV and the DOM are mocked; nothing is fetched, written or sent. Own vm context. Fixture names are
// OIH test names (Client N). Covers the brief's list: admin-only, goal save/edit/past/next year from Dec 1, soft cap,
// pace boundaries (+-5 points, Jan 1-14, 0 deals, Ottawa midnight/DST), weeks, GCI sums, projection, Hide amounts on
// every surface, January rollover, the money deep link into L's sheet, remove order (L regression).
'use strict';
module.exports = async function adminGoalsSmoke({ check, vm, assert, src, inlineScriptsParse }) {
  if (src.indexOf('// ADMIN-REDESIGN-N:BEGIN server') === -1) {
    console.log('  SKIP  Goals & GCI (phase N): not applied to this worker.js (see _checks/patch_admin_redesign_n_goals.py)');
    return;
  }
  let DatabaseSync = null;
  try { ({ DatabaseSync } = require('node:sqlite')); } catch (e) { DatabaseSync = null; }
  const NAMES = ['handleAdminGci', 'handleAdminTransactions', 'handleAdminToday', 'gciBuild', 'gciPace', 'gciShare', 'gciLoad', 'gciCalc', 'txRow', 'txBuildToday', 'todayZone', 'clTodayYmd',
    'TODAY_CACHE_KEY', 'GCI_PACE_BAND_PTS', 'GCI_QUIET_DAYS', 'TODAY_ADMIN_JS', 'BX_ADMIN_JS', 'CL_ADMIN_JS', 'G_ADMIN_JS', 'TX_ADMIN_JS', 'GC_ADMIN_JS', 'renderAdminDashboardPage', 'FALLBACK_CHROME'];
  const ctx = { console: { log() {}, error() {}, warn() {} }, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, crypto: require('crypto').webcrypto, Intl,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: {} } };
  ctx.globalThis = ctx; vm.createContext(ctx);
  new vm.Script(src.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__T = {' + NAMES.map((n) => `${n}: typeof ${n} === "undefined" ? undefined : ${n}`).join(',') + '};\n', { filename: 'worker.js' }).runInContext(ctx);
  const T = ctx.__T;
  const block = (name) => { const b = src.indexOf('ADMIN-REDESIGN-N:BEGIN ' + name); const e = src.indexOf('ADMIN-REDESIGN-N:END ' + name); return b === -1 || e === -1 ? '' : src.slice(b, e); };
  const at = (iso) => Date.parse(iso); // UTC instant
  const Z = (iso) => T.todayZone(at(iso));

  // --- D1: real SQLite, D1-shaped, with a read counter for the 401-before-D1 check ---
  let sqlite = null, d1Calls = 0;
  const conv = (v) => (v === undefined ? null : typeof v === 'boolean' ? (v ? 1 : 0) : v);
  const db = { prepare(sql) { d1Calls++; let a = []; const st = {
    bind(...b) { a = b.map(conv); return st; },
    async run() { const r = sqlite.prepare(sql).run(...a); return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }; },
    async all() { return { results: sqlite.prepare(sql).all(...a).map((o) => Object.assign({}, o)) }; },
    async first() { const r = sqlite.prepare(sql).get(...a); return r ? Object.assign({}, r) : null; } }; return st; } };
  let kvWrites = 0;
  const LOGIN = 'narges@ottawaidealhomes.ca';
  const kv = { async get(k) { if (k === 'admin:session:tok') return LOGIN; if (k === 'admin:user:' + LOGIN) return JSON.stringify({ name: 'Narges', email: LOGIN }); return null; }, async put() { kvWrites++; }, async delete() { kvWrites++; } };
  const env = { BLOG_KV: kv, OIH_DB: db };
  ctx.fetch = async () => new Response('{}', { status: 500 });
  const req = (path, body) => new Request('https://ottawaidealhomes.ca' + path, body ? { method: 'POST', headers: { cookie: 'admin_session=tok', 'content-type': 'application/json' }, body: JSON.stringify(body) } : { headers: { cookie: 'admin_session=tok' } });
  const NOW = at('2026-12-02T17:00:00Z'); // Wed Dec 2 2026, noon Ottawa (the spec's worked example: 336/365)
  const gci = async (body, now, q) => { const r = await T.handleAdminGci(req('/api/admin/gci' + (q || ''), body), env, { now: now || NOW }); return { status: r.status, j: await r.json() }; };

  // --- page-script context: Today (B) + buyers (C) + closings (D) + counters (G) + transactions (L) + goals (N) ---
  let store = {}, storeMode = 'ok', posts = 0, fetched = [], getBody = null;
  const els = {};
  const mkEl = (id) => ({ id, style: {}, innerHTML: '', className: '', scrollTop: 0, value: '', disabled: false, focused: false,
    classList: { _s: {}, add(c) { this._s[c] = 1; }, remove(c) { delete this._s[c]; }, contains(c) { return !!this._s[c]; } },
    focus() { pctx.document.activeElement = this; this.focused = true; }, scrollIntoView() { this.scrolled = true; }, querySelector() { return null; }, querySelectorAll() { return []; }, addEventListener() {}, setAttribute() {}, getAttribute() { return null; }, removeAttribute() {}, appendChild() {}, removeChild() {}, parentNode: null });
  const pctx = { console: { log() {}, error() {} }, setTimeout(fn) { return 0; }, clearTimeout() {}, MutationObserver: function () { return { observe() {} }; },
    fetch: async (u, o) => { posts++; const m = (o && o.method) || 'GET'; fetched.push(m); const body = m === 'GET' && getBody ? getBody : { ok: true, goal: 1 }; return { ok: true, status: 200, json: async () => body }; },
    window: { matchMedia: () => ({ matches: false }), get localStorage() { if (storeMode === 'absent') throw new Error('SecurityError'); return { getItem(k) { if (storeMode === 'throw') throw new Error('blocked'); return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; }, setItem(k, v) { if (storeMode !== 'ok') throw new Error('blocked'); store[k] = String(v); } }; } },
    document: { getElementById: (id) => {
      if (els[id]) return els[id];
      // inner elements of a rendered sheet: present when the sheet's HTML has them
      const host = [els['tx-sheet'], els['gc-sheet']].filter((e) => e && e.innerHTML.indexOf('id="' + id + '"') !== -1)[0];
      if (host) { els[id] = mkEl(id); return els[id]; }
      return null;
    }, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, visibilityState: 'visible', activeElement: null,
    createElement: () => mkEl(''), body: { contains: () => true, appendChild(e) { els[e.id] = e; } } } };
  pctx.globalThis = pctx; vm.createContext(pctx);
  new vm.Script([T.TODAY_ADMIN_JS, T.BX_ADMIN_JS || '', T.CL_ADMIN_JS, T.G_ADMIN_JS || '', T.TX_ADMIN_JS, T.GC_ADMIN_JS].join('\n'), { filename: 'today+tx+gc.js' }).runInContext(pctx);
  const hide = (on) => { storeMode = 'ok'; store = { oih_admin_hide_amounts: on ? '1' : '0' }; pctx.txState.hideMem = null; };

  await check('Goals (N): blocks + inline swaps, route before L, page code template-safe (no backslash, backtick, dollar-brace, em dash), dashboard inline scripts parse, nav item after Sold Listings in Business, panel present, D1 only (no KV in the server block)', async () => {
    for (const n of ['server', 'admin-js', 'today-start', 'today-merge', 'act', 'activate', 'routes', 'nav', 'panel', 'css']) assert(block(n), 'block missing: ' + n);
    for (const n of ['sheet-sig', 'sheet-money', 'sheet-focus', 'card', 'nav-group']) assert(src.indexOf('/* ADMIN-REDESIGN-N:BEGIN ' + n + ' */') !== -1, 'inline swap missing: ' + n);
    assert(src.indexOf('ADMIN-REDESIGN-N:END routes') < src.indexOf('ADMIN-REDESIGN-L:BEGIN routes'), 'N route before L route');
    for (const t of [T.GC_ADMIN_JS, block('css'), block('nav'), block('panel'), block('act'), block('activate')]) assert(t.indexOf('\\') === -1 && t.indexOf('`') === -1 && t.indexOf('${') === -1 && t.indexOf('—') === -1, 'template-literal / em dash rule broken');
    const srv = block('server').split('const GC_ADMIN_JS')[0];
    assert(srv.indexOf('BLOG_KV') === -1 && srv.indexOf('.put(') === -1, 'no KV in phase N server code');
    const html = T.renderAdminDashboardPage(T.FALLBACK_CHROME, { name: 'Narges' });
    assert(inlineScriptsParse(html, 'admin dashboard (N)') >= 2);
    assert(html.indexOf('data-panel="goals">Goals &amp; GCI</button>') !== -1 && html.indexOf('<div id="gc-root"></div>') !== -1);
    assert(html.indexOf("['s.head.business', ['transactions', 'soldListings', 'goals']]") !== -1, 'Business group: Goals after Sold Listings');
    assert.equal(T.GCI_PACE_BAND_PTS, 5); assert.equal(T.GCI_QUIET_DAYS, 14);
  });

  if (!DatabaseSync) { console.log('  SKIP  Goals (N) D1 checks: node:sqlite not available in this Node'); return; }
  sqlite = new DatabaseSync(':memory:');
  sqlite.exec("CREATE TABLE oih_closings (id INTEGER PRIMARY KEY AUTOINCREMENT, client_name TEXT NOT NULL, address TEXT, close_date TEXT NOT NULL, status TEXT NOT NULL, inquiry_id INTEGER, outcome TEXT, removed_at INTEGER, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, created_by TEXT, updated_by TEXT)");
  sqlite.exec("CREATE TABLE inquiries (id INTEGER PRIMARY KEY, category TEXT, name TEXT, email TEXT, phone TEXT, status TEXT, created_at INTEGER, message TEXT, details_json TEXT, folder TEXT, fub_synced INTEGER)");

  await check('Goals (N): /api/admin/gci is admin-only: GET, GET ?year=, POST answer 401 before any D1 read', async () => {
    d1Calls = 0;
    for (const r of [new Request('https://ottawaidealhomes.ca/api/admin/gci'), new Request('https://ottawaidealhomes.ca/api/admin/gci?year=2025'),
      new Request('https://ottawaidealhomes.ca/api/admin/gci', { method: 'POST', body: JSON.stringify({ action: 'goal', year: 2026, amount: 180000 }) })]) assert.equal((await T.handleAdminGci(r, env)).status, 401);
    assert.equal(d1Calls, 0, 'D1 touched before the admin check');
  });

  // Fixture (2026 unless noted). id order matters only for readability.
  await gci(null); // adds L's columns
  const ins = sqlite.prepare("INSERT INTO oih_closings (client_name, address, close_date, status, outcome, side, conditions_json, firm_date, sale_price, commission_pct, commission_amount, removed_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1)");
  const add = (c, d, out, cond, price, pct, amt, removed) => Number(ins.run(c, '1 Sample St', d, cond ? 'conditional' : 'firm', out, 'buyer', cond ? '[{"id":"c_aaaa0001","type":"financing","label":null,"due":"2026-12-08","state":"open","state_at":null}]' : '[]', cond ? null : d, price, pct, amt, removed || null).lastInsertRowid);
  add('Client 1', '2026-03-20', 'closed', false, 500000, 3, 10000);      // amount wins over pct x price: 10,000 (not 15,000)
  add('Client 2', '2026-05-10', 'closed', false, 400000, 2.5, null);     // pct x price: 10,000
  add('Client 3', '2026-06-27', 'closed', false, 610000, null, null);    // missing: commission
  add('Client 4', '2026-06-30', 'closed', false, null, 2, null);         // missing: price
  add('Client 5', '2026-07-30', 'fell_through', false, 600000, null, 15000); // excluded
  add('Client 6', '2026-12-12', null, false, 448000, null, 11200);       // expected (firm)
  add('Client 7', '2026-12-19', null, false, null, null, null);          // expected, missing commission
  add('Client 8', '2026-12-30', null, true, 425000, null, 8500);         // possible (conditional), never added
  add('Client 9', '2027-01-15', 'closed', false, 500000, null, 12000);   // closed early, closing date next year: 2027 only
  add('Client 10', '2026-04-01', 'closed', false, 300000, null, 9000, 5); // removed: excluded
  add('Client 11', '2025-11-14', 'closed', false, 700000, 2.5, null);    // 2025: 17,500

  await check('Goals (N): GCI sums: typed amount wins over percent x price; percent x price; missing commission counted both ways ("commission", "price"); fell-through, removed and conditional excluded; early-closed next-year deal counts in its closing year only; projection = closed + firm; Possible separate', async () => {
    const { j } = await gci(null);
    assert.equal(j.closed.total, 20000); assert.equal(j.closed.count, 4); assert.equal(j.closed.missing, 2);
    const by = {}; j.deals.closed.forEach((r) => { by[r.client] = r; });
    assert.equal(by['Client 1'].gci, 10000); assert.equal(by['Client 2'].gci, 10000);
    assert.equal(by['Client 3'].missing, 'commission'); assert.equal(by['Client 4'].missing, 'price'); assert.equal(by['Client 3'].gci, null);
    assert(!by['Client 5'] && !by['Client 9'] && !by['Client 10'], 'excluded rows');
    assert.deepEqual([j.expected.total, j.expected.count, j.expected.missing], [11200, 2, 1]);
    assert.deepEqual([j.possible.total, j.possible.count], [8500, 1]);
    assert.equal(j.projected, 31200, 'projection = closed + firm, conditional not added');
    assert.deepEqual(j.deals.closed.map((r) => r.client), ['Client 4', 'Client 3', 'Client 2', 'Client 1'], 'closed list newest first');
    assert.equal(j.months[2].closed, 10000); assert.equal(j.months[5].closedCount, 2); assert.equal(j.months[5].closed, 0); assert.equal(j.months[11].expected, 11200); assert.equal(j.months[11].expectedCount, 2);
    const n27 = (await gci(null, NOW, '?year=2027')).j; assert.equal(n27.closed.total, 12000); assert.equal(n27.next, true);
    // one rule: the Today tile (L) and the Today GCI card (N) count the same closed deals
    const rows = sqlite.prepare('SELECT * FROM oih_closings WHERE removed_at IS NULL').all().map((o) => Object.assign({}, o));
    assert.equal(T.txBuildToday(rows, '2026-12-02', 2026).panel.closedYear, j.closed.count, 'L tile = N closed count');
    const t = await T.gciLoad(env, { z: T.todayZone(NOW) });
    assert.deepEqual([t.closed, t.closedCount, t.missingClosed, t.prevYear], [20000, 4, 2, null]);
    assert.equal(j.totalDeals, 10);
  });

  await check('Goals (N): goal save / edit / remove in D1 app_state oih_gci_goal:{YYYY} (never KV), Today cache cleared on every write; strict parsing (year and amount); past year editable; next year only from Dec 1 Ottawa (Nov 30 23:30 Ottawa refused, Dec 1 00:30 allowed)', async () => {
    kvWrites = 0;
    sqlite.exec("CREATE TABLE IF NOT EXISTS app_state (key TEXT PRIMARY KEY, value TEXT, expires_at INTEGER, updated_at INTEGER NOT NULL)");
    const cache = () => { sqlite.prepare("INSERT OR REPLACE INTO app_state (key, value, updated_at) VALUES (?, '{}', 1)").run(T.TODAY_CACHE_KEY); };
    const cached = () => !!sqlite.prepare('SELECT 1 FROM app_state WHERE key = ?').get(T.TODAY_CACHE_KEY);
    cache(); let r = await gci({ action: 'goal', year: 2026, amount: 180000 });
    assert(r.j.ok && r.j.goal === 180000); assert(!cached(), 'Today cache cleared (save)');
    assert.equal(JSON.parse(sqlite.prepare("SELECT value FROM app_state WHERE key = 'oih_gci_goal:2026'").get().value).amount, 180000);
    cache(); r = await gci({ action: 'goal', year: '2026', amount: '200000' }); assert.equal(r.j.goal, 200000); assert(!cached(), 'cache cleared (edit)');
    assert.equal((await gci(null)).j.goal, 200000);
    cache(); r = await gci({ action: 'goal', year: 2026, amount: null }); assert(r.j.ok && r.j.goal === null); assert(!cached(), 'cache cleared (remove)');
    assert.equal((await gci(null)).j.goal, null);
    for (const bad of [999, 10000000, 1.5, '18e4', '180,000', ' 180000', '-5', true, {}, '']) assert.equal((await gci({ action: 'goal', year: 2026, amount: bad })).status, 400, 'amount ' + JSON.stringify(bad));
    assert.equal((await gci({ action: 'goal', year: 2026 })).status, 400, 'missing amount');
    for (const y of [2019, '2026x', 2026.5, '26', 2028]) assert.equal((await gci({ action: 'goal', year: y, amount: 150000 })).status, 400, 'year ' + y);
    assert.equal((await gci({ action: 'nope', year: 2026, amount: 1000 })).status, 400);
    assert((await gci({ action: 'goal', year: 2021, amount: 120000 })).j.ok, 'past year editable');
    const nov30 = at('2026-12-01T04:30:00Z'), dec1 = at('2026-12-01T05:30:00Z'); // 23:30 Nov 30 / 00:30 Dec 1, Ottawa (EST)
    assert.equal((await gci({ action: 'goal', year: 2027, amount: 190000 }, nov30)).status, 400, 'next year before Dec 1');
    assert.equal((await gci(null, nov30, '?year=2027')).status, 400); assert.equal((await gci(null, nov30)).j.years.indexOf(2027), -1);
    assert((await gci({ action: 'goal', year: 2027, amount: 190000 }, dec1)).j.ok, 'next year from Dec 1');
    const yrs = (await gci(null, dec1)).j.years; assert.deepEqual(yrs, [2021, 2025, 2026, 2027], 'years = goals + closed years + this year + next year from Dec 1');
    assert.equal((await gci(null, NOW, '?year=abcd')).status, 400);
    assert.equal(kvWrites, 0, 'no KV writes');
    await gci({ action: 'goal', year: 2027, amount: null });
  });

  await check('Goals (N): pace = pct minus share of the year in points, band +-5 (exactly +5 ahead, exactly -5 behind, 4.99 on); weeks qualifier round(gap/100*52); no pace word with no goal, 0 closed deals, past or next year, or Jan 1-14 (Jan 15 has one)', async () => {
    const z = Z('2026-07-02T16:00:00Z'), P = (o) => T.gciPace(Object.assign({ goal: 100000, count: 3, year: 2026, z }, o));
    assert.equal(P({ pct: 55, share: 0.5 }).word, 'ahead'); assert.equal(P({ pct: 45, share: 0.5 }).word, 'behind');
    assert.equal(P({ pct: 54, share: 0.4901 }).word, 'on', '4.99 points'); assert.equal(P({ pct: 46, share: 0.5099 }).word, 'on');
    assert.equal(P({ pct: 55, share: 0.5 }).weeks, 3, 'round(5/100*52)=3');
    assert.equal(P({ pct: 82, share: 336 / 365 }).weeks, 5, 'spec example 82% at Dec 2 = 10 points behind = about 5 weeks');
    assert.equal(P({ pct: 50, share: 0.5 }).weeks, 0);
    assert.equal(P({ goal: null, pct: null, share: 0.5 }), null); assert.equal(P({ count: 0, pct: 0, share: 0.5 }), null);
    assert.equal(P({ year: 2025, pct: 50, share: 1 }), null); assert.equal(P({ year: 2027, pct: 0, share: 0 }), null);
    const q14 = T.gciPace({ goal: 100000, count: 1, year: 2027, z: Z('2027-01-15T04:30:00Z'), pct: 30, share: 0.04 }); // Jan 14 23:30 Ottawa
    assert(q14 && q14.quiet && q14.word === null, 'Jan 14 quiet');
    const q15 = T.gciPace({ goal: 100000, count: 1, year: 2027, z: Z('2027-01-15T05:30:00Z'), pct: 30, share: 0.04 }); // Jan 15 00:30
    assert.equal(q15.word, 'ahead', 'Jan 15 has a word');
  });

  await check('Goals (N): Ottawa calendar: year share by Ottawa day across UTC midnight and both DST changes; Dec 31 23:59 Ottawa = 2026 at 365/365; Jan 1 00:01 Ottawa = 2027 at 1/365', async () => {
    const s = (iso, y) => T.gciShare(Z(iso), y);
    assert.equal(Z('2027-01-01T04:59:00Z').y, 2026); assert.equal(s('2027-01-01T04:59:00Z', 2026), 1);
    assert.equal(Z('2027-01-01T05:01:00Z').y, 2027); assert.equal(s('2027-01-01T05:01:00Z', 2027), 1 / 365);
    assert.equal(s('2026-12-02T17:00:00Z', 2026), 336 / 365, 'spec: Dec 2 = 336/365');
    assert.equal(s('2026-03-08T04:59:00Z', 2026), 66 / 365, 'Mar 7 23:59 EST'); assert.equal(s('2026-03-08T07:30:00Z', 2026), 67 / 365, 'Mar 8 after the spring change');
    assert.equal(s('2026-11-01T03:59:00Z', 2026), 304 / 365, 'Oct 31 23:59 EDT'); assert.equal(s('2026-11-01T04:30:00Z', 2026), 305 / 365, 'Nov 1 00:30 EDT');
    assert.equal(T.gciShare(Z('2026-07-01T12:00:00Z'), 2025), 1); assert.equal(T.gciShare(Z('2026-07-01T12:00:00Z'), 2027), 0);
  });

  await check('Goals (N): January rollover: Today in January carries last year (goal, pct, closed); February does not; a late-entered Dec deal counts in the old year', async () => {
    sqlite.prepare("INSERT OR REPLACE INTO app_state (key, value, updated_at) VALUES ('oih_gci_goal:2026', ?, 1)").run(JSON.stringify({ amount: 40000, updatedAt: 1 }));
    add('Client 12', '2026-12-28', 'closed', false, 400000, null, 10000); // entered late, closes in December
    const jan = await T.gciLoad(env, { z: Z('2027-01-10T17:00:00Z') });
    assert.equal(jan.year, 2027); assert.equal(jan.closed, 12000, '2027: the early-closed deal only');
    assert.deepEqual([jan.prevYear.year, jan.prevYear.closed, jan.prevYear.goal, jan.prevYear.pct], [2026, 30000, 40000, 75]);
    assert.equal((await T.gciLoad(env, { z: Z('2027-02-01T17:00:00Z') })).prevYear, null, 'February: no rollover line');
    assert.equal(jan.pace, null, 'no goal for 2027 = no pace');
  });

  // Card fixtures (spec 3.3 A-E) for the page script
  const card = (g) => pctx.gcCardHtml({ gci: Object.assign({ ok: true, year: 2026, goal: 180000, closed: 148250, closedCount: 8, missingClosed: 1, pct: 82, reached: false, yearShare: 336 / 365, pace: { word: 'behind', weeks: 5, quiet: false }, prevYear: null }, g) });
  const noMoney = (h, label) => { assert.equal((h.match(/[$]/g) || []).length, 0, label + ': a $ node while hidden'); };

  await check('Goals (N): Today card states A-E, shown and hidden: A $ + "% of $goal goal" + pace + weeks; B "82% of your goal" + deal count + pace, 0 dollar nodes; C/B-prime no goal; D goal with 0 closed; E January line + "Set your {year} goal"; storage blocked = hidden; no card when gci missing or failed', async () => {
    hide(false);
    let h = card({});
    for (const s of ['$148,250', '82% of $180,000 goal', 'Behind pace', 'about 5 weeks behind', '1 deal without commission', 'data-td-act="gc-page"', 'role="img"', 'class="gc-tick"']) assert(h.indexOf(s) !== -1, 'A missing: ' + s);
    assert(card({ pace: { word: 'ahead', weeks: 3 } }).indexOf('Ahead of pace · about 3 weeks ahead') !== -1 || card({ pace: { word: 'ahead', weeks: 3 } }).indexOf('about 3 weeks ahead') !== -1);
    assert(card({ pace: { word: 'on', weeks: 0 } }).indexOf('On pace') !== -1 && card({ pace: { word: 'on', weeks: 0 } }).indexOf('weeks') === -1);
    assert(card({ reached: true, pct: 104, closed: 187000 }).indexOf('Goal reached · 104% of $180,000') !== -1);
    hide(true);
    h = card({}); noMoney(h, 'B');
    for (const s of ['82%', 'of your goal', '8 deals closed', 'Behind pace', '1 deal without commission', '82% of your goal closed. Behind pace · about 5 weeks behind.']) assert(h.indexOf(s) !== -1, 'B missing: ' + s);
    for (const mode of ['throw', 'absent']) { store = {}; storeMode = mode; pctx.txState.hideMem = null; noMoney(card({}), 'storage ' + mode); }
    hide(false);
    h = card({ goal: null, pct: null, pace: null });
    assert(h.indexOf('$148,250') !== -1 && h.indexOf('8 deals closed · no goal set') !== -1 && h.indexOf('data-td-act="gc-goal">Set a goal<') !== -1 && h.indexOf('gc-bar') === -1, 'C');
    hide(true); h = card({ goal: null, pct: null, pace: null }); noMoney(h, 'B-prime'); assert(h.indexOf('8 deals closed') !== -1 && h.indexOf('Set a goal') !== -1);
    hide(false);
    h = card({ closed: 0, closedCount: 0, missingClosed: 0, pct: 0, pace: null });
    assert(h.indexOf('$0') !== -1 && h.indexOf('Nothing closed in 2026 yet.') !== -1 && h.indexOf('data-td-act="tx-page">Add a closed deal in Transactions<') !== -1 && h.indexOf('pace') === -1, 'D');
    hide(true); noMoney(card({ closed: 0, closedCount: 0, pct: 0, pace: null }), 'D hidden');
    hide(false);
    const E = { year: 2027, goal: null, pct: null, closed: 0, closedCount: 0, missingClosed: 0, pace: null, prevYear: { year: 2026, closed: 169250, closedCount: 9, goal: 180000, pct: 94 } };
    h = card(E); assert(h.indexOf('2026 ended at 94% of goal') !== -1 && h.indexOf('Set your 2027 goal') !== -1 && h.indexOf('$0') !== -1, 'E');
    h = card(Object.assign({}, E, { prevYear: { year: 2026, closed: 169250, closedCount: 9, goal: null, pct: null } })); assert(h.indexOf('2026 ended at $169,250') !== -1, 'E no goal last year');
    hide(true);
    h = card(Object.assign({}, E, { prevYear: { year: 2026, closed: 169250, closedCount: 9, goal: null, pct: null } })); noMoney(h, 'E hidden'); assert(h.indexOf('2026 is closed. New year, new count.') !== -1 && h.indexOf('0 deals closed') !== -1);
    assert.equal(pctx.gcCardHtml({}), ''); assert.equal(pctx.gcCardHtml({ gci: { ok: false } }), '');
    // placed first under the header, before the KPI tiles
    const page = pctx.tdPageHtml({ ok: true, gci: card.gci, inquiries: { ok: true, cards: { newCount: {}, notReplied: {}, waiting: {} }, stages: {} }, needs: { ok: true, rows: [] }, admin: { firstName: 'Narges' } }, { now: Date.now() });
    assert(page.indexOf('class="gc-card"') === -1, 'no gci = no card');
    const page2 = pctx.tdPageHtml({ ok: true, gci: { ok: true, year: 2026, goal: null, closed: 0, closedCount: 0, missingClosed: 0 }, inquiries: { ok: true, cards: { newCount: {}, notReplied: {}, waiting: {} }, stages: {} }, needs: { ok: true, rows: [] }, admin: { firstName: 'Narges' } }, { now: Date.now() });
    assert(page2.indexOf('class="gc-card"') !== -1 && page2.indexOf('class="gc-card"') < page2.indexOf('td-kpis') && page2.indexOf('td-head') < page2.indexOf('class="gc-card"'), 'card between header and KPI tiles');
  });

  await check('Goals (N): page from the real GET: hero, missing note (1 = "Add commission · client" deep link, 2+ = "Show them"), month bars, lists with missing rows + 44 px fix buttons; Hide amounts = 0 dollar nodes anywhere (hero %, months as deal counts scaled by count, no totals or line 3) ; past year "is over" line, no Expected/Possible, no tick; empty table state', async () => {
    sqlite.prepare("INSERT OR REPLACE INTO app_state (key, value, updated_at) VALUES ('oih_gci_goal:2026', ?, 1)").run(JSON.stringify({ amount: 180000, updatedAt: 1 }));
    const data = (await gci(null)).j;
    pctx.txState.today = '2026-12-02';
    hide(false);
    let h = pctx.gcPageHtml({ data, phone: true });
    for (const s of ['$30,000', '17% of $180,000 goal', 'Behind pace', 'behind where 92% of the year puts you', 'Projected by year end', '$41,200', '+$8,500', '2 deals have no commission yet', 'data-gc-show="1"', 'By month', 'No commission · closed Jun 27', 'No sale price · closed Jun 30',
      'data-gc-fix=', 'Add commission', 'Add price', 'aria-label="Add commission for Client 3"', 'Still conditional. Not counted in any number above.', '1 firm deal has no commission yet and isn’t included.', '5 deals · $30,000', 'class="gc-tick"', 'Financing due in 6 days'])
      assert(h.indexOf(s) !== -1, 'page missing: ' + s);
    assert(h.indexOf('gc-ml" aria-hidden="true">Mar</span>') !== -1 && /Mar<[/]span>[^]*?gc-mv" aria-hidden="true">[$]10,000/.test(h), 'March $10,000');
    hide(true);
    h = pctx.gcPageHtml({ data, phone: true });
    noMoney(h, 'page');
    for (const s of ['17%', 'Deals closed by month', '2 deals<', '5 deals', 'with 2 firm deals', '1 conditional deal', 'June: 2 deals closed', 'December: 1 deal closed. 2 firm deals expected']) assert(h.indexOf(s) !== -1, 'hidden page missing: ' + s);
    // scale by count while hidden: December (1 closed + 2 firm) is the longest; June (2 closed) two thirds, March (1) one third
    assert(/gc-mc" style="width:33.3%"><[/]span><span class="gc-me" style="width:66.7%"/.test(h) && /gc-mc" style="width:66.7%"><[/]span><[/]span>/.test(h), 'bars scale by count');
    // one missing = the deal's own button
    const one = JSON.parse(JSON.stringify(data)); one.deals.closed = one.deals.closed.filter((r) => r.client !== 'Client 4'); one.closed.missing = 1;
    assert(pctx.gcNoteHtml(one).indexOf('Add commission · Client 3') !== -1);
    hide(false);
    const past = (await gci(null, NOW, '?year=2025')).j;
    h = pctx.gcPageHtml({ data: past, phone: true });
    assert(h.indexOf('2025 is over. These are its final numbers.') !== -1 && h.indexOf('Closed in 2025') !== -1 && h.indexOf('Projected by year end') === -1 && h.indexOf('gc-l-possible') === -1 && h.indexOf('gc-tick') === -1 && h.indexOf('class="gc-le"') === -1, 'past year');
    const desk = pctx.gcPageHtml({ data: Object.assign({}, data, { deals: Object.assign({}, data.deals, { closed: data.deals.closed.concat(data.deals.closed, data.deals.closed) }) }), phone: false });
    assert(desk.indexOf('Show 9 more') !== -1 && (desk.split('gc-l-expected')[0].match(/class="gc-li/g) || []).length === 6, 'desktop caps Closed at 6');
    h = pctx.gcPageHtml({ data: Object.assign({}, data, { totalDeals: 0 }), phone: true });
    assert(h.indexOf('No deals recorded yet.') !== -1 && h.indexOf('data-gc-tx="1"') !== -1 && h.indexOf('By month') === -1, 'empty state');
    assert(pctx.gcPageHtml({ data: null, failed: true }).indexOf('data-gc-retry') !== -1 && pctx.gcPageHtml({ data: null }).indexOf('Loading your numbers…') !== -1);
  });

  await check('Goals (N): goal sheet: strict parsing (empty, letters, cents, zero, negative, below 1,000, above 9,999,999); soft cap above 2,000,000 asks "Did you add an extra zero?" and "Yes, save it" saves; the goal shows in the field while amounts are hidden; double tap on Save = one POST', async () => {
    const P = pctx.gcParse;
    assert.equal(P('').err, 'gc.val.empty'); assert.equal(P('abc').err, 'gc.val.not_number'); assert.equal(P('180000.50').err, 'gc.val.cents'); assert.equal(P('0').err, 'gc.val.zero'); assert.equal(P('-5').err, 'gc.val.zero');
    assert.equal(P('999').err, 'gc.val.too_small'); assert.equal(P('10,000,000').err, 'gc.val.too_big'); assert.equal(P('$180,000').n, 180000); assert.equal(P('180000.00').n, 180000); assert.equal(P('18e4').err, 'gc.val.not_number');
    hide(true); posts = 0;
    pctx.gcOpenGoal(2026, 180000, 30000, 17500);
    let sh = els['gc-sheet'].innerHTML;
    assert(sh.indexOf('value="180,000"') !== -1 && sh.indexOf('Edit your 2026 goal') !== -1, 'goal visible in the field while hidden');
    assert(sh.indexOf('About $15,000 a month.') !== -1 && sh.indexOf('You’ve closed') === -1 && sh.indexOf('Use last year') === -1, 'hidden: no closed-so-far, no last-year amount');
    pctx.document.getElementById('gc-goal').value = '2,500,000'; pctx.gcSave(false);
    sh = els['gc-sheet'].innerHTML;
    assert(sh.indexOf('That’s more than $2,000,000. Did you add an extra zero?') !== -1 && sh.indexOf('data-gc-cap="yes">Yes, save it<') !== -1, 'soft cap');
    assert.equal(posts, 0, 'nothing sent before the confirm');
    pctx.gcSave(true); pctx.gcSave(true); pctx.gcSend(2500000, 'gc.toast.saved');
    assert.equal(posts, 1, 'double tap = one POST');
    await new Promise((r) => setTimeout(r, 10));
    hide(false); pctx.gcState.busy = false; pctx.gcState.sheet = null;
    pctx.gcOpenGoal(2026, null, 30000, 17500);
    sh = els['gc-sheet'].innerHTML; assert(sh.indexOf('Set your 2026 goal') !== -1 && sh.indexOf('Use last year’s GCI: $17,500') !== -1);
    pctx.document.getElementById('gc-goal').value = '120000'; pctx.gcState.sheet.value = '120000'; assert(pctx.gcHelp(pctx.gcState.sheet).indexOf('About $10,000 a month. You’ve closed $30,000 so far in 2026.') !== -1);
    pctx.gcCloseSheet();
  });

  await check('Goals (N): the one L change: txOpenSheet(row, null, {focus:"money"}) opens Price & commission even while amounts are hidden, focuses the commission input (sale price when missing = price), fog highlight; a plain open stays collapsed and at the top', async () => {
    const data = (await gci(null)).j, r3 = data.deals.closed.filter((r) => r.client === 'Client 3')[0], r4 = data.deals.closed.filter((r) => r.client === 'Client 4')[0];
    hide(true);
    pctx.txOpenSheet(r3);
    assert.equal(pctx.txState.sheet.money, false); assert(els['tx-sheet'].innerHTML.indexOf('id="tx-money"') === -1, 'plain open: collapsed while hidden');
    pctx.txCloseSheet(); delete els['tx-money']; delete els['tx-comm']; delete els['tx-price'];
    pctx.txOpenSheet(r3, null, { focus: 'money', missing: r3.missing });
    assert.equal(pctx.txState.sheet.money, true); assert(els['tx-sheet'].innerHTML.indexOf('id="tx-money"') !== -1, 'money section rendered while hidden');
    assert.equal(pctx.document.activeElement && pctx.document.activeElement.id, 'tx-comm'); assert(els['tx-money'].scrolled && els['tx-money'].classList.contains('gc-hl'), 'scrolled + highlighted');
    pctx.txCloseSheet(); delete els['tx-money']; delete els['tx-comm']; delete els['tx-price'];
    pctx.txOpenSheet(r4, null, { focus: 'money', missing: r4.missing });
    assert.equal(pctx.document.activeElement && pctx.document.activeElement.id, 'tx-price', 'missing price focuses the price');
    pctx.txCloseSheet();
    const js = T.TX_ADMIN_JS, i = js.indexOf('function txOpenSheet'); const body = js.slice(i, js.indexOf('function txCloseSheet'));
    assert(/if [(]!condId[)] [{] el[.]scrollTop = 0;/.test(body), 'L: scroll reset on open unchanged');
  });

  await check('Goals (N) QA fixes 2026-12-02: (1) goal-sheet confirms 44 px; (2) past / next year: no "this year" wording, no "with 0 firm deals", no zero Possible tile; (3) Today offers "Use last year’s GCI"; (4) pace from the unrounded percent; (5) one GET after a goal save', async () => {
    // (1)
    assert(block('css').indexOf('.gc-sheet-in .cl-confirm .td-pill { min-height:44px; }') !== -1, 'confirm pills 44 px');
    // (2) next year 2027 from Dec 1: one early-closed deal, no firm, no conditional
    hide(false); pctx.txState.today = '2026-12-02';
    const nx = (await gci(null, NOW, '?year=2027')).j;
    let h = pctx.gcPageHtml({ data: nx, phone: true });
    assert(h.indexOf('this year') === -1 && h.indexOf('later this year') === -1, 'next year: no "this year" wording');
    assert(h.indexOf('Your gross commission in 2027') !== -1 && h.indexOf('No firm deals closing in 2027 yet') !== -1, 'year-aware intro + projection');
    assert(h.indexOf('with 0 firm deals') === -1 && h.indexOf('0 conditional deals') === -1 && h.indexOf('+$0') === -1 && h.indexOf('gc-stats1') !== -1, 'zero lines and zero Possible tile hidden');
    const past = (await gci(null, NOW, '?year=2025')).j;
    h = pctx.gcPageHtml({ data: past, phone: true }); assert(h.indexOf('this year') === -1 && h.indexOf('Your gross commission in 2025') !== -1, 'past year intro');
    hide(true); h = pctx.gcPageHtml({ data: nx, phone: true }); assert(h.indexOf('this year') === -1 && h.indexOf('0 conditional deal') === -1, 'next year hidden');
    const cur = (await gci(null)).j; hide(false); h = pctx.gcPageHtml({ data: cur, phone: true });
    assert(h.indexOf('Your gross commission this year') !== -1 && h.indexOf('with 2 firm deals') !== -1 && h.indexOf('1 conditional deal') !== -1, 'current year unchanged');
    // (3) Today payload carries last year's GCI; the card's Set a goal passes it to the sheet
    const t = await T.gciLoad(env, { z: T.todayZone(NOW) }); assert.equal(t.lastYearClosed, 17500, 'lastYearClosed on Today');
    pctx.gcState.sheet = null; pctx.gcState.busy = false; pctx.tdState.data = { gci: t };
    pctx.gcAct('gc-goal'); assert(els['gc-sheet'].innerHTML.indexOf('Use last year’s GCI: $17,500') !== -1, 'Today sheet offers last year'); pctx.gcCloseSheet();
    // (4) 75,400 of 100,000 at 80% of the year: exact -4.6 = On pace (rounded 75 would read Behind)
    const z = Z('2026-10-19T16:00:00Z'), share = T.gciShare(z, 2026);
    const rows = [{ id: 1, closeDate: '2026-03-01', outcome: 'closed', stage: 'closed', commissionAmount: Math.round(100000 * (share - 0.046)) }];
    const b = T.gciBuild(rows, 2026, z, { amount: 100000 });
    assert.equal(b.pace.word, 'on', 'exact percent decides the band'); assert.equal(b.pct, Math.round(b.closed.total / 1000), 'display stays rounded');
    assert.equal(T.gciPace({ goal: 100000, count: 1, year: 2026, z, pct: b.pct, share }).word, 'behind', 'the rounded percent would have crossed the band');
    // (5) one GET after saving a goal while the page is loaded
    els['gc-root'] = mkEl('gc-root'); pctx.gcState.data = cur; pctx.gcState.year = 2026; pctx.gcState.busy = false; pctx.gcState.sheet = null;
    getBody = cur; pctx.gcOpenGoal(2026, 180000, 30000, 0); fetched = [];
    pctx.document.getElementById('gc-goal').value = '190000'; pctx.gcSave(false);
    for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 5));
    assert.deepEqual(fetched, ['POST', 'GET'], 'one POST then one GET: ' + fetched.join(','));
    delete els['gc-root']; getBody = null; pctx.gcState.data = null; pctx.gcState.sheet = null;
  });

  await check('Goals (N): Today answer carries gci (its own source; failure = { ok:false } and no card); remove order: L --remove refuses (exit 3) while N is applied; N --remove restores the exact bytes; N re-apply = no change', async () => {
    const r = await T.handleAdminToday(req('/api/admin/today?fresh=1'), env, {}, { now: NOW });
    const j = await r.json(); assert(j.gci && j.gci.ok && j.gci.closed === 30000 && j.gci.goal === 180000, 'Today gci');
    const env2 = { BLOG_KV: kv, OIH_DB: null };
    assert.equal((await T.gciLoad(env2, { z: T.todayZone(NOW) })).ok, false);
    const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'oih-n-order-')), f = path.join(dir, 'w.js');
    const run = (script, flag) => { try { cp.execFileSync('python3', [path.join(__dirname, script), f].concat(flag ? [flag] : []), { stdio: 'pipe' }); return 0; } catch (e) { return e.status; } };
    try {
      fs.writeFileSync(f, src); assert.equal(run('patch_admin_redesign_l_transactions.py', '--remove'), 3, 'L --remove under N');
      assert.equal(fs.readFileSync(f, 'utf8'), src);
      assert.equal(run('patch_admin_redesign_n_goals.py'), 0); assert.equal(fs.readFileSync(f, 'utf8'), src, 'N re-apply changed the file');
      assert.equal(run('patch_admin_redesign_n_goals.py', '--remove'), 0);
      const out = fs.readFileSync(f, 'utf8'); assert(out.indexOf('ADMIN-REDESIGN-N:') === -1, 'N markers left');
      assert.equal(run('patch_admin_redesign_l_transactions.py', '--check'), 0, 'L intact after N removal');
      assert.equal(run('patch_admin_redesign_n_goals.py'), 0); assert.equal(fs.readFileSync(f, 'utf8'), src, 'remove + apply round trip');
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });
};
