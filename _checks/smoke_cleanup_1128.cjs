// OIH clean-up 2026-11-28 smoke checks (/services "best return", kitchen contingency, soft-404), run by smoke.cjs.
// They only run when _checks/patch_oih_cleanup_2026_11_28.py has been applied to the worker.js under test
// (oihFallbackResponse exists); otherwise one SKIP line and no checks, so live d145b45b still passes the suite.
// Everything goes through the real Worker entry point (ctx.__wk.fetch) with an empty in-memory BLOG_KV.
const SITE = 'https://ottawaidealhomes.ca';

module.exports = async function cleanup1128Smoke({ check, ctx, vm, assert, src, inlineScriptsParse }) {
  const X = new vm.Script(`({ fb: typeof oihFallbackResponse === "undefined" ? undefined : oihFallbackResponse,
    nf: typeof renderNotFoundPage === "undefined" ? undefined : renderNotFoundPage,
    sitemapPaths: typeof sitemapPaths === "undefined" ? undefined : sitemapPaths,
    getSharedChrome: typeof getSharedChrome === "undefined" ? undefined : getSharedChrome })`).runInContext(ctx);
  if (typeof X.fb !== 'function') {
    console.log('  SKIP  OIH clean-up 2026-11-28: not applied to this worker.js (see _checks/patch_oih_cleanup_2026_11_28.py)');
    return;
  }
  const kv = { get: async () => null, put: async () => {}, delete: async () => {}, list: async () => ({ keys: [] }), getWithMetadata: async () => ({ value: null }) };
  const saved = ctx.fetch;
  ctx.fetch = async (u) => (String(u).includes('public-api.wordpress.com') ? new Response('[]', { headers: { 'x-wp-totalpages': '1' } })
    : new Response('<html><head></head><body><footer class="wp-block-template-part"><p>f</p></footer></body></html>'));
  const go = async (p, method) => {
    const r = await ctx.__wk.fetch(new Request(SITE + p, { method: method || 'GET', redirect: 'manual' }), { BLOG_KV: kv }, { waitUntil() {}, passThroughOnException() {} });
    const html = method === 'HEAD' ? '' : await r.text();
    return { status: r.status, html, loc: r.headers.get('location'), ct: r.headers.get('content-type') || '' };
  };
  const isHai = (h) => h.includes('<link rel="canonical" href="https://ottawaidealhomes.ca/hai"');
  try {
    await check('Clean-up 1128 (5, 6): /services has no "best return" promise and the new non-promissory line once; kitchen contingency is 10–20%, no 10–15% left', async () => {
      const s = await go('/services');
      assert.equal(s.status, 200);
      assert(!/best return/i.test(s.html), '"best return" still on /services');
      assert.equal(s.html.split('No renovation is guaranteed to pay for itself at resale.').length - 1, 1, 'new renovation line');
      assert(!src.includes('10–15%'), '10–15% still in worker.js');
      const k = await go('/resources/renovation-hub/kitchen-renovations');
      assert.equal(k.status, 200);
      assert(k.html.includes('Budget a 10–20% contingency'), 'kitchen step');
      inlineScriptsParse(s.html, '/services'); inlineScriptsParse(k.html, 'kitchen page');
    });

    await check('Clean-up 1128 (7): unknown addresses give a real 404 page (OIH chrome, noindex, no canonical, scripts parse); /hai keeps HAI with 200', async () => {
      const chrome = await X.getSharedChrome();
      for (const p of ['/kitchen-renovations', '/no-such-page', '/search/foo', '/resources/no-such', '/resources/renovation-hub/no-such', '/wp-content/uploads/x.png', '/admin/xyz']) {
        const x = await go(p);
        assert.equal(x.status, 404, p);
        assert(x.html.includes('PAGE NOT FOUND') && x.html.includes('<meta name="robots" content="noindex" />'), p + ': not-found page');
        assert(!isHai(x.html) && !x.html.includes('rel="canonical"'), p + ': canonical / HAI');
        assert(x.html.includes(chrome.header) && x.html.includes(chrome.footer), p + ': header/footer differ from every other page');
        inlineScriptsParse(x.html, p);
      }
      for (const p of ['/hai', '/hai/', '/hai?q=condo']) { const h = await go(p); assert.equal(h.status, 200, p); assert(isHai(h.html), p + ' is not HAI'); }
    });

    await check('Clean-up 1128 (7): trailing slash 301s to the address without it (query kept, never off-site); /api/<unknown> is a JSON 404', async () => {
      let x = await go('/services/'); assert.equal(x.status, 301); assert.equal(x.loc, SITE + '/services');
      x = await go('/search/?q=kanata'); assert.equal(x.status, 301); assert.equal(x.loc, SITE + '/search?q=kanata');
      x = await go('/no-such-page///'); assert.equal(x.status, 301); assert.equal(x.loc, SITE + '/no-such-page');
      x = await go('//evil.example/'); assert(x.status !== 301 || x.loc.startsWith(SITE + '/'), 'off-site redirect ' + x.loc);
      x = await go('/api/no-such'); assert.equal(x.status, 404); assert(x.ct.includes('application/json')); assert.deepEqual(JSON.parse(x.html), { error: 'not_found' });
    });

    await check('Clean-up 1128 (7): unchanged: POST/PUT to an unknown path and HEAD on GET-only pages keep the old 200; explicit routes and redirects as before', async () => {
      for (const [p, m] of [['/no-such-page', 'POST'], ['/api/inquiry', 'GET'], ['/hai', 'HEAD'], ['/', 'HEAD'], ['/about', 'HEAD'], ['/narges/', 'HEAD'], ['/buyer-guide.pdf', 'HEAD']]) {
        const x = await go(p, m);
        if (p === '/api/inquiry') { assert.equal(x.status, 404, 'GET /api/inquiry'); continue; } // POST-only endpoint: a GET is unknown
        assert.equal(x.status, 200, m + ' ' + p);
      }
      assert.equal((await go('/no-such-page', 'PUT')).status, 200, 'PUT unknown');
      let x = await go('/listings/no-such-home'); assert.equal(x.status, 302); assert.equal(x.loc, SITE + '/listings');
      x = await go('/home-valuation'); assert.equal(x.status, 301);
      x = await go('/sitemap_index.xml'); assert.equal(x.status, 301);
      x = await go('/blog/no-such-post'); assert.equal(x.status, 404); assert(x.html.includes('Back to the blog'), 'blog keeps its own 404 page');
    });

    await check('Clean-up 1128 (7): every sitemap address still answers (no 404, no 5xx), and none is the not-found page', async () => {
      const bad = [];
      for (const p of X.sitemapPaths()) {
        const x = await go(p);
        if (x.status === 404 || x.status >= 500 || x.html.includes('PAGE NOT FOUND')) bad.push(p + ' ' + x.status);
      }
      assert.deepEqual(bad, []);
    });
  } finally { ctx.fetch = saved; }
};
