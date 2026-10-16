// Renders the /listings pages from worker.js to static HTML for a local look, with /media/ URLs
// pointed at the local web/ folder so the real photos and video show. Real header/footer chrome
// is fetched from WordPress like production; a minimal mock is used if that fetch fails.
// Run: node _checks/preview/render_listings.cjs && (cd _checks/preview && python3 -m http.server 8766)
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..', '..');
const src = fs.readFileSync(path.join(ROOT, 'worker.js'), 'utf8');
const EXPOSE = ['getSharedChrome', 'MY_LISTINGS', 'listingFacts', 'staticFeaturedListings', 'renderListingsPage', 'renderListingDetailPage'];
const wpHome = '<html><head></head><body><footer class="wp-block-template-part"><div class="wp-block-group alignwide is-content-justification-center is-layout-flex"></div><p class="has-text-align-center has-small-font-size wp-block-paragraph">Powered by NRGTECH</p></footer></body></html>';
const ctx = { console, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers,
  fetch: async (u, o) => { try { return await fetch(u, o); } catch (e) { return new Response(wpHome); } },
  crypto: require('crypto').webcrypto, btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'),
  setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: {} } };
ctx.globalThis = ctx; vm.createContext(ctx);
const body = src.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__T = {' + EXPOSE.map((n) => `${n}: typeof ${n} === "undefined" ? undefined : ${n}`).join(',') + '};\n';
new vm.Script(body, { filename: 'worker.js' }).runInContext(ctx);
const T = ctx.__T;
(async () => {
  const chrome = await T.getSharedChrome();
  const meta = T.MY_LISTINGS[0];
  // local media: copy web/ files under their KV names into _checks/preview/media/
  const webDir = path.join(ROOT, 'OIH-Listings', '251-tofino-private', 'web');
  const mediaDir = path.join(__dirname, 'media'); fs.mkdirSync(mediaDir, { recursive: true });
  for (const f of fs.readdirSync(webDir)) if (/\.(jpg|mp4)$/.test(f)) fs.copyFileSync(path.join(webDir, f), path.join(mediaDir, meta.mediaPrefix + f));
  const fix = (html) => html.replace(/"\/media\//g, '"media/').replace(/\/listings\/251-tofino-private-kanata/g, 'listing-detail.html').replace(/href="\/listings"/g, 'href="listings.html"');
  const index = T.renderListingsPage(chrome, { active: T.staticFeaturedListings(), past: [] });
  const detail = T.renderListingDetailPage(chrome, meta, T.listingFacts(meta, null));
  fs.writeFileSync(path.join(__dirname, 'listings.html'), fix(index));
  fs.writeFileSync(path.join(__dirname, 'listing-detail.html'), fix(detail));
  console.log('wrote listings.html (' + index.length + ' bytes) and listing-detail.html (' + detail.length + ' bytes); media files: ' + fs.readdirSync(mediaDir).length);
})();
