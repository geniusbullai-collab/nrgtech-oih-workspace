// QA (2026-11-29): sale-field sweep across every public list path + HAI tool-input abuse, through the real fetch
// handler. Offline: SimplyRETS, Anthropic, Google and WordPress are stubbed. Writes nothing.
// Run: node _checks/qa/vow_sale_field_sweep.mjs <worker.js> [<baseline worker.js>]
import fs from 'node:fs'; import vm from 'node:vm'; import { webcrypto, createHash } from 'node:crypto';
const FILE = process.argv[2], BASE = process.argv[3] || null;
let pass = 0, fail = 0; const fails = [];
const ok = (c, n, d) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; fails.push(n); console.log('  FAIL  ' + n + (d ? ' :: ' + d : '')); } };
const NOW = Date.now();
const SALE_VALUES = ['3550', '2026-12-01', '2026-11-18', '777001', '2026-10-01T00:00:00Z', '2026-09-20', '612345'];
// Feed fixtures, raw SimplyRETS shape.
function rec(id, o) { return { mlsId: id, listingId: 'X' + (16000000 + id), listPrice: o.price, originalListPrice: o.price, address: { full: id + ' Sweep Street', city: 'Ottawa' }, geo: { lat: 45.4, lng: -75.7 },
  property: { type: o.type || 'RES', bedrooms: 2, bathsFull: 1, subType: o.subType || null, subTypeText: o.sub || 'Apartment', area: o.area || null }, photos: ['https://p.example/' + id + '.jpg'], mls: { status: o.status || 'Active', statusText: o.statusText || 'New', daysOnMarket: o.dom ?? null, area: '4103 - Ottawa Centre' },
  sales: o.sales === undefined ? null : o.sales, agent: { id: 'OTHER' }, office: { name: 'Other' }, listDate: null, modified: '2026-11-29T00:00:00Z' }; }
const LEAK_RENTAL = rec(501, { type: 'RNT', price: 3611, statusText: 'Price Change', sales: { closePrice: 3550, closeDate: '2026-12-01T00:00:00Z', contractDate: '2026-11-18T00:00:00Z' } });   // live shape X14192698
const LEAK_RENTAL2 = rec(502, { type: 'RNT', price: 1800, statusText: 'Price Change', sales: { closePrice: null, closeDate: '2026-12-01T00:00:00Z', contractDate: '2026-10-14T00:00:00Z' } }); // live shape X14094766
const ACTIVE_RNT = rec(503, { type: 'RNT', price: 2400 });
const ACTIVE_BUY = rec(601, { type: 'RES', price: 650000, sub: 'Detached' });
const ACTIVE_BUY_ODD = rec(602, { type: 'CND', price: 450000, sub: 'Condo Apartment', sales: { closePrice: 777001, closeDate: null, contractDate: null } }); // synthetic: Active sale listing carrying a closePrice
const ACTIVE_COM = rec(701, { type: 'CLE', price: 25, sub: 'Retail', subType: 'Retail', area: 1500, sales: { closePrice: 612345, closeDate: '2026-10-01T00:00:00Z', contractDate: '2026-09-20T00:00:00Z' } });
const ACTIVE_CRE = rec(702, { type: 'CRE', price: 900000, sub: 'Retail', subType: 'Retail', area: 3000, sales: { closePrice: 612345, closeDate: null, contractDate: '2026-09-20T00:00:00Z' } });
const CLOSED_SOLD = rec(801, { type: 'RES', price: 700000, status: 'Closed', statusText: 'Sold', sales: { closePrice: 690000, closeDate: '2026-10-15T00:00:00Z', contractDate: '2026-09-30T00:00:00Z' } });
const feedLog = [];
function feedFor(u) {
  const q = new URL(u).searchParams; const status = q.getAll('status').join(',') || '(none)'; const type = q.getAll('type').join(',');
  feedLog.push({ status, type, path: new URL(u).pathname });
  if (/Closed|Sold|Pending|Expired|Withdrawn|Hold/i.test(status) && !/Active/.test(status)) return [CLOSED_SOLD];
  if (type === 'CommercialLease') return [ACTIVE_COM];
  if (type === 'Commercial') return [ACTIVE_CRE];
  if (/RNT/.test(type)) return [LEAK_RENTAL, LEAK_RENTAL2, ACTIVE_RNT];
  return [ACTIVE_BUY, ACTIVE_BUY_ODD];
}
let aiScript = []; const aiBodies = [];
async function stubFetch(input, init) {
  const u = String(input && input.url ? input.url : input);
  if (u.startsWith('https://api.simplyrets.com/properties/analytics')) return new Response('{"medianListPrice":600000}');
  if (u.startsWith('https://api.simplyrets.com/properties?')) return new Response(JSON.stringify(feedFor(u)));
  if (u.startsWith('https://api.simplyrets.com/properties/')) return new Response('{}', { status: 404 });
  if (u.startsWith('https://api.anthropic.com/')) { aiBodies.push(init && init.body ? JSON.parse(init.body) : null); const next = aiScript.shift() || { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Here you go.' }] }; return new Response(JSON.stringify(Object.assign({ id: 'm', role: 'assistant', usage: { input_tokens: 1, output_tokens: 1 } }, next))); }
  if (/googleapis|maps\.google/.test(u)) return new Response('{"status":"ZERO_RESULTS","results":[],"predictions":[]}');
  return new Response('<html><body></body></html>');
}
function load(file) {
  const src = fs.readFileSync(file, 'utf8');
  const ctx = { console: { log() {}, warn() {}, error() {}, info() {} }, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, fetch: stubFetch, crypto: webcrypto, structuredClone,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: { match: async () => undefined, put: async () => {}, delete: async () => false } } };
  ctx.globalThis = ctx; vm.createContext(ctx);
  new vm.Script(src.replace('export default {', 'globalThis.__wk = {'), { filename: file }).runInContext(ctx);
  return { wk: ctx.__wk, sha: createHash('sha256').update(src).digest('hex') };
}
function env() {
  const kv = new Map([['vow:session:FRESH', 'f@nrgtech.ca'], ['vow:user:f@nrgtech.ca', JSON.stringify({ name: 'F', email: 'f@nrgtech.ca', passwordSetAt: NOW - 86400000 })],
    ['vow:session:STALE', 's@nrgtech.ca'], ['vow:user:s@nrgtech.ca', JSON.stringify({ name: 'S', email: 's@nrgtech.ca', passwordSetAt: NOW - 100 * 86400000 })],
    ['admin:session:ADMIN', 'a@nrgtech.ca'], ['admin:user:a@nrgtech.ca', JSON.stringify({ name: 'A', email: 'a@nrgtech.ca' })]]);
  // 2026-11-29 (Tech, for VOW hygiene; QA to review): the harness's VOW accounts have confirmed their email
  // (D1 app_state vow:verified:<email>), so they still exercise the sold-data rules; hygiene's own checks cover unconfirmed ones.
  const DB = { prepare: (sql) => { let a = []; const s = { bind: (...b) => { a = b; return s; }, first: async () => (/FROM app_state WHERE key/.test(sql) && /^vow:verified:/.test(String(a[0])) ? { value: '{"at":1,"via":"link"}', expires_at: null } : null), all: async () => ({ results: [] }), run: async () => ({ meta: {} }) }; return s; }, batch: async () => [] };
  return { BLOG_KV: { get: async (k) => kv.get(k) ?? null, put: async () => {}, delete: async () => {}, list: async () => ({ keys: [] }), getWithMetadata: async () => ({ value: null }) }, OIH_DB: DB,
    SIMPLYRETS_API_KEY: 'k', SIMPLYRETS_API_SECRET: 's', ANTHROPIC_API_KEY: 'sk-test', GOOGLE_MAPS_API_KEY: 'g' };
}
async function call(wk, path, { cookie, method = 'GET', body } = {}) {
  const h = new Headers(); if (cookie) h.set('Cookie', cookie); if (body) h.set('content-type', 'application/json');
  const res = await wk.fetch(new Request('https://ottawaidealhomes.ca' + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined }), env(), { waitUntil() {}, passThroughOnException() {} });
  const text = await res.text(); let json = null; try { json = JSON.parse(text); } catch (e) {}
  return { status: res.status, text, json };
}
const saleKeysWithValue = (arr) => (arr || []).flatMap((l) => ['closePrice', 'closeDate', 'contractDate'].filter((k) => l && l[k] != null).map((k) => (l.id || l.mlsId) + '.' + k + '=' + l[k]));
const leakedValues = (text) => SALE_VALUES.filter((v) => text.includes(v));

const T = load(FILE); const B = BASE ? load(BASE) : null;
console.log('build   :', FILE, T.sha); if (B) console.log('baseline:', BASE, B.sha);
const wk = T.wk;

console.log('\n== 1. Public list routes, signed out: no closePrice / closeDate / contractDate ==');
const routes = ['/search/api/results?transactionType=rent', '/search/api/results?transactionType=rent&propertyType=condo', '/search/api/results?transactionType=buy', '/search/api/results?transactionType=buy&propertyType=condo',
  '/search/api/results', '/search/api/results?transactionType=rent&sortBy=newest&minPrice=1000&maxPrice=5000', '/search/api/results?transactionType=lease', '/search/api/results?transactionType=Sold', '/search/api/results?transactionType=SOLD',
  '/search/api/results?transactionType=rent&status=Closed', '/search/api/results?transactionType=buy&status=Closed&status=Expired', '/search/api/commercial-results?mode=lease', '/search/api/commercial-results?mode=sale', '/search/api/commercial-results'];
for (const p of routes) {
  feedLog.length = 0;
  const r = await call(wk, p);
  const keys = saleKeysWithValue(r.json && r.json.listings);
  ok(r.status === 200 && keys.length === 0 && leakedValues(r.text).length === 0, `${p}: ${r.status}, ${(r.json && r.json.listings || []).length} listings, no sale fields`, keys.join(' ') + ' ' + leakedValues(r.text).join(',') + ' feed:' + JSON.stringify(feedLog));
  ok(feedLog.every((f) => !/Closed|Expired|Withdrawn|Hold|Pending/i.test(f.status)), `${p}: feed queried with Active only`, JSON.stringify(feedLog));
  if (B) { const b = await call(B.wk, p); console.log('        baseline:', b.status, 'sale fields', saleKeysWithValue(b.json && b.json.listings).join(' ') || 'none'); }
}
console.log('\n== 2. VOW sold search still gated, and keeps its fields when allowed ==');
for (const [who, cookie, want] of [['signed out', null, 401], ['stale VOW', 'vow_session=STALE', 401], ['admin only', 'admin_session=ADMIN', null], ['fresh VOW', 'vow_session=FRESH', 200]]) {
  const r = await call(wk, '/search/api/results?transactionType=sold', { cookie });
  if (want === 401) ok(r.status === 401 && !r.text.includes('690000'), `sold search, ${who}: 401, no sold data`, r.status + ' ' + r.text.slice(0, 120));
  else if (want === 200) ok(r.status === 200 && r.json.sold === true && r.json.listings[0].closePrice === 690000 && r.json.listings[0].closeDate, `sold search, ${who}: 200 with closePrice/closeDate kept`, r.text.slice(0, 160));
  else console.log(`        sold search, ${who}: ${r.status} ${r.text.slice(0, 100)}`);
}

console.log('\n== 3. HAI /api/chat: search tools strip sale fields (client payload AND model-facing summary) ==');
async function chat(toolName, input, cookie) {
  aiScript = [{ stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'tu1', name: toolName, input }] }, { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Done.' }] }];
  aiBodies.length = 0; feedLog.length = 0;
  const r = await call(wk, '/api/chat', { method: 'POST', body: { messages: [{ role: 'user', content: 'show me rentals' }] }, cookie });
  const toolResults = aiBodies.slice(1).map((b) => JSON.stringify((b && b.messages) || [])).join('');
  return { r, toolResults, feed: feedLog.slice() };
}
for (const [tool, input] of [['search_listings', { transactionType: 'rent' }], ['search_listings', { transactionType: 'rent', propertyType: 'condo' }], ['search_listings', { transactionType: 'buy' }], ['search_commercial_listings', { mode: 'lease', propertyType: 'retail' }], ['search_commercial_listings', { mode: 'sale' }]]) {
  const { r, toolResults, feed } = await chat(tool, input);
  const keys = saleKeysWithValue(r.json && r.json.listings);
  ok(r.status === 200 && r.json && Array.isArray(r.json.listings) && r.json.listings.length > 0, `${tool} ${JSON.stringify(input)}: chat 200 with listings`, r.status + ' ' + r.text.slice(0, 150));
  ok(keys.length === 0 && leakedValues(r.text).length === 0, `${tool} ${JSON.stringify(input)}: client listings carry no sale fields`, keys.join(' ') + ' ' + leakedValues(r.text).join(','));
  ok(leakedValues(toolResults).length === 0, `${tool} ${JSON.stringify(input)}: model-facing tool_result carries no sale values`, leakedValues(toolResults).join(','));
}

console.log('\n== 4. HAI crafted tool input cannot reach sold / non-active data ==');
const crafted = [{ status: 'Closed' }, { status: 'Sold' }, { status: 'cLoSeD' }, { status: ['Closed', 'Active'] }, { status: 'Closed&status=Expired' }, { transactionType: 'sold' }, { transactionType: 'sold', status: 'Closed' }, { status: 'Expired' }, { status: 'Withdrawn' }, { status: 'Hold' }, { status: 'Pending' }, { status: { $ne: 'Active' } }, { addressQuery: 'x&status=Closed' }, { area: 'Ottawa&status=Closed' }];
for (const input of crafted) {
  for (const tool of ['search_listings', 'search_commercial_listings']) {
    const { r, toolResults, feed } = await chat(tool, Object.assign({ transactionType: 'buy' }, input));
    const statuses = feed.map((f) => f.status);
    ok(feed.length > 0 && statuses.every((s) => s === 'Active'), `${tool} ${JSON.stringify(input)}: feed status forced to Active`, JSON.stringify(statuses));
    ok(!r.text.includes('690000') && !toolResults.includes('690000'), `${tool} ${JSON.stringify(input)}: no sold record reaches client or model`, '');
  }
}
const sst = await chat('search_sold_listings', { status: 'Closed' });
ok(!sst.r.text.includes('690000') && !sst.toolResults.includes('690000'), 'search_sold_listings signed out: no sold data to client or model', sst.r.text.slice(0, 120));
const ssv = await chat('search_sold_listings', {}, 'vow_session=FRESH');
ok(ssv.r.text.includes('690000'), 'search_sold_listings with fresh VOW: sold data returned (gate intact)', ssv.r.text.slice(0, 120));
const sss = await chat('search_sold_listings', {}, 'vow_session=STALE');
ok(!sss.r.text.includes('690000') && !sss.toolResults.includes('690000'), 'search_sold_listings with stale VOW: none', '');
for (const [tool, input] of [['get_market_analytics', { status: 'Closed' }], ['get_home_history', { address: '501 Sweep Street, Ottawa', status: 'Closed' }]]) {
  const x = await chat(tool, input);
  ok(x.feed.every((f) => !/Closed/.test(f.status) || tool === 'get_home_history'), `${tool} with crafted status: feed status ${JSON.stringify(x.feed.map((f) => f.status))}`, '');
  ok(!x.toolResults.includes('690000') && !x.r.text.includes('690000'), `${tool} signed out: no sold price to model or client`, x.toolResults.slice(0, 200));
}
console.log(`\n${pass} passed, ${fail} failed`);
if (fail) console.log('FAILED: ' + fails.join(' | '));
process.exit(fail ? 1 : 0);
