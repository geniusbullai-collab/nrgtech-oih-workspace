// QA (2026-11-29): HAI get_home_history must never pass a conditional deal's agreed price to the model (RECO), signed in or not;
// a firm sale price may reach a fresh-VOW visitor (this tool sends outcomes, not prices), never a signed-out one. Run: node _checks/qa/hai_history_scrub.mjs <worker.js>
import fs from 'node:fs'; import vm from 'node:vm'; import { webcrypto } from 'node:crypto';
const src = fs.readFileSync(process.argv[2], 'utf8'); let aiScript = []; const aiBodies = [];
const mk = (id, status, statusText, sales, price) => ({ mlsId: id, listingId: 'X' + id, listPrice: price, address: { full: '77 History Lane, Ottawa', city: 'Ottawa' }, property: { type: 'RES', bedrooms: 3, bathsFull: 2 }, mls: { status, statusText, originalEntryTimestamp: '2026-10-01T00:00:00Z', daysOnMarket: 20 }, sales, geo: { lat: 45.4, lng: -75.7 } });
const FEED = [mk(901, 'Pending', 'Sold Conditional', { closePrice: 641234, closeDate: '2027-01-15T00:00:00Z', contractDate: '2026-11-20T00:00:00Z' }, 659000),
  mk(902, 'Closed', 'Sold', { closePrice: 512345, closeDate: '2025-05-01T00:00:00Z', contractDate: '2025-04-10T00:00:00Z' }, 525000)];
const ctx = { console: { log() {}, warn() {}, error() {} }, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, crypto: webcrypto, structuredClone, setTimeout, clearTimeout,
  btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), caches: { default: { match: async () => undefined, put: async () => {} } },
  fetch: async (u, init) => { u = String(u && u.url ? u.url : u);
    if (u.startsWith('https://api.anthropic.com/')) { aiBodies.push(JSON.parse(init.body)); const n = aiScript.shift() || { stop_reason: 'end_turn', content: [{ type: 'text', text: 'ok' }] }; return new Response(JSON.stringify(Object.assign({ id: 'm', role: 'assistant', usage: { input_tokens: 1, output_tokens: 1 } }, n))); }
    if (u.startsWith('https://api.simplyrets.com/properties?')) return new Response(JSON.stringify(FEED)); return new Response('{}'); } };
ctx.globalThis = ctx; vm.createContext(ctx); new vm.Script(src.replace('export default {', 'globalThis.__wk = {'), { filename: 'w' }).runInContext(ctx);
const kv = new Map([['vow:session:F', 'f@nrgtech.ca'], ['vow:user:f@nrgtech.ca', JSON.stringify({ name: 'F', email: 'f@nrgtech.ca', passwordSetAt: Date.now() })]]);
// 2026-11-29 (Tech, for VOW hygiene; QA to review): the harness's VOW accounts have confirmed their email
// (D1 app_state vow:verified:<email>), so they still exercise the sold-data rules; hygiene's own checks cover unconfirmed ones.
const env = { BLOG_KV: { get: async (k) => kv.get(k) ?? null, put: async () => {}, list: async () => ({ keys: [] }) }, OIH_DB: { prepare: (sql) => { let a = []; const s = { bind: (...b) => { a = b; return s; }, first: async () => (/FROM app_state WHERE key/.test(sql) && /^vow:verified:/.test(String(a[0])) ? { value: '{"at":1,"via":"link"}', expires_at: null } : null), all: async () => ({ results: [] }), run: async () => ({ meta: {} }) }; return s; }, batch: async () => [] }, SIMPLYRETS_API_KEY: 'k', SIMPLYRETS_API_SECRET: 's', ANTHROPIC_API_KEY: 'x' };
let bad = 0;
for (const [who, cookie] of [['signed out', null], ['fresh VOW', 'vow_session=F']]) {
  aiScript = [{ stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 't', name: 'get_home_history', input: { address: '77 History Lane, Ottawa' } }] }, { stop_reason: 'end_turn', content: [{ type: 'text', text: 'ok' }] }]; aiBodies.length = 0;
  const h = { 'content-type': 'application/json' }; if (cookie) h.Cookie = cookie;
  const r = await ctx.__wk.fetch(new Request('https://ottawaidealhomes.ca/api/chat', { method: 'POST', headers: h, body: JSON.stringify({ messages: [{ role: 'user', content: 'history?' }] }) }), env, { waitUntil() {} });
  const all = (await r.text()) + JSON.stringify(aiBodies.slice(1));
  const cond = /641,?234/.test(all), firm = /512,?345/.test(all);
  const ok = !cond && (cookie ? firm : !firm); if (!ok) bad++;
  const tr = (JSON.stringify(aiBodies.slice(1)).match(/tool_result[^}]*content.{0,900}/) || [""]);
  console.log((ok ? 'ok   ' : 'FAIL ') + who.padEnd(11) + ' conditional agreed price 641234 sent: ' + cond + ' | firm sale 512345 sent: ' + firm + ' | tool_result ' + (tr ? tr[0].replace(/\\"/g, '"').slice(0, 900) : '(none)'));
}
process.exit(bad ? 1 : 0);
