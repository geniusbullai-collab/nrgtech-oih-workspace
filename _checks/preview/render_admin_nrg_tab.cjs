// Phase K preview: renders the REAL admin dashboard from a patched worker (default _checks/build/worker.phase-k.js)
// and loads mock.js + mock_nrg_tab.js in front of it, so the NRG Agent tab runs against mock answers (no sign-in).
// Run: node _checks/preview/render_admin_nrg_tab.cjs   [OIH_WORKER=<path>] [OIH_PREVIEW_SUFFIX=-x]
// Open: http://127.0.0.1:8765/admin-nrg-tab.html?mode=all | ?mode=owner | ?mode=error | ?mode=empty | &panel=inbox
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..', '..');
const src = fs.readFileSync(process.env.OIH_WORKER || path.join(ROOT, '_checks', 'build', 'worker.phase-k.js'), 'utf8');
const SUFFIX = process.env.OIH_PREVIEW_SUFFIX || '';
if (src.indexOf('// ADMIN-REDESIGN-K:BEGIN server') === -1) { console.error('phase K is not applied to that worker'); process.exit(1); }
const ctx = { console, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, fetch: async () => new Response(''), crypto: require('crypto').webcrypto,
  btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: {} } };
ctx.globalThis = ctx; vm.createContext(ctx);
new vm.Script(src.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__T = { renderAdminDashboardPage, FALLBACK_CHROME };\n', { filename: 'worker.js' }).runInContext(ctx);
const html = ctx.__T.renderAdminDashboardPage(ctx.__T.FALLBACK_CHROME, { name: 'Narges' });
const out = html.replace('<head>', '<head>\n<script src="mock.js"></script>\n<script src="mock_nrg_tab.js"></script>');
if (out === html) { console.error('no <head> to inject into'); process.exit(1); }
const file = path.join(__dirname, 'admin-nrg-tab' + SUFFIX + '.html');
fs.writeFileSync(file, out);
console.log('wrote', path.relative(ROOT, file), out.length, 'bytes');
