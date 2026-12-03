// OIH admin redesign phase F (2026-11-30): checks for _checks/patch_admin_redesign_f_sidebar.py (sidebar headings,
// Contacts & Occasions). Runs only when F is applied. The grouping script runs against a small fake DOM built from the
// rendered sidebar, so the check sees the real order the browser will show (and the phone drawer, which is the sidebar).
'use strict';
module.exports = async function adminSidebarSmoke({ check, vm, assert, src, inlineScriptsParse }) {
  if (src.indexOf('ADMIN-REDESIGN-F:BEGIN') === -1) {
    console.log('  SKIP  Sidebar headings (phase F): not applied to this worker.js (see _checks/patch_admin_redesign_f_sidebar.py)');
    return;
  }
  const ctx = { console: { log() {}, error() {}, warn() {} }, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, crypto: require('crypto').webcrypto, Intl,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: {} } };
  ctx.globalThis = ctx; vm.createContext(ctx);
  new vm.Script(src.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__T = { renderAdminDashboardPage, FALLBACK_CHROME };\n', { filename: 'worker.js' }).runInContext(ctx);
  const html = ctx.__T.renderAdminDashboardPage(ctx.__T.FALLBACK_CHROME, { name: 'Narges' });
  const sidebar = html.slice(html.indexOf('<div class="admin-nav">'), html.indexOf('<div class="admin-user-row">'));
  const script = sidebar.slice(sidebar.indexOf('<script>') + 8, sidebar.indexOf('</script>'));
  const panels = (html.match(/<div class="admin-panel[^"]*" data-panel-content="([a-zA-Z]+)"/g) || []).map((x) => x.match(/data-panel-content="([a-zA-Z]+)"/)[1]);

  // A small DOM tree: element nodes with children, so group wrappers (phase J, F2) nest like the browser's.
  function el(props) {
    const n = Object.assign({ cls: '', panel: null, attrs: {}, children: [], parent: null, textContent: '', id: '' }, props || {});
    n.appendChild = (c) => { if (c.parent) c.parent.children.splice(c.parent.children.indexOf(c), 1); c.parent = n; n.children.push(c); return c; };
    n.setAttribute = (k, v) => { n.attrs[k] = String(v); };
    n.getAttribute = (k) => (k === 'data-panel' ? n.panel : (n.attrs[k] == null ? null : n.attrs[k]));
    n.all = () => n.children.reduce((a, c) => a.concat([c], c.all()), []);
    n.querySelector = (sel) => { const m = sel.match(/data-panel="([a-zA-Z]+)"/); return n.all().find((k) => k.cls === 'admin-nav-item' && k.panel === m[1]) || null; };
    n.querySelectorAll = () => n.all().filter((k) => k.cls === 'admin-nav-item');
    Object.defineProperty(n, 'className', { get: () => n.cls, set: (v) => { n.cls = v; } });
    return n;
  }
  let lastNav = null;
  function run(extra) {
    const nav = el();
    (sidebar.match(/class="admin-nav-item[^"]*" type="button" data-panel="([a-zA-Z]+)"/g) || []).map((x) => x.match(/data-panel="([a-zA-Z]+)"/)[1]).concat(extra || [])
      .forEach((p) => nav.appendChild(el({ cls: 'admin-nav-item', panel: p })));
    const doc = { querySelector: (q) => (q === '.admin-sidebar .admin-nav' ? nav : null), createElement: () => el() };
    const c = { document: doc, Array }; c.globalThis = c; vm.createContext(c);
    new vm.Script(script, { filename: 'nav-groups.js' }).runInContext(c);
    lastNav = nav;
    return nav.all().filter((k) => k.cls === 'admin-nav-item' || k.cls === 'admin-nav-head').map((k) => (k.cls === 'admin-nav-head' ? 'H:' + k.textContent : k.panel));
  }

  await check('Sidebar (F): CLIENTS / BUSINESS / MARKETING (+ Settings) groups in DOM order; NRG Agent right after Inbox with its badge; Today and HAIPA on top; every panel still has its one button; inline scripts parse', () => {
    assert(script.length > 100 && script.indexOf('\\') === -1 && script.indexOf('`') === -1 && script.indexOf('${') === -1, 'nav script missing or template-unsafe');
    assert(inlineScriptsParse(html, 'admin dashboard (F)') >= 2);
    const order = run();
    assert.deepEqual(order, ['today', 'haipa', 'H:Clients', 'inbox', 'nrgAgent', 'livechat', 'subscribers', 'calendar', 'H:Business'].concat(src.indexOf('<!-- ADMIN-REDESIGN-L:BEGIN nav -->') !== -1 ? ['transactions'] : []).concat(['soldListings']).concat(src.indexOf('<!-- ADMIN-REDESIGN-N:BEGIN nav -->') !== -1 ? ['goals'] : []).concat([
      'H:Marketing', 'blog', 'marketUpdate', 'videoStudio', 'googleAds', 'metaAds', 'googleBusiness', 'analytics', 'H:Settings', 'integrations', 'account']), order.join(' '));
    const buttons = order.filter((x) => x.indexOf('H:') !== 0);
    assert.deepEqual(buttons.slice().sort(), panels.slice().sort(), 'every panel reachable from exactly one sidebar button');
    assert(sidebar.indexOf('data-panel="nrgAgent">NRG Agent<span class="admin-nav-badge" id="nrgk-nav-badge"') !== -1, 'NRG Agent badge');
    const later = run(['futureTab']); assert.equal(later[later.length - 1], 'futureTab', 'an unlisted tab stays reachable');
    if (src.indexOf('ADMIN-REDESIGN-J:BEGIN nav-group-head') !== -1) { // phase J (QA F2): each heading names its group
      run();
      const groups = lastNav.all().filter((k) => k.attrs.role === 'group');
      assert.equal(groups.length, 4, 'four labelled groups');
      for (const g of groups) { const h = g.children[0]; assert(h.cls === 'admin-nav-head' && h.id && g.attrs['aria-labelledby'] === h.id, 'group not labelled by its heading'); }
    }
  });

  await check('Sidebar (F): "Subscribers" is "Contacts & Occasions" in the sidebar/drawer (and the phone title) and the panel title; nothing else renamed', () => {
    assert(sidebar.indexOf('data-panel="subscribers">Contacts &amp; Occasions<!-- ADMIN-REDESIGN-F:END nav-contacts --><span class="admin-nav-badge" id="occasions-nav-badge"') !== -1);
    assert(html.indexOf('<h1 class="panel-title">Contacts &amp; Occasions</h1>') !== -1 && sidebar.indexOf('>Subscribers<') === -1);
    for (const label of ['>Inbox<', '>Live Chat<', '>Sold Listings<', '>Market Update<', '>Blog<', '>Calendar<', '>Analytics<', '>Google Ads<', '>Meta Ads<', '>Video Studio<', '>Google Business<', '>Integrations<', '>Account<']) assert(sidebar.indexOf(label) !== -1, 'label changed: ' + label);
  });
};
