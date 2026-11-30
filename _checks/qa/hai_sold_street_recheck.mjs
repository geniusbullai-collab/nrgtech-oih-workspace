// QA re-check (2026-11-30) for the F1-F8 fixes in _checks/patch_hai_sold_street.py: partial feed outages vs the
// feed-health counter and the 3-call cap, the F8 closed-only filter on real-looking Closed rows, and the reworked
// street parser. Offline, mocks only, writes nothing. Kept apart from hai_sold_street_harness.mjs so that file's sha
// stays the one Tech and QA agreed.
// Run: node _checks/qa/hai_sold_street_recheck.mjs <street build> <baseline without the patch>
import fs from 'node:fs'; import vm from 'node:vm'; import { webcrypto } from 'node:crypto';

const DAY = 86400000; const ago = (d) => new Date(Date.now() - d * DAY).toISOString();
let bad = 0;
const ok = (c, label, d) => { if (c) console.log('  PASS  ' + label); else { bad++; console.log('  FAIL  ' + label + (d !== undefined ? '  :: ' + JSON.stringify(d) : '')); } };
const info = (label, d) => console.log('  INFO  ' + label + (d !== undefined ? '  :: ' + JSON.stringify(d) : ''));
function load(file) {
  const src = fs.readFileSync(file, 'utf8');
  const ctx = { console: { log() {}, warn() {}, error() {} }, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, crypto: webcrypto, structuredClone, setTimeout, clearTimeout, setInterval, clearInterval,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), caches: { default: { match: async () => undefined, put: async () => {} } } };
  ctx.globalThis = ctx; vm.createContext(ctx);
  new vm.Script(src.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__T = { handleChatApi, P: typeof haiSoldParseStreet === "undefined" ? null : haiSoldParseStreet, A: typeof haiSoldStreetAsk === "undefined" ? null : haiSoldStreetAsk };\n', { filename: file }).runInContext(ctx);
  return { ctx, T: ctx.__T };
}
const kv = new Map([['vow:session:F', 'qa-recheck@nrgtech.ca'], ['vow:user:qa-recheck@nrgtech.ca', JSON.stringify({ name: 'F', email: 'qa-recheck@nrgtech.ca', passwordSetAt: Date.now() - DAY })]]);
const env = { BLOG_KV: { get: async (k) => kv.get(k) ?? null, put: async () => {}, list: async () => ({ keys: [] }) },
  OIH_DB: { prepare: (sql) => { let a = []; const s = { bind: (...b) => { a = b; return s; }, first: async () => (/FROM app_state WHERE key/.test(sql) && a[0] === 'vow:verified:qa-recheck@nrgtech.ca' ? { value: '{"at":1,"via":"link"}', expires_at: null } : null), all: async () => ({ results: [] }), run: async () => ({ meta: {} }) }; return s; }, batch: async () => [] },
  SIMPLYRETS_API_KEY: 'k', SIMPLYRETS_API_SECRET: 's', ANTHROPIC_API_KEY: 'test' };
let seq = 0;
const rec = (full, price, date, o = {}) => ({ mlsId: o.mlsId || 600000 + (++seq), listingId: o.id || 'X' + (21000000 + seq), listPrice: 700000, address: { full, city: o.city || 'Meadowlands' },
  property: { type: o.type || 'RES', bedrooms: 3, bathsFull: 2, subTypeText: 'Detached' }, mls: { status: o.status || 'Closed', statusText: o.statusText === undefined ? 'Sold' : o.statusText, area: '7302 - Meadowlands' },
  sales: { closePrice: price, closeDate: date, contractDate: null }, geo: { lat: 45.36, lng: -75.74 }, photos: [] });

// plan(type, attemptIndexForThatType) -> 'ok' | status code
async function chat(W, input, rows, plan) {
  const feed = []; const per = {}; let ai = 0; let tr = null;
  W.ctx.fetch = async (u, init) => {
    const url = String(u && u.url ? u.url : u);
    if (url.startsWith('https://api.anthropic.com/')) {
      ai++;
      if (ai === 1) return new Response(JSON.stringify({ id: 'm', role: 'assistant', usage: { input_tokens: 1, output_tokens: 1 }, stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'tu1', name: 'search_sold_listings', input }] }));
      const b = JSON.parse(init.body); tr = JSON.parse(b.messages[b.messages.length - 1].content[0].content);
      return new Response(JSON.stringify({ id: 'm', role: 'assistant', usage: { input_tokens: 1, output_tokens: 1 }, stop_reason: 'end_turn', content: [{ type: 'text', text: 'ok' }] }));
    }
    if (url.startsWith('https://api.simplyrets.com/properties?')) {
      const p = new URL(url).searchParams; const t = p.get('type'); per[t] = (per[t] || 0) + 1; feed.push(t);
      const step = plan ? plan(t, per[t] - 1) : 'ok';
      if (step !== 'ok') return new Response('x', { status: step });
      return new Response(JSON.stringify(JSON.parse(JSON.stringify(rows.filter((r) => t.split(',').includes(r.property.type))))));
    }
    return new Response('{"results":[],"status":"ZERO_RESULTS"}');
  };
  const r = await W.T.handleChatApi(new Request('https://ottawaidealhomes.ca/api/chat', { method: 'POST', headers: { 'content-type': 'application/json', cookie: 'vow_session=F' }, body: JSON.stringify({ messages: [{ role: 'user', content: 'sold on Palsen St' }] }) }), env);
  const out = JSON.parse(await r.text());
  return { feed, tr, ids: (out.listings || []).map((l) => l.id) };
}
const W = load(process.argv[2]); const B = load(process.argv[3]);
const ROWS = [rec('12 Palsen Street', 850000, ago(20), { id: 'XR1' }), rec('14 Palsen Street #3', 400000, ago(25), { id: 'XC1', type: 'CND' })];

console.log('re-check: ' + process.argv[2] + '  baseline: ' + process.argv[3]);
// 1. Partial outages on the street path (2 passes: RES + CND).
{
  const a = await chat(W, { street: 'Palsen St' }, ROWS, (t) => (t === 'CND' ? 502 : 'ok'));
  ok(a.feed.length <= 3, 'cap: RES answers, CND 502 x retries -> feed calls ' + a.feed.length + ' (VOW cap is 3)', a.feed);
  ok(a.tr.incomplete === true && /may be incomplete/.test(a.tr.note || '') && JSON.stringify(a.ids) === '["XR1"]', 'RES ok + CND down: the RES sale shows and the note says the list may be incomplete', a.tr);
  const b = await chat(W, { street: 'Palsen St' }, ROWS, (t, i) => (t === 'RES' && i < 2 ? 502 : 'ok'));
  ok(!(b.feed.indexOf('CND') === -1 && !b.tr.incomplete && !b.tr.unavailable), 'RES needs 3 attempts, budget spent, CND pass never runs: the result is flagged incomplete (not reported as complete)', { feed: b.feed, tr: b.tr, ids: b.ids });
  const c = await chat(W, { street: 'Palsen St', propertyType: 'condo' }, ROWS, () => 503);
  ok(c.tr.unavailable === true && !/No closed sales were found/.test(c.tr.note || ''), 'condo street search (one pass, first page throws): unavailable, not "no sales"', c.tr);
  const d = await chat(W, { street: 'Palsen St' }, ROWS, () => 400);
  ok(d.tr.unavailable === true, 'a 4xx (no retry) on every pass also reads as unavailable', d.tr);
  const e = await chat(W, { street: 'Palsen St' }, [], null);
  ok(e.tr.unavailable === undefined && e.tr.incomplete === undefined && /No closed sales were found/.test(e.tr.note || ''), 'feed healthy and empty: the honest "no closed sales" note', e.tr);
  // same partial outage on an area search, both builds (feed-health is street-only by design)
  const fa = await chat(W, { area: 'Meadowlands' }, ROWS, (t) => (t === 'CND' ? 502 : 'ok'));
  const fb = await chat(B, { area: 'Meadowlands' }, ROWS, (t) => (t === 'CND' ? 502 : 'ok'));
  info('area search, CND down: street build feed calls ' + fa.feed.length + ' ' + JSON.stringify(fa.feed) + ', baseline ' + fb.feed.length + '; tool result keys ' + JSON.stringify(Object.keys(fa.tr)) + ' vs ' + JSON.stringify(Object.keys(fb.tr)));
}
// 2. F8 closed-only filter vs baseline on Closed rows as the real feed writes them.
{
  const rows = [rec('1 Palsen Street', 700000, ago(10), { id: 'XS1' }), rec('2 Palsen Street', 710000, ago(11), { id: 'XS2', statusText: null }), rec('3 Palsen Street', 720000, ago(12), { id: 'XS3', statusText: 'Sold' }),
    rec('4 Palsen Street', 730000, ago(13), { id: 'XS4', statusText: 'Sold Conditional' }), rec('5 Palsen Street', 740000, ago(14), { id: 'XS5', statusText: 'Terminated' }), rec('6 Palsen Street', 750000, ago(15), { id: 'XS6', status: 'Sold', statusText: null })];
  const a = await chat(W, { area: 'Meadowlands' }, rows); const b = await chat(B, { area: 'Meadowlands' }, rows);
  info('area, status=Closed rows with statusText Sold / null / "Sold Conditional" / "Terminated", plus status "Sold": street build ' + JSON.stringify(a.ids) + ', baseline ' + JSON.stringify(b.ids));
  ok(['XS1', 'XS2', 'XS3', 'XS6'].every((x) => a.ids.includes(x)), 'F8 keeps every ordinary Closed sale (statusText Sold or missing, status "Sold")', a.ids);
}
// 3. Street parser after F3/F4.
{
  const cases = [['Unity Place', 'unity', 'Place'], ['Aptos Street', 'aptos', 'Street'], ['Suiteview Drive', 'suiteview', 'Drive'], ['Suite Road', 'suite', 'Road'], ['183-185 Belmont Avenue', 'belmont', 'Avenue'],
    ['5-91 Palsen Street', 'palsen', 'Street'], ['S Scrivens Drive S', 'scrivens', 'Drive'], ['Ste-Anne Avenue', 'steanne', 'Avenue'], ['St. Laurent Blvd', 'stlaurent', 'Boulevard'], ['Ottawa Street', 'ottawa', 'Street'],
    ['91 Palsen St Apt B', 'palsen', 'Street'], ['Palsen St unit 5', 'palsen', 'Street'], ['E Street', null, null], ['North River Road', 'northriver', 'Road'], ['Unit Street', 'unit', 'Street'], ['Ph 3 570 Laurier Ave W', 'laurier', 'Avenue']];
  for (const [s, key, suffix] of cases) {
    const p = W.T.P(s);
    const got = p ? p.key : null;
    if (key === null) info('parse ' + JSON.stringify(s) + ' -> ' + JSON.stringify(p));
    else ok(p && got === key && p.suffix === suffix, 'parse ' + JSON.stringify(s) + ' -> key ' + JSON.stringify(got) + ', suffix ' + JSON.stringify(p && p.suffix) + ', number ' + JSON.stringify(p && [p.number, p.numberEnd]), { want: [key, suffix] });
  }
  const r = W.T.A({ street: '183-185 Belmont Ave' });
  ok(r.numberFrom === 183 && r.numberTo === 185 && r.q === 'Belmont Avenue', 'a range in the street text becomes numbers 183-185 and q=Belmont Avenue', { f: r.numberFrom, t: r.numberTo, q: r.q });
  const rows = [rec('183-185 Belmont Avenue', 900000, ago(30), { id: 'XB1' }), rec('190 Belmont Avenue', 800000, ago(31), { id: 'XB2' }), rec('5-91 Belmont Avenue', 500000, ago(32), { id: 'XB3' })];
  const one = await chat(W, { street: 'Belmont Ave', numberFrom: 184, numberTo: 184 }, rows);
  ok(JSON.stringify(one.ids) === '["XB1"]', 'house number 184 matches the 183-185 duplex listing only', one.ids);
  const u = await chat(W, { street: 'Belmont Ave', numberFrom: 91, numberTo: 91 }, rows);
  ok(JSON.stringify(u.ids) === '["XB3"]', '"5-91 Belmont" (unit 5 at no. 91) matches house number 91', u.ids);
  const all = await chat(W, { street: 'Belmont Ave' }, rows);
  ok(all.ids.length === 3, 'all three Belmont Avenue sales match the street', all.ids);
}
console.log('\n' + (bad ? bad + ' FAILED' : 'all checks passed'));
process.exit(bad ? 1 : 0);
