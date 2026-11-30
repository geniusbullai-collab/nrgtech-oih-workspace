// Preview of the VOW-gate listing popup states (2026-11-29, _checks/patch_vow_listing_api_gate.py).
// Renders /search from a patched build copy and stubs /search/api/listing in the page, so every popup state can be
// opened in a browser without the feed or a session:
//   OIH_WORKER=_checks/build/worker.vow.js node _checks/preview/render_vow_gate.cjs
//   then open vow-gate-states.html?mlsId=249855138&mls=X14141344&state=signed_out|refresh|sold|leased|active|gone|error|loading
// Preview only: the stub never runs on the real site. Sample data = the live Closed record checked 2026-11-29.
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..', '..');
const WORKER = process.env.OIH_WORKER ? path.resolve(process.env.OIH_WORKER) : path.join(ROOT, '_checks', 'build', 'worker.vow.js');
const src = fs.readFileSync(WORKER, 'utf8');
if (src.indexOf('VOW-LISTING-GATE:BEGIN server') === -1) { console.error('the VOW gate is not applied to ' + WORKER); process.exit(1); }
const ctx = { console, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, crypto: require('crypto').webcrypto,
  fetch: async (u, o) => { try { return await fetch(u, o); } catch (e) { return new Response('<html><body><footer class="wp-block-template-part"><p>Powered by</p></footer></body></html>'); } },
  btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: {} } };
ctx.globalThis = ctx; vm.createContext(ctx);
new vm.Script(src.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__T = { getSharedChrome, renderSearchPage, simplifyListing, FALLBACK_CHROME };\n', { filename: 'worker.js' }).runInContext(ctx);
const T = ctx.__T;
const CLOSED = { listingId: 'X14141344', mlsId: 249855138, listPrice: 849900, address: { full: '5607 Trudeau Avenue', city: 'Orleans - Cumberland and Area' },
  mls: { status: 'Closed', statusText: 'Sold', daysOnMarket: 22 }, sales: { closePrice: 822000, closeDate: '2027-03-01T00:00:00Z', contractDate: '2026-11-02T00:00:00Z' },
  property: { type: 'RES', bedrooms: 4, bathsFull: 3, bathsHalf: 1, style: '2-Storey', subTypeText: 'Detached' }, remarks: 'Sample record for the preview.', photos: [] };
const ACTIVE = Object.assign({}, CLOSED, { mls: { status: 'Active', statusText: 'New' }, sales: {}, address: { full: '12 Sample Way', city: 'Kanata' } });
const LEASED = Object.assign({}, CLOSED, { mls: { status: 'Closed', statusText: 'Leased' }, property: { type: 'RNT', bedrooms: 2, bathsFull: 1 }, sales: { closePrice: 2400, closeDate: '2026-11-01T00:00:00Z' }, listPrice: 2500 });
const STATES = {
  signed_out: [401, { error: 'sign_in_required', sold: true, signInUrl: '/vow-access?tab=signin&redirect=%2Fsearch%3FmlsId%3D249855138', returnTo: '/search?mlsId=249855138' }],
  refresh: [401, { error: 'password_refresh_required', sold: true, signInUrl: '/vow-access?expired=1&redirect=%2Fsearch%3FmlsId%3D249855138' }],
  sold: [200, { listing: T.simplifyListing(CLOSED), sold: true }],
  leased: [200, { listing: T.simplifyListing(LEASED), sold: true }],
  active: [200, { listing: T.simplifyListing(ACTIVE) }],
  conditional: [200, { listing: T.simplifyListing(Object.assign({}, CLOSED, { mls: { status: 'Pending', statusText: 'Sold Conditional', daysOnMarket: 9 }, sales: { closePrice: null, closeDate: null, contractDate: '2026-11-20T00:00:00Z' } })), sold: true }],
  gone: [404, { error: 'not_found' }],
  error: [502, { error: 'upstream_error' }],
  loading: [0, null],
};
const stub = `<script>
(function () {
  var STATES = ${JSON.stringify(STATES)};
  var want = new URLSearchParams(location.search).get('state') || 'signed_out';
  var realFetch = window.fetch;
  window.fetch = function (u, o) {
    u = String(u);
    if (u.indexOf('/search/api/listing-photos') === 0) return Promise.resolve(new Response('{"photos":[]}', { status: 200 }));
    if (u.indexOf('/search/api/listing?') === 0) {
      var s = STATES[want] || STATES.signed_out;
      if (!s[0]) return new Promise(function () {});
      return new Promise(function (r) { setTimeout(function () { r(new Response(JSON.stringify(s[1]), { status: s[0], headers: { 'content-type': 'application/json' } })); }, 250); });
    }
    return realFetch ? realFetch(u, o) : Promise.reject(new Error('offline'));
  };
})();
</script>`;
(async () => {
  let chrome; try { chrome = await T.getSharedChrome(); } catch (e) { chrome = T.FALLBACK_CHROME; }
  const html = T.renderSearchPage(chrome, {}).replace('<head>', '<head>\n' + stub + '\n<!-- PREVIEW ONLY: /search/api/listing is stubbed by ?state= -->');
  const out = path.join(__dirname, 'vow-gate-states' + (process.env.OIH_PREVIEW_SUFFIX || '') + '.html');
  fs.writeFileSync(out, html);
  console.log('wrote', out, html.length, 'bytes; states:', Object.keys(STATES).join(', '));
})();
