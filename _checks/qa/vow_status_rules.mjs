// QA (2026-11-29): Research's PropTx/RECO status rules vs /search/api/listing and /listing-photos (by ID), signed out
// and with a fresh VOW session. Offline. Run: node _checks/qa/vow_status_rules.mjs <worker.js>
import fs from 'node:fs'; import vm from 'node:vm'; import { webcrypto } from 'node:crypto';
const NOW = Date.now();
function rec(id, status, statusText, sales, type = 'RES', price = 650000) { return { mlsId: id, listingId: 'X' + (18000000 + id), listPrice: price, address: { full: id + ' Rule Rd', city: 'Ottawa' }, property: { type, bedrooms: 3, bathsFull: 2 }, photos: ['https://p.example/' + id + '.jpg'], mls: { status, statusText, daysOnMarket: 12 }, sales, agent: { id: 'OTHER' } }; }
const R = {
  1: ['Expired', rec(1, 'Expired', 'Expired', null)], 2: ['Withdrawn', rec(2, 'Withdrawn', 'Withdrawn', null)], 3: ['Hold (Suspended)', rec(3, 'Hold', 'Suspended', null)],
  4: ['Terminated (statusText)', rec(4, 'Withdrawn', 'Terminated', null)], 5: ['Cancelled', rec(5, 'Cancelled', 'Terminated', null)], 6: ['Delete', rec(6, 'Delete', null, null)],
  10: ['Closed Leased (RNT)', rec(10, 'Closed', 'Leased', { closePrice: 2500, closeDate: '2026-10-01T00:00:00Z', contractDate: '2026-09-20T00:00:00Z' }, 'RNT', 2600)],
  11: ['Closed, statusText missing', rec(11, 'Closed', null, { closePrice: 690000, closeDate: '2026-10-01T00:00:00Z' })],
  20: ['Pending, no price (Sold Conditional)', rec(20, 'Pending', 'Sold Conditional', { closePrice: null, closeDate: null, contractDate: '2026-11-20T00:00:00Z' })],
  21: ['Pending WITH agreed price', rec(21, 'Pending', 'Sold Conditional', { closePrice: 640000, closeDate: '2027-01-15T00:00:00Z', contractDate: '2026-11-20T00:00:00Z' })],
  22: ['ActiveUnderContract + contractDate', rec(22, 'ActiveUnderContract', 'Sold Conditional', { closePrice: null, closeDate: null, contractDate: '2026-11-20T00:00:00Z' })],
  23: ['ActiveUnderContract, no sales', rec(23, 'ActiveUnderContract', 'Active', null)],
  24: ['Active rental, lease agreed (live leak shape)', rec(24, 'Active', 'Price Change', { closePrice: 3550, closeDate: '2026-12-01T00:00:00Z', contractDate: '2026-11-18T00:00:00Z' }, 'RNT', 3611)],
  25: ['Leased Conditional (Pending RNT, price)', rec(25, 'Pending', 'Leased Conditional', { closePrice: 2450, closeDate: '2027-01-01T00:00:00Z', contractDate: '2026-11-25T00:00:00Z' }, 'RNT', 2500)],
  26: ['Sold Conditional Escape (Pending, price)', rec(26, 'Pending', 'Sold Conditional Escape', { closePrice: 600000, closeDate: null, contractDate: '2026-11-21T00:00:00Z' })],
  27: ['Active, statusText "Expired"', rec(27, 'Active', 'Expired', null)],
  28: ['Suspended (statusText only)', rec(28, 'Active', 'Suspended', null)],
  29: ['status "Sold" with price', rec(29, 'Sold', null, { closePrice: 610000, closeDate: '2026-10-01T00:00:00Z' })],
  31: ['Active, Extension, no sales', rec(31, 'Active', 'Extension', null)],
};
const EXPECT = { 1: 'never', 2: 'never', 3: 'never', 4: 'never', 5: 'never', 6: 'never', 27: 'never', 28: 'never', 10: 'closed', 11: 'closed', 29: 'closed',
  20: 'cond', 21: 'cond', 22: 'cond', 24: 'cond', 25: 'cond', 26: 'cond', 23: 'active', 31: 'active' };
const src = fs.readFileSync(process.argv[2], 'utf8');
const ctx = { console: { log() {}, warn() {}, error() {} }, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, crypto: webcrypto, structuredClone, setTimeout, clearTimeout,
  btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), caches: { default: { match: async () => undefined, put: async () => {} } },
  fetch: async (u) => { const m = String(u).match(/properties\/(\d+)/); return m && R[m[1]] ? new Response(JSON.stringify(R[m[1]][1])) : new Response('<html></html>', { status: m ? 404 : 200 }); } };
ctx.globalThis = ctx; vm.createContext(ctx); new vm.Script(src.replace('export default {', 'globalThis.__wk = {'), { filename: 'w' }).runInContext(ctx);
const kv = new Map([['admin:session:ADM', 'a@nrgtech.ca'], ['admin:user:a@nrgtech.ca', JSON.stringify({ name: 'A', email: 'a@nrgtech.ca' })], ['vow:session:F', 'f@nrgtech.ca'], ['vow:user:f@nrgtech.ca', JSON.stringify({ name: 'F', email: 'f@nrgtech.ca', passwordSetAt: NOW - 86400000 })]]);
// 2026-11-29 (Tech, for VOW hygiene; QA to review): the harness's VOW accounts have confirmed their email
// (D1 app_state vow:verified:<email>), so they still exercise the sold-data rules; hygiene's own checks cover unconfirmed ones.
const env = { BLOG_KV: { get: async (k) => kv.get(k) ?? null, put: async () => {} }, OIH_DB: { prepare: (sql) => { let a = []; const s = { bind: (...b) => { a = b; return s; }, first: async () => (/FROM app_state WHERE key/.test(sql) && /^vow:verified:/.test(String(a[0])) ? { value: '{"at":1,"via":"link"}', expires_at: null } : null), all: async () => ({ results: [] }), run: async () => ({}) }; return s; } }, SIMPLYRETS_API_KEY: 'k', SIMPLYRETS_API_SECRET: 's' };
async function get(p, cookie) { const h = new Headers(); if (cookie) h.set('Cookie', cookie); const r = await ctx.__wk.fetch(new Request('https://ottawaidealhomes.ca' + p, { headers: h }), env, { waitUntil() {} }); const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch (e) {} return { s: r.status, j }; }
let bad = 0;
const has = (L, k) => L && L[k] != null;
console.log('id  record                                        out/photos  VOW/photos  admin | VOW: closePrice closeDate contractDate price DOM | verdict');
for (const [id, [label]] of Object.entries(R)) {
  const o = await get('/search/api/listing?mlsId=' + id), p = await get('/search/api/listing-photos?mlsId=' + id), v = await get('/search/api/listing?mlsId=' + id, 'vow_session=F'), vp = await get('/search/api/listing-photos?mlsId=' + id, 'vow_session=F'), a = await get('/search/api/listing?mlsId=' + id, 'admin_session=ADM');
  const L = (v.j && v.j.listing) || {}, O = (o.j && o.j.listing), A = (a.j && a.j.listing);
  const raw = R[id][1].sales || {};
  const expiryKeys = [o, v, a].flatMap((x) => Object.keys((x.j && x.j.listing) || {}).filter((k) => /expir|conditionDate|conditionsDue/i.test(k)));
  let okk = expiryKeys.length === 0;
  const e = EXPECT[id];
  if (e === 'never') okk = okk && o.s === 404 && p.s === 404 && v.s === 404 && vp.s === 404 && a.s === 200;
  if (e === 'closed') okk = okk && o.s === 401 && p.s === 401 && v.s === 200 && has(L, 'closePrice') && a.s === 200;
  if (e === 'cond') okk = okk && o.s === 200 && p.s === 200 && O && !has(O, 'closePrice') && !has(O, 'closeDate') && !has(O, 'contractDate') && O.price != null && v.s === 200 && !has(L, 'closePrice') && (!raw.contractDate || L.contractDate === raw.contractDate) && a.s === 200 && !has(A, 'closePrice');
  if (e === 'active') okk = okk && o.s === 200 && p.s === 200;
  if (!okk) bad++;
  console.log(String(id).padEnd(4) + label.padEnd(46) + (o.s + '/' + p.s).padEnd(12) + (v.s + '/' + vp.s).padEnd(12) + String(a.s).padEnd(6) + '| ' + [L.closePrice, L.closeDate, L.contractDate, L.price, L.daysOnMarket].map((x) => String(x ?? '-')).join('  ') + ' | ' + e + (okk ? ' ok' : '  <-- MISMATCH'));
}
console.log(bad ? bad + ' mismatch(es)' : 'all Research rules hold');
process.exit(bad ? 1 : 0);
