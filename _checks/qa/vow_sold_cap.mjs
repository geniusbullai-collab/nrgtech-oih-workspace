// QA (2026-11-29): try to break the VOW sold-search cap (PropTx VOW para 28: max 100 per search). Feed stub always
// returns full pages of 100 distinct Closed records. Run: node _checks/qa/vow_sold_cap.mjs <worker.js>
import fs from 'node:fs'; import vm from 'node:vm'; import { webcrypto } from 'node:crypto';
let calls = 0, seq = 0; let aiScript = []; const aiBodies = [];
const src = fs.readFileSync(process.argv[2], 'utf8');
const page = (st) => Array.from({ length: 100 }, () => { seq++; return { mlsId: 400000 + seq, listingId: 'X' + (19000000 + seq), listPrice: 500000, address: { full: seq + ' Cap St', city: 'Kanata' }, property: { type: 'RES', bedrooms: 3, bathsFull: 2, subTypeText: 'Detached' }, mls: { status: st, statusText: st === 'Closed' ? 'Sold' : 'New', area: '9001 - Kanata' }, sales: st === 'Closed' ? { closePrice: 490000, closeDate: '2026-10-01T00:00:00Z' } : null, geo: { lat: 45.3, lng: -75.9 } }; });
const ctx = { console: { log() {}, warn() {}, error() {} }, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, crypto: webcrypto, structuredClone, setTimeout, clearTimeout,
  btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), caches: { default: { match: async () => undefined, put: async () => {} } },
  fetch: async (u, init) => { u = String(u && u.url ? u.url : u);
    if (u.startsWith('https://api.anthropic.com/')) { aiBodies.push(init && init.body ? JSON.parse(init.body) : null); const n = aiScript.shift() || { stop_reason: 'end_turn', content: [{ type: 'text', text: 'ok' }] }; return new Response(JSON.stringify(Object.assign({ id: 'm', role: 'assistant', usage: { input_tokens: 1, output_tokens: 1 } }, n))); }
    if (!u.startsWith('https://api.simplyrets.com/properties?')) return new Response('{"results":[],"predictions":[],"status":"ZERO_RESULTS"}');
    calls++; return new Response(JSON.stringify(page(new URL(u).searchParams.get('status')))); } };
ctx.globalThis = ctx; vm.createContext(ctx); new vm.Script(src.replace('export default {', 'globalThis.__wk = {'), { filename: 'w' }).runInContext(ctx);
const kv = new Map([['vow:session:F', 'f@nrgtech.ca'], ['vow:user:f@nrgtech.ca', JSON.stringify({ name: 'F', email: 'f@nrgtech.ca', passwordSetAt: Date.now() })]]);
// 2026-11-29 (Tech, for VOW hygiene; QA to review): the harness's VOW accounts have confirmed their email
// (D1 app_state vow:verified:<email>), so they still exercise the sold-data rules; hygiene's own checks cover unconfirmed ones.
const env = { BLOG_KV: { get: async (k) => kv.get(k) ?? null, put: async () => {}, list: async () => ({ keys: [] }) }, OIH_DB: { prepare: (sql) => { let a = []; const s = { bind: (...b) => { a = b; return s; }, first: async () => (/FROM app_state WHERE key/.test(sql) && /^vow:verified:/.test(String(a[0])) ? { value: '{"at":1,"via":"link"}', expires_at: null } : null), all: async () => ({ results: [] }), run: async () => ({ meta: {} }) }; return s; }, batch: async () => [] }, SIMPLYRETS_API_KEY: 'k', SIMPLYRETS_API_SECRET: 's', ANTHROPIC_API_KEY: 'x' };
let bad = 0;
async function q(path, opts = {}) { calls = 0; const r = await ctx.__wk.fetch(new Request('https://ottawaidealhomes.ca' + path, Object.assign({ headers: { Cookie: 'vow_session=F', 'content-type': 'application/json' } }, opts)), env, { waitUntil() {} }); return { status: r.status, j: await r.json().catch(() => null) }; }
for (const p of ['transactionType=sold', 'transactionType=sold&vowCap=false', 'transactionType=sold&vowCap=0&limit=1000&offset=0', 'transactionType=sold&area=Kanata,Barrhaven,Orleans,Nepean,Stittsville',
  'transactionType=sold&sortBy=price-asc', 'transactionType=sold&near=Kanata&radiusKm=50', 'transactionType=sold&transactionType=buy', 'transactionType=sold&status=Active', 'transactionType=sold&pages=99&maxTotal=999']) {
  const r = await q('/search/api/results?' + p); const n = (r.j && r.j.listings || []).length;
  const ok = r.status === 200 ? n <= 100 && calls <= 3 : true; if (!ok) bad++;
  console.log((ok ? 'ok   ' : 'FAIL ') + p.padEnd(70) + ' HTTP ' + r.status + ' listings ' + n + ' feed calls ' + calls + ' sold=' + (r.j && r.j.sold));
}
for (const input of [{}, { vowCap: false }, { limit: 1000 }, { area: 'Kanata,Barrhaven,Orleans,Nepean,Stittsville' }, { status: 'Active', vowCap: false, transactionType: 'rent' }]) {
  aiScript = [{ stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 't', name: 'search_sold_listings', input }] }, { stop_reason: 'end_turn', content: [{ type: 'text', text: 'ok' }] }]; aiBodies.length = 0;
  const r = await q('/api/chat', { method: 'POST', body: JSON.stringify({ messages: [{ role: 'user', content: 'sold homes' }] }) });
  const n = (r.j && r.j.listings || []).length; const ok = n <= 100 && calls <= 3; if (!ok) bad++;
  console.log((ok ? 'ok   ' : 'FAIL ') + ('HAI search_sold_listings ' + JSON.stringify(input)).padEnd(70) + ' HTTP ' + r.status + ' listings ' + n + ' feed calls ' + calls);
}
const nb = await q('/search/api/results?transactionType=buy'); console.log('info non-sold buy search (no cap expected)'.padEnd(75) + ' listings ' + (nb.j.listings || []).length + ' feed calls ' + calls);
console.log(bad ? bad + ' cap breach(es)' : 'cap holds everywhere');
process.exit(bad ? 1 : 0);
