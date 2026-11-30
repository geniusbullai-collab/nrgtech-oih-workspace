// VOW hygiene previews (2026-11-29, _checks/patch_vow_hygiene.py). Renders the real pages from a build copy and stubs
// the account API in the page, so every state opens in a browser without an account or an email:
//   OIH_WORKER=_checks/build/worker.hygiene.js node _checks/preview/render_vow_hygiene.cjs
//   vow-hygiene-access.html?verify=1            the V3 confirm card on /vow-access (Send -> V2 inbox, change sheet)
//   vow-hygiene-access.html?state=inbox          the V2 "Check your inbox" panel straight after sign-up
//   vow-hygiene-verify.html?state=ok|already|expired|invalid|error|set_password&token=<64 hex>   the V5 link page
//     (set_password = QA fix 1, opened in another browser; type "samepassword" or "failpassword" to see the errors)
//   vow-hygiene-access.html?signedout=1          v.setpw.signed_out on the sign-in tab
//   vow-hygiene-he-confirm.html?token=x[&he=elsewhere|fail|confirmed]   Home Evaluation link: the tap step (QA 7)
//   vow-hygiene-popup.html?mlsId=249855138       the confirm card inside the listing popup (403 email_unverified)
// Preview only: the stubs never run on the real site. OIH_PREVIEW_SUFFIX=-x writes <name>-x.html.
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..', '..');
const SUFFIX = process.env.OIH_PREVIEW_SUFFIX || '';
const WORKER = process.env.OIH_WORKER ? path.resolve(process.env.OIH_WORKER) : path.join(ROOT, '_checks', 'build', 'worker.hygiene.js');
const src = fs.readFileSync(WORKER, 'utf8');
if (src.indexOf('VOW-HYGIENE:BEGIN server') === -1) { console.error('VOW hygiene is not applied to ' + WORKER); process.exit(1); }
const ctx = { console, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, crypto: require('crypto').webcrypto,
  fetch: async () => new Response('<html><body><footer class="wp-block-template-part"><p>Powered by</p></footer></body></html>'),
  btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: {} } };
ctx.globalThis = ctx; vm.createContext(ctx);
new vm.Script(src.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__T = { getSharedChrome, renderVowAccessPage, renderVowVerifyPage, renderHomeEvalConfirmPage, renderClientPortalPage, renderSearchPage, VOW_VERIFY_SCRIPT_HTML, FALLBACK_CHROME };\n', { filename: 'worker.js' }).runInContext(ctx);
const T = ctx.__T;
// One page-level stub: session = signed in, unconfirmed (r•••@nrgtech.ca) until the preview's "link" is clicked.
const STUB = `<script>
(function () {
  var qs = new URLSearchParams(location.search), verified = false, sends = 0;
  function json(body, status) { return Promise.resolve(new Response(JSON.stringify(body), { status: status || 200, headers: { 'content-type': 'application/json' } })); }
  window.__previewConfirm = function () { verified = true; };
  window.fetch = function (u, o) {
    u = String(u);
    if (u.indexOf('/api/client/dashboard') === 0) return json({ name: 'Preview', emailVerified: false, maskedEmail: 'r\u2022\u2022\u2022@nrgtech.ca' });
    if (u.indexOf('/api/client/saved-searches') === 0) return json({ ok: true, searches: [] });
    if (u.indexOf('/api/home-evaluation/confirm') === 0) {
      if (!(o && o.method === 'POST')) return json(qs.get('he') === 'confirmed' ? { address: '12 Preview Street', estimate: { estimateLow: 790000, estimateHigh: 845000, rationale: 'Preview only.' }, comps: [] } : { confirmRequired: true });
      if (qs.get('he') === 'fail') return json({ error: 'confirm_failed' }, 503);
      return json({ address: '12 Preview Street', estimate: { estimateLow: 790000, estimateHigh: 845000, rationale: 'Preview only.' }, comps: [], setPasswordUrl: qs.get('he') === 'elsewhere' ? '/vow-access/verify?set=' + 'a'.repeat(64) : undefined });
    }
    if (u.indexOf('/api/vow/session') === 0 && qs.get('signedout') === '1') return json({ loggedIn: false, signedOut: 'password_changed' });
    if (u.indexOf('/api/vow/set-password') === 0) { var pb = JSON.parse((o && o.body) || '{}'); return pb.password === 'samepassword' ? json({ error: 'same_password' }, 400) : pb.password === 'failpassword' ? json({ error: 'unavailable' }, 503) : json({ ok: true, redirect: '/search' }); }
    if (u.indexOf('/api/vow/session') === 0) return json({ loggedIn: true, name: 'Preview', email: 'reza.sample@nrgtech.ca', emailVerified: verified, maskedEmail: 'r\\u2022\\u2022\\u2022@nrgtech.ca' });
    if (u.indexOf('/api/vow/verify/send') === 0) { sends++; return sends > 3 ? json({ error: 'rate_limited', retryAfter: 600, retryAfterMinutes: 10 }, 429) : json({ ok: true, sent: true, maskedEmail: 'r\\u2022\\u2022\\u2022@nrgtech.ca', cooldown: 60 }); }
    if (u.indexOf('/api/vow/change-email') === 0) return json({ ok: true, maskedEmail: 'n\\u2022\\u2022\\u2022@nrgtech.ca', sent: true });
    if (u.indexOf('/api/vow/verify') === 0) { var st = qs.get('state') || 'ok'; return json({ state: st, redirect: '/search', setToken: st === 'set_password' ? 'a'.repeat(64) : undefined }, st === 'ok' || st === 'already' || st === 'set_password' ? 200 : st === 'expired' ? 410 : st === 'error' ? 503 : 400); }
    if (u.indexOf('/search/api/listing-photos') === 0) return json({ error: 'sign_in_required', photos: [] }, 401);
    if (u.indexOf('/search/api/listing?') === 0) return json({ error: 'email_unverified', maskedEmail: 'r\\u2022\\u2022\\u2022@nrgtech.ca' }, 403);
    return json({});
  };
})();
</script>`;
(async () => {
  let chrome; try { chrome = await T.getSharedChrome(); } catch (e) { chrome = T.FALLBACK_CHROME; }
  const inject = (html) => html.replace('<head>', '<head>\n' + STUB + '\n<!-- PREVIEW ONLY: the account API is stubbed -->').replace('</body>', T.VOW_VERIFY_SCRIPT_HTML + '\n<script>if (new URLSearchParams(location.search).get("state") === "inbox" && window.__oihVerify) { document.querySelectorAll(".panel").forEach(function (p) { p.classList.remove("active"); }); document.querySelectorAll(".tab-btn").forEach(function (t) { t.classList.remove("active"); }); var pv = document.getElementById("panel-verify"); if (pv) { pv.classList.add("active"); window.__oihVerify.mount(document.getElementById("verify-mount"), { mode: "inbox", maskedEmail: "r\\u2022\\u2022\\u2022@nrgtech.ca", sendState: "sent", redirect: "/search" }); } }</script>\n</body>');
  const files = {
    ['vow-hygiene-access' + SUFFIX + '.html']: inject(T.renderVowAccessPage(chrome, { redirect: '/search?mlsId=249855138' })),
    ['vow-hygiene-verify' + SUFFIX + '.html']: inject(T.renderVowVerifyPage(chrome)),
    ['vow-hygiene-popup' + SUFFIX + '.html']: inject(T.renderSearchPage(chrome, {})),
    ['vow-hygiene-he-confirm' + SUFFIX + '.html']: inject(T.renderHomeEvalConfirmPage(chrome)),
    ['vow-hygiene-portal' + SUFFIX + '.html']: inject(T.renderClientPortalPage(chrome, { name: 'Preview Client', email: 'reza.sample@nrgtech.ca' })),
  };
  for (const [name, html] of Object.entries(files)) fs.writeFileSync(path.join(__dirname, name), html);
  console.log('wrote ' + Object.keys(files).join(', '));
})();
