// VOW terms + privacy previews (2026-11-30, _checks/patch_vow_terms_privacy.py). Renders the real pages from a build
// copy; the account API is stubbed in the page, so nothing is sent anywhere:
//   OIH_WORKER=_checks/build/worker.step3-terms.js OIH_PREVIEW_SUFFIX=-terms1130 node _checks/preview/render_vow_terms.cjs
//   vow-terms-he-step<sfx>.html      /home-evaluation opened on step 7 (Sign Up): terms panel + consent box
//   vow-terms-he-widget<sfx>.html    the HAI-chat Home Evaluation widget (second copy) opened on step 7
//   vow-terms-reaccept<sfx>.html     the re-accept sheet (built with VOW_TERMS_FINAL_VERSION set, preview only)
//   vow-terms-reaccept-search<sfx>.html   /search sold view behind the re-accept gate card + sheet
// Preview only: the stubs never run on the real site.
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..', '..');
const SUFFIX = process.env.OIH_PREVIEW_SUFFIX || '';
const WORKER = process.env.OIH_WORKER ? path.resolve(process.env.OIH_WORKER) : path.join(ROOT, '_checks', 'build', 'worker.step3-terms.js');
const src0 = fs.readFileSync(WORKER, 'utf8');
if (src0.indexOf('VOW-TERMS-PRIVACY:BEGIN server') === -1) { console.error('VOW terms + privacy is not applied to ' + WORKER); process.exit(1); }
const load = (src) => {
  const ctx = { console, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, crypto: require('crypto').webcrypto, WeakMap,
    fetch: async () => new Response('<html><body><footer class="wp-block-template-part"><p>Powered by</p></footer></body></html>'),
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: {} } };
  ctx.globalThis = ctx; vm.createContext(ctx);
  new vm.Script(src.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__T = { getSharedChrome, FALLBACK_CHROME, renderHomeEvaluationPage, renderChatPage, renderSearchPage, vowTermsReacceptPayload, VOW_TERMS_CLIENT_JS };\n', { filename: 'worker.js' }).runInContext(ctx);
  return ctx.__T;
};
const T = load(src0);
const TON = load(src0.replace('const VOW_TERMS_FINAL_VERSION = "";', 'const VOW_TERMS_FINAL_VERSION = "2027-01-15";').replace('const VOW_TERMS_FINAL_UPDATED = "";', 'const VOW_TERMS_FINAL_UPDATED = "January 15, 2027";'));
const STUB = `<script>
(function () {
  function json(body, status) { return Promise.resolve(new Response(JSON.stringify(body), { status: status || 200, headers: { 'content-type': 'application/json' } })); }
  window.__previewPosts = [];
  window.fetch = function (u, o) {
    u = String(u);
    if (u.indexOf('/api/vow/terms/accept') === 0) { window.__previewPosts.push(JSON.parse((o && o.body) || '{}')); return json({ ok: true }); }
    if (u.indexOf('/search/api/results') === 0) return json({ listings: [], sold: true });
    return json({});
  };
})();
</script>`;
const banner = '<div style="position:fixed;left:8px;bottom:8px;z-index:2147483647;background:#1d1d1f;color:#fff;font:12px Inter,Arial,sans-serif;padding:4px 10px;border-radius:980px;opacity:.75;pointer-events:none;">PREVIEW ONLY</div>';
(async () => {
  let chrome; try { chrome = await T.getSharedChrome(); } catch (e) { chrome = T.FALLBACK_CHROME; }
  const inject = (html, tail) => html.replace('<head>', '<head>\n' + STUB + '\n<!-- PREVIEW ONLY: the account API is stubbed -->').replace('</body>', banner + (tail || '') + '</body>');
  const step7 = "<script>(function () { document.querySelectorAll('.step').forEach(function (s) { s.classList.toggle('active', s.getAttribute('data-step') === '7'); }); })();</script>";
  const widget = "<script>(function () { var box = document.querySelector('#chat-log, .chat-log, #messages, main') || document.body; var turn = window.__insertHomeEvalWidget(box, {}); var card = turn.querySelector('.hew-card'); card.querySelectorAll('.step').forEach(function (s) { s.classList.toggle('active', s.getAttribute('data-step') === '7'); }); setTimeout(function () { turn.scrollIntoView({ block: 'start' }); }, 50); })();</script>";
  const payload = TON.vowTermsReacceptPayload();
  const sheet = '<script>' + TON.VOW_TERMS_CLIENT_JS + '</script><script>window.__oihTerms.sheet(' + JSON.stringify(payload).split('</').join('<\\/') + ', function (o) { document.title = "outcome:" + o; });</script>';
  const gate = '<script>' + TON.VOW_TERMS_CLIENT_JS + '</script><script>setTimeout(function () { window.__oihTerms.gateCard(document.getElementById("list-pane") || document.body, ' + JSON.stringify(payload).split('</').join('<\\/') + ', function () { document.title = "accepted"; }); }, 300);</script>';
  const files = {
    ['vow-terms-he-step' + SUFFIX + '.html']: inject(T.renderHomeEvaluationPage(chrome), step7),
    ['vow-terms-he-widget' + SUFFIX + '.html']: inject(T.renderChatPage(chrome), widget),
    ['vow-terms-reaccept' + SUFFIX + '.html']: inject(TON.renderHomeEvaluationPage(chrome), sheet),
    ['vow-terms-reaccept-search' + SUFFIX + '.html']: inject(TON.renderSearchPage(chrome, {}), gate),
  };
  for (const [name, html] of Object.entries(files)) { fs.writeFileSync(path.join(__dirname, name), html); console.log('wrote _checks/preview/' + name); }
})();
