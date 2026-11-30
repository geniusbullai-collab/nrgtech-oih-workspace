// Phase A previews (2026-11-29, _checks/patch_admin_redesign_a_cma_links.py), rendered from a patched build copy:
//   OIH_WORKER=_checks/build/worker.release-a.js node _checks/preview/render_cma_links.cjs
// writes
//   _checks/preview/cma-comps-links-admin.html   real admin dashboard + mock.js + mock_cma_links.js
//                                                 (Inbox -> the mock Home Evaluation -> Edit & Regenerate / Documents)
//   _checks/preview/cma-comps-links-report.html  real Home Evaluation confirm page, its API stubbed (?token=preview)
//   OIH/Admin-Redesign/previews/cma-comps-links-sample.html + .pdf   the real CMA HTML from generateHomeCmaPdf,
//                                                 printed by local headless Chrome (Cloudflare Browser Rendering is
//                                                 the same engine, but this is not its output)
// Offline: Browser Rendering, D1 and the APIs are stubbed. Run with TZ=UTC to match the Worker's clock zone.
const fs = require('fs'), path = require('path'), vm = require('vm'), cp = require('child_process');
const ROOT = path.resolve(__dirname, '..', '..');
const F = require(path.join(ROOT, '_checks', 'fixtures_cma_links.cjs'));
// OIH_PREVIEW_SUFFIX=-x writes <name>-x.html / .pdf so the usual previews are left alone.
const SUFFIX = process.env.OIH_PREVIEW_SUFFIX || '';
const WORKER = process.env.OIH_WORKER ? path.resolve(process.env.OIH_WORKER) : path.join(ROOT, '_checks', 'build', 'worker.release-a.js');
const src = fs.readFileSync(WORKER, 'utf8');
if (src.indexOf('ADMIN-REDESIGN-A:BEGIN server') === -1) { console.error('phase A is not applied to ' + WORKER); process.exit(1); }
const ctx = { console: { log() {}, error() {}, warn() {} }, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, crypto: require('crypto').webcrypto,
  btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: {} } };
ctx.globalThis = ctx; vm.createContext(ctx);
new vm.Script(src.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__T = { renderAdminDashboardPage, renderHomeEvalConfirmPage, generateHomeCmaPdf, engineSummaryForClient, FALLBACK_CHROME };\n', { filename: 'worker.js' }).runInContext(ctx);
const T = ctx.__T;
const FONT = '<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">';
(async () => {
  // 1. admin
  let admin = T.renderAdminDashboardPage({ headExtra: FONT }, { name: 'Narges Shahsavarani' });
  admin = admin.replace('<head>', '<head>\n<script src="mock.js"></script>\n<script src="mock_cma_links.js"></script>');
  fs.writeFileSync(path.join(__dirname, 'cma-comps-links-admin' + SUFFIX + '.html'), admin);
  // 2. client report (confirm page)
  const input = F.cmaInput();
  const engine = Object.assign({}, T.engineSummaryForClient(input.engineResult));
  const data = { address: input.inputs.address, vowAuthenticated: true, estimate: { estimateLow: 796000, estimateHigh: 840000, withheld: false, rationale: 'SAMPLE: preview of the comparable links.', engine },
    comps: input.competition, soldComps: input.soldComps, cmaReportUrl: '#sample-cma' };
  const stub = '<script>(function(){var DATA=' + JSON.stringify(data) + ';var real=window.fetch;window.fetch=function(u,o){if(String(u).indexOf("/api/home-evaluation/confirm")===0)return Promise.resolve(new Response(JSON.stringify(DATA),{status:200,headers:{"content-type":"application/json"}}));return real?real(u,o):Promise.reject(new Error("offline"));};})();</script>';
  const report = T.renderHomeEvalConfirmPage({ headExtra: FONT, header: '', footer: '' }).replace('<head>', '<head>\n' + stub + '\n<!-- PREVIEW ONLY: /api/home-evaluation/confirm is stubbed; open with ?token=preview -->');
  fs.writeFileSync(path.join(__dirname, 'cma-comps-links-report' + SUFFIX + '.html'), report);
  // 3. CMA PDF
  let html = null;
  ctx.fetch = async (u, o) => { if (String(u).indexOf('browser-rendering') !== -1) { html = JSON.parse(o.body).html; return new Response(new Uint8Array([37, 80, 68, 70])); } return new Response('', { status: 404 }); };
  const kv = { async get() { return null; }, async put() {}, async delete() {} };
  await T.generateHomeCmaPdf({ CF_BROWSER_RENDERING_TOKEN: 't', CF_ACCOUNT_ID: 'a', BLOG_KV: kv, OIH_DB: F.d1().db }, input);
  const outDir = path.join(ROOT, 'OIH', 'Admin-Redesign', 'previews');
  fs.mkdirSync(outDir, { recursive: true });
  const htmlFile = path.join(outDir, 'cma-comps-links-sample' + SUFFIX + '.html');
  fs.writeFileSync(htmlFile, html);
  const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  if (fs.existsSync(chrome)) {
    const prof = fs.mkdtempSync(path.join(require('os').tmpdir(), 'cmapdf-'));
    cp.execFileSync(chrome, ['--headless=new', '--disable-gpu', '--no-pdf-header-footer', '--user-data-dir=' + prof, '--print-to-pdf=' + path.join(outDir, 'cma-comps-links-sample' + SUFFIX + '.pdf'), 'file://' + htmlFile], { stdio: 'ignore' });
  }
  console.log('wrote cma-comps-links-admin' + SUFFIX + '.html, cma-comps-links-report' + SUFFIX + '.html, previews/cma-comps-links-sample' + SUFFIX + '.html' + (fs.existsSync(chrome) ? ' + .pdf' : ' (no Chrome: no PDF)'));
})();
