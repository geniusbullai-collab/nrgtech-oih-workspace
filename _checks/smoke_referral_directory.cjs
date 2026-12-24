// OIH (2026-12-24): checks for _checks/patch_referral_directory.py (/resources/referral-directory). Runs only when
// applied. Compares the rendered page with the supplied design word for word and link for link. Offline.
'use strict';
const fs = require('fs'), path = require('path');
module.exports = async function referralDirectorySmoke({ check, vm, assert, src, inlineScriptsParse }) {
  if (src.indexOf('// REFERRAL-DIR:BEGIN page') === -1) {
    console.log('  SKIP  Referral Directory: not applied (see _checks/patch_referral_directory.py)');
    return;
  }
  const NAMES = ['FALLBACK_CHROME', 'renderResourceHubPage', 'RESOURCE_TOPICS', 'sitemapResponse'];
  const ctx = { console: { log() {}, error() {}, warn() {} }, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, Intl,
    fetch: async () => new Response('<html><head></head><body></body></html>'), crypto: require('crypto').webcrypto,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: {} } };
  ctx.globalThis = ctx; vm.createContext(ctx);
  new vm.Script(src.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__R = {' + NAMES.join(',') + '};').runInContext(ctx);
  const T = ctx.__R;
  const page = T.renderResourceHubPage(T.FALLBACK_CHROME, 'referral-directory');
  const main = page.slice(page.indexOf('<main class="oih-rd">'), page.indexOf('</main>'));
  const decode = (s) => s.replace(/&amp;/g, '&').replace(/&#0?39;|&#x27;/g, "'").replace(/&quot;/g, '"');
  const words = (h) => decode(h.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
  const links = (h) => [...h.matchAll(/<a\b[^>]*?href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => decode(m[1]).replace('https://ottawaidealhomes.ca/', '/') + ' | ' + words(m[2]));

  await check('Referral Directory: same words and same links, in order, as the supplied design', () => {
    const design = fs.readFileSync(path.join(__dirname, '..', 'OIH', 'Resource-Hub', 'Referral-Directory', 'source-artifact.html'), 'utf8');
    assert.equal(words(main), words(design));
    assert.deepEqual(links(main), links(design));
    assert(links(main).length > 20, "link count");
  });
  await check('Referral Directory: scripts parse, one h1, canonical, pill on every hub page, sitemap, anchors resolve', async () => {
    inlineScriptsParse(page, 'referral directory');
    for (const bad of ['${', '&amp;amp;', 'undefined']) assert(!main.includes(bad), 'page contains ' + bad);
    assert.equal((page.match(/<h1\b/g) || []).length, 1);
    assert.deepEqual([...page.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map((m) => m[1]), ['https://ottawaidealhomes.ca/resources/referral-directory']);
    assert(page.includes('class="active">Referral Directory</a>'), 'active pill');
    for (const m of main.matchAll(/href="#([^"]+)"/g)) assert(main.includes('id="' + m[1] + '"'), 'dead anchor #' + m[1]);
    for (const s of Object.keys(T.RESOURCE_TOPICS)) if (s !== 'referral-directory') {
      const h = T.renderResourceHubPage(T.FALLBACK_CHROME, s);
      assert(h.includes('<a href="/resources/referral-directory">Referral Directory</a>') && h.includes('class="rh-hero'), 'hub page ' + s);
    }
    assert((await T.sitemapResponse([]).text()).includes('/resources/referral-directory<'), 'sitemap');
  });
};
