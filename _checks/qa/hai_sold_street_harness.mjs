// QA (2026-11-30): independent checks for _checks/patch_hai_sold_street.py (HAI sold search by street), where the
// smoke (_checks/smoke_hai_sold_street.cjs) is thin. Offline: the Anthropic API, SimplyRETS, Google, KV and D1 are all
// mocked; fake fixtures only; no network. Writes nothing.
// Run: node _checks/qa/hai_sold_street_harness.mjs <street-build worker.js> [<baseline worker.js without the patch>]
// The baseline (e.g. _checks/build/worker.hygiene.js) enables the area-only parity checks (same feed calls, same
// listings, same order, same tool result).
import fs from 'node:fs'; import vm from 'node:vm'; import { webcrypto } from 'node:crypto';

const DAY = 86400000;
const ago = (d) => new Date(Date.now() - d * DAY).toISOString();
let bad = 0, info = 0;
const ok = (cond, label, detail) => { if (cond) console.log('  PASS  ' + label); else { bad++; console.log('  FAIL  ' + label + (detail !== undefined ? '  :: ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) : '')); } };
const note = (label, detail) => { info++; console.log('  INFO  ' + label + (detail !== undefined ? '  :: ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) : '')); };

const EXPOSE = ['handleChatApi', 'haiSoldParseStreet', 'haiSoldStreetAsk', 'haiSoldStreetFilter', 'haiSoldStreetNote', 'SYSTEM_PROMPT', 'VOW_SOLD_MAX_RESULTS'];
function load(file) {
  const src = fs.readFileSync(file, 'utf8');
  const ctx = { console: { log() {}, warn() {}, error() {} }, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, crypto: webcrypto, structuredClone, setTimeout, clearTimeout, setInterval, clearInterval,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), caches: { default: { match: async () => undefined, put: async () => {} } } };
  ctx.globalThis = ctx; vm.createContext(ctx);
  new vm.Script(src.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__T = {' + EXPOSE.map((n) => n + ': typeof ' + n + ' === "undefined" ? undefined : ' + n).join(',') + '};\n', { filename: file }).runInContext(ctx);
  return { src, ctx, T: ctx.__T };
}

// Accounts: F fresh + verified, U unverified, S stale password (verified), N no user record.
const NOW = Date.now();
const kvMap = new Map([
  ['vow:session:F', 'qa-street-f@nrgtech.ca'], ['vow:user:qa-street-f@nrgtech.ca', JSON.stringify({ name: 'F', email: 'qa-street-f@nrgtech.ca', passwordSetAt: NOW - DAY })],
  ['vow:session:U', 'qa-street-u@nrgtech.ca'], ['vow:user:qa-street-u@nrgtech.ca', JSON.stringify({ name: 'U', email: 'qa-street-u@nrgtech.ca', passwordSetAt: NOW - DAY })],
  ['vow:session:S', 'qa-street-s@nrgtech.ca'], ['vow:user:qa-street-s@nrgtech.ca', JSON.stringify({ name: 'S', email: 'qa-street-s@nrgtech.ca', passwordSetAt: NOW - 120 * DAY })],
  ['vow:session:N', 'qa-street-n@nrgtech.ca'],
]);
const VERIFIED = new Set(['vow:verified:qa-street-f@nrgtech.ca', 'vow:verified:qa-street-s@nrgtech.ca']);
const env = { BLOG_KV: { get: async (k) => kvMap.get(k) ?? null, put: async () => {}, list: async () => ({ keys: [] }), delete: async () => {} },
  OIH_DB: { prepare: (sql) => { let a = []; const s = { bind: (...b) => { a = b; return s; }, first: async () => (/FROM app_state WHERE key/.test(sql) && VERIFIED.has(String(a[0])) ? { value: '{"at":1,"via":"link"}', expires_at: null } : null), all: async () => ({ results: [] }), run: async () => ({ meta: {} }) }; return s; }, batch: async () => [] },
  SIMPLYRETS_API_KEY: 'k', SIMPLYRETS_API_SECRET: 's', ANTHROPIC_API_KEY: 'test', GOOGLE_MAPS_API_KEY: 'g' };

let seq = 0;
function rec(full, closePrice, closeDate, o = {}) {
  seq++;
  return { mlsId: o.mlsId || 500000 + seq, listingId: o.listingId || 'X' + (20000000 + seq), listPrice: o.listPrice || 700000, originalListPrice: 710000,
    address: { full, city: o.city || 'Meadowlands - Crestview and Area' }, property: { type: o.type || 'RES', bedrooms: 3, bathsFull: 2, subTypeText: o.subTypeText || 'Detached' },
    mls: { status: o.status || 'Closed', statusText: o.statusText || 'Sold', area: o.area || '7302 - Meadowlands' }, sales: closePrice === undefined ? null : { closePrice, closeDate, contractDate: o.contractDate || null },
    geo: { lat: 45.36, lng: -75.74 }, photos: [] };
}
const PALSEN = [
  rec('12 Palsen Street', 850000, ago(89), { listingId: 'XP12' }),
  rec('88 Palsen Street #5', 945000, ago(76), { listingId: 'XP88' }),
  rec('20 Palsen St', 610000, ago(200), { listingId: 'XP20ST' }), // feed abbreviation "St"
  rec('40 PALSEN STREET', 620000, ago(210), { listingId: 'XP40UP' }), // upper case in the feed
  rec('15 Palsenview Crescent', 700000, ago(31), { listingId: 'XPV15' }),
  rec('9 Palsen Avenue', 690000, ago(32), { listingId: 'XPAVE' }),
  rec('7 Palsen Street', 600000, ago(500), { listingId: 'XPOLD' }), // ~16 months
  rec('5 - 101 Palsen Street', 560000, ago(60), { listingId: 'XP101' }),
  rec('30 Palsen Street', null, ago(40), { listingId: 'XPNOPRICE' }),
  rec('31 Palsen Street', null, null, { listingId: 'XPCONTRACT', contractDate: ago(20) }),
];
// Realistic feed: honours status, type and q= (substring on the address, case-insensitive), so tests see what a
// real address search plausibly returns. Adversarial feed: ignores every parameter.
const realFeed = (rows) => (p) => rows.filter((r) => r.mls.status === p.get('status') && (!p.get('type') || p.get('type').split(',').includes(r.property.type)) && (!p.get('q') || r.address.full.toLowerCase().includes(p.get('q').toLowerCase().split(' ')[0])));

async function chat(W, input, cookie, feedFn = realFeed(PALSEN), opts = {}) {
  const feed = [], other = []; let aiCalls = 0; let toolResult = null; let threw = null;
  W.ctx.fetch = async (u, init) => {
    const url = String(u && u.url ? u.url : u);
    if (url.startsWith('https://api.anthropic.com/')) {
      aiCalls++;
      if (aiCalls === 1) return new Response(JSON.stringify({ id: 'm', role: 'assistant', usage: { input_tokens: 1, output_tokens: 1 }, stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'tu1', name: 'search_sold_listings', input }] }));
      const body = JSON.parse(init.body); const last = body.messages[body.messages.length - 1];
      try { toolResult = JSON.parse(last.content[0].content); } catch (e) { toolResult = { __raw: last.content[0].content }; }
      return new Response(JSON.stringify({ id: 'm', role: 'assistant', usage: { input_tokens: 1, output_tokens: 1 }, stop_reason: 'end_turn', content: [{ type: 'text', text: 'ok' }] }));
    }
    if (url.startsWith('https://api.simplyrets.com/properties?')) {
      feed.push(url);
      if (opts.feedStatus) return new Response('upstream', { status: opts.feedStatus });
      return new Response(JSON.stringify(feedFn(new URL(url).searchParams)));
    }
    other.push(url.split('?')[0]);
    return new Response('{"results":[],"predictions":[],"status":"ZERO_RESULTS"}');
  };
  let status = 0, out = null;
  try {
    const r = await W.T.handleChatApi(new Request('https://ottawaidealhomes.ca/api/chat', { method: 'POST', headers: Object.assign({ 'content-type': 'application/json' }, cookie ? { cookie } : {}), body: JSON.stringify({ messages: [{ role: 'user', content: 'sold houses on Palsen St, Ottawa, past 12 months' }] }) }), env);
    status = r.status; out = JSON.parse(await r.text());
  } catch (e) { threw = String(e && e.stack || e); }
  return { status, toolResult, listings: out ? out.listings : undefined, feed, feedQs: feed.map((u) => new URL(u).searchParams), other, threw };
}
const ids = (l) => (l || []).map((x) => x.id);

const W = load(process.argv[2]);
const B = process.argv[3] ? load(process.argv[3]) : null;
console.log('harness: ' + process.argv[2] + (B ? '  baseline: ' + process.argv[3] : ''));
ok(typeof W.T.haiSoldStreetAsk === 'function', 'street patch present in the build under test');
if (typeof W.T.haiSoldStreetAsk !== 'function') { console.log('\nnot applied to this file: nothing else to check'); process.exit(1); }

// 1. Gate: every new input shape, signed out / unverified / stale / no user record -> no feed call, no sold data.
const STREET_INPUTS = [{ street: 'Palsen St' }, { street: 'Palsen St', months: 24, numberFrom: 1, numberTo: 999 }, { street: '91 Palsen St unit 5', area: 'Kanata' }, { street: 'Palsen', propertyType: 'condo', beds: 2 }];
for (const [cookie, label] of [['', 'signed out'], ['vow_session=U', 'unverified email'], ['vow_session=S', 'stale password'], ['vow_session=N', 'session with no user record'], ['vow_session=nope', 'unknown session']]) {
  for (const inp of STREET_INPUTS) {
    const r = await chat(W, inp, cookie);
    const leak = JSON.stringify(r.toolResult || {}) + JSON.stringify(r.listings || []);
    ok(!r.threw && r.status === 200 && r.feed.length === 0 && (r.listings == null || r.listings.length === 0) && r.toolResult && r.toolResult.authenticated === false && !/850000|945000|610000|Palsen/.test(leak),
      'gate (' + label + ') ' + JSON.stringify(inp) + ': no feed call, no sold data, authenticated:false', { feed: r.feed.length, tr: r.toolResult, threw: r.threw });
  }
}

// 2. Cap on the street path: <= 3 feed calls (retries included), <= 100 results, vowCap path.
{
  const big = (p) => Array.from({ length: 100 }, (_, i) => rec((i + 1) + ' Palsen Street', 700000 + i, ago(1 + (i % 300)), { type: p.get('type') === 'CND' ? 'CND' : 'RES', mlsId: (p.get('type') === 'CND' ? 900000 : 800000) + Number(p.get('offset') || 0) + i }));
  for (const inp of [{ street: 'Palsen St', months: 24 }, { street: 'Palsen St', propertyType: 'townhouse', months: 24 }, { street: 'Palsen St', propertyType: 'any' }]) {
    const r = await chat(W, inp, 'vow_session=F', big);
    ok(r.feed.length >= 1 && r.feed.length <= 3 && r.listings.length > 0 && r.listings.length <= 100 && r.toolResult.matchCount <= 100, 'cap: ' + JSON.stringify(inp) + ' -> ' + r.feed.length + ' feed calls, ' + (r.listings || []).length + ' listings');
  }
  const r5 = await chat(W, { street: 'Palsen St' }, 'vow_session=F', undefined, { feedStatus: 502 });
  ok(!r5.threw && r5.status === 200 && r5.feed.length <= 3 && r5.toolResult && r5.toolResult.authenticated === true && r5.toolResult.matchCount === 0, 'cap: feed 502 with retries stays <= 3 calls and answers a clean 0', { feed: r5.feed.length, tr: r5.toolResult });
  // Updated 2026-11-30 (Tech, QA F1 fixed): an outage must read as an outage, never as "no sales".
  ok(r5.toolResult && r5.toolResult.unavailable === true && /temporarily unavailable/.test(r5.toolResult.note || '') && !/No closed sales were found/.test(r5.toolResult.note || ''), 'feed outage on a street search: the note says sold data is temporarily unavailable, not "no closed sales found" (QA F1)', r5.toolResult);
}

// 3. q= safety: encoding, odd characters, length, units, directions; area / near never sent with a street.
{
  const odd = ['Palsen St & Co', 'Palsen%20St', 'Palsen "St"', "O'Connor Street", 'Palsen St; DROP TABLE', 'Palsen St?x=1&status=Active', 'Palsen\tSt', 'P'.repeat(5000) + ' Street', '<script>alert(1)</script> Street', 'Palsen St‮', '\u{1F3E0} Palsen St'];
  for (const s of odd) {
    const r = await chat(W, { street: s }, 'vow_session=F');
    const qs = r.feedQs;
    const sane = qs.every((p) => p.getAll('status').length === 1 && p.get('status') === 'Closed' && p.getAll('q').length === 1 && p.get('q').length <= 80 && p.getAll('points').length === 0 && p.get('counties') === 'Ottawa');
    ok(!r.threw && r.status === 200 && sane, 'q= safety: ' + JSON.stringify(s.length > 40 ? s.slice(0, 20) + '...(' + s.length + ')' : s) + ' -> q=' + JSON.stringify(qs[0] ? qs[0].get('q') : null) + ', status stays Closed, one q, no area box', { threw: r.threw, q: qs.map((p) => p.get('q')) });
  }
  const r = await chat(W, { street: 'Palsen St', area: 'Kanata', near: '91 Palsen St' }, 'vow_session=F');
  ok(r.other.every((u) => !/maps\.googleapis|places/.test(u)) && r.feedQs.every((p) => !p.getAll('points').length && p.get('q') === 'Palsen Street'), 'street + area + near: area and near dropped, no geocoding, q=Palsen Street', r.other);
}

// 4. Matching precision: Palsen vs Palsenview / Palsen Avenue, feed abbreviation and case, units, numbers.
{
  const r = await chat(W, { street: 'Palsen St', months: 24 }, 'vow_session=F');
  const got = ids(r.listings);
  ok(!got.includes('XPV15') && !got.includes('XPAVE'), 'precision: "Palsen St" does not match Palsenview Crescent or Palsen Avenue', got);
  ok(got.includes('XP20ST') && got.includes('XP40UP') && got.includes('XP101') && got.includes('XP88'), 'tolerance: feed "Palsen St", "PALSEN STREET", "5 - 101 Palsen Street" and "#5" unit all match', got);
  ok(!got.includes('XPNOPRICE') && !got.includes('XPCONTRACT'), 'no-price sales (closePrice null, incl. a contract-date-only record) are out', got);
  ok(got.includes('XPOLD'), 'months 24 keeps the ~16-month-old sale', got);
  const r12 = await chat(W, { street: 'Palsen St' }, 'vow_session=F');
  ok(!ids(r12.listings).includes('XPOLD') && r12.toolResult.months === 12, 'default 12 months drops the ~16-month-old sale', ids(r12.listings));
  const dates = (r12.listings || []).map((l) => new Date(l.closeDate).getTime());
  ok(dates.every((d, i) => !i || dates[i - 1] >= d), 'street results newest close first', dates);
  const one = await chat(W, { street: 'Palsen St', numberFrom: 88, numberTo: 88 }, 'vow_session=F');
  ok(JSON.stringify(ids(one.listings)) === '["XP88"]' && one.toolResult.houseNumbers === '88', 'one house number 88 -> only XP88', { got: ids(one.listings), hn: one.toolResult.houseNumbers });
  const strs = await chat(W, { street: 'Palsen St', numberFrom: '10', numberTo: '20', months: '24' }, 'vow_session=F');
  ok(JSON.stringify(ids(strs.listings).sort()) === JSON.stringify(['XP12', 'XP20ST']) && strs.toolResult.months === 24, 'number range and months given as strings are honoured', { got: ids(strs.listings), months: strs.toolResult.months });
  const open = await chat(W, { street: 'Palsen St', numberFrom: 50, months: 24 }, 'vow_session=F');
  ok(JSON.stringify(ids(open.listings).sort()) === JSON.stringify(['XP101', 'XP88']) && open.toolResult.houseNumbers === '50-', 'open-ended range numberFrom 50 -> 88 and 101', { got: ids(open.listings), hn: open.toolResult.houseNumbers });
  const neg = await chat(W, { street: 'Palsen St', numberFrom: -5, numberTo: 'abc' }, 'vow_session=F');
  ok(neg.toolResult.houseNumbers === undefined && ids(neg.listings).length >= 2, 'junk numbers (-5, "abc") are ignored, not a 0-result filter', { got: ids(neg.listings), hn: neg.toolResult.houseNumbers });
}

// 5. months edge cases (unit level, plus area parity below).
{
  const A = W.T.haiSoldStreetAsk;
  const cases = [[0, 12, false], [-3, 12, false], ['6', 6, true], [25, 24, true], [1e9, 24, true], ['abc', 12, false], [null, 12, false], [1.7, 1, true], ['12 months', 12, true], [true, 12, false], [[5], 5, true], [{}, 12, false]];
  for (const [m, want, given] of cases) { const a = A({ months: m }); ok(a.months === want && a.monthsGiven === given, 'months ' + JSON.stringify(m) + ' -> ' + a.months + ' (given ' + a.monthsGiven + ')', { want, given }); }
}

// 6. haiSoldStreetAsk / Note / Filter never throw on hostile input.
{
  const A = W.T.haiSoldStreetAsk, N = W.T.haiSoldStreetNote, F = W.T.haiSoldStreetFilter;
  const hostile = [undefined, null, 0, 'x', [], [1, 2], { street: null }, { street: 5 }, { street: {} }, { street: [] }, { street: ['Palsen St'] }, { street: { toString: null } }, { street: true }, { street: 'St' }, { street: '-' }, { street: ',,,' }, { street: '#' }, { street: 'unit' }, { street: '  ' }, Object.create(null), { get street() { throw new Error('boom'); } }, { street: 'Palsen St', numberFrom: { valueOf() { throw new Error('x'); } } }];
  let threw = [];
  for (const h of hostile) { try { const a = A(h); N(a, 0); N(a, 3); F([{ address: 'x', closeDate: ago(1) }, null, 5, { address: null, closeDate: 'garbage' }], a); F(null, a); } catch (e) { threw.push(String(h && typeof h === 'object' ? JSON.stringify(Object.keys(h)) : h) + ': ' + e.message); } }
  ok(threw.length === 0, 'haiSoldStreetAsk / Note / Filter do not throw on ' + hostile.length + ' hostile inputs', threw);
  try { N(undefined, 0); N(null, 0); F([], undefined); ok(true, 'Note / Filter with no ask fall back to the default'); } catch (e) { ok(false, 'Note / Filter with no ask', e.message); }
}

// 7. Note never carries a price; result keys stable.
{
  const r = await chat(W, { street: 'Nowhere Lane', numberFrom: 850000, numberTo: 945000 }, 'vow_session=F');
  note('a house-number range equal to a price echoes it in houseNumbers/note (input echo, not feed data)', { hn: r.toolResult.houseNumbers });
  const r2 = await chat(W, { street: 'Palsen St' }, 'vow_session=F');
  const noteFields = JSON.stringify({ street: r2.toolResult.street, months: r2.toolResult.months, note: r2.toolResult.note, houseNumbers: r2.toolResult.houseNumbers });
  ok(!/850|945|610|620|560|\$/.test(noteFields), 'street / months / note fields hold no feed price', noteFields);
  const z = await chat(W, { street: 'Nowhere Lane' }, 'vow_session=F');
  ok(z.toolResult.matchCount === 0 && /never guess or estimate a price/.test(z.toolResult.note) && !/[0-9]{4,}/.test(z.toolResult.note), '0 result note: no digits beyond the months, says never guess', z.toolResult.note);
}

// 8. Words that are not a street.
{
  for (const s of ['St', 'Street', 'Ottawa', 'Kanata', 'Westboro', 'Palsen St, Ottawa, ON K2C 1A1', '123', '#5', 'unit 5', 'K2C 1A1', 'Highway 417']) {
    const r = await chat(W, { street: s }, 'vow_session=F', realFeed(PALSEN.concat([rec('1 Kanata Avenue', 500000, ago(10), { listingId: 'XKAN' }), rec('2 Main Street', 510000, ago(10), { listingId: 'XMAIN', city: 'Kanata' })])));
    // Added 2026-11-30 (Tech, QA F2 fixed): no street name in it ("123", "#5", "unit 5", and a city on its own) -> no feed call, ask for the street.
    if (['123', '#5', 'unit 5', 'Ottawa'].includes(s)) ok(r.feed.length === 0 && r.toolResult && r.toolResult.street === null && /No street name could be read/.test(r.toolResult.note || '') && (r.listings == null || r.listings.length === 0), 'street ' + JSON.stringify(s) + ' with no area: no feed call, the note asks for the street name (QA F2)', { feed: r.feed.length, tr: r.toolResult });
    note('street ' + JSON.stringify(s) + ' -> q=' + JSON.stringify(r.feedQs[0] ? r.feedQs[0].get('q') : null) + ', area box ' + (r.feedQs[0] ? r.feedQs[0].getAll('points').length > 0 : '-') + ', feed calls ' + r.feed.length + ', results ' + JSON.stringify(ids(r.listings)) + ', street field ' + JSON.stringify(r.toolResult && r.toolResult.street) + ', note ' + (r.toolResult && r.toolResult.note ? 'yes' : 'no'));
  }
}

// 9. Status rules on the street path with an adversarial feed (ignores status=Closed).
{
  const mixed = [rec('50 Palsen Street', 800000, ago(10), { listingId: 'XPEND', status: 'Pending', statusText: 'Sold Conditional' }),
    rec('51 Palsen Street', 0, ago(12), { listingId: 'XEXP', status: 'Expired', statusText: 'Expired' }),
    rec('52 Palsen Street', 780000, ago(14), { listingId: 'XWD', status: 'Withdrawn', statusText: 'Withdrawn' }),
    rec('53 Palsen Street', 770000, ago(15), { listingId: 'XCLOSED' })];
  const all = () => mixed;
  const r = await chat(W, { street: 'Palsen St' }, 'vow_session=F', all);
  ok(r.feedQs.every((p) => p.get('status') === 'Closed'), 'street path always asks the feed for status=Closed only');
  const got = ids(r.listings);
  // Updated 2026-11-30 (Tech, QA F8 fixed): the HAI sold branch now keeps vowListingClass(l) === "closed" only, street and area.
  ok(JSON.stringify(got) === '["XCLOSED"]', 'adversarial feed (ignores status=Closed): the street path returns only the closed record (QA F8)', got);
  const ra = await chat(W, { area: 'Meadowlands' }, 'vow_session=F', () => mixed.map((m) => Object.assign({}, m, { address: { full: m.address.full, city: 'Meadowlands' } })));
  ok(JSON.stringify(ids(ra.listings)) === '["XCLOSED"]', 'adversarial feed: the area path returns only the closed record too (QA F8, the one intended change to area results)', ids(ra.listings));
  if (B) {
    const rb = await chat(B, { area: 'Meadowlands' }, 'vow_session=F', () => mixed.map((m) => Object.assign({}, m, { address: { full: m.address.full, city: 'Meadowlands' } })));
    note('baseline area path with the same adversarial feed returns ' + JSON.stringify(ids(rb.listings)) + ' (pre-existing, not introduced by this patch)');
  }
}

// 10. Area-only parity vs the baseline: same feed URLs, listings, order and tool result. (Since QA F8 the one intended
// difference is that non-closed rows are dropped; every fixture here is Closed, so parity is exact. Section 9 covers F8.)
if (B) {
  const AREA_BASE = [
      rec('3 Kanata Ave', 700000, ago(400), { city: 'Kanata', area: '9007 - Kanata', listingId: 'XA1', mlsId: 700001 }),
      rec('4 Bank St', 710000, ago(5), { city: 'Glebe', area: '4402 - Glebe', listingId: 'XA2', mlsId: 700002 }),
      rec('5 Meadowlands Dr', 720000, ago(50), { listingId: 'XA3', mlsId: 700003 }),
      rec('6 Palsen Street', 730000, ago(800), { listingId: 'XA4', mlsId: 700004 }),
      rec('7 Main St', null, ago(9), { listingId: 'XA5', mlsId: 700005, city: 'Kanata' }),
      rec('8 Condo Way #1', 400000, ago(30), { listingId: 'XA6', mlsId: 700006, type: 'CND', subTypeText: 'Condo Apartment', city: 'Kanata' }),
  ];
  // Built once, so both builds see byte-identical fixtures (dates included).
  const areaRows = (p) => { const t = p.get('type'); return JSON.parse(JSON.stringify(AREA_BASE.filter((r) => !t || t.split(',').includes(r.property.type)))); };
  const inputs = [{}, { area: 'Kanata' }, { area: 'Meadowlands', beds: 3 }, { area: 'Ottawa' }, { propertyType: 'condo' }, { area: 'Nepean', baths: 2 }, { area: 'Kanata', propertyType: 'detached' },
    { area: 'Kanata', months: 0 }, { area: 'Kanata', months: -2 }, { area: 'Kanata', months: 'abc' }, { area: 'Kanata', numberFrom: 5, numberTo: 9 }, { area: 'Kanata', street: '' }, { area: 'Kanata', street: '#5' }, { area: 'Kanata', street: '123' }];
  for (const inp of inputs) {
    const a = await chat(W, inp, 'vow_session=F', areaRows), b = await chat(B, inp, 'vow_session=F', areaRows);
    const same = JSON.stringify(a.feed) === JSON.stringify(b.feed) && JSON.stringify(a.listings) === JSON.stringify(b.listings) && JSON.stringify(a.toolResult) === JSON.stringify(b.toolResult) && JSON.stringify(a.other) === JSON.stringify(b.other);
    ok(same && !a.threw, 'area parity vs baseline: ' + JSON.stringify(inp) + ' (' + a.feed.length + ' feed calls, ' + ids(a.listings).length + ' listings)', same ? undefined : { feedA: a.feed.length, feedB: b.feed.length, A: ids(a.listings), B: ids(b.listings), trA: a.toolResult, trB: b.toolResult });
  }
  const pa = W.T.SYSTEM_PROMPT, pb = B.ctx.__T.SYSTEM_PROMPT;
  const i = pa.indexOf('\nSold prices on one street:');
  const j = pa.indexOf('\n', i + 1);
  ok(i !== -1 && pa.slice(0, i) + pa.slice(j) === pb, 'SYSTEM_PROMPT = baseline plus exactly one line');
}

console.log('\n' + (bad ? bad + ' FAILED' : 'all checks passed') + ', ' + info + ' info lines');
process.exit(bad ? 1 : 0);
