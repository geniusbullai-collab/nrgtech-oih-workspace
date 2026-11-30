// QA (2026-11-29): render every page that embeds the listing popup, plus /vow-access variants, from a built worker,
// and new Function()-parse every inline script. Also checks the served popup script carries the gate verbatim.
// Writes nothing. Run: node _checks/qa/vow_gate_pages_parse.cjs <worker.js>
const fs = require('fs'), vm = require('vm');
const file = process.argv[2];
const src = fs.readFileSync(file, 'utf8');
const NAMES = ['getSharedChrome', 'FALLBACK_CHROME', 'renderSearchPage', 'renderHomeEvaluationPage', 'renderHomeEvalConfirmPage', 'renderChatPage', 'renderResourceDetailPage', 'renderCommunityDetailPage', 'renderResourceHubPage', 'renderVowAccessPage', 'RESOURCE_DETAIL_PAGES', 'LISTING_MODAL_JS'];
const ctx = { console: { log() {}, warn() {}, error() {} }, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, fetch: async () => new Response('<html><body></body></html>'),
  crypto: require('crypto').webcrypto, btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, caches: { default: {} } };
ctx.globalThis = ctx; vm.createContext(ctx);
new vm.Script(src.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__T = {' + NAMES.map((n) => `${n}: typeof ${n} === "undefined" ? undefined : ${n}`).join(',') + '};', { filename: file }).runInContext(ctx);
const T = ctx.__T;
function scripts(html) { const out = []; const re = /<script([^>]*)>([\s\S]*?)<\/script/gi; let m; while ((m = re.exec(html))) { if (/\ssrc=|application\/(ld\+)?json/.test(m[1]) || !m[2].trim()) continue; out.push(m[2]); } return out; }
(async () => {
  const chrome = await T.getSharedChrome().catch(() => T.FALLBACK_CHROME);
  const dk = Object.keys(T.RESOURCE_DETAIL_PAGES)[0].split('/');
  const pages = [
    ['search', () => T.renderSearchPage(chrome, {})], ['home-evaluation', () => T.renderHomeEvaluationPage(chrome)], ['home-eval confirm', () => T.renderHomeEvalConfirmPage(chrome)],
    ['hai', () => T.renderChatPage(chrome)], ['resource detail', () => T.renderResourceDetailPage(chrome, dk[0], dk[1])], ['community kanata', () => T.renderCommunityDetailPage(chrome, 'kanata')],
    ['hub buyers-guide', () => T.renderResourceHubPage(chrome, 'buyers-guide')],
    ['vow-access', () => T.renderVowAccessPage(chrome, {})], ['vow-access tab=signin', () => T.renderVowAccessPage(chrome, { tab: 'signin', redirect: '/search?mlsId=249855138' })],
    ['vow-access expired', () => T.renderVowAccessPage(chrome, { expired: '1', redirect: '/search?mlsId=249855138' })], ['vow-access tab=junk', () => T.renderVowAccessPage(chrome, { tab: '</script><script>alert(1)</script>' })],
  ];
  let bad = 0;
  for (const [name, fn] of pages) {
    const html = await fn();
    const ss = scripts(html);
    let err = null;
    ss.forEach((s, i) => { try { new Function(s); } catch (e) { err = err || ('#' + (i + 1) + ' ' + e.message); } });
    const hasModal = html.includes('window.__openListingByMlsId = openListingByMlsId;');
    console.log((err ? 'FAIL ' : 'ok   ') + name.padEnd(22) + ' scripts=' + String(ss.length).padEnd(3) + ' popup-gate=' + hasModal + (err ? ' ' + err : ''));
    if (err) bad++;
  }
  const js = T.LISTING_MODAL_JS;
  const must = ["!/^[A-Za-z0-9]*$/.test(shown)", "bits.join(' · ')", "LM_GATE_COPY.dom.split('{n}')", 'var LM_GATE_COPY = {"loading"'];
  for (const m of must) { const has = js.includes(m); console.log((has ? 'ok   ' : 'FAIL ') + 'served popup script contains ' + JSON.stringify(m)); if (!has) bad++; }
  console.log(bad ? bad + ' problem(s)' : 'all inline scripts parse');
  process.exit(bad ? 1 : 0);
})();
