// Phase B preview: renders the REAL admin dashboard from the patched build (default _checks/build/worker.b-today.js)
// with mock.js + mock_today.js inlined in front of it, so the Today panel runs against SAMPLE DATA (no sign-in).
// Run: node _checks/preview/render_admin_today.cjs   [OIH_WORKER=<path>] [OIH_PREVIEW_SUFFIX=-x]
// Writes OIH/Admin-Redesign/previews/phase-b-today<suffix>.html (standalone). States: ?state=full | empty | fail
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..', '..');
const src = fs.readFileSync(process.env.OIH_WORKER || path.join(ROOT, '_checks', 'build', 'worker.b-today.js'), 'utf8');
const SUFFIX = process.env.OIH_PREVIEW_SUFFIX || '';
if (src.indexOf('// ADMIN-REDESIGN-B:BEGIN server') === -1) { console.error('phase B is not applied to that worker'); process.exit(1); }
const ctx = { console, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, fetch: async () => new Response(''), crypto: require('crypto').webcrypto,
  btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: {} } };
ctx.globalThis = ctx; vm.createContext(ctx);
new vm.Script(src.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__T = { renderAdminDashboardPage, FALLBACK_CHROME };\n', { filename: 'worker.js' }).runInContext(ctx);
const html = ctx.__T.renderAdminDashboardPage(ctx.__T.FALLBACK_CHROME, { name: 'Narges' });
const inline = (f) => '<script>\n' + fs.readFileSync(path.join(__dirname, f), 'utf8') + '\n</script>';
const out = html.replace('<head>', '<head>\n<!-- PREVIEW ONLY: SAMPLE DATA, mocked API, nothing live -->\n' + inline('mock.js') + '\n' + inline('mock_today.js'));
if (out === html) { console.error('no <head> to inject into'); process.exit(1); }
const file = path.join(ROOT, 'OIH', 'Admin-Redesign', 'previews', 'phase-b-today' + SUFFIX + '.html');
fs.writeFileSync(file, out);
console.log('wrote', path.relative(ROOT, file), out.length, 'bytes');
