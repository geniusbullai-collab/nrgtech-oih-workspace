// QA (2026-11-29): contract-date add-on variants. Which records does /search/api/listing gate for a signed-out visitor,
// and what does a fresh VOW session get back? Offline; SimplyRETS stubbed. Run: node _checks/qa/vow_contract_date_variants.mjs <worker.js> [<baseline worker.js>]
import fs from 'node:fs'; import vm from 'node:vm'; import { webcrypto } from 'node:crypto';
const NOW = Date.now();
function rec(id, status, statusText, sales, extra = {}) { return Object.assign({ mlsId: id, listingId: 'X' + (15000000 + id), listPrice: 650000, address: { full: id + ' Variant Rd', city: 'Ottawa' }, property: { type: 'RES', bedrooms: 3, bathsFull: 2 }, photos: ['https://p.example/a.jpg'], mls: { status, statusText, daysOnMarket: null }, sales, agent: { id: 'OTHER' } }, extra); }
// Live-shaped Active records: SimplyRETS returns sales as null or with every field null on Active listings.
const V = [
  [1, 'Active / New, sales null (live shape)', rec(1, 'Active', 'New', null), 'public'],
  [2, 'Active / Price Change, sales {all null}', rec(2, 'Active', 'Price Change', { closePrice: null, closeDate: null, contractDate: null }), 'public'],
  [3, 'Active / Extension, no sales key', rec(3, 'Active', 'Extension', undefined), 'public'],
  [4, 'Active, statusText "Conditional"', rec(4, 'Active', 'Conditional', null), 'public'],
  [5, 'Active, statusText "Sold Conditional"', rec(5, 'Active', 'Sold Conditional', null), 'public?'],
  [6, 'ActiveUnderContract, no sales', rec(6, 'ActiveUnderContract', 'Active', null), 'public'],
  [7, 'ComingSoon, no sales', rec(7, 'ComingSoon', null, null), 'public'],
  [8, 'Active lease (RNT), sales null', rec(8, 'Active', 'New', null, { property: { type: 'RNT' } }), 'public'],
  // 2026-11-29 (Tech, on Rome's instruction; QA to review): expectations for conditional and never-public records follow
  // the PropTx/RECO rules in _team/reports/2026-11-29-proptx-status-display-rules.md. Conditional deals (Pending,
  // CONDITIONAL, a contract date on an Active record) stay public with every VOW-only field stripped signed out and the
  // agreed price stripped for everyone ('public-stripped'); Expired / Withdrawn / Hold are never public ('not_found').
  [20, 'Pending, NO sales fields', rec(20, 'Pending', 'Sold Conditional', null), 'public-stripped'],
  [21, 'status "Sold", NO sales fields', rec(21, 'Sold', null, null), 'gated'],
  [22, 'status "CONDITIONAL", NO sales fields', rec(22, 'CONDITIONAL', null, null), 'public-stripped'],
  [23, 'status "pending" lower case', rec(23, 'pending', null, null), 'public-stripped'],
  [24, 'Pending + contractDate only', rec(24, 'Pending', 'Sold Conditional', { closePrice: null, closeDate: null, contractDate: '2026-11-20T00:00:00Z' }), 'public-stripped'],
  [25, 'Active + contractDate (not seen live: 0/746)', rec(25, 'Active', 'New', { closePrice: null, closeDate: null, contractDate: '2026-11-20T00:00:00Z' }), 'public-stripped'],
  [30, 'Expired, no sales', rec(30, 'Expired', 'Expired', null), 'not_found'],
  [31, 'Withdrawn, no sales', rec(31, 'Withdrawn', 'Suspended', null), 'not_found'],
  [32, 'Hold, no sales', rec(32, 'Hold', null, null), 'not_found'],
];
const FEED = Object.fromEntries(V.map((v) => [v[0], v[2]]));
function load(file) {
  const src = fs.readFileSync(file, 'utf8');
  const ctx = { console: { log() {}, warn() {}, error() {} }, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, crypto: webcrypto, structuredClone,
    fetch: async (u) => { const m = String(u).match(/properties\/(\d+)/); return m && FEED[m[1]] ? new Response(JSON.stringify(FEED[m[1]])) : new Response('<html></html>', { status: m ? 404 : 200 }); },
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, caches: { default: { match: async () => undefined, put: async () => {} } } };
  ctx.globalThis = ctx; vm.createContext(ctx);
  new vm.Script(src.replace('export default {', 'globalThis.__wk = {'), { filename: file }).runInContext(ctx);
  return ctx.__wk;
}
// 2026-11-29 (Tech, for VOW hygiene; QA to review): the harness's VOW accounts have confirmed their email
// (D1 app_state vow:verified:<email>), so they still exercise the sold-data rules; hygiene's own checks cover unconfirmed ones.
function env() { const kv = new Map([['vow:session:FRESH', 'f@nrgtech.ca'], ['vow:user:f@nrgtech.ca', JSON.stringify({ name: 'F', email: 'f@nrgtech.ca', passwordSetAt: NOW - 86400000 })]]);
  return { BLOG_KV: { get: async (k) => kv.get(k) ?? null, put: async () => {}, list: async () => ({ keys: [] }) }, OIH_DB: { prepare: (sql) => { let a = []; const s = { bind: (...b) => { a = b; return s; }, first: async () => (/FROM app_state WHERE key/.test(sql) && /^vow:verified:/.test(String(a[0])) ? { value: '{"at":1,"via":"link"}', expires_at: null } : null), all: async () => ({ results: [] }), run: async () => ({}) }; return s; } }, SIMPLYRETS_API_KEY: 'k', SIMPLYRETS_API_SECRET: 's' }; }
async function get(wk, id, cookie) { const h = new Headers(); if (cookie) h.set('Cookie', cookie); const r = await wk.fetch(new Request('https://ottawaidealhomes.ca/search/api/listing?mlsId=' + id, { headers: h }), env(), { waitUntil() {} }); const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch (e) {} return { s: r.status, j, t }; }
const wk = load(process.argv[2]); const base = process.argv[3] ? load(process.argv[3]) : null;
let bad = 0;
console.log('id  record                                         signed-out  fresh-VOW  closePrice(VOW)  baseline-signed-out  expected');
for (const [id, label, , want] of V) {
  const out = await get(wk, id), vow = await get(wk, id, 'vow_session=FRESH'), b = base ? await get(base, id) : null;
  const gated = out.s === 401;
  const L = out.j && out.j.listing, VL = vow.j && vow.j.listing;
  const stripped = out.s === 200 && !!L && L.closePrice == null && L.closeDate == null && L.contractDate == null && vow.s === 200 && !!VL && VL.closePrice == null
    && (FEED[id].sales && FEED[id].sales.contractDate ? VL.contractDate === FEED[id].sales.contractDate : true);
  const verdict = want === 'gated' ? gated : want === 'public' ? !gated : want === 'public-stripped' ? stripped : want === 'not_found' ? out.s === 404 && vow.s === 404 : null;
  if (verdict === false) bad++;
  console.log(String(id).padEnd(4) + label.padEnd(47) + String(out.s).padEnd(12) + String(vow.s).padEnd(11) + String(vow.j && vow.j.listing ? vow.j.listing.closePrice : '-').padEnd(17) + String(b ? b.s : '-').padEnd(21) + want + (verdict === false ? '   <-- MISMATCH' : ''));
}
console.log(bad ? bad + ' mismatch(es)' : 'all expected outcomes hold');
process.exit(bad ? 1 : 0);
