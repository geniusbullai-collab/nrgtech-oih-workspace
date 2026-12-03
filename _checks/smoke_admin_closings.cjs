// OIH admin redesign phase D (2026-11-30): checks for _checks/patch_admin_redesign_d_closings.py (Closing soon).
// Runs only when D is applied; otherwise one SKIP line. Offline: D1 (an in-memory oih_closings), KV and the DOM are
// mocked; nothing is fetched, written or sent. Own vm context. Test names only.
'use strict';
module.exports = async function adminClosingsSmoke({ check, vm, assert, src, inlineScriptsParse }) {
  if (src.indexOf('// ADMIN-REDESIGN-D:BEGIN server') === -1) {
    console.log('  SKIP  Closing soon (phase D): not applied to this worker.js (see _checks/patch_admin_redesign_d_closings.py)');
    return;
  }
  const NAMES = ['clBuildPanel', 'clLoad', 'handleAdminClosings', 'handleAdminToday', 'todayZone', 'TODAY_CACHE_KEY', 'TODAY_ADMIN_JS', 'BX_ADMIN_JS', 'CL_ADMIN_JS', 'G_ADMIN_JS', 'renderAdminDashboardPage', 'FALLBACK_CHROME'];
  const ctx = { console: { log() {}, error() {}, warn() {} }, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, crypto: require('crypto').webcrypto, Intl,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: {} } };
  ctx.globalThis = ctx; vm.createContext(ctx);
  new vm.Script(src.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__T = {' + NAMES.map((n) => `${n}: typeof ${n} === "undefined" ? undefined : ${n}`).join(',') + '};\n', { filename: 'worker.js' }).runInContext(ctx);
  const T = ctx.__T;
  const block = (name) => { const b = src.indexOf('ADMIN-REDESIGN-D:BEGIN ' + name); const e = src.indexOf('ADMIN-REDESIGN-D:END ' + name); return b === -1 || e === -1 ? '' : src.slice(b, e); };

  const NOW = Date.parse('2026-11-30T14:00:00Z'); // Monday 9:00 Ottawa
  const LOGIN = 'narges@ottawaidealhomes.ca';
  let kvWrites = 0, nextId = 1, created = '', likeBind = null, likeThrows = false;
  const rows = new Map(), appState = new Map();
  const kv = { async get(k) { if (k === 'admin:session:tok') return LOGIN; if (k === 'admin:user:' + LOGIN) return JSON.stringify({ name: 'Narges', email: LOGIN }); return null; }, async put() { kvWrites++; }, async delete() { kvWrites++; } };
  const db = { prepare(sql) { let a = []; const st = {
    bind(...b) { a = b; return st; },
    async run() {
      if (/^CREATE TABLE IF NOT EXISTS oih_closings/.test(sql)) created = sql;
      if (/^INSERT INTO oih_closings/.test(sql)) { const id = nextId++; rows.set(id, { id, client_name: a[0], address: a[1], close_date: a[2], status: a[3], inquiry_id: a[4], outcome: null, removed_at: null, created_at: a[5] }); return { meta: { changes: 1, last_row_id: id } }; }
      if (/^UPDATE oih_closings/.test(sql)) {
        const id = a[a.length - 1], r = rows.get(id);
        if (!r || r.removed_at) return { meta: { changes: 0 } };
        if (/SET client_name/.test(sql)) Object.assign(r, { client_name: a[0], address: a[1], close_date: a[2], status: a[3], inquiry_id: a[4] });
        else if (/SET outcome/.test(sql)) r.outcome = a[0];
        else if (/SET removed_at/.test(sql)) r.removed_at = a[0];
        return { meta: { changes: 1 } };
      }
      if (/^INSERT INTO app_state/.test(sql)) appState.set(a[0], { value: a[1], expires_at: a[2] });
      if (/^DELETE FROM app_state/.test(sql)) appState.delete(a[0]);
      return { meta: { changes: 0 } }; },
    async first() { if (/FROM app_state WHERE key = \?/.test(sql)) return appState.get(a[0]) || null; return null; },
    async all() {
      if (/FROM oih_closings WHERE removed_at IS NULL/.test(sql)) return { results: Array.from(rows.values()).filter((r) => !r.removed_at).sort((x, y) => (x.close_date < y.close_date ? -1 : 1)) };
      if (/lower\(name\) LIKE \?/.test(sql)) { likeBind = a[0]; if (likeThrows) throw new Error('LIKE or GLOB pattern too complex'); } if (/lower\(name\) LIKE \?/.test(sql)) return { results: [{ id: 77, name: 'Client A', email: 'a@nrgtech.ca', category: 'listing_inquiry', created_at: NOW - 86400000, details_json: '{"address":"14 Sample Lane, Barrhaven"}' }] };
      return { results: [] }; } }; return st; } };
  const env = { BLOG_KV: kv, OIH_DB: db };
  ctx.fetch = async () => new Response('{}', { status: 500 });
  const req = (path, body) => new Request('https://ottawaidealhomes.ca' + path, body ? { method: 'POST', headers: { cookie: 'admin_session=tok', 'content-type': 'application/json' }, body: JSON.stringify(body) } : { headers: { cookie: 'admin_session=tok' } });
  const post = async (body) => { const r = await T.handleAdminClosings(req('/api/admin/closings', body), env); return { status: r.status, j: await r.json() }; };
  const seed = (client, date, status, extra) => { const id = nextId++; rows.set(id, Object.assign({ id, client_name: client, address: '1 ' + client.split(' ')[1] + ' St, Kanata', close_date: date, status, inquiry_id: null, outcome: null, removed_at: null }, extra || {})); return id; };

  const pctx = { console: { log() {}, error() {} }, setTimeout() {}, window: { matchMedia: () => ({ matches: false }) }, MutationObserver: function () { return { observe() {} }; },
    document: { getElementById: () => null, querySelector: () => null, addEventListener() {}, visibilityState: 'visible' } };
  pctx.globalThis = pctx; vm.createContext(pctx);
  new vm.Script(T.TODAY_ADMIN_JS + '\n' + (T.BX_ADMIN_JS || '') + '\n' + T.CL_ADMIN_JS + '\n' + (T.G_ADMIN_JS || ''), { filename: 'today+closings.js' }).runInContext(pctx);

  await check('Closing soon (D): blocks + inline swaps, route, dashboard inline scripts parse, page code template-safe, and NO price anywhere (table, rows, page)', async () => {
    for (const n of ['server', 'today-start', 'today-merge', 'admin-js', 'needs-text', 'kpi', 'act', 'css', 'routes']) assert(block(n), 'block missing: ' + n);
    for (const n of ['layout', 'layout-tail']) assert(src.indexOf('/* ADMIN-REDESIGN-D:BEGIN ' + n + ' */') !== -1, 'inline swap missing: ' + n);
    assert(inlineScriptsParse(T.renderAdminDashboardPage(T.FALLBACK_CHROME, { name: 'Narges' }), 'admin dashboard (D)') >= 1);
    for (const t of [T.CL_ADMIN_JS, block('css'), block('kpi'), block('act'), block('needs-text')]) assert(t.indexOf('\\') === -1 && t.indexOf('`') === -1 && t.indexOf('${') === -1, 'template-literal rule broken');
    await T.handleAdminClosings(req('/api/admin/closings'), env);
    assert(created && !/price/i.test(created), 'oih_closings must have no price column: ' + created);
    assert(!/price|volume|\$/i.test(T.CL_ADMIN_JS.split('\n').filter((l) => l.trim().indexOf('//') !== 0).join('\n')), 'a price, volume or $ in the page script code');
  });

  await check('Closing soon (D): /api/admin/closings is admin-only (401 GET + POST); validation (client, date, status from the 4-word list) 400; unknown id 404', async () => {
    assert.equal((await T.handleAdminClosings(new Request('https://ottawaidealhomes.ca/api/admin/closings'), env)).status, 401);
    assert.equal((await T.handleAdminClosings(new Request('https://ottawaidealhomes.ca/api/admin/closings', { method: 'POST', body: '{}' }), env)).status, 401);
    let r = await post({ action: 'save', client: '', closeDate: '2026-12-40', status: 'financing' });
    assert.equal(r.status, 400); assert.deepEqual(Array.from(r.j.errors), ['client', 'date', 'status']);
    r = await post({ action: 'save', id: 999, client: 'Client Z', closeDate: '2026-12-01', status: 'firm' }); assert.equal(r.status, 404);
    assert.equal((await post({ action: 'remove', id: 999 })).status, 404); assert.equal((await post({ action: 'nope' })).status, 400);
    assert.equal(rows.size, 0);
  });

  await check('Closing soon (D): add, edit, mark closed, fell through, remove = soft delete (row kept); every change clears the Today cache; no KV', async () => {
    appState.set(T.TODAY_CACHE_KEY, { value: '{}', expires_at: Date.now() + 60000 });
    let r = await post({ action: 'save', client: 'Client 3', address: '14 Sample Lane, Barrhaven', closeDate: '2026-12-02', status: 'lawyer', inquiryId: 77 });
    assert(r.j.ok && r.j.id); const id = r.j.id; assert(!appState.has(T.TODAY_CACHE_KEY), 'Today cache not cleared');
    assert.equal(rows.get(id).inquiry_id, 77);
    r = await post({ action: 'save', id, client: 'Client 3', address: '', closeDate: '2026-12-03', status: 'conditional' }); assert(r.j.ok);
    assert.equal(rows.get(id).close_date, '2026-12-03'); assert.equal(rows.get(id).address, null);
    r = await post({ action: 'outcome', id, outcome: 'fell_through' }); assert.equal(r.j.outcome, 'fell_through');
    r = await post({ action: 'outcome', id, outcome: null }); assert.equal(r.j.outcome, null);
    r = await post({ action: 'remove', id }); assert(r.j.removed); assert(rows.has(id) && rows.get(id).removed_at, 'soft delete keeps the row');
    const g = await (await T.handleAdminClosings(req('/api/admin/closings'), env)).json(); assert.equal(g.rows.length, 0, 'removed rows leave the lists');
    const s = await (await T.handleAdminClosings(req('/api/admin/closings?q=Cli'), env)).json(); assert.equal(s.inquiries[0].address, '14 Sample Lane, Barrhaven');
    assert.equal(kvWrites, 0); rows.clear();
  });

  await check('Closing soon (D): panel order (upcoming by date, then past/closed newest first; 7-day keep; fell through out), 30-day card, Needs rows rank 3 (red = today/tomorrow with a condition open)', () => {
    seed('Client A', '2026-11-30', 'lawyer'); seed('Client B', '2026-12-01', 'inspection'); seed('Client C', '2026-12-02', 'conditional'); seed('Client D', '2026-12-15', 'firm');
    seed('Client E', '2027-01-08', 'firm'); seed('Client F', '2026-11-26', 'firm'); seed('Client G', '2026-11-20', 'firm'); seed('Client H', '2026-12-03', 'firm', { outcome: 'fell_through' });
    seed('Client I', '2026-12-05', 'firm', { outcome: 'closed' }); seed('Client J', '2026-12-04', 'firm', { removed_at: 1 });
    const p = T.clBuildPanel(Array.from(rows.values()).filter((r) => !r.removed_at), '2026-11-30');
    assert.deepEqual(p.rows.map((r) => r.client + (r.past ? '*' : '')), ['Client A', 'Client B', 'Client C', 'Client D', 'Client E', 'Client I*', 'Client F*']);
    assert.equal(p.count30, 4); assert.equal(p.next, '2026-11-30');
    assert.deepEqual(p.needs.map((n) => n.client + ':' + n.days + ':' + n.tone), ['Client A:0:amber', 'Client B:1:red', 'Client C:2:amber']);
    assert(p.needs.every((n) => n.rank === 3));
  });

  await check('Closing soon (D): Today answer carries closings; the three Needs rows sit at rank 3 (after client replies, before reports)', async () => {
    ctx.fetchCalendlyEvents = async () => []; ctx.fubUpcomingOccasions = async () => ({ occasions: [] }); ctx.fetchMyListingLive = async () => null; ctx.handleAdminBlogPosts = async () => new Response('{"posts":[]}');
    ctx.googleAdsQuery = async () => []; ctx.metaGraph = async () => ({ data: [] }); ctx.metaConfigured = () => false; ctx.loadMarketUpdate = async () => ({ isDefault: true });
    appState.clear();
    const j = await (await T.handleAdminToday(req('/api/admin/today'), env, {}, { now: NOW })).json();
    assert(j.closings.ok && j.closings.today === '2026-11-30' && j.closings.count30 === 4 && j.closings.rows.length === 7);
    const ranks = j.needs.rows.map((r) => r.rank); assert.deepEqual(ranks.filter((x) => x === 3).length, 3);
    assert(ranks.every((x, i) => i === 0 || x >= ranks[i - 1]), 'ranks ascend: ' + ranks);
    // Phase L (2026-12-02, Roozbeh) adds an optional sale price and commission on purpose: the no-price rule holds only without L.
    if (src.indexOf('// ADMIN-REDESIGN-L:BEGIN server') === -1) assert(!JSON.stringify(j.closings).match(/price/i), 'no price in the answer');
  });

  await check('Closing soon (D): page — card after Active listings, panel between My listings and Where leads, Today/year dates, amber words, Closed with check, cap 6/5, empty pill, error keeps + Add; Needs text; the sheet (4 status chips, edit-only actions, no price)', () => {
    const c = T.clBuildPanel(Array.from(rows.values()).filter((r) => !r.removed_at), '2026-11-30');
    const d = { ok: true, at: NOW, admin: { firstName: 'Narges' }, inquiries: { ok: true, cards: { newCount: {}, notReplied: {}, waiting: {} }, stages: { new: 1 }, sources: [] },
      needs: { ok: true, rows: c.needs.map((n, i) => Object.assign({ sort: 3000 + i }, n)) }, schedule: { ok: true, events: [] },
      listings: { ok: true, items: [{ address: '1 A St', days: 3 }], activeCount: 1, over30: 0, daysKnown: true }, marketing: {}, touch: { ok: true, next7: 0 },
      buyers: { ok: true, count: 0, addedThisMonth: 0, rows: [] }, closings: { ok: true, today: '2026-11-30', rows: JSON.parse(JSON.stringify(c.rows)), count30: c.count30, next: c.next } };
    const html = pctx.tdPageHtml(d, { now: NOW });
    const at = (s) => { const i = html.indexOf(s); assert(i !== -1, 'missing: ' + s); return i; };
    assert(at('<span class="td-k">Active listings</span>') < at('<span class="td-k">Closing in 30 days</span>'), 'card order'); at('Next: Nov 30');
    assert(at('My listings') < at('>Closing soon</h2>') && at('>Closing soon</h2>') < at('Where leads came from') && at('Where leads came from') < at('Marketing this week') && at('Marketing this week') < at('Stay in touch'), 'section order');
    at('Today · Client A'); at('Jan 8, 2027 · Client E'); at('cl-amber">Inspection pending'); at('Client B closes tomorrow'); at('1 B St, Kanata · Inspection pending'); at('Client C closes in 2 days');
    const card = html.slice(html.indexOf('cl-card'), html.indexOf('Where leads came from'));
    assert.equal((card.match(/<button type="button" class="cl-row/g) || []).length, 6); at('1 more closings'); assert(card.indexOf('>Closed</span>') !== -1 || card.indexOf('Closed</span>') !== -1);
    const ph = pctx.tdPageHtml(d, { now: NOW, phone: true }); const pc = ph.slice(ph.indexOf('cl-card'), ph.indexOf('Where leads came from'));
    assert.equal((pc.match(/<button type="button" class="cl-row/g) || []).length, 5); assert(pc.indexOf('2 more closings') !== -1);
    const empty = pctx.tdPageHtml(Object.assign({}, d, { closings: { ok: true, today: '2026-11-30', rows: [], count30: 0, next: null } }), { now: NOW });
    assert(empty.indexOf('No closings coming up.') !== -1 && empty.indexOf('data-td-act="cl-add">Add a closing') !== -1 && empty.indexOf('None booked') !== -1, 'empty');
    const err = pctx.tdPageHtml(Object.assign({}, d, { closings: { ok: false } }), { now: NOW }); const ec = err.slice(err.indexOf('cl-card'), err.indexOf('Where leads came from'));
    assert(ec.indexOf('This part couldn’t load.') !== -1 && ec.indexOf('data-td-act="cl-add"') !== -1, 'error keeps + Add');
    const add = pctx.clSheetHtml(null), edit = pctx.clSheetHtml({ id: 4, client: 'Client D', address: '1 D St', closeDate: '2026-12-15', status: 'firm' });
    assert(add.indexOf('Add a closing') !== -1 && add.indexOf('role="radiogroup"') !== -1 && (add.match(/role="radio"/g) || []).length === 4 && add.indexOf('type="date"') !== -1);
    assert(add.indexOf('Mark as closed') === -1 && edit.indexOf('Mark as closed') !== -1 && edit.indexOf('Fell through') !== -1 && edit.indexOf('Remove from list') !== -1 && edit.indexOf('aria-checked="true" data-cl-status="firm"') !== -1);
    assert(!/price/i.test(add + edit), 'no price field');
    assert(edit.indexOf('aria-label="Mark as fell through"') !== -1 && edit.indexOf('Move back to upcoming') === -1, 'fell-through action label');
    const done = pctx.clSheetHtml({ id: 9, client: 'Client I', closeDate: '2026-12-05', status: 'firm', outcome: 'closed' });
    assert(done.indexOf('data-cl-outcome="">Move back to upcoming') !== -1 && done.indexOf('Mark as closed') === -1 && done.indexOf('Remove from list') !== -1, 'undo replaces both outcome buttons');
    for (const t of ['Marked as closed.', 'Moved to Fell through.', 'Back on your upcoming list.']) assert(T.CL_ADMIN_JS.indexOf(t) !== -1, 'toast missing: ' + t);
    assert(add.indexOf('Only you see this list. It isn’t sent to anyone.') !== -1);
  });

  await check('Closing soon (D) QA fixes: D2 impossible close dates rejected; D3 long non-ASCII search stays under 50 bytes and a D1 error returns an empty list; D1 remove order refused (exit 3) while a later phase sits on top', async () => {
    let r = await post({ action: 'save', client: 'Client Z', closeDate: '2026-02-31', status: 'firm' }); assert.equal(r.status, 400); assert.deepEqual(Array.from(r.j.errors), ['date']);
    r = await post({ action: 'save', client: 'Client Z', closeDate: '2028-02-29', status: 'firm' }); assert(r.j.ok, 'leap day'); rows.delete(r.j.id);
    const q = encodeURIComponent('\u0628'.repeat(40));
    let g = await T.handleAdminClosings(req('/api/admin/closings?q=' + q), env); assert.equal(g.status, 200);
    assert(likeBind && Buffer.byteLength(likeBind, 'utf8') <= 50, 'LIKE pattern bytes: ' + (likeBind && Buffer.byteLength(likeBind, 'utf8')));
    likeThrows = true; g = await T.handleAdminClosings(req('/api/admin/closings?q=Client'), env); likeThrows = false;
    assert.equal(g.status, 200); assert.equal((await g.json()).inquiries.length, 0);
    const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'oih-d-order-')), f = path.join(dir, 'w.js');
    const run = (phase, flag) => { fs.writeFileSync(f, src); try { cp.execFileSync('python3', [path.join(__dirname, 'patch_admin_redesign_' + phase + '.py'), f].concat(flag ? [flag] : []), { stdio: 'pipe' }); return 0; } catch (e) { return e.status; } };
    try {
      assert.equal(run('c_buyers', '--remove'), 3, 'C --remove under D'); assert.equal(run('b_today', '--remove'), 3, 'B --remove under C/D');
      assert.equal(run('b_today'), 0, 'B re-apply under C/D = no change'); assert.equal(fs.readFileSync(f, 'utf8'), src, 'B re-apply changed the file');
      assert.equal(run('c_buyers'), 0); assert.equal(fs.readFileSync(f, 'utf8'), src, 'C re-apply changed the file');
      // D refuses too while a later phase (E, F, ...) sits on top (QA E1, 2026-11-30); otherwise it removes cleanly.
      const dOnTop = /ADMIN-REDESIGN-[EFJG]:BEGIN/.test(src);
      assert.equal(run('d_closings', '--remove'), dOnTop ? 3 : 0, 'D --remove');
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });
};
