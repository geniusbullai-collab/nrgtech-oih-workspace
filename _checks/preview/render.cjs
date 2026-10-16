// Renders the REAL admin dashboard from worker.js into _checks/preview/admin.html with mock.js,
// so the panel can be checked in a browser without signing in. Run: node _checks/preview/render.cjs
const fs = require('fs'), vm = require('vm'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
let src = fs.readFileSync(path.join(ROOT, 'worker.js'), 'utf8').replace('export default {', 'globalThis.__wk = {');
src += '\nglobalThis.__R = { renderAdminDashboardPage };\n';
const ctx = { console, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, fetch: () => {}, crypto: require('crypto').webcrypto,
  btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: {} } };
ctx.globalThis = ctx; vm.createContext(ctx); new vm.Script(src).runInContext(ctx);
let html = ctx.__R.renderAdminDashboardPage({ headExtra: '<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">' }, { name: 'Narges Shahsavarani' });
html = html.replace('<head>', '<head>\n<script src="mock.js"></script>');
fs.writeFileSync(path.join(__dirname, 'admin.html'), html);
console.log('rendered', html.length, 'bytes');
