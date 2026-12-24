// Renders public pages from worker.js to static HTML for a local look, with /media/ URLs pointed
// at _checks/preview/media/ (copy the files there first). Real header/footer chrome is fetched
// from WordPress like production. Run: node _checks/preview/render_pages.cjs home narges
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..', '..');
// OIH_WORKER=<path> renders a patched copy instead of worker.js; OIH_PREVIEW_SUFFIX=-x writes <page>-x.html so the
// usual preview files are left alone (2026-11-28).
const src = fs.readFileSync(process.env.OIH_WORKER || path.join(ROOT, 'worker.js'), 'utf8');
const SUFFIX = process.env.OIH_PREVIEW_SUFFIX || '';
// page name -> [renderer, extra args after chrome]
const PAGES = { notfound: ['renderNotFoundPage'], kitchen: ['renderResourceDetailPage', 'renovation-hub', 'kitchen-renovations', { unlocked: true }], home: ['renderHomePage'], narges: ['renderNargesPage'], about: ['renderAboutPage'], services: ['renderServicesPage'], hai: ['renderChatPage'],
  blog: ['renderBlogPage', []], faq: ['renderFAQPage'], hub: ['renderResourceHubPage', 'buyers-guide'], 'hub-ftb': ['renderResourceHubPage', 'first-time-buyers'], 'hub-ottawa': ['renderResourceHubPage', 'ottawa-guide'],
  buyers: ['renderBuyersPage', { utm: { source: 'bus', medium: 'offline', campaign: 'ideal-buyer-program' } }], 'buyers-terms': ['renderBuyersTermsPage'], 'buyer-guide': ['renderBuyerGuidePage'], 'hub-moving': ['renderResourceDetailPage', 'buyers-guide', 'moving-checklist'],
  // /buyers as served once the GOOGLE_ADS_CONVERSION_IBP secret exists (placeholder ids; the real tag 404s harmlessly here)
  'buyers-ads': ['renderBuyersPage', { utm: { source: 'google', medium: 'cpc', campaign: 'ideal-buyer-program' }, gads: { id: 'AW-123456789', guide: 'guideLbl', book: 'bookLbl' } }] };
// Community Hub pages (2026-12-10)
Object.assign(PAGES, { 'community-glebe': ['renderCommunityDetailPage', 'glebe'], 'community-riverside-south': ['renderCommunityDetailPage', 'riverside-south'], 'community-stittsville': ['renderCommunityDetailPage', 'stittsville'], 'community-kanata': ['renderCommunityDetailPage', 'kanata'], 'hub-community': ['renderResourceHubPage', 'community-hub'] });
Object.assign(PAGES, { 'hub-referral': ['renderResourceHubPage', 'referral-directory'] });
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
    fs.writeFileSync(path.join(__dirname, name + SUFFIX + '.html'), html);
    console.log('wrote', name + SUFFIX + '.html', html.length, 'bytes');
  }
})();
