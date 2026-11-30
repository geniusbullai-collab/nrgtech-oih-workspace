// QA harness (independent of Tech's smoke_cma_links) for phase A, 2026-11-29. Offline; every fetch is stubbed.
// Run: node _checks/qa/cma_links_harness.mjs <phase-a worker.js>
import fs from 'node:fs';
import vm from 'node:vm';
import { webcrypto, createHash } from 'node:crypto';

const FILE = process.argv[2];
let pass = 0, fail = 0; const fails = [];
const ok = (c, name, d) => { if (c) { pass++; console.log('  PASS  ' + name); } else { fail++; fails.push(name); console.log('  FAIL  ' + name + (d ? ' :: ' + d : '')); } };
const NOW = Date.now(), DAY = 86400000;

function rec(mlsId, listingId, o = {}) {
  return { mlsId, listingId, listPrice: 849900, address: { full: o.addr || (mlsId + ' Comp Street'), city: 'Orleans' }, property: { type: 'RES', bedrooms: 4, bathsFull: 3 }, photos: ['https://p.example/' + mlsId + '.jpg'],
    mls: { status: o.status || 'Closed', statusText: o.statusText || 'Sold', daysOnMarket: 22 }, sales: o.sales === undefined ? { closePrice: 822000, closeDate: '2027-03-01T00:00:00Z', contractDate: '2026-11-02T00:00:00Z' } : o.sales,
    agent: { id: o.agent || 'OTHER' }, office: { name: 'Other' } };
}
const FEED = {
  249855138: rec(249855138, 'X14141344', { addr: '5607 Trudeau Avenue' }),          // another agent's sale (live sample record)
  247860996: rec(247860996, 'X13858066', { addr: '251 Tofino Private' }),           // MY_LISTINGS
  249800777: rec(249800777, 'X14100777', { addr: '77 Her Own Sale' }),              // agent_sold_listings row
  249900001: rec(249900001, 'X14200001', { status: 'Active', statusText: 'New', sales: null }),
};
const outbound = [];
async function stubFetch(input) {
  const u = String(input && input.url ? input.url : input);
  const m = u.match(/^https:\/\/api\.simplyrets\.com\/properties\/([^?]+)/);
  if (m) { const r = FEED[decodeURIComponent(m[1])]; return r ? new Response(JSON.stringify(r)) : new Response('{}', { status: 404 }); }
  if (/ottawaidealhomes\.ca|wordpress|wp\.com/.test(u)) return new Response('<html><body></body></html>');
  outbound.push(u); return new Response('{}', { status: 599 });
}
const SNAP = { engine: { selectedIds: ['X14141344', 'X14100002', 'manual-1'], candidates: [
  { id: 'X14141344', mlsId: 249855138, address: '5607 Trudeau Avenue', closePrice: 822000, closeDate: '2027-03-01T00:00:00Z', status: 'selected' },
  { id: 'X14100002', mlsId: null, manual: true, address: '30 Lookup Lane', closePrice: 776000, status: 'selected' },
  { id: 'manual-1', mlsId: null, manual: true, address: '22 Private Sale Road', closePrice: 815000, status: 'selected' },
  { id: 'X14100003', mlsId: 249800003, address: '45 Rejected Way', closePrice: 865000, status: 'rejected' } ] } };
function makeEnv({ d1Throws = false } = {}) {
  const kv = new Map([['admin:session:ADMIN', 'admin@nrgtech.ca'], ['admin:user:admin@nrgtech.ca', JSON.stringify({ name: 'A', email: 'admin@nrgtech.ca' })],
    ['vow:session:FRESH', 'fresh@nrgtech.ca'], ['vow:user:fresh@nrgtech.ca', JSON.stringify({ name: 'F', email: 'fresh@nrgtech.ca', passwordSetAt: NOW - DAY })]]);
  const kvWrites = []; const reads = []; const writes = [];
  const KV = { get: async (k) => kv.get(k) ?? null, put: async (k) => { kvWrites.push(k); }, delete: async (k) => { kvWrites.push('DEL ' + k); }, list: async () => ({ keys: [] }), getWithMetadata: async () => ({ value: null }) };
  const DB = { prepare(sql) { const st = { a: [], bind(...a) { st.a = a; return st; },
    // 2026-11-29 (Tech, for VOW hygiene; QA to review): the harness's VOW accounts have confirmed their email (D1 app_state vow:verified:<email>).
    async first() { if (/FROM app_state WHERE key/.test(sql) && /^vow:verified:/.test(String(st.a[0]))) return { value: '{"at":1,"via":"link"}', expires_at: null }; reads.push(sql); if (/FROM valuations WHERE id/.test(sql)) { if (d1Throws) throw new Error('D1 down'); return st.a[0] === 31 ? { snapshot_json: JSON.stringify(SNAP) } : st.a[0] === 32 ? { snapshot_json: '{"estimate":{}}' } : st.a[0] === 33 ? { snapshot_json: 'not json' } : null; }
      if (/agent_sold_listings/.test(sql)) return st.a.includes('249800777') ? { id: 9 } : null; return null; },
    async all() { reads.push(sql); if (/learning_sales/.test(sql)) { if (d1Throws) throw new Error('D1 down'); st.binds = st.a.length; return { results: st.a.includes('X14100002') ? [{ listing_id: 'x14100002', mls_id: '249800002' }] : [] }; } return { results: [] }; },
    async run() { writes.push(sql); return { meta: {} }; } }; return st; }, batch: async (b) => { writes.push('batch'); return []; } };
  return { env: { BLOG_KV: KV, OIH_DB: DB, SIMPLYRETS_API_KEY: 'k', SIMPLYRETS_API_SECRET: 's' }, kvWrites, reads, writes };
}
const src = fs.readFileSync(FILE, 'utf8');
const ctx = { console: { log() {}, warn() {}, error() {}, info() {} }, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, fetch: stubFetch, crypto: webcrypto,
  btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, setInterval, clearInterval,
  caches: { default: { match: async () => undefined, put: async () => {}, delete: async () => false } }, structuredClone };
ctx.globalThis = ctx; vm.createContext(ctx);
new vm.Script(src.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__T = { compListingUrl, compMlsNumber, compLinkFillMlsIds, cmaCompAddressHtml, cmaCompNoteCaption };', { filename: FILE }).runInContext(ctx);
const wk = ctx.__wk, T = ctx.__T;
async function call(path, { cookie, method = 'GET', d1Throws = false } = {}) {
  const h = new Headers(); if (cookie) h.set('Cookie', cookie);
  const E = makeEnv({ d1Throws });
  const res = await wk.fetch(new Request('https://ottawaidealhomes.ca' + path, { method, headers: h }), E.env, { waitUntil() {}, passThroughOnException() {} });
  const text = await res.text(); let json = null; try { json = JSON.parse(text); } catch (e) {}
  return { status: res.status, text, json, E, ct: res.headers.get('content-type') };
}
const brief = (r) => r.status + ' ' + r.text.slice(0, 180).replace(/\s+/g, ' ');

(async () => {
  console.log('build:', FILE, createHash('sha256').update(src).digest('hex'));
  console.log('\n== 1. GET /api/admin/valuations/comps: admin only, session check before any read ==');
  for (const [who, cookie] of [['signed out', null], ['fresh VOW (not admin)', 'vow_session=FRESH'], ['forged admin', 'admin_session=' + 'f'.repeat(72)], ['empty admin', 'admin_session='], ['malformed cookie', 'admin_session=%E0%A4%A']]) {
    const r = await call('/api/admin/valuations/comps?valuationId=31', { cookie });
    ok(r.status === 401 && !r.text.includes('822000') && !r.text.includes('Trudeau'), `${who}: 401, no comps`, brief(r));
    ok(!r.E.reads.some((q) => /valuations|learning_sales/.test(q)), `${who}: no valuations/learning_sales read before the session check`, r.E.reads.filter((q) => /valuations|learning/.test(q)).join(' | '));
  }
  const a = await call('/api/admin/valuations/comps?valuationId=31', { cookie: 'admin_session=ADMIN' });
  ok(a.status === 200 && a.json.stored === true && a.json.comps.length === 3, 'admin: 200, stored, the 3 used comps (rejected one left out)', brief(a));
  const byAddr = Object.fromEntries((a.json && a.json.comps || []).map((c) => [c.address, c]));
  ok(byAddr['5607 Trudeau Avenue'] && byAddr['5607 Trudeau Avenue'].url === '/search?mlsId=249855138&mls=X14141344' && byAddr['5607 Trudeau Avenue'].mlsNumber === 'X14141344', 'admin: feed comp url /search?mlsId=249855138&mls=X14141344', JSON.stringify(byAddr['5607 Trudeau Avenue']));
  ok(byAddr['30 Lookup Lane'] && byAddr['30 Lookup Lane'].mlsId === '249800002' && byAddr['30 Lookup Lane'].url === '/search?mlsId=249800002&mls=X14100002', 'admin: missing mlsId filled from learning_sales (lower-case listing_id row still matches)', JSON.stringify(byAddr['30 Lookup Lane']));
  ok(byAddr['22 Private Sale Road'] && byAddr['22 Private Sale Road'].url === null && byAddr['22 Private Sale Road'].mlsNumber === null, 'admin: agent-supplied comp has no url, no MLS number', JSON.stringify(byAddr['22 Private Sale Road']));
  ok(a.E.writes.length === 0 && a.E.kvWrites.length === 0, 'admin: no D1 or KV writes', a.E.writes.concat(a.E.kvWrites).join(','));
  ok(a.E.reads.filter((q) => /learning_sales/.test(q)).length === 1 && a.E.reads.filter((q) => /learning_sales/.test(q)).every((q) => /^SELECT/.test(q.trim())), 'admin: exactly one learning_sales read, a SELECT', a.E.reads.join(' | '));
  for (const [q, want] of [['valuationId=', 400], ['valuationId=abc', 400], ['valuationId=0', 400], ['', 400], ['valuationId=999', 404], ['valuationId=32', 200], ['valuationId=33', 200]]) {
    const r = await call('/api/admin/valuations/comps?' + q, { cookie: 'admin_session=ADMIN' });
    ok(r.status === want && /json/.test(r.ct || ''), `admin ${q || '(no id)'}: ${want} JSON`, brief(r));
  }
  const old = await call('/api/admin/valuations/comps?valuationId=32', { cookie: 'admin_session=ADMIN' });
  ok(old.json && old.json.stored === false && old.json.comps.length === 0, 'admin: older snapshot -> stored:false, comps []', brief(old));
  const d1f = await call('/api/admin/valuations/comps?valuationId=31', { cookie: 'admin_session=ADMIN', d1Throws: true });
  ok(d1f.status === 404 || (d1f.status === 200), 'admin + D1 down: JSON answer, no crash', brief(d1f));
  const post = await call('/api/admin/valuations/comps?valuationId=31', { cookie: 'admin_session=ADMIN', method: 'POST' });
  ok(!(post.status === 200 && post.text.includes('Trudeau')), 'POST is not served by the comps route', brief(post));

  console.log('\n== 2. Link builder and the learning_sales fill (bounded, read-only) ==');
  const cases = [
    [{ mlsId: 249855138, id: 'X14141344' }, 'https://ottawaidealhomes.ca/search?mlsId=249855138&mls=X14141344'],
    [{ mlsId: '249855138', id: 'x14141344' }, 'https://ottawaidealhomes.ca/search?mlsId=249855138&mls=X14141344'],
    [{ mlsId: 249855138, id: 'X1414"><script>' }, 'https://ottawaidealhomes.ca/search?mlsId=249855138'],
    [{ mlsId: '12;DROP', id: 'X14141344' }, null], [{ mlsId: '-5', id: 'X1' }, null], [{ mlsId: null, id: 'X14141344' }, null], [{ mlsId: '', id: 'X14141344' }, null],
    [{ mlsId: 'javascript:alert(1)' }, null], [{ mlsId: 12, id: 'X14141344' }, null], [{ mlsId: '1234567890123456' }, null],
  ];
  for (const [c, want] of cases) { const got = T.compListingUrl(c); ok(got === want, `compListingUrl(${JSON.stringify(c)}) = ${want}`, String(got)); }
  const h = T.cmaCompAddressHtml({ mlsId: 249855138, id: 'X14141344', address: '5607 <b>Trudeau</b> & Co', city: 'Orléans' }, { city: true });
  ok(h.includes('href="https://ottawaidealhomes.ca/search?mlsId=249855138&amp;mls=X14141344"') && h.includes('5607 &lt;b&gt;Trudeau&lt;/b&gt; &amp; Co') && h.includes('MLS® X14141344'), 'PDF address html: absolute href, escaped address, MLS number beside it', h.slice(0, 200));
  const hm = T.cmaCompAddressHtml({ mlsId: null, id: 'manual-1', manual: true, address: '22 Private Sale Road' });
  ok(!hm.includes('<a') && hm.includes('Agent-supplied sale'), 'PDF agent-supplied: plain text + "Agent-supplied sale" (label per Narges 2026-11-29, lead edit)', hm);
  ok(T.cmaCompNoteCaption([]) === '' && T.cmaCompNoteCaption([{ manual: true, mlsId: null }]).includes('Agent-supplied sale'), 'note caption: none for an empty table; agent note only when an agent-supplied sale is present', '');
  const E = makeEnv(); const big = Array.from({ length: 300 }, (_, i) => ({ id: 'X' + (20000000 + i), mlsId: null }));
  let binds = 0; const origPrepare = E.env.OIH_DB.prepare; E.env.OIH_DB.prepare = (sql) => { const st = origPrepare(sql); const b = st.bind; st.bind = (...a) => { binds = a.length; return b(...a); }; return st; };
  await T.compLinkFillMlsIds(E.env, big);
  ok(binds <= 90 && binds > 0 && E.writes.length === 0 && E.reads.length === 1, `fill: 300 comps -> one SELECT with ${binds} binds (<= 90, under the D1 100-parameter limit), no writes`, `binds=${binds} reads=${E.reads.length} writes=${E.writes.length}`);
  const E2 = makeEnv({ d1Throws: true }); const l2 = [{ id: 'X14100002', mlsId: null }];
  const n2 = await T.compLinkFillMlsIds(E2.env, l2);
  ok(n2 === 0 && l2[0].mlsId === null, 'fill: D1 failure leaves comps unlinked, no throw', JSON.stringify(l2));
  const E3 = makeEnv(); const n3 = await T.compLinkFillMlsIds(E3.env, [{ id: 'X14141344', mlsId: 249855138 }, { id: 'manual-1', mlsId: null }]);
  ok(n3 === 0 && E3.reads.length === 0, 'fill: nothing to fill (all have mlsId or no MLS number) -> no D1 read', 'reads=' + E3.reads.length);

  console.log('\n== 3. End to end: a comp link from the PDF, signed out ==');
  const link = new URL(T.compListingUrl({ mlsId: 249855138, id: 'X14141344' }));
  const page = await call(link.pathname + link.search);
  ok(page.status === 200 && /__openListingByMlsId/.test(page.text), 'other agent\'s comp link /search?mlsId=249855138&mls=X14141344 -> 200 search page with the deep-link popup', brief(page).slice(0, 80));
  const api = await call('/search/api/listing?mlsId=' + link.searchParams.get('mlsId'));
  ok(api.status === 401 && api.json.error === 'sign_in_required' && !api.text.includes('822000') && api.json.returnTo === '/search?mlsId=249855138', 'its lookup signed out -> 401 sign_in_required (the sign-in card), no sold price, returns to the same listing', brief(api));
  const apiV = await call('/search/api/listing?mlsId=249855138', { cookie: 'vow_session=FRESH' });
  ok(apiV.status === 200 && apiV.json.listing.closePrice === 822000, 'same link with a fresh VOW session -> 200 with the sale', brief(apiV));
  const apiA = await call('/search/api/listing?mlsId=249855138', { cookie: 'admin_session=ADMIN' });
  ok(apiA.status === 200 && apiA.json.listing.closePrice === 822000, 'same link with Narges\'s admin session -> 200 with the sale', brief(apiA));
  for (const [id, label] of [[247860996, 'MY_LISTINGS (251 Tofino)'], [249800777, 'agent_sold_listings row']]) {
    const r = await call('/search/api/listing?mlsId=' + id);
    ok(r.status === 200 && r.json.listing.closePrice === 822000, `Narges's own comp (${label}) signed out -> public 200 with the sale`, brief(r));
  }
  const act = await call('/search/api/listing?mlsId=249900001');
  ok(act.status === 200, 'active comp link signed out -> 200', brief(act));
  ok(outbound.length === 0, 'no un-stubbed outbound fetches', outbound.join(', '));
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) console.log('FAILED: ' + fails.join(' | '));
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('HARNESS ERROR', e && e.stack); process.exit(2); });
