// Renders /fa and /faq from a worker.js copy that has _checks/patch_oih_fa_page.py applied, through the real Worker entry
// point (so the live-chat widget and Royal LePage badge are injected as in production), with the real header/footer
// chrome fetched from WordPress. Writes _checks/preview/fa-page.html and fa-faq.html only (other previews untouched).
// /media/ files are pointed at OIH/Marketing/AI-Visibility/images/ (where the seeded originals live).
// Run: node _checks/preview/render_fa.cjs <path/to/patched-worker.js>
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..', '..');
const WORKER = process.argv[2];
if (!WORKER) { console.log('usage: node _checks/preview/render_fa.cjs <path/to/patched-worker.js>'); process.exit(64); }
const src = fs.readFileSync(WORKER, 'utf8');
const wpHome = '<html><head></head><body><footer class="wp-block-template-part"><p class="has-text-align-center has-small-font-size wp-block-paragraph">Powered by</p></footer></body></html>';
const ctx = { console, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers,
  fetch: async (u, o) => { try { return await fetch(u, o); } catch (e) { return new Response(wpHome); } },
  crypto: require('crypto').webcrypto, btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'),
  setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: {} } };
ctx.globalThis = ctx; vm.createContext(ctx);
new vm.Script(src.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__FA = typeof renderFaPage === "function";\n', { filename: 'worker.js' }).runInContext(ctx);
if (!ctx.__FA) { console.log('renderFaPage missing: apply _checks/patch_oih_fa_page.py to this copy first'); process.exit(1); }
const kv = { get: async () => null, put: async () => {}, delete: async () => {}, list: async () => ({ keys: [] }), getWithMetadata: async () => ({ value: null }) };
const IMG = path.relative(__dirname, path.join(ROOT, 'OIH/Marketing/AI-Visibility/images')).split(path.sep).join('/');
(async () => {
  for (const [route, file] of [['/fa', 'fa-page.html'], ['/faq', 'fa-faq.html']]) {
    const r = await ctx.__wk.fetch(new Request('https://ottawaidealhomes.ca' + route), { BLOG_KV: kv }, { waitUntil() {}, passThroughOnException() {} });
    const html = (await r.text()).replace(/(["'(])(?:https:\/\/ottawaidealhomes\.ca)?\/media\/(narges-[a-z0-9x-]+\.jpg)/g, '$1' + IMG + '/$2');
    fs.writeFileSync(path.join(__dirname, file), html);
    console.log('wrote', file, r.status, html.length, 'bytes');
  }
})();
