// Admin redesign previews for stacked phases (C, D, ...): renders the REAL admin dashboard from a patched build and
// inlines the named mock scripts in front of it (SAMPLE DATA, mocked API, no sign-in, nothing live).
// Run: node _checks/preview/render_admin_stack.cjs <build.js> <out-name> <mock.js> [<mock.js> ...]
//   e.g. node _checks/preview/render_admin_stack.cjs _checks/build/worker.c-buyers.js phase-c-buyers mock.js mock_today.js mock_buyers.js
// Writes OIH/Admin-Redesign/previews/<out-name>.html (standalone).
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..', '..');
const [build, name, ...mocks] = process.argv.slice(2);
if (!build || !name || !mocks.length) { console.error('usage: render_admin_stack.cjs <build.js> <out-name> <mock.js> ...'); process.exit(64); }
const src = fs.readFileSync(path.resolve(ROOT, build), 'utf8');
const ctx = { console, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, fetch: async () => new Response(''), crypto: require('crypto').webcrypto,
  btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: {} } };
ctx.globalThis = ctx; vm.createContext(ctx);
new vm.Script(src.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__T = { renderAdminDashboardPage, FALLBACK_CHROME };\n', { filename: 'worker.js' }).runInContext(ctx);
const html = ctx.__T.renderAdminDashboardPage(ctx.__T.FALLBACK_CHROME, { name: 'Narges' });
const inline = mocks.map((f) => '<script>\n' + fs.readFileSync(path.join(__dirname, f), 'utf8') + '\n</script>').join('\n');
const out = html.replace('<head>', '<head>\n<!-- PREVIEW ONLY: SAMPLE DATA, mocked API, nothing live -->\n' + inline);
if (out === html) { console.error('no <head> to inject into'); process.exit(1); }
const file = path.join(ROOT, 'OIH', 'Admin-Redesign', 'previews', name + '.html');
fs.writeFileSync(file, out);
console.log('wrote', path.relative(ROOT, file), out.length, 'bytes');
