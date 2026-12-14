// Preview of /listings with DAILY-MARKET (2026-12-14) on _checks/build/worker.daily.js: Narges's real state
// (no active listing, her past listings left out), Featured + New + Price Decrease filled from the live site's
// /search API (stand-in for the Worker's own feed read, which needs its SimplyRETS key), split with the same rules.
// Run: node _checks/preview/render_daily_market.cjs  ->  _checks/preview/listings-daily1214.html
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..', '..');
// Optional: node render_daily_market.cjs <worker copy> <output name> [withHers]  (LISTINGS-NAV preview, 2026-12-14)
const src = fs.readFileSync(path.join(ROOT, process.argv[2] || '_checks/build/worker.daily.js'), 'utf8');
const EXPOSE = ['getSharedChrome', 'listingFacts', 'renderListingsPage', 'ottawaDayKey', 'looksLikeImageUrl', 'staticFeaturedListings'];
const ctx = { console, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers,
  fetch: async (u, o) => { try { return await fetch(u, o); } catch (e) { return new Response('<html></html>'); } },
  crypto: require('crypto').webcrypto, btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'),
  setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: {} } };
ctx.globalThis = ctx; vm.createContext(ctx);
new vm.Script(src.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__T = {' + EXPOSE.join(',') + '};\n', { filename: 'worker.js' }).runInContext(ctx);
const T = ctx.__T;
(async () => {
  const chrome = await T.getSharedChrome();
  const r = await fetch('https://ottawaidealhomes.ca/search/api/results?type=RES,CND&sort=newest&limit=50', { headers: { 'user-agent': 'Mozilla/5.0 Chrome/120' } });
  const rows = (await r.json()).listings.filter((l) => l.listingType !== 'RNT');
  const today = T.ottawaDayKey(new Date());
  const dayOf = (iso) => iso ? T.ottawaDayKey(new Date(Date.parse(iso))) : '';
  const photoFirst = (list) => list.filter((l) => T.looksLikeImageUrl(l.photo)).concat(list.filter((l) => !T.looksLikeImageUrl(l.photo)));
  const shape = (list) => list.map((l) => ({ meta: null, facts: T.listingFacts(null, l) })).filter((x) => x.facts.isActive && !x.facts.isLease).slice(0, 12);
  const team = rows.filter((l) => /royal\s*le\s*page\s+team\s+realty/i.test(l.officeName || ''));
  const fresh = rows.filter((l) => dayOf(l.enteredAt) === today);
  const drops = rows.filter((l) => l.statusText === 'Price Change' && dayOf(l.modified) === today && l.originalListPrice && l.price < l.originalListPrice);
  const html = T.renderListingsPage(chrome, { active: process.argv[4] ? T.staticFeaturedListings() : [], past: [], featured: shape(photoFirst(team)).slice(0, 12), featuredInfo: { source: 'office-name', officeIds: [] },
    daily: { day: today, newCount: fresh.length, dropCount: drops.length, fresh: shape(photoFirst(fresh)), drops: shape(photoFirst(drops)) } })
    .replace(/href="\//g, 'href="https://ottawaidealhomes.ca/').replace(/src="\//g, 'src="https://ottawaidealhomes.ca/');
  fs.writeFileSync(path.join(__dirname, process.argv[3] || 'listings-daily1214.html'), html);
  console.log('today', today, '| new', fresh.length, '| drops', drops.length, '| featured', team.length);
})();
