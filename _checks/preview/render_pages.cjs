// Renders public pages from worker.js to static HTML for a local look, with /media/ URLs pointed
// at _checks/preview/media/ (copy the files there first). Real header/footer chrome is fetched
// from WordPress like production. Run: node _checks/preview/render_pages.cjs home narges
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..', '..');
const src = fs.readFileSync(path.join(ROOT, 'worker.js'), 'utf8');
// page name -> [renderer, extra args after chrome]
const PAGES = { home: ['renderHomePage'], narges: ['renderNargesPage'], about: ['renderAboutPage'], services: ['renderServicesPage'], hai: ['renderChatPage'],
  blog: ['renderBlogPage', []], hub: ['renderResourceHubPage', 'buyers-guide'], 'hub-ftb': ['renderResourceHubPage', 'first-time-buyers'], 'hub-ottawa': ['renderResourceHubPage', 'ottawa-guide'],
  buyers: ['renderBuyersPage', { utm: { source: 'bus', medium: 'offline', campaign: 'ideal-buyer-program' } }], 'buyers-terms': ['renderBuyersTermsPage'], 'buyer-guide': ['renderBuyerGuidePage'] };
const EXPOSE = ['getSharedChrome', ...Object.values(PAGES).map((p) => p[0])];
const wpHome = '<html><head></head><body><footer class="wp-block-template-part"><div class="wp-block-group alignwide is-content-justification-center is-layout-flex"></div><p class="has-text-align-center has-small-font-size wp-block-paragraph">Powered by NRGTECH</p></footer></body></html>';
const ctx = { console, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers,
  fetch: async (u, o) => { try { return await fetch(u, o); } catch (e) { return new Response(wpHome); } },
  crypto: require('crypto').webcrypto, btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'),
  setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: {} } };
ctx.globalThis = ctx; vm.createContext(ctx);
const body = src.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__T = {' + EXPOSE.map((n) => `${n}: typeof ${n} === "undefined" ? undefined : ${n}`).join(',') + '};\n';
new vm.Script(body, { filename: 'worker.js' }).runInContext(ctx);
(async () => {
  const chrome = await ctx.__T.getSharedChrome();
  for (const name of process.argv.slice(2)) {
    const spec = PAGES[name]; const fn = spec && ctx.__T[spec[0]]; if (!fn) { console.log('unknown page', name); continue; }
    const html = fn(chrome, ...spec.slice(1)).replace(/(["'(])\/media\//g, '$1media/');
    fs.writeFileSync(path.join(__dirname, name + '.html'), html);
    console.log('wrote', name + '.html', html.length, 'bytes');
  }
})();
