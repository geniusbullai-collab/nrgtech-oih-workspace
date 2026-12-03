// OIH admin (2026-12-01): checks for _checks/patch_admin_today_blog_window.py (Today's "Blog posts" row counts the last
// 30 days and says so). Runs only when applied. Offline: D1, KV and WordPress are mocked; nothing is fetched or written.
'use strict';
module.exports = async function adminBlogWindowSmoke({ check, vm, assert, src, inlineScriptsParse }) {
  if (src.indexOf('// TODAY-BLOG-30D:BEGIN const') === -1) {
    console.log('  SKIP  Today blog 30-day window: not applied to this worker.js (see _checks/patch_admin_today_blog_window.py)');
    return;
  }
  const NAMES = ['handleAdminToday', 'todayZone', 'TODAY_BLOG_WINDOW_DAYS', 'TODAY_ADMIN_JS', 'BX_ADMIN_JS', 'CL_ADMIN_JS', 'G_ADMIN_JS', 'renderAdminDashboardPage', 'FALLBACK_CHROME'];
  const ctx = { console: { log() {}, error() {}, warn() {} }, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, crypto: require('crypto').webcrypto, Intl,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: {} } };
  ctx.globalThis = ctx; vm.createContext(ctx);
  new vm.Script(src.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__T = {' + NAMES.map((n) => `${n}: typeof ${n} === "undefined" ? undefined : ${n}`).join(',') + '};\n', { filename: 'worker.js' }).runInContext(ctx);
  const T = ctx.__T;
  const srcBlog = src.slice(src.indexOf('async function todayLoadBlog(request, env, z) {'), src.indexOf('async function todayLoadMarketUpdate'));

  // Monday 1 Dec 2026, 9:00 Ottawa (14:00Z): "this week" is 9 hours old, the 30-day window starts 2 Nov 00:00 Ottawa (05:00Z).
  const NOW = Date.parse('2026-12-01T14:00:00Z'), H = 3600000, D = 24 * H;
  const LOGIN = 'narges@ottawaidealhomes.ca';
  let kvWrites = 0, fetchCalls = 0, blogCalls = 0;
  const kv = { async get(k) { if (k === 'admin:session:tok') return LOGIN; if (k === 'admin:user:' + LOGIN) return JSON.stringify({ name: 'Narges', email: LOGIN }); return null; }, async put() { kvWrites++; }, async delete() { kvWrites++; } };
  const appState = new Map();
  const db = { prepare(q) { let a = []; const st = { bind(...b) { a = b; return st; },
    async run() { if (/^INSERT INTO app_state/.test(q)) appState.set(a[0], { value: a[1], expires_at: a[2] }); if (/^DELETE FROM app_state/.test(q)) appState.delete(a[0]); return { meta: { changes: 0 } }; },
    async first() { if (/FROM app_state WHERE key = \?/.test(q)) return appState.get(a[0]) || null; return null; },
    async all() { return { results: [] }; } }; return st; } };
  const env = { BLOG_KV: kv, OIH_DB: db };
  ctx.fetch = async () => { fetchCalls++; return new Response('{}', { status: 500 }); };
  const iso = (t) => new Date(t).toISOString();
  let posts = [];
  ctx.handleAdminBlogPosts = async () => { blogCalls++; if (posts === 'disconnected') return new Response(JSON.stringify({ error: 'wordpress_not_connected' }), { status: 409 }); return new Response(JSON.stringify({ posts }), { headers: { 'content-type': 'application/json' } }); };
  const req = () => new Request('https://ottawaidealhomes.ca/api/admin/today?fresh=1', { headers: { cookie: 'admin_session=tok' } });
  const today = async () => (await T.handleAdminToday(req(), env, { waitUntil() {} }, { now: NOW, timeoutMs: 1500 })).json();

  const els = {};
  const pctx = { console: { log() {}, error() {} }, Intl, Date, Math, JSON, String, Number, Object, Array, isFinite, parseInt,
    window: { matchMedia: () => ({ matches: false }) }, MutationObserver: function () { return { observe() {} }; },
    document: { getElementById: (id) => els[id] || null, querySelector: () => null, addEventListener() {}, visibilityState: 'visible', querySelectorAll: () => [] } };
  pctx.globalThis = pctx; vm.createContext(pctx);
  new vm.Script(T.TODAY_ADMIN_JS + '\n' + (T.BX_ADMIN_JS || '') + '\n' + (T.CL_ADMIN_JS || '') + '\n' + (T.G_ADMIN_JS || ''), { filename: 'today-admin.js' }).runInContext(pctx);
  const page = (d) => pctx.tdPageHtml(Object.assign({ buyers: { ok: true, count: 0, addedThisMonth: 0, rows: [] }, closings: { ok: true, rows: [], count30: 0, next: null } }, d), { now: NOW });

  await check('Blog window: swaps in place; 30-day constant; "this week" boundary gone from todayLoadBlog; page strings carry the window; inline scripts parse; template-safe', () => {
    for (const n of ['const', 'keys']) assert(src.indexOf('TODAY-BLOG-30D:BEGIN ' + n) !== -1, 'block missing: ' + n);
    for (const n of ['return', 'render']) assert(src.indexOf('/* TODAY-BLOG-30D:BEGIN ' + n + ' */') !== -1, 'inline swap missing: ' + n);
    assert.equal(T.TODAY_BLOG_WINDOW_DAYS, 30);
    assert(srcBlog.indexOf('z.weekStart') === -1, 'todayLoadBlog still counts from the start of the week');
    assert(srcBlog.indexOf('z.dayStart - (TODAY_BLOG_WINDOW_DAYS - 1) * 86400000') !== -1, 'window start');
    assert.equal(pctx.tdT('t.mkt.blog_val_nogoal', { n: 8, days: 30 }), '8 published in 30 days');
    assert.equal(pctx.tdT('t.mkt.blog_val', { n: 3, goal: 4, days: 30 }), '3 of 4 in 30 days');
    const html = T.renderAdminDashboardPage(T.FALLBACK_CHROME, { name: 'Narges' });
    assert(inlineScriptsParse(html, 'admin dashboard (blog window)') >= 1);
    for (const t of [T.TODAY_ADMIN_JS]) assert(t.indexOf('\\') === -1 && t.indexOf('`') === -1 && t.indexOf('${') === -1, 'template-literal rule broken');
  });

  await check('Blog window: Monday morning with 3 posts in the last 30 days (one just inside the boundary, one just outside, a draft, one 40 days old) counts 3, not 0; windowDays travels to the page: "3 published in 30 days"', async () => {
    const z = T.todayZone(NOW);
    assert.equal(z.weekStart, Date.parse('2026-11-30T05:00:00Z'), 'fixture: week starts Monday 00:00 Ottawa');
    const since = z.dayStart - 29 * D; assert.equal(since, Date.parse('2026-11-02T05:00:00Z'));
    posts = [
      { status: 'publish', date: iso(NOW - 2 * H) }, { status: 'publish', date: iso(NOW - 9 * D) }, { status: 'publish', date: iso(since + H) },
      { status: 'publish', date: iso(since - H) }, { status: 'draft', date: iso(NOW - H) }, { status: 'pending', date: iso(NOW - 2 * D) }, { status: 'publish', date: iso(NOW - 40 * D) },
    ];
    appState.clear(); blogCalls = 0;
    const j = await today();
    assert.deepEqual(JSON.parse(JSON.stringify(j.marketing.blog)), { ok: true, n: 3, windowDays: 30, goal: null }, 'blog: ' + JSON.stringify(j.marketing.blog));
    assert.equal(blogCalls, 1);
    const weekly = posts.filter((p) => p.status === 'publish' && Date.parse(p.date) >= z.weekStart).length; assert.equal(weekly, 1, 'fixture: the old rule would have said 1');
    const html = page(j);
    assert(html.indexOf('3 published in 30 days') !== -1, 'row text: ' + (html.match(/Blog posts<\/span><b[^>]*>[^<]*</) || [''])[0]);
    assert(html.indexOf('>3 published<') === -1 && html.indexOf('0 published') === -1, 'old wording');
    assert.equal(kvWrites, 0, 'KV write'); assert.equal(fetchCalls, 0, 'network call');
  });

  await check('Blog window: nothing in 30 days says "0 published in 30 days"; goal variant; not_connected error state unchanged; a 100-post page is counted as given', async () => {
    posts = [{ status: 'publish', date: iso(NOW - 31 * D) }];
    appState.clear(); let j = await today();
    assert.deepEqual(JSON.parse(JSON.stringify(j.marketing.blog)), { ok: true, n: 0, windowDays: 30, goal: null });
    assert(page(j).indexOf('0 published in 30 days') !== -1);
    assert(page({ marketing: { blog: { ok: true, n: 2, goal: 4, windowDays: 30 } } }).indexOf('2 of 4 in 30 days') !== -1, 'goal variant');
    assert(page({ marketing: { blog: { ok: true, n: 5 } } }).indexOf('5 published in 30 days') !== -1, 'older cached answer without windowDays still reads as 30 days');
    posts = 'disconnected'; appState.clear(); j = await today();
    assert.deepEqual(JSON.parse(JSON.stringify(j.marketing.blog)), { ok: false, error: 'not_connected' });
    assert(page(j).indexOf('published in 30 days') === -1, 'no count when not connected');
    posts = Array.from({ length: 100 }, (_, i) => ({ status: 'publish', date: iso(NOW - i * H) })); appState.clear(); j = await today();
    assert.equal(j.marketing.blog.n, 100);
  });
};
