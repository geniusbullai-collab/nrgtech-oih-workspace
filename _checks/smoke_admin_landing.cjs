// OIH admin redesign phase E (2026-11-30): checks for _checks/patch_admin_redesign_e_landing.py (Today as the landing
// panel, phone tabs Today · Inbox · Chat · Calendar · More, phase B QA lows L1 + L2). Runs only when E is applied.
// Offline: D1 and the DOM are mocked. Own vm context.
'use strict';
module.exports = async function adminLandingSmoke({ check, vm, assert, src, inlineScriptsParse }) {
  if (src.indexOf('ADMIN-REDESIGN-E:BEGIN') === -1) {
    console.log('  SKIP  Today landing (phase E): not applied to this worker.js (see _checks/patch_admin_redesign_e_landing.py)');
    return;
  }
  const NAMES = ['renderAdminDashboardPage', 'FALLBACK_CHROME', 'logInquiryActivity', 'todayLoadInquiries', 'todayZone', 'TODAY_CACHE_KEY', 'TODAY_ADMIN_JS', 'BX_ADMIN_JS', 'CL_ADMIN_JS', 'G_ADMIN_JS'];
  const ctx = { console: { log() {}, error() {}, warn() {} }, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, crypto: require('crypto').webcrypto, Intl,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: {} },
    fetch: async () => new Response('{}', { status: 500 }) };
  ctx.globalThis = ctx; vm.createContext(ctx);
  new vm.Script(src.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__T = {' + NAMES.map((n) => `${n}: typeof ${n} === "undefined" ? undefined : ${n}`).join(',') + '};\n', { filename: 'worker.js' }).runInContext(ctx);
  const T = ctx.__T;
  const sql = [];
  const db = { prepare(q) { let a = []; const st = { bind(...b) { a = b; st.args = b; return st; }, async run() { sql.push([q, a]); return { meta: { changes: 1 } }; }, async first() { sql.push([q, a]); return null; }, async all() { sql.push([q, a]); return { results: [] }; } }; return st; } };
  const env = { OIH_DB: db };

  await check('Today landing (E): /admin opens on Today (one active nav item and panel), phone title Today, tabs Today · Inbox · Chat · Calendar · More, HAIPA in the top bar and sidebar only; digest deep link kept; inline scripts parse', () => {
    const html = T.renderAdminDashboardPage(T.FALLBACK_CHROME, { name: 'Narges' });
    assert(inlineScriptsParse(html, 'admin dashboard (E)') >= 1);
    assert.equal((html.match(/class="admin-nav-item active"/g) || []).length, 1); assert(html.indexOf('class="admin-nav-item active" type="button" data-panel="today">Today</button>') !== -1);
    assert.equal((html.match(/class="admin-panel active"/g) || []).length, 1); assert(html.indexOf('<div class="admin-panel active" data-panel-content="today">') !== -1);
    assert(html.indexOf('<span class="m-title" id="m-title">Today</span>') !== -1, 'phone title');
    const bar = html.slice(html.indexOf('<nav class="m-tabbar"'), html.indexOf('</nav>', html.indexOf('<nav class="m-tabbar"')));
    assert.deepEqual((bar.match(/data-m-panel="([a-zA-Z]+)"/g) || []).map((x) => x.slice(14, -1)), ['today', 'inbox', 'livechat', 'calendar'], 'tab order');
    assert(bar.indexOf('id="m-more-btn"') !== -1 && bar.indexOf('>Today</button>') !== -1 && bar.indexOf('class="m-tab active" data-m-panel="today"') !== -1);
    assert(bar.indexOf('data-m-panel="haipa"') === -1, 'HAIPA left the tab bar');
    assert(!/<[a-z][^<>]*<!-- ADMIN-REDESIGN-/.test(html), 'a marker comment sits inside an HTML tag');
    assert(html.indexOf('id="m-top-haipa"') !== -1 && html.indexOf('data-panel="haipa">HAIPA') !== -1, 'HAIPA still in the top bar and the sidebar');
    assert(html.indexOf("    activatePanel('today');\n  }\n})();") !== -1 && html.indexOf("if (location.hash === '#subscribers/occasions')") !== -1, 'first panel');
  });

  await check('Today landing (E) L1: every logged inquiry action clears the Today D1 cache (no KV); opening Today always re-reads, painting the last copy first', async () => {
    sql.length = 0;
    await T.logInquiryActivity(env, { inquiryId: 1, email: 'a@nrgtech.ca', type: 'status_change', detail: 'x', actor: 'narges@ottawaidealhomes.ca' });
    assert(sql.some(([q, a]) => /^DELETE FROM app_state WHERE key = \?/.test(q) && a[0] === T.TODAY_CACHE_KEY), 'cache not cleared');
    let fetched = 0; const root = { innerHTML: '', addEventListener() {} };
    const pctx = { console: { log() {}, error() {} }, setTimeout() {}, window: { matchMedia: () => ({ matches: false }) }, MutationObserver: function () { return { observe() {} }; },
      fetch: () => { fetched++; return new Promise(() => {}); },
      document: { getElementById: (id) => (id === 'td-root' ? root : null), querySelector: () => null, addEventListener() {}, visibilityState: 'visible' } };
    pctx.globalThis = pctx; vm.createContext(pctx);
    new vm.Script(T.TODAY_ADMIN_JS + '\n' + (T.BX_ADMIN_JS || '') + '\n' + (T.CL_ADMIN_JS || '') + '\n' + (T.G_ADMIN_JS || ''), { filename: 'today.js' }).runInContext(pctx);
    pctx.tdState.data = { ok: true, at: Date.now(), admin: { firstName: 'Narges' }, needs: { rows: [] }, inquiries: { ok: true, cards: {}, stages: {}, sources: [] } };
    pctx.tdState.loadedAt = Date.now();
    pctx.todayOnOpen();
    assert.equal(fetched, 1, 'fresh data was not re-read'); assert(root.innerHTML.indexOf('Good') !== -1, 'last copy not painted first');
  });

  await check('Today landing (E) L2: in January the inquiries read reaches back 30 days (last December counts in 7 / 30 days)', async () => {
    const now = Date.parse('2027-01-10T15:00:00Z'), z = T.todayZone(now);
    sql.length = 0;
    await T.todayLoadInquiries(env, z, now);
    const q = sql.find(([s]) => /FROM inquiries WHERE \(status NOT IN/.test(s));
    assert(q, 'query not run'); assert.equal(q[1][0], now - 30 * 86400000); assert(q[1][0] < z.yearStart);
    const july = Date.parse('2027-07-10T15:00:00Z'); sql.length = 0;
    await T.todayLoadInquiries(env, T.todayZone(july), july);
    assert.equal(sql.find(([s]) => /FROM inquiries WHERE \(status NOT IN/.test(s))[1][0], T.todayZone(july).yearStart, 'mid-year still reads from 1 January');
  });
};
