// OIH admin redesign phase A (2026-11-29): checks for _checks/patch_admin_redesign_a_cma_links.py. They run only when
// the add-on is applied; otherwise one SKIP line. Offline: Browser Rendering, D1 and the admin DOM are mocked; nothing
// is fetched, written or sent. Evaluates its own copy of worker.js so the shared smoke context is untouched.
'use strict';
const F = require('./fixtures_cma_links.cjs');
module.exports = async function cmaLinksSmoke({ check, vm, assert, src, inlineScriptsParse }) {
  if (src.indexOf('ADMIN-REDESIGN-A:BEGIN server') === -1) {
    console.log('  SKIP  CMA comparable links (phase A): not applied to this worker.js (see _checks/patch_admin_redesign_a_cma_links.py)');
    return;
  }
  const NAMES = ['compListingUrl', 'compLinkFillMlsIds', 'cmaCompAddressHtml', 'cmaCompNoteCaption', 'handleAdminValuationComps', 'valuationCompactCandidate', 'generateHomeCmaPdf',
    'renderAdminDashboardPage', 'renderHomeEvaluationPage', 'engineSummaryForClient', 'renderSearchPage', 'FALLBACK_CHROME', 'ADMIN_DASHBOARD_JS', 'NRG_DOCS_ADMIN_JS'];
  const ctx = { console: { log() {}, error() {}, warn() {} }, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, crypto: require('crypto').webcrypto,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: {} } };
  ctx.globalThis = ctx; vm.createContext(ctx);
  new vm.Script(src.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__T = {' + NAMES.map((n) => `${n}: typeof ${n} === "undefined" ? undefined : ${n}`).join(',') + '};\n', { filename: 'worker.js' }).runInContext(ctx);
  const T = ctx.__T;
  const block = (name) => { const m = new RegExp('(?:// |<!-- |/\\* )ADMIN-REDESIGN-A:BEGIN ' + name.replace(/[-]/g, '\\-') + '[^\\n]*\\n([\\s\\S]*?)\\n[^\\n]*ADMIN-REDESIGN-A:END ' + name).exec(src); return m ? m[1] : null; };

  await check('CMA links: a comp links by numeric mlsId (absolute, &mls= display number) and prints MLS® listingId; agent-supplied stays plain with "Agent-supplied sale"', async () => {
    const { a, d } = F.comps();
    assert.equal(T.compListingUrl(a), 'https://ottawaidealhomes.ca/search?mlsId=249855138&mls=X14141344');
    assert.equal(T.compListingUrl(a, { absolute: false }), '/search?mlsId=249855138&mls=X14141344');
    const ah = T.cmaCompAddressHtml(a);
    assert(ah.indexOf('<a class="cma-comp-link" href="https://ottawaidealhomes.ca/search?mlsId=249855138&amp;mls=X14141344">5607 Trudeau Avenue<svg class="cma-comp-arrow"') === 0 && ah.endsWith('</svg></a> <span class="cma-comp-mls">MLS® X14141344</span>'), ah);
    assert.equal(T.cmaCompAddressHtml(d), '22 Private Sale Road (sample) <span class="cma-comp-agent">Agent-supplied sale</span>');
    assert.equal(T.compListingUrl({ id: '249855138', mlsId: 'X14141344' }), null, 'a listingId in the mlsId slot never makes a link');
    assert.equal(T.compListingUrl({ mlsId: '12"><script>' }), null);
    assert.equal(T.cmaCompAddressHtml({ address: '<b>x</b>', mlsId: 1234567 }).indexOf('<b>'), -1, 'address is escaped');
    assert.equal(T.cmaCompAddressHtml({ id: 'X1234567', address: 'No Id Street' }), 'No Id Street <span class="cma-comp-mls">MLS® X1234567</span>', 'no mlsId: plain text, MLS number kept');
  });
  await check('CMA links: missing mlsIds are filled from learning_sales by MLS number in one D1 read (never a write); a D1 failure leaves them unlinked', async () => {
    const { a, c, d } = F.comps(); const D = F.d1();
    assert.equal(await T.compLinkFillMlsIds({ OIH_DB: D.db }, [a, c, d]), 1);
    assert.equal(c.mlsId, '249800002'); assert.equal(a.mlsId, 249855138); assert.equal(d.mlsId, null);
    assert.equal(D.reads.length, 1); assert.equal(D.writes.length, 0);
    assert(/WHERE listing_id IN \(/.test(D.reads[0]) && D.reads[0].indexOf('upper(') === -1, 'the fill must query by the primary key (QA 7): ' + D.reads[0]);
    assert(/\n {2}\/\/ ADMIN-REDESIGN-A:BEGIN engine-fill\n {2}if \(engine && Array\.isArray\(engine\.candidates\)\) await compLinkFillMlsIds\(env, engine\.candidates\);/.test(src), 'engine-fill missing (QA 3)');
    const D2 = F.d1({ fail: true }); const c2 = F.comps().c;
    assert.equal(await T.compLinkFillMlsIds({ OIH_DB: D2.db }, [c2]), 0); assert.equal(c2.mlsId, null);
    assert.equal(await T.compLinkFillMlsIds({}, [F.comps().c]), 0, 'no D1: no throw');
  });
  await check('CMA links: the generated CMA PDF HTML links every comp (cards, Adjustment Grid, Also Considered, Comparable Properties) with absolute URLs, one note line per table', async () => {
    let html = null; const D = F.d1();
    ctx.fetch = async (u, o) => { if (String(u).indexOf('browser-rendering') !== -1) { html = JSON.parse(o.body).html; return new Response(new Uint8Array([37, 80, 68, 70])); } return new Response('', { status: 404 }); };
    const kv = { async get() { return null; }, async put() {}, async delete() {} };
    const url = await T.generateHomeCmaPdf({ CF_BROWSER_RENDERING_TOKEN: 't', CF_ACCOUNT_ID: 'a', BLOG_KV: kv, OIH_DB: D.db }, F.cmaInput());
    assert(url && html, 'no CMA generated');
    const hrefs = (html.match(/<a class="cma-comp-link" href="([^"]*)"/g) || []).map((x) => x.split('href="')[1].slice(0, -1));
    assert(hrefs.length >= 12, 'links: ' + hrefs.length);
    assert(hrefs.every((h) => /^https:\/\/ottawaidealhomes\.ca\/search\?mlsId=\d+&amp;mls=X\d+$/.test(h)), 'relative or malformed link: ' + hrefs.join(' '));
    for (const id of ['249855138', '249800001', '249800002', '249800003', '249900001']) assert(hrefs.some((h) => h.indexOf('mlsId=' + id + '&') !== -1), 'no link for ' + id);
    assert(html.indexOf('>22 Private Sale Road (sample)<svg') === -1, 'agent-supplied sale must not link');
    assert((html.match(/<caption class="cma-comp-note">/g) || []).length >= 3, 'note lines');
    assert(html.indexOf('Sales marked “Agent-supplied sale” come from Narges’s own records') !== -1);
    assert(html.indexOf('<div class="cma-comp-addr"><a class="cma-comp-link"') !== -1, 'comp card banner not linked');
    assert(html.indexOf('.cma-comp-link {') !== -1);
    // map page table links too; the grid fits a letter page and never prints "null km" (Rome, 2026-11-29)
    assert(html.indexOf('<td>1</td><td><a class="cma-comp-link"') !== -1, 'map table not linked');
    assert(html.indexOf('null km') === -1 && html.indexOf('nulld') === -1, 'grid prints null distance');
    assert(html.indexOf('<td>107d</td>') !== -1, 'agent-supplied sale without distance: days only');
    assert(html.indexOf('.cma-table.cma-grid th, .cma-table.cma-grid td { padding:5px 3px; font-size:8.5px; }') !== -1, 'grid fit rule missing');
  });
  await check('CMA links: admin data carries mlsId (valuationCompactCandidate, Look up on MLS) and the versions endpoint fills missing ones', async () => {
    assert.equal(T.valuationCompactCandidate(F.comps().a).mlsId, '249855138');
    assert.equal(T.valuationCompactCandidate(F.comps().d).mlsId, null);
    assert(src.indexOf('listing: { id: listing.id, mlsId: listing.mlsId ?? null, address:') !== -1, 'lookup answer lacks mlsId');
    assert(/\.slice\(0, 40\)\n {4}: \[\];\n {2}\/\/ ADMIN-REDESIGN-A:BEGIN versions-fill\n {2}await compLinkFillMlsIds\(env, candidates\);/.test(src), 'versions endpoint does not fill mlsIds');
  });
  await check('CMA links: GET /api/admin/valuations/comps is admin-only and returns a stored version\'s used comps with links; older versions say not stored', async () => {
    const LOGIN = 'narges@ottawaidealhomes.ca';
    const kv = { async get(k) { if (k === 'admin:session:tok') return LOGIN; if (k === 'admin:user:' + LOGIN) return JSON.stringify({ name: 'Narges', email: LOGIN }); return null; }, async put() {}, async delete() {} };
    const D = F.d1(); const env = { BLOG_KV: kv, OIH_DB: D.db };
    const req = (q, auth) => new Request('https://ottawaidealhomes.ca/api/admin/valuations/comps?' + q, { headers: auth ? { cookie: 'admin_session=tok' } : {} });
    assert.equal((await T.handleAdminValuationComps(req('valuationId=31'), env)).status, 401);
    const j = await (await T.handleAdminValuationComps(req('valuationId=31', true), env)).json();
    assert.equal(j.stored, true); assert.deepEqual(j.comps.map((c) => c.address), ['5607 Trudeau Avenue', '12 Sample Crescent (sample)', '30 Lookup Lane (sample)', '22 Private Sale Road (sample)']);
    assert.equal(j.comps[0].url, '/search?mlsId=249855138&mls=X14141344'); assert.equal(j.comps[0].mlsNumber, 'X14141344');
    assert.equal(j.comps[2].url, '/search?mlsId=249800002&mls=X14100002', 'filled from learning_sales'); assert.equal(j.comps[3].url, null);
    assert.equal(D.writes.filter((w) => !/CREATE TABLE IF NOT EXISTS app_state/.test(w)).length, 0, 'only the admin session lookup may create app_state');
    assert.deepEqual(await (await T.handleAdminValuationComps(req('valuationId=32', true), env)).json(), { comps: [], stored: false });
    assert.equal((await T.handleAdminValuationComps(req('valuationId=99', true), env)).status, 404);
    assert.equal((await T.handleAdminValuationComps(req('valuationId=x', true), env)).status, 400);
    assert(src.indexOf('if (url.pathname === "/api/admin/valuations/comps" && request.method === "GET") return handleAdminValuationComps(request, env);') !== -1, 'route not wired');
  });
  // ---- admin helpers, run on their own with the admin page's three helpers stubbed ----
  const adminJs = block('admin-js');
  const runAdmin = () => {
    const w = { console, document: { addEventListener() {} }, window: null };
    w.window = w; vm.createContext(w);
    new vm.Script('function escHtmlAdmin(s){return String(s==null?"":s).split("&").join("&amp;").split("<").join("&lt;").split(">").join("&gt;").split(\'"\').join("&quot;");}'
      + 'function valMoney(n){return n==null?"—":"$"+Math.round(n).toLocaleString("en-CA");}function valWhen(c){return c.daysAgo==null?"—":c.daysAgo+"d ago";}\n' + adminJs
      + '\nthis.__A={valCompHref:valCompHref,valCompAddrLink:valCompAddrLink,valCompSubHtml:valCompSubHtml,valCompCardHtml:valCompCardHtml,oihCmaCompsDisclosureHtml:oihCmaCompsDisclosureHtml,oihCompsListHtml:oihCompsListHtml};').runInContext(w);
    return w.__A;
  };
  await check('CMA links admin: the address is the link (new tab, arrow hidden from screen readers, SR suffix), MLS® number under it; agent-supplied badge; "No listing page found"', async () => {
    const A = runAdmin(); const { a, d } = F.comps();
    const ca = Object.assign({}, a, { mlsId: '249855138' });
    assert.equal(A.valCompHref(ca), '/search?mlsId=249855138&mls=X14141344');
    const link = A.valCompAddrLink(ca);
    assert(link.indexOf('<a class="val-comp-link" href="/search?mlsId=249855138&amp;mls=X14141344" target="_blank" rel="noopener" title="Open this listing on ottawaidealhomes.ca">5607 Trudeau Avenue') === 0, link);
    assert(link.indexOf('<svg class="val-comp-arrow" viewBox="0 0 12 12" aria-hidden="true">') !== -1 && link.indexOf('(opens the listing in a new tab)') !== -1);
    assert.equal(A.valCompSubHtml(ca), '<span class="val-comp-mls">MLS® X14141344</span>');
    assert.equal(A.valCompAddrLink(d), '22 Private Sale Road (sample)'); assert(A.valCompSubHtml(d).indexOf('<span class="val-comp-agent"') === 0 && A.valCompSubHtml(d).indexOf('>agent-supplied</span>') !== -1);
    assert.equal(A.valCompSubHtml({ address: 'Old', id: '101' }), '<span class="val-comp-mls">No listing page found</span>');
    assert.equal(A.valCompAddrLink({ address: 'Feed sale', source: 'feed', manual: true, mlsId: 249800009, id: 'X14100009' }).indexOf('<a '), 0, 'a sale added from the feed links');
  });
  await check('CMA links admin phone card: 44 px Use toggle with its own accessible name, apart from the link; unticked reads "Not used · reason"; no horizontal-scroll table', async () => {
    const A = runAdmin(); const { a, e } = F.comps();
    const on = A.valCompCardHtml(Object.assign({}, a, { mlsId: '249855138' }), true, 'used by HAI', true);
    assert(on.indexOf('<label class="val-comp-toggle"><input type="checkbox" class="val-comp-use" data-id="X14141344" checked aria-label="Use 5607 Trudeau Avenue in the estimate"') !== -1, on);
    assert(on.indexOf('<div class="val-comp-body"><div><a class="val-comp-link"') !== -1, 'link sits in the body column, not in the toggle');
    assert(on.indexOf('Sold $822,000 · 5d ago · 0.4 km') !== -1 && on.indexOf('41% of estimate') !== -1);
    assert(on.indexOf('4 bd / 3.5 ba · Match 88 · Strong') !== -1, 'match line: ' + on);
    assert(A.valCompCardHtml(Object.assign({}, a, { matchLabel: null }), true, '').indexOf('Match 88</div>') !== -1, 'match line without a label');
    assert(A.oihCompsListHtml({ error: true }).indexOf('Couldn’t load the comparables right now. Try again in a minute.') !== -1, 'docs error wording');
    const unticked = A.valCompCardHtml(Object.assign({}, a, { mlsId: '249855138' }), false, 'unticked by you', false);
    assert(unticked.indexOf('Not used · unticked by you') !== -1 && unticked.indexOf('% of estimate') === -1 && unticked.indexOf('used by HAI') === -1, 'unticked card (QA 4): ' + unticked);
    const pinned = A.valCompCardHtml(e, true, 'Added by you', false);
    assert(pinned.indexOf('Added by you') !== -1 && pinned.indexOf('below match threshold') === -1, 'pinned rejected comp (QA 4)');
    const why = block('admin-comps');
    assert(why.indexOf("var why = isSel ? (on ? (c.statusReason || 'used by HAI') : VAL_COMP_COPY.admin_unticked) : (on ? VAL_COMP_COPY.admin_added_by_you : (c.statusReason || c.status || ''));") !== -1 && why.indexOf('valCompCardHtml(c, on, why, isSel && on)') !== -1, 'card reason rule');
    const off = A.valCompCardHtml(e, false, 'below match threshold');
    assert(off.indexOf('val-comp-card is-off') !== -1 && off.indexOf('Not used · below match threshold') !== -1 && off.indexOf(' checked') === -1);
    const css = block('admin-js');
    assert(/\.val-comp-toggle\{flex:0 0 44px;[^}]*min-height:44px/.test(css), '44 px toggle'); assert(/\.val-comp-usebox\{[^}]*width:32px;height:32px/.test(css), '32 px desktop hit area');
    const comps = block('admin-comps');
    assert(comps.indexOf("window.matchMedia('(max-width: 860px)')") !== -1 && comps.indexOf('window.__valCompsActive === valCompsToken') !== -1, 'phone switch / stale-editor guard');
  });
  const docsApplied = src.indexOf('ADMIN-REDESIGN-A:BEGIN docs-card') !== -1;
  if (!docsApplied) console.log('  SKIP  CMA links Documents card: built with --without-docs (waits for Rome after the item-13 chat)');
  if (docsApplied) await check('CMA links Documents card: OIH CMA entries get a disclosure (presentation only); the list links each used comp; older reports say not stored', async () => {
    const A = runAdmin();
    assert.equal(A.oihCmaCompsDisclosureHtml({ source: 'nrg-agent', kind: 'cma', id: 5 }), '');
    assert.equal(A.oihCmaCompsDisclosureHtml({ source: 'oih', kind: 'report', id: 'oih-i3' }), '');
    const h = A.oihCmaCompsDisclosureHtml({ source: 'oih', kind: 'cma', id: 'oih-v31' });
    assert(h.indexOf('data-valuation="31" aria-expanded="false"') !== -1 && h.indexOf('min-height:44px') !== -1);
    assert(A.oihCmaCompsDisclosureHtml({ source: 'oih', kind: 'cma', id: 'oih-i9' }).indexOf('Comparables not stored for this older report.') !== -1);
    const list = A.oihCompsListHtml({ stored: true, comps: [{ address: '5607 Trudeau Avenue', mlsId: '249855138', mlsNumber: 'X14141344', closePrice: 822000, closeDate: '2026-11-03T00:00:00Z' }, { address: '22 Private Sale Road', manual: true, closePrice: 815000 }] });
    assert(list.indexOf('href="/search?mlsId=249855138&amp;mls=X14141344"') !== -1 && list.indexOf('sold $822,000 · Nov 2026') !== -1, list);
    assert(list.indexOf('22 Private Sale Road · agent-supplied') !== -1);
    const card = block('docs-card');
    assert(card && card.indexOf("oihCmaCompsDisclosureHtml(d)") !== -1 && card.indexOf('fetch(') === -1, 'the card hunk must stay presentation only');
    assert(T.NRG_DOCS_ADMIN_JS.indexOf("fetch('/api/admin/nrg-agent-documents?' + qs)") !== -1, 'the card fetch changed');
  });
  await check('CMA links web report cards: the address is a real link that still opens the popup in place; MLS line stays right under it; note under the grid', async () => {
    for (const name of ['eval-hew-card', 'eval-page-card', 'eval-confirm-card']) {
      const b = block(name); assert(b, name);
      assert(b.indexOf('<a class="lc-addr-link" href="/search?mlsId=') !== -1 && b.indexOf('onclick="if (window.__openListingModal) event.preventDefault()"') !== -1, name);
      const lines = b.split('\n'); assert(lines[0].indexOf('<p class="lc-addr">') !== -1 && lines[1].indexOf('lc-mls') !== -1 && lines[1].indexOf('l.id') !== -1, name + ': MLS line moved');
    }
    for (const name of ['eval-hew-note', 'eval-page-note', 'eval-confirm-note']) assert((block(name) || '').indexOf('Tap an address to see that home.') !== -1, name);
    const page = T.renderHomeEvaluationPage(T.FALLBACK_CHROME); assert(inlineScriptsParse(page, '/home-evaluation') > 0);
  });
  await check('CMA links web report "Sold Homes Behind This Estimate": the address links to the listing in a new tab with the MLS® number; agent-supplied stays plain', async () => {
    const sum = T.engineSummaryForClient(F.cmaInput().engineResult);
    const byAddr = Object.fromEntries(sum.comps.map((c) => [c.address, c]));
    assert.equal(byAddr['5607 Trudeau Avenue'].mlsId, 249855138, 'client summary lacks mlsId'); assert.equal(byAddr['22 Private Sale Road (sample)'].mlsId, null);
    for (const name of ['eval-hew-sold', 'eval-page-sold', 'eval-confirm-sold']) {
      const b = block(name); assert(b, name);
      assert(b.indexOf("(c.mlsId ? '<a href=\"/search?mlsId=' + encodeURIComponent(c.mlsId)") !== -1 && b.indexOf('target="_blank" rel="noopener"') !== -1 && b.indexOf('(opens on ottawaidealhomes.ca)') !== -1 && b.indexOf('MLS&reg; ') !== -1, name);
      // run the line as the page would, for a feed comp and an agent-supplied one
      const esc = (x) => String(x).split('&').join('&amp;').split('<').join('&lt;');
      const line = b.trim().replace(/^\+ /, '');
      const render = new Function('c', 'escHtmlHew', 'escapeHtmlClient', 'return ' + line + ';');
      const feed = render({ address: '5607 Trudeau Avenue', id: 'X14141344', mlsId: 249855138 }, esc, esc);
      assert(feed.indexOf('href="/search?mlsId=249855138&amp;mls=X14141344"') !== -1 && feed.indexOf('MLS&reg; X14141344') !== -1, feed);
      const agent = render({ address: '22 <Private>', id: 'manual-1', mlsId: null }, esc, esc);
      assert(agent.indexOf('<a ') === -1 && agent.indexOf('manual-1') === -1 && agent.indexOf('&lt;Private>') !== -1, agent);
    }
  });
  await check('CMA links: /search sold-results card reads the sale month in UTC (2027-03-01T00:00Z = Mar 2027, not Feb)', async () => {
    const b = block('search-date'); assert(b && b.indexOf("{ month: 'short', year: 'numeric', timeZone: 'UTC' }") !== -1);
    assert.equal(new Date('2027-03-01T00:00:00Z').toLocaleDateString('en-CA', { month: 'short', year: 'numeric', timeZone: 'UTC' }).indexOf('Mar'), 0);
    assert(inlineScriptsParse(T.renderSearchPage(T.FALLBACK_CHROME, {}), '/search') > 0);
  });
  await check('CMA links: admin dashboard renders and every inline script parses; no backslash, backtick or ${ in the page-script hunks', async () => {
    assert(inlineScriptsParse(T.renderAdminDashboardPage(T.FALLBACK_CHROME, { name: 'Narges' }), 'admin') > 0);
    for (const name of ['admin-js', 'admin-comps', 'admin-bind', 'admin-manual', 'admin-hint', 'eval-hew-card', 'eval-page-card', 'eval-confirm-card', 'eval-hew-sold', 'eval-page-sold', 'eval-confirm-sold'].concat(docsApplied ? ['docs-card'] : [])) {
      const b = block(name); assert(b, name + ' missing');
      assert(b.indexOf('\\') === -1 && b.indexOf('`') === -1 && b.indexOf('${') === -1, 'template-literal hazard in ' + name);
    }
  });
};
