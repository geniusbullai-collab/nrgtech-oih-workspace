// workers.dev redirect (2026-11-25): checks for _checks/patch_workers_dev_redirect.py. They run only when the
// patch is applied; otherwise one SKIP line.
'use strict';
module.exports = async function workersDevSmoke({ check, ctx, assert, src }) {
  if (!/WORKERS-DEV:BEGIN redirect/.test(src)) {
    console.log('  SKIP  workers.dev redirect: not applied to this worker.js (see _checks/patch_workers_dev_redirect.py)');
    return;
  }
  const wk = ctx.__wk;
  const call = async (url, method) => {
    try { return await wk.fetch(new Request(url, { method: method || 'GET' }), {}, { waitUntil() {}, passThroughOnException() {} }); }
    catch (e) { return { status: 'threw', headers: new Headers() }; }
  };
  await check('workers.dev redirect: GET/HEAD on *.workers.dev -> 301 same path+query on ottawaidealhomes.ca; POST and the real domain untouched', async () => {
    const cases = [
      ['https://oih-ai-search.roab81.workers.dev/', 'https://ottawaidealhomes.ca/'],
      ['https://oih-ai-search.roab81.workers.dev/narges', 'https://ottawaidealhomes.ca/narges'],
      ['https://oih-ai-search.roab81.workers.dev/blog/x?utm_source=a&b=2', 'https://ottawaidealhomes.ca/blog/x?utm_source=a&b=2'],
      ['https://OIH-AI-SEARCH.roab81.WORKERS.dev/faq', 'https://ottawaidealhomes.ca/faq'],
      ['https://oih-ai-search.roab81.workers.dev//evil.example/x', 'https://ottawaidealhomes.ca//evil.example/x'],
    ];
    for (const [from, to] of cases) {
      const r = await call(from, 'GET');
      assert.strictEqual(r.status, 301, 'GET ' + from);
      assert.strictEqual(r.headers.get('location'), to, 'location for ' + from);
      assert(to.startsWith('https://ottawaidealhomes.ca/'), 'stays on the real domain');
    }
    const h = await call('https://oih-ai-search.roab81.workers.dev/about', 'HEAD');
    assert.strictEqual(h.status, 301, 'HEAD redirects');
    for (const m of ['POST', 'PUT', 'DELETE']) {
      const p = await call('https://oih-ai-search.roab81.workers.dev/api/webhooks/resend-inbound', m);
      assert.notStrictEqual(p.status, 301, m + ' must not be redirected');
    }
    const real = await call('https://ottawaidealhomes.ca/robots.txt', 'GET');
    assert.notStrictEqual(real.status, 301, 'real domain must not be redirected');
  });
};
