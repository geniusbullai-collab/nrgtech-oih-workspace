// OIH admin redesign round 2, phase L (2026-12-02): checks for _checks/patch_admin_redesign_l_transactions.py
// (Transactions & Conditions). Runs only when L is applied; otherwise one SKIP line. Offline: D1 is a real in-memory
// SQLite (node:sqlite) behind a D1-shaped wrapper, KV and the DOM are mocked; nothing is fetched, written or sent.
// Own vm context. Fixture names are OIH test names (Client N, @nrgtech.ca). Covers the UX spec 12 QA list.
'use strict';
module.exports = async function adminTransactionsSmoke({ check, vm, assert, src, inlineScriptsParse }) {
  if (src.indexOf('// ADMIN-REDESIGN-L:BEGIN server') === -1) {
    console.log('  SKIP  Transactions & Conditions (phase L): not applied to this worker.js (see _checks/patch_admin_redesign_l_transactions.py)');
    return;
  }
  let DatabaseSync = null;
  try { ({ DatabaseSync } = require('node:sqlite')); } catch (e) { DatabaseSync = null; }
  const NAMES = ['handleAdminTransactions', 'handleAdminToday', 'txBuildToday', 'txRow', 'todayRankNeeds', 'TODAY_CACHE_KEY', 'TODAY_ADMIN_JS', 'BX_ADMIN_JS', 'CL_ADMIN_JS', 'G_ADMIN_JS', 'TX_ADMIN_JS',
    'renderAdminDashboardPage', 'FALLBACK_CHROME', 'TX_SELLER_TRACKS_CONDITIONS', 'TX_CONDITION_DATE_ONLY'];
  const ctx = { console: { log() {}, error() {}, warn() {} }, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, crypto: require('crypto').webcrypto, Intl,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: {} } };
  ctx.globalThis = ctx; vm.createContext(ctx);
  new vm.Script(src.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__T = {' + NAMES.map((n) => `${n}: typeof ${n} === "undefined" ? undefined : ${n}`).join(',') + '};\n', { filename: 'worker.js' }).runInContext(ctx);
  const T = ctx.__T;
  const block = (name) => { const b = src.indexOf('ADMIN-REDESIGN-L:BEGIN ' + name); const e = src.indexOf('ADMIN-REDESIGN-L:END ' + name); return b === -1 || e === -1 ? '' : src.slice(b, e); };

  // --- D1: real SQLite, D1-shaped (prepare/bind/run/all/first), with a read counter for the 401-before-D1 check ---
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
  const post = async (body) => { const r = await T.handleAdminTransactions(req('/api/admin/closings', body), env); return { status: r.status, j: await r.json() }; };
  const get = async (q) => (await T.handleAdminTransactions(req('/api/admin/closings' + (q || '')), env)).json();
  // Ottawa calendar day helpers (the server uses Date.now(); fixtures are relative to "today").
  const ymd = (off) => { const p = {}; new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(Date.now() + off * 86400000)).forEach((x) => { p[x.type] = x.value; }); return p.year + '-' + p.month + '-' + p.day; };
  const TODAY = ymd(0);
  const row = (id) => sqlite.prepare('SELECT * FROM oih_closings WHERE id = ?').get(id);

  // --- page-script context: Today (B) + buyers (C) + closings (D) + counters (G) + transactions (L) ---
  let store = {}, storeMode = 'ok';
  const mkPctx = () => {
    const p = { console: { log() {}, error() {} }, setTimeout() { return 0; }, clearTimeout() {}, MutationObserver: function () { return { observe() {} }; },
      window: { matchMedia: () => ({ matches: false }), get localStorage() { if (storeMode === 'absent') throw new Error('SecurityError'); return { getItem(k) { if (storeMode === 'throw') throw new Error('blocked'); return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; }, setItem(k, v) { if (storeMode !== 'ok') throw new Error('blocked'); store[k] = String(v); } }; } },
      document: { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, visibilityState: 'visible', activeElement: null, body: { contains: () => false } } };
    p.globalThis = p; vm.createContext(p);
    new vm.Script([T.TODAY_ADMIN_JS, T.BX_ADMIN_JS || '', T.CL_ADMIN_JS, T.G_ADMIN_JS || '', T.TX_ADMIN_JS].join('\n'), { filename: 'today+tx.js' }).runInContext(p);
    return p;
  };
  const pctx = mkPctx();

  await check('Transactions (L): blocks + inline swaps, route to the new handler, page code template-safe (no backslash, backtick, dollar-brace, em dash), dashboard inline scripts parse, nav item first under Business, panel present', async () => {
    for (const n of ['server', 'admin-js', 'needs-text', 'act', 'activate', 'routes', 'nav', 'panel', 'css']) assert(block(n), 'block missing: ' + n);
    for (const n of ['today-start', 'head-hide', 'stages', 'kpi', 'panel-fn', 'nav-group']) assert(src.indexOf('/* ADMIN-REDESIGN-L:BEGIN ' + n + ' */') !== -1, 'inline swap missing: ' + n);
    assert(block('routes').indexOf('return handleAdminTransactions(request, env)') !== -1 && src.indexOf('ADMIN-REDESIGN-L:END routes') < src.indexOf('ADMIN-REDESIGN-D:BEGIN routes'), 'L route must sit before D route');
    for (const t of [T.TX_ADMIN_JS, block('css'), block('nav'), block('panel'), block('act'), block('needs-text'), block('activate')]) assert(t.indexOf('\\') === -1 && t.indexOf('`') === -1 && t.indexOf('${') === -1, 'template-literal rule broken');
    assert(T.TX_ADMIN_JS.indexOf('—') === -1, 'no em dashes in the page strings');
    const html = T.renderAdminDashboardPage(T.FALLBACK_CHROME, { name: 'Narges' });
    assert(inlineScriptsParse(html, 'admin dashboard (L)') >= 2);
    assert(html.indexOf('data-panel="transactions">Transactions &amp; Conditions</button>') !== -1 && html.indexOf('data-panel-content="transactions"') !== -1 && html.indexOf('<div id="tx-root"></div>') !== -1);
    assert(html.indexOf("['s.head.business', ['transactions', 'soldListings']]") !== -1 || html.indexOf("['s.head.business', ['transactions', 'soldListings', 'goals']]") !== -1, 'Business group: Transactions first (phase N adds Goals after Sold Listings)');
    assert.equal(T.TX_SELLER_TRACKS_CONDITIONS, true); assert.equal(T.TX_CONDITION_DATE_ONLY, true);
  });

  if (!DatabaseSync) { console.log('  SKIP  Transactions (L) D1 checks: node:sqlite not available in this Node'); return; }
  sqlite = new DatabaseSync(':memory:');
  // Phase D's table exactly as live, with the four legacy status words, then app_state and a minimal inquiries table.
  sqlite.exec("CREATE TABLE oih_closings (id INTEGER PRIMARY KEY AUTOINCREMENT, client_name TEXT NOT NULL, address TEXT, close_date TEXT NOT NULL, status TEXT NOT NULL, inquiry_id INTEGER, outcome TEXT, removed_at INTEGER, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, created_by TEXT, updated_by TEXT)");
  sqlite.exec("CREATE TABLE inquiries (id INTEGER PRIMARY KEY, category TEXT, name TEXT, email TEXT, phone TEXT, status TEXT, created_at INTEGER, message TEXT, details_json TEXT, folder TEXT, fub_synced INTEGER)");
  const legacy = {};
  for (const [st, off] of [['conditional', 12], ['inspection', 2], ['firm', 20], ['lawyer', 40]]) {
    const r = sqlite.prepare("INSERT INTO oih_closings (client_name, address, close_date, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)").run('Client ' + st, '1 Sample St, Kanata', ymd(off), st, 1, 1);
    legacy[st] = Number(r.lastInsertRowid);
  }
  const before = JSON.stringify(sqlite.prepare('SELECT * FROM oih_closings').all());

  await check('Transactions (L): /api/admin/closings is admin-only: GET, POST, ?year= and ?q= answer 401 before any D1 read', async () => {
    d1Calls = 0;
    for (const r of [new Request('https://ottawaidealhomes.ca/api/admin/closings'), new Request('https://ottawaidealhomes.ca/api/admin/closings?year=2025'), new Request('https://ottawaidealhomes.ca/api/admin/closings?q=Cli'),
      new Request('https://ottawaidealhomes.ca/api/admin/closings', { method: 'POST', body: JSON.stringify({ action: 'save' }) })]) assert.equal((await T.handleAdminTransactions(r, env)).status, 401);
    assert.equal(d1Calls, 0, 'D1 touched before the admin check');
  });

  await check('Transactions (L): additive schema (13 nullable columns via guarded ALTER, no data rewrite); legacy rows of all four status words read as conditional / conditional / firm / firm (+ lawyer docs)', async () => {
    const g = await get();
    const cols = sqlite.prepare("SELECT name FROM pragma_table_info('oih_closings')").all().map((c) => c.name);
    for (const c of ['side', 'accepted_date', 'conditions_json', 'firm_date', 'firm_date_manual', 'lawyer_sent', 'sale_price', 'commission_pct', 'commission_amount', 'notes', 'fub_person_id', 'prev_json', 'prev_at']) assert(cols.indexOf(c) !== -1, 'column missing: ' + c);
    const now = sqlite.prepare('SELECT id, client_name, address, close_date, status, outcome, created_at, updated_at FROM oih_closings').all();
    assert.equal(JSON.stringify(now), JSON.stringify(JSON.parse(before).map((r) => ({ id: r.id, client_name: r.client_name, address: r.address, close_date: r.close_date, status: r.status, outcome: r.outcome, created_at: r.created_at, updated_at: r.updated_at }))), 'legacy rows changed');
    const by = {}; g.rows.forEach((r) => { by[r.status] = r; });
    assert.equal(by.conditional.stage, 'conditional'); assert.equal(by.inspection.stage, 'conditional'); assert.equal(by.firm.stage, 'firm'); assert.equal(by.lawyer.stage, 'firm');
    assert(by.lawyer.lawyerSent && !by.firm.lawyerSent && by.conditional.legacy && by.conditional.side === null && by.conditional.conditions.length === 0);
    assert.equal(g.today, TODAY);
  });

  await check('Transactions (L): legacy rows on the page and in the sheet: "Conditional · no dates", "Inspection pending" (amber), Firm countdown, "Lawyer docs sent"; sheet pre-adds an unsaved Inspection card, firm hint, lawyer box ticked', async () => {
    const g = await get();
    pctx.txState.rows = g.rows; pctx.txState.today = g.today;
    const html = pctx.txPageHtml();
    for (const s of ['Conditional · no dates', 'tx-amber">Inspection pending', 'Closes in 20 days', 'Lawyer docs sent', '>Conditional <span class="tx-n">· 2</span>', '>Firm <span class="tx-n">· 2</span>']) assert(html.indexOf(s) !== -1, 'missing: ' + s);
    const by = {}; g.rows.forEach((r) => { by[r.status] = r; });
    const insp = pctx.txSheetHtml(pctx.txSheetState(by.inspection));
    assert.equal((insp.match(/class="tx-cond( tx-hl)?" id=/g) || []).length, 1); assert(insp.indexOf('<b>Inspection</b>') !== -1 && insp.indexOf('Add the due date') !== -1, 'unsaved inspection card');
    const firm = pctx.txSheetHtml(pctx.txSheetState(by.firm));
    assert(firm.indexOf('When did it go firm?') !== -1 && firm.indexOf('aria-checked="false" aria-label="Firm offer, no conditions" data-tx-firmoffer') !== -1, 'legacy firm: hint + switch off');
    assert(pctx.txSheetHtml(pctx.txSheetState(by.lawyer)).indexOf('id="tx-lawyer" type="checkbox" checked') !== -1, 'lawyer ticked');
    assert(pctx.txSheetHtml(pctx.txSheetState(by.conditional)).indexOf('Add each condition and its due date.') !== -1, 'legacy conditional hint');
  });

  await check('Transactions (L) B2: each of the 4 legacy rows saved twice with no change (zero conditions) keeps its stage (firm/lawyer stay Firm, lawyer ticked; conditional/inspection stay Conditional "no dates"); inspection saved with its pre-added card = Conditional with 1 condition', async () => {
    for (const st of ['conditional', 'inspection', 'firm', 'lawyer']) {
      const g0 = await get(), r0 = g0.rows.filter((x) => x.id === legacy[st])[0];
      for (let pass = 1; pass <= 2; pass++) {
        const g = await get(), r = g.rows.filter((x) => x.id === legacy[st])[0];
        const res = await post({ action: 'save', id: r.id, client: r.client, side: r.side || 'buyer', address: r.address, acceptedDate: r.acceptedDate || '', closeDate: r.closeDate, firmDate: r.firmDate || '', firmDateManual: r.firmDateManual, conditions: [], lawyerSent: r.lawyerSent });
        assert(res.j.ok, st + ': ' + JSON.stringify(res.j));
        assert.equal(res.j.row.stage, r0.stage, st + ' changed stage on save ' + pass);
        assert.equal(res.j.row.lawyerSent, st === 'lawyer', st + ' lawyer box');
      }
    }
    const by = {}; (await get()).rows.forEach((r) => { by[r.id] = r; });
    pctx.txState.rows = Object.values(by); assert(pctx.txPageHtml().indexOf('Conditional · no dates') !== -1, 'legacy conditional word after saves');
    const r = by[legacy.inspection], s = pctx.txSheetState(r);
    assert.equal(s.conds.length, 1, 'inspection card still pre-added');
    const res = await post({ action: 'save', id: r.id, client: r.client, side: 'buyer', closeDate: r.closeDate, conditions: s.conds.map((c) => ({ id: c.id, type: c.type, due: null, state: 'open' })) });
    assert.equal(res.j.row.stage, 'conditional'); assert.equal(res.j.row.conditions.length, 1); assert.equal(res.j.row.legacy, false);
    const n = await post({ action: 'save', client: 'Client 13', side: 'buyer', closeDate: ymd(30), conditions: [] });
    assert.equal(n.j.row.stage, 'firm', 'new deal with zero conditions = Firm'); assert.equal(row(n.j.id).status, 'firm');
    const n2 = await post({ action: 'save', id: n.j.id, client: 'Client 13', side: 'buyer', closeDate: ymd(30), conditions: [] }); assert.equal(n2.j.row.stage, 'firm', 'still Firm on re-save');
    sqlite.prepare('DELETE FROM oih_closings WHERE id = ?').run(n.j.id);
  });

  let dealId, cA, cB;
  await check('Transactions (L): add a deal with two conditions; fulfil one (still Conditional), waive the other → Firm with firm date = today (automatic); restore puts it back; 2nd restore and a restore after 60 s answer 409', async () => {
    sqlite.exec("INSERT INTO app_state (key, value, expires_at, updated_at) VALUES ('" + T.TODAY_CACHE_KEY + "', '{}', 9999999999999, 1)");
    const r = await post({ action: 'save', client: 'Client 3', side: 'buyer', address: '14 Sample Lane, Barrhaven', acceptedDate: ymd(-3), closeDate: ymd(44),
      conditions: [{ type: 'financing', due: ymd(1), state: 'open' }, { type: 'inspection', due: ymd(2), state: 'open' }], salePrice: '649,900', commissionMode: 'pct', commissionPct: '2.5', notes: 'Test deal' });
    assert(r.j.ok, JSON.stringify(r.j)); dealId = r.j.id;
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM app_state WHERE key = ?").get(T.TODAY_CACHE_KEY).n, 0, 'Today cache not cleared');
    const d = r.j.row; cA = d.conditions[0].id; cB = d.conditions[1].id;
    assert(/^c_[a-z0-9]{8}$/.test(cA) && cA !== cB, 'condition ids');
    assert.equal(d.stage, 'conditional'); assert.equal(d.nextDue.type, 'financing'); assert.equal(d.nextDue.days, 1); assert.equal(d.salePrice, 649900); assert.equal(d.commissionPct, 2.5); assert.equal(d.commissionAmount, null);
    let q = await post({ action: 'condition', id: dealId, conditionId: cA, state: 'fulfilled' });
    assert(q.j.ok && q.j.row.stage === 'conditional' && q.j.row.firmDate === null && q.j.prev.conditions[0].state === 'open');
    q = await post({ action: 'condition', id: dealId, conditionId: cB, state: 'waived' });
    assert.equal(q.j.row.stage, 'firm'); assert.equal(q.j.row.firmDate, TODAY); assert.equal(q.j.row.firmDateManual, false); assert.equal(row(dealId).status, 'firm');
    let u = await post({ action: 'restore', id: dealId });
    assert(u.j.ok && u.j.row.stage === 'conditional' && u.j.row.firmDate === null && u.j.row.conditions[1].state === 'open', 'restore');
    assert.equal(row(dealId).status, 'conditional');
    u = await post({ action: 'restore', id: dealId }); assert.equal(u.status, 409, 'second restore');
    // Only the newest one-tap can be undone: an older toast's token answers 409 "superseded".
    const q1 = await post({ action: 'condition', id: dealId, conditionId: cA, state: 'waived' });
    sqlite.prepare('UPDATE oih_closings SET prev_at = prev_at - 5 WHERE id = ?').run(dealId);
    const q2 = await post({ action: 'condition', id: dealId, conditionId: cA, state: 'fulfilled' });
    assert(q1.j.undoAt && q2.j.undoAt, 'undoAt token');
    u = await post({ action: 'restore', id: dealId, at: q1.j.undoAt - 5 }); assert.equal(u.status, 409); assert.equal(u.j.error, 'superseded');
    u = await post({ action: 'restore', id: dealId, at: q2.j.undoAt }); assert(u.j.ok && u.j.row.conditions[0].state === 'waived', 'newest restore');
    await post({ action: 'condition', id: dealId, conditionId: cA, state: 'open' });
    await post({ action: 'condition', id: dealId, conditionId: cB, state: 'waived' });
    sqlite.prepare('UPDATE oih_closings SET prev_at = ? WHERE id = ?').run(Date.now() - 61000, dealId);
    u = await post({ action: 'restore', id: dealId }); assert.equal(u.status, 409, 'restore after 60 s'); assert.equal(u.j.error, 'too_late');
    assert.equal((await post({ action: 'condition', id: dealId, conditionId: 'c_nope1234', state: 'waived' })).status, 404, 'unknown condition 404');
    assert.equal((await post({ action: 'condition', id: 99999, conditionId: cA, state: 'waived' })).status, 404);
    assert.equal((await post({ action: 'condition', id: dealId, conditionId: cA, state: 'maybe' })).status, 400);
  });

  await check('Transactions (L): firm-date manual guard (a typed date survives clearing and reopening), "Firm offer, no conditions" = accepted date, refused with conditions; mark closed + restore', async () => {
    let r = await post({ action: 'save', id: dealId, client: 'Client 3', side: 'buyer', closeDate: ymd(44), acceptedDate: ymd(-3), firmDate: ymd(-1), firmDateManual: true,
      conditions: [{ id: cA, type: 'financing', due: ymd(1), state: 'open' }] });
    assert.equal(r.j.row.firmDate, ymd(-1)); assert.equal(r.j.row.firmDateManual, true); assert.equal(r.j.row.stage, 'conditional');
    r = await post({ action: 'condition', id: dealId, conditionId: cA, state: 'fulfilled' });
    assert.equal(r.j.row.firmDate, ymd(-1), 'manual firm date overwritten'); assert.equal(r.j.row.stage, 'firm');
    r = await post({ action: 'condition', id: dealId, conditionId: cA, state: 'open' }); assert.equal(r.j.row.firmDate, ymd(-1), 'manual cleared on reopen');
    const f = await post({ action: 'save', client: 'Client 8', side: 'seller', closeDate: ymd(37), acceptedDate: ymd(-5), firmOffer: true, conditions: [], salePrice: 535000, commissionMode: 'amount', commissionAmount: '10700' });
    assert(f.j.ok); assert.equal(f.j.row.firmDate, ymd(-5)); assert.equal(f.j.row.stage, 'firm'); assert.equal(f.j.row.commissionAmount, 10700); assert.equal(f.j.row.commissionPct, null);
    const bad = await post({ action: 'save', client: 'Client 8', side: 'seller', closeDate: ymd(37), firmOffer: true, conditions: [{ type: 'financing', state: 'open' }] });
    assert.equal(bad.status, 400); assert(bad.j.errors.indexOf('firm_offer') !== -1);
    const o = await post({ action: 'outcome', id: f.j.id, outcome: 'closed' }); assert(o.j.ok && o.j.row.stage === 'closed' && o.j.prev.outcome === null);
    const u = await post({ action: 'restore', id: f.j.id }); assert(u.j.ok && u.j.row.stage === 'firm' && u.j.row.outcome === null);
    // Remove (soft) and fell through
    const x = await post({ action: 'save', client: 'Client 9', side: 'both', closeDate: ymd(60), conditions: [] }); assert(x.j.ok && x.j.row.stage === 'firm', 'no conditions, no switch: Firm (Rome, B2)');
    assert((await post({ action: 'remove', id: x.j.id })).j.removed); assert(row(x.j.id).removed_at, 'soft delete keeps the row');
    assert.equal(kvWrites, 0, 'no KV writes');
  });

  await check('Transactions (L): server validation 400s: side, impossible dates (Feb 30), price cap, percent range + 2 decimals, amount over price, Other without a label, 11 conditions, notes 281; client mirror messages from the copy', async () => {
    const base = { action: 'save', client: 'Client Z', side: 'buyer', closeDate: ymd(10) };
    const errs = async (extra) => (await post(Object.assign({}, base, extra))).j.errors || [];
    assert.deepEqual(Array.from(await errs({ side: null, client: '' })), ['client', 'side']);
    assert(Array.from(await errs({ closeDate: '2026-02-30' })).indexOf('date') !== -1);
    assert(Array.from(await errs({ acceptedDate: '2027-02-29' })).indexOf('accepted') !== -1);
    assert(Array.from(await errs({ salePrice: 100000000 })).indexOf('price') !== -1);
    assert(Array.from(await errs({ commissionMode: 'pct', commissionPct: '10.5' })).indexOf('pct') !== -1);
    assert(Array.from(await errs({ commissionMode: 'pct', commissionPct: '2.555' })).indexOf('pct') !== -1);
    assert.equal((await errs({ commissionMode: 'pct', commissionPct: '2.55', salePrice: 500000 })).length, 0, '2.55 ok');
    assert(Array.from(await errs({ commissionMode: 'amount', commissionAmount: 600000, salePrice: 500000 })).indexOf('commission') !== -1);
    assert(Array.from(await errs({ conditions: [{ type: 'other', state: 'open' }] })).indexOf('cond_other:0') !== -1);
    assert(Array.from(await errs({ conditions: [{ type: 'financing', due: '2026-13-01', state: 'open' }] })).indexOf('cond_date:0') !== -1);
    assert(Array.from(await errs({ conditions: Array.from({ length: 11 }, () => ({ type: 'insurance', state: 'open' })) })).indexOf('conditions') !== -1);
    assert(Array.from(await errs({ notes: 'x'.repeat(281) })).indexOf('notes') !== -1);
    sqlite.exec("DELETE FROM oih_closings WHERE client_name = 'Client Z'");
    const e = pctx.txValidate({ client: '', side: null, close: '', conds: [{ type: 'other', label: '' }], price: '12a', mode: 'pct', comm: '11' });
    assert.equal(e.client, 'Add the client’s name.'); assert.equal(e.side, 'Choose who you represent.'); assert.equal(e.close, 'Pick a closing date.');
    assert.equal(e.c0, 'Name the condition.'); assert.equal(e.price, 'Enter the price as a number, no letters or symbols.'); assert.equal(e.comm, 'Enter a percent between 0 and 10.');
    assert.equal(pctx.txValidate({ client: 'A', side: 'buyer', close: TODAY, conds: [], price: '500000', mode: 'amount', comm: '600,000' }).comm, 'Commission can’t be more than the price.');
  });

  let todayAnswer;
  await check('Transactions (L): Needs you: condition rows at 2.5 (overdue / today, red) and 3.5 (1-3 days, amber) without moving ranks 1, 2, 3, 4; overdue stays; max 3 per deal (+N more); undated, 4+ days, closed and fell-through never alert', async () => {
    sqlite.exec('DELETE FROM oih_closings');
    const ins = (o) => { const r = sqlite.prepare("INSERT INTO oih_closings (client_name, address, close_date, status, side, conditions_json, outcome, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 1)").run(o.c, o.a || null, o.d, o.s || 'conditional', o.side || 'buyer', o.conds ? JSON.stringify(o.conds) : null, o.out || null); return Number(r.lastInsertRowid); };
    const C = (id, type, off, state) => ({ id, type, label: type === 'other' ? 'Survey' : null, due: off == null ? null : ymd(off), state: state || 'open', state_at: null });
    ins({ c: 'Client 5', a: '88 Example Ave, Westboro', d: ymd(16), side: 'seller', conds: [C('c_aaaa0001', 'status_certificate', 0)] });
    ins({ c: 'Client 3', a: '14 Sample Lane, Barrhaven', d: ymd(44), conds: [C('c_aaaa0002', 'financing', 1), C('c_aaaa0003', 'inspection', 30)] });
    ins({ c: 'Client 1', d: ymd(50), conds: [C('c_aaaa0004', 'financing', -30)] });
    ins({ c: 'Client 2', d: ymd(50), conds: [C('c_b1', 'financing', -1), C('c_b2', 'inspection', 0), C('c_b3', 'insurance', 1), C('c_b4', 'other', 2), C('c_b5', 'lawyer_review', 3)].map((x) => Object.assign(x, { id: x.id + 'xxxx' })) });
    ins({ c: 'Client 4', d: ymd(50), conds: [C('c_aaaa0006', 'financing', null), C('c_aaaa0007', 'inspection', 4)] });
    ins({ c: 'Client 6', d: ymd(50), out: 'closed', conds: [C('c_aaaa0008', 'financing', -2)] });
    ins({ c: 'Client 7', d: ymd(50), out: 'fell_through', conds: [C('c_aaaa0009', 'financing', -2)] });
    ins({ c: 'Client 8', d: ymd(2), s: 'firm', conds: [] });
    const now = Date.now(), D = 86400000;
    sqlite.prepare("INSERT INTO inquiries (id, category, name, email, status, created_at) VALUES (1, 'contact', 'Client A', 'a@nrgtech.ca', 'new', ?)").run(now - D);
    sqlite.prepare("INSERT INTO inquiries (id, category, name, email, status, created_at) VALUES (2, 'contact', 'Client B', 'b@nrgtech.ca', 'client_replied', ?)").run(now - 2 * D);
    sqlite.prepare("INSERT INTO inquiries (id, category, name, email, status, created_at, details_json) VALUES (3, 'home_valuation_compare', 'Client C', 'c@nrgtech.ca', 'report_ready', ?, ?)").run(now - 3 * D, JSON.stringify({ stage: 'ready', homes: [{ slot: 'A' }, { slot: 'B' }] }));
    ctx.fetchCalendlyEvents = async () => []; ctx.fubUpcomingOccasions = async () => ({ occasions: [] }); ctx.fetchMyListingLive = async () => null; ctx.handleAdminBlogPosts = async () => new Response('{"posts":[]}');
    ctx.googleAdsQuery = async () => []; ctx.metaGraph = async () => ({ data: [] }); ctx.metaConfigured = () => false; ctx.loadMarketUpdate = async () => ({ isDefault: true });
    sqlite.exec('DELETE FROM app_state');
    todayAnswer = await (await T.handleAdminToday(req('/api/admin/today?fresh=1'), env, {}, {})).json();
    const rows = todayAnswer.needs.rows;
    const sig = rows.map((r) => r.kind + ':' + r.rank + (r.kind === 'cond' ? ':' + r.client + ':' + r.type + ':' + r.tone + ':' + (r.more || 0) : ''));
    assert.deepEqual(sig.filter((x) => /^(new|replied|report|closing)/.test(x)).map((x) => x.split(':').slice(0, 2).join(':')), ['new:1', 'replied:2', 'closing:3', 'report:4'], 'existing ranks moved: ' + sig);
    const cond = rows.filter((r) => r.kind === 'cond');
    assert.deepEqual(cond.map((r) => r.client + ':' + r.type + ':' + r.rank + ':' + r.tone + ':' + r.more), [
      'Client 1:financing:2.5:red:0', 'Client 2:financing:2.5:red:0', 'Client 2:inspection:2.5:red:0', 'Client 5:status_certificate:2.5:red:0',
      'Client 2:insurance:3.5:amber:2', 'Client 3:financing:3.5:amber:0'], 'condition rows');
    assert(rows.map((r) => r.rank).every((x, i, a) => i === 0 || x >= a[i - 1]), 'ranks ascend');
    assert.equal(cond.filter((r) => r.client === 'Client 2').length, 3, 'max 3 per deal');
    const c = todayAnswer.closings;
    assert.deepEqual(JSON.parse(JSON.stringify(c.stageCounts)), { conditional: 5, firm: 1 }); assert.equal(c.closedYear, String(ymd(50)).slice(0, 4) === TODAY.slice(0, 4) ? 1 : 0);
  });

  await check('Transactions (L): Today page: Needs text (copy titles, seller wording, overdue prefix, +N more, Open deal deep link tx-edit:id:cond), 7-tile strip (4 + 3 on phone, deal tiles go to Transactions), caption, Closing soon words + All deals link', async () => {
    store = {}; storeMode = 'ok';
    const d = Object.assign({ admin: { firstName: 'Narges' }, buyers: { ok: true, rows: [] } }, JSON.parse(JSON.stringify(todayAnswer)));
    pctx.tdState.data = d; pctx.tdState.expanded = true; pctx.txState.today = todayAnswer.closings.today;
    const html = pctx.tdPageHtml(d, { now: Date.now() });
    const has = (s) => assert(html.indexOf(s) !== -1, 'missing: ' + s);
    has('Status certificate condition due today · Client 5'); has('88 Example Ave, Westboro · Check the buyer has the certificate, then ask for the waiver');
    has('Financing condition due tomorrow · Client 3'); has('14 Sample Lane, Barrhaven · Check with the lender, send the waiver or amendment');
    has('Financing condition overdue 30 days · Client 1'); has('Was due '); has('Confirm the insurer’s binder · +2 more due');
    const m = html.match(/data-td-act="tx-edit:([0-9]+):(c_[a-z0-9]+)">Open deal</); assert(m, 'Open deal deep link');
    const strip = html.slice(html.indexOf('tx-stages'), html.indexOf('</ul>', html.indexOf('tx-stages')));
    assert.equal((strip.match(/class="tx-tile"/g) || []).length, 7, '7 tiles');
    assert(strip.indexOf('data-td-act="tx-page" aria-label="5 deals conditional"><b aria-hidden="true">5</b><span aria-hidden="true">Conditional') !== -1, 'conditional tile');
    assert(strip.indexOf('aria-label="1 deals firm"') !== -1 && strip.indexOf('<span aria-hidden="true">Closed this year') !== -1);
    has('Conditional and Firm come from your Transactions.'); has('data-td-act="tx-page">Open Transactions');
    has('data-td-act="tx-page">All deals'); has('cl-word tx-ink">Closes in 2 days');
    assert(src.indexOf('.tx-stages li:nth-child(-n+4) { grid-column:span 3; }') !== -1 && src.indexOf('.tx-stages li:nth-child(n+5) { grid-column:span 4; }') !== -1 && src.indexOf('.tx-stages { grid-template-columns:repeat(7, minmax(0, 1fr));') !== -1, '4 + 3 on phone, 7 on desktop');
    // a deal whose condition is cleared drops out of Needs; the switch sits in the Today header
    has('class="tx-hide" role="switch" aria-checked="true"');
  });

  await check('Transactions (L): Hide amounts: default hidden; localStorage blocked / absent / throwing = hidden; hidden = no money nodes (rows, Closing soon, card "Next:"); shown = "$649,900 · 2.5% ≈ $16,248" and "$1.19M volume"', async () => {
    const rows = [
      { id: 1, client: 'Client 3', address: '14 Sample Lane, Barrhaven', closeDate: TODAY, status: 'firm', stage: 'firm', side: 'buyer', conditions: [], salePrice: 649900, commissionPct: 2.5, commissionAmount: null, legacy: false },
      { id: 2, client: 'Client 7', address: '12 Sample Cres, Kanata', closeDate: TODAY, status: 'firm', stage: 'firm', side: 'seller', conditions: [], salePrice: 540000, commissionPct: null, commissionAmount: 19500, legacy: false },
      { id: 3, client: 'Client 9', address: '7 Sample Cres, Kanata', closeDate: TODAY, status: 'firm', stage: 'firm', side: 'buyer', conditions: [], salePrice: null, commissionPct: null, commissionAmount: null, legacy: false }];
    pctx.txState.rows = rows; pctx.txState.hideMem = null;
    const card = { closings: { ok: true, today: TODAY, rows: [], count30: 3, next: TODAY, volume30: 1189900, priced30: 2, unpriced30: 1 } };
    for (const mode of ['ok', 'throw', 'absent']) {
      store = {}; storeMode = mode;
      assert.equal(pctx.txHidden(), true, 'hidden when storage ' + mode);
      const html = pctx.txPageHtml();
      assert(html.indexOf('$') === -1 && html.indexOf('tx-amt') === -1, 'money rendered while hidden (' + mode + ')');
      assert(pctx.txKpiHtml(card).indexOf('Next: ') !== -1, 'card');
    }
    storeMode = 'ok'; store = { oih_admin_hide_amounts: '0' };
    assert.equal(pctx.txHidden(), false);
    const shown = pctx.txPageHtml();
    assert(shown.indexOf('$649,900 · 2.5% ≈ $16,248') !== -1 && shown.indexOf('$540,000 · $19,500') !== -1, 'amount lines');
    assert(pctx.txKpiHtml(card).indexOf('$1.19M volume · 1 unpriced') !== -1, 'volume on desktop');
    assert(shown.indexOf('data-tx-qa="closed"') !== -1, 'closing-day rows offer Mark closed');
    store = { oih_admin_hide_amounts: '1' }; assert.equal(pctx.txHidden(), true);
    const sheetHidden = pctx.txSheetHtml(pctx.txSheetState(rows[0]));
    assert(sheetHidden.indexOf('id="tx-price"') === -1 && sheetHidden.indexOf('Filled in') !== -1 && sheetHidden.indexOf('aria-expanded="false" aria-controls="tx-money"') !== -1, 'sheet money collapsed while hidden');
    store = {};
  });

  await check('Transactions (L): page groups (Conditional by next due, Firm by date, Closed this year, Fell through collapsed), one-tap strip on Conditional rows for the next due condition, deep-link sheet highlights the card, sheet sections + max 10 conditions', async () => {
    const g = await get();
    pctx.txState.rows = g.rows; pctx.txState.today = g.today; pctx.txState.fellOpen = false;
    const html = pctx.txPageHtml();
    const at = (s) => { const i = html.indexOf(s); assert(i !== -1, 'missing: ' + s); return i; };
    assert(at('id="tx-g-conditional"') < at('id="tx-g-firm"') && at('id="tx-g-firm"') < at('id="tx-g-fell"'));
    assert(at('>Client 1<') < at('>Client 2<') && at('>Client 2<') < at('>Client 5<') && at('>Client 5<') < at('>Client 3<') && at('>Client 3<') < at('>Client 4<'), 'conditional order by next due');
    assert(at('aria-expanded="false" aria-controls="tx-fell-list"') && html.indexOf('>Client 7<') === -1, 'fell through collapsed, rows not rendered');
    at('aria-label="Mark financing condition fulfilled for Client 3"'); at('Fulfilled</button>'); at('>Waived</button>'); at('aria-label="Mark financing condition waived for Client 3"');
    at('tx-red">' ); at('Financing overdue 30 days'); at('Status cert. due today');
    const c3 = g.rows.filter((r) => r.client === 'Client 3')[0];
    const deep = pctx.txSheetHtml(pctx.txSheetState(c3, c3.conditions[0].id));
    assert(deep.indexOf('class="tx-cond tx-hl" id="tx-cond-' + c3.conditions[0].id + '"') !== -1, 'deep link highlight');
    for (const s of ['>Deal</p>', '>Conditions</p>', '>Closing</p>', 'Price &amp; commission (optional)', 'role="radiogroup" aria-labelledby="tx-side-l"', 'Firm offer, no conditions', 'Remove the conditions first.', 'Documents sent to the lawyer', 'Mark closed', 'Remove this deal', 'Edit deal']) assert(deep.indexOf(s) !== -1, 'sheet missing: ' + s);
    const ten = pctx.txSheetState(null); for (let i = 0; i < 10; i++) ten.conds.push({ id: 'c_x' + i + 'xxxx', type: 'insurance', state: 'open' });
    const tenHtml = pctx.txSheetHtml(ten); assert(tenHtml.indexOf('data-tx-addc') === -1, 'no Add a condition at 10'); assert(tenHtml.indexOf('Add a deal') !== -1 && tenHtml.indexOf('Mark closed') === -1);
    pctx.txState.fellOpen = true; assert(pctx.txPageHtml().indexOf('>Client 7<') !== -1, 'fell expanded');
  });

  await check('Transactions (L) B1: double tap: the 2nd tap (next deal’s button under the finger) is ignored until the save answers + 600 ms; the tapped row stays in place (no optimistic re-draw); server repeat tap is a no-op that keeps a working Undo', async () => {
    sqlite.exec('DELETE FROM oih_closings');
    const mk = async (c, t) => (await post({ action: 'save', client: c, side: 'buyer', closeDate: ymd(40), conditions: [{ type: t, due: ymd(1), state: 'open' }] })).j.row;
    const A = await mk('Client 5', 'status_certificate'), B = await mk('Client 9', 'sale_of_property');
    // server: repeat tap
    const t1 = await post({ action: 'condition', id: A.id, conditionId: A.conditions[0].id, state: 'waived' });
    const snap = row(A.id).prev_json, at = row(A.id).prev_at;
    const t2 = await post({ action: 'condition', id: A.id, conditionId: A.conditions[0].id, state: 'waived' });
    assert(t2.j.ok && t2.j.unchanged === true && !t2.j.undoAt, 'repeat tap is a no-op'); assert.equal(row(A.id).prev_json, snap); assert.equal(row(A.id).prev_at, at);
    let u = await post({ action: 'restore', id: A.id, at: t1.j.undoAt }); assert(u.j.ok && u.j.row.conditions[0].state === 'open', 'first toast Undo still works after a repeat tap');
    // client: two taps in a row
    const timers = [], q = mkPctx();
    q.setTimeout = (fn, ms) => { timers.push({ fn, ms }); return timers.length; };
    q.fetch = async (url, init) => T.handleAdminTransactions(new Request('https://ottawaidealhomes.ca' + url, Object.assign({}, init, { headers: { cookie: 'admin_session=tok', 'content-type': 'application/json' } })), env);
    const el = () => ({ style: {}, classList: { add() {}, remove() {} }, setAttribute() {}, removeAttribute() {}, addEventListener() {}, appendChild() {}, parentNode: null });
    q.document.createElement = el; q.document.body.appendChild = () => {};
    q.txState.rows = (await get()).rows; q.txState.today = ymd(0);
    const li = { cls: [], classList: { add(c) { li.cls.push(c); }, remove(c) { li.cls = li.cls.filter((x) => x !== c); } }, setAttribute() {}, removeAttribute() {} };
    const p1 = q.txQuick(String(A.id), A.conditions[0].id, 'waived', li);
    assert.equal(q.txFindRow(A.id).stage, 'conditional', 'no optimistic move before the answer'); assert(li.cls.indexOf('tx-pending') !== -1, 'row pending');
    assert.equal(q.txQuick(String(B.id), B.conditions[0].id, 'waived', null), undefined, '2nd tap ignored');
    await p1;
    assert.equal(q.txQuick(String(B.id), B.conditions[0].id, 'waived', null), undefined, 'still ignored before 600 ms');
    const rel = timers.filter((x) => x.ms > 0 && x.ms <= 600); assert(rel.length === 1, 'release timer within 600 ms: ' + JSON.stringify(timers.map((x) => x.ms)));
    rel[0].fn();
    const g = (await get()).rows; const a2 = g.filter((r) => r.id === A.id)[0], b2 = g.filter((r) => r.id === B.id)[0];
    assert.equal(a2.stage, 'firm'); assert.equal(b2.stage, 'conditional', 'next deal untouched'); assert.equal(b2.conditions[0].state, 'open');
    assert(li.cls.indexOf('tx-pending') === -1, 'pending cleared');
    assert.equal(q.txFindRow(A.id).stage, 'firm', 're-drawn from the answer');
    // repeat tap through the page: server no-op, then the first toast's Undo puts it back
    const toast = q.txToasts.filter((x) => x.undo)[0]; assert(toast, 'undo toast');
    await post({ action: 'condition', id: A.id, conditionId: A.conditions[0].id, state: 'waived' });
    q.txRunUndo(toast); await new Promise((r) => setImmediate(r)); await new Promise((r) => setTimeout(r, 20));
    assert.equal((await get()).rows.filter((r) => r.id === A.id)[0].conditions[0].state, 'open', 'Undo after a repeat tap');
  });

  await check('Transactions (L) S1/S2/nits: sheet opens at the top (deep link excepted); one closed-this-year rule for tile and group (an early-closed next-year deal sits under "Closed {next year}" in neither); unknown outcome 400; "2abc" id 400; "1 more closing"; columns-ready only after all 13 are confirmed', async () => {
    const js = T.TX_ADMIN_JS, i = js.indexOf('function txOpenSheet'); const body = js.slice(i, js.indexOf('function txCloseSheet'));
    assert(/if [(]!condId[)] [{] el[.]scrollTop = 0;/.test(body), 'scroll reset on open');
    sqlite.exec('DELETE FROM oih_closings');
    const y = Number(ymd(0).slice(0, 4));
    const ins = (c, d, out) => Number(sqlite.prepare("INSERT INTO oih_closings (client_name, close_date, status, side, conditions_json, outcome, created_at, updated_at) VALUES (?, ?, 'firm', 'buyer', '[]', ?, 1, 1)").run(c, d, out).lastInsertRowid);
    ins('Client 21', y + '-01-15', 'closed'); ins('Client 22', (y + 1) + '-01-20', 'closed'); ins('Client 23', (y - 1) + '-06-01', 'closed');
    const b = T.txBuildToday(sqlite.prepare('SELECT * FROM oih_closings').all().map((o) => Object.assign({}, o)), ymd(0), y);
    assert.equal(b.panel.closedYear, 1, 'tile = 1');
    pctx.txState.rows = (await get()).rows; pctx.txState.today = ymd(0); pctx.txState.years = []; pctx.txState.fellOpen = false;
    const html = pctx.txPageHtml(), grp = html.slice(html.indexOf('id="tx-g-closed"'), html.indexOf('</section>', html.indexOf('id="tx-g-closed"')));
    assert(grp.indexOf('· 1</span>') !== -1 && grp.indexOf('Client 21') !== -1 && grp.indexOf('Client 22') === -1, 'group = tile');
    assert(html.indexOf('Closed ' + (y + 1) + ' <span class="tx-n">· 1</span>') !== -1, 'next-year section'); assert(html.indexOf('data-tx-earlier="' + (y - 1) + '"') !== -1);
    const id = ins('Client 24', ymd(10), null);
    assert.equal((await post({ action: 'outcome', id, outcome: 'garbage' })).status, 400);
    assert.equal((await post({ action: 'outcome', id: String(id) + 'abc', outcome: 'closed' })).status, 400);
    assert.equal((await post({ action: 'condition', id: '2abc', conditionId: 'c_x', state: 'open' })).status, 400);
    assert((await post({ action: 'outcome', id, outcome: 'closed' })).j.ok); assert.equal((await post({ action: 'outcome', id, outcome: 'reopen' })).j.outcome, null);
    const rows7 = Array.from({ length: 7 }, (_, k) => ({ id: k + 1, client: 'Client ' + k, closeDate: ymd(k + 1), stage: 'firm', status: 'firm', conditions: [], past: false }));
    const ph = pctx.txPanelHtml({ closings: { ok: true, today: ymd(0), rows: rows7 } }, {});
    assert(ph.indexOf('>1 more closing<') !== -1, '1 more closing');
    assert(pctx.txPanelHtml({ closings: { ok: true, today: ymd(0), rows: rows7 } }, { phone: true }).indexOf('>2 more closings<') !== -1);
    // columns-ready: a fresh worker context whose first ALTER of "notes" fails; the next request adds it
    const c2 = Object.assign({}, ctx); c2.globalThis = c2; vm.createContext(c2);
    new vm.Script(src.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__T2 = { handleAdminTransactions };\n', { filename: 'worker2.js' }).runInContext(c2);
    const s2 = new DatabaseSync(':memory:'); s2.exec("CREATE TABLE oih_closings (id INTEGER PRIMARY KEY AUTOINCREMENT, client_name TEXT NOT NULL, address TEXT, close_date TEXT NOT NULL, status TEXT NOT NULL, inquiry_id INTEGER, outcome TEXT, removed_at INTEGER, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, created_by TEXT, updated_by TEXT)");
    let failNotes = true, alters = 0;
    const db2 = { prepare(sql) { let a = []; const st = { bind(...b2) { a = b2.map(conv); return st; },
      async run() { if (/^ALTER/.test(sql)) { alters++; if (failNotes && / notes /.test(sql)) { failNotes = false; throw new Error('D1 transient'); } } const r = s2.prepare(sql).run(...a); return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }; },
      async all() { return { results: s2.prepare(sql).all(...a).map((o) => Object.assign({}, o)) }; }, async first() { const r = s2.prepare(sql).get(...a); return r ? Object.assign({}, r) : null; } }; return st; } };
    const env2 = { BLOG_KV: kv, OIH_DB: db2 };
    await c2.__T2.handleAdminTransactions(req('/api/admin/closings'), env2);
    assert.equal(s2.prepare("SELECT name FROM pragma_table_info('oih_closings')").all().filter((x) => x.name === 'notes').length, 0, 'notes failed first');
    await c2.__T2.handleAdminTransactions(req('/api/admin/closings'), env2);
    assert.equal(s2.prepare("SELECT name FROM pragma_table_info('oih_closings')").all().filter((x) => x.name === 'notes').length, 1, 'retried on next request');
    const before3 = alters; await c2.__T2.handleAdminTransactions(req('/api/admin/closings'), env2); assert.equal(alters, before3, 'no ALTER once all 13 are confirmed');
  });

  await check('Transactions (L): remove order: L --remove restores the exact bytes; D, B and F --remove refuse (exit 3) while L is applied; L re-apply = no change', async () => {
    const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'oih-l-order-')), f = path.join(dir, 'w.js');
    const run = (script, flag) => { try { cp.execFileSync('python3', [path.join(__dirname, script), f].concat(flag ? [flag] : []), { stdio: 'pipe' }); return 0; } catch (e) { return e.status; } };
    try {
      for (const p of ['patch_admin_redesign_d_closings.py', 'patch_admin_redesign_b_today.py', 'patch_admin_redesign_f_sidebar.py']) { fs.writeFileSync(f, src); assert.equal(run(p, '--remove'), 3, p + ' --remove under L'); }
      fs.writeFileSync(f, src); assert.equal(run('patch_admin_redesign_l_transactions.py'), 0); assert.equal(fs.readFileSync(f, 'utf8'), src, 'L re-apply changed the file');
      // Phase N stacked on L (2026-12-02): L refuses --remove while N is applied; take N out first, then check L on that base.
      if (src.indexOf('ADMIN-REDESIGN-N:BEGIN') !== -1) { assert.equal(run('patch_admin_redesign_l_transactions.py', '--remove'), 3, 'L --remove under N'); assert.equal(run('patch_admin_redesign_n_goals.py', '--remove'), 0); src = fs.readFileSync(f, 'utf8'); }
      assert.equal(run('patch_admin_redesign_l_transactions.py', '--remove'), 0);
      const out = fs.readFileSync(f, 'utf8'); assert(out.indexOf('ADMIN-REDESIGN-L:') === -1, 'L markers left');
      assert.equal(run('patch_admin_redesign_l_transactions.py'), 0); assert.equal(fs.readFileSync(f, 'utf8'), src, 'remove + apply round trip');
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });
};
