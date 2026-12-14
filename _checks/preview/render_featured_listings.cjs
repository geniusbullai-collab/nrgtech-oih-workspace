// Preview of /listings with the FEATURED-BROKERAGE patch (2026-12-14): renders the patched copy
// _checks/build/worker.featured.js with Narges's real state (no active listing) and, as the
// featured rows, real Royal LePage Team Realty listings read from the live site's /search API
// (stand-in for the brokers=506800 feed call, which needs the Worker's SimplyRETS key).
// Run: node _checks/preview/render_featured_listings.cjs && (cd _checks/preview && python3 -m http.server 8766)
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..', '..');
const src = fs.readFileSync(path.join(ROOT, '_checks/build/worker.featured.js'), 'utf8');
const EXPOSE = ['getSharedChrome', 'listingFacts', 'renderListingsPage'];
const wpHome = '<html><head></head><body></body></html>';
const ctx = { console, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers,
  fetch: async (u, o) => { try { return await fetch(u, o); } catch (e) { return new Response(wpHome); } },
  crypto: require('crypto').webcrypto, btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'),
  setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: {} } };
ctx.globalThis = ctx; vm.createContext(ctx);
new vm.Script(src.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__T = {' + EXPOSE.join(',') + '};\n', { filename: 'worker.js' }).runInContext(ctx);
const T = ctx.__T;
(async () => {
  const chrome = await T.getSharedChrome();
  const r = await fetch('https://ottawaidealhomes.ca/search/api/results?type=RES,CND&sort=newest&limit=50', { headers: { 'user-agent': 'Mozilla/5.0 Chrome/120' } });
  const rows = (await r.json()).listings.filter((l) => /royal\s*le\s*page\s+team\s+realty/i.test(l.officeName || ''));
  const withPhoto = rows.filter((l) => /^https:/.test(l.photo || ''));
  const featured = withPhoto.concat(rows.filter((l) => !withPhoto.includes(l))).slice(0, 12).map((l) => ({ meta: null, facts: T.listingFacts(null, l) })).filter((x) => x.facts.isActive);
  const html = T.renderListingsPage(chrome, { active: [], past: [], featured }).replace(/href="\//g, 'href="https://ottawaidealhomes.ca/').replace(/src="\//g, 'src="https://ottawaidealhomes.ca/');
  fs.writeFileSync(path.join(__dirname, 'listings-featured1214.html'), html);
  console.log('team realty rows', rows.length, 'featured', featured.length);
})();
