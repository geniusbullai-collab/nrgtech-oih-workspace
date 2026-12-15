// Checks for _checks/patch_blog_moderation_mls_lookup.py (BLOG-MODERATION + MLS-LOOKUP-ALL, 2026-12-15).
// Run: node _checks/smoke_blog_moderation_mls.cjs [path/to/worker.js]
// Offline: a fake SimplyRETS feed, a fake WordPress.com API and an in-memory BLOG_KV. Exits 1 on any failure.
// On a worker.js WITHOUT the patch the MLS and moderation cases fail (that is the point: they guard the bug).
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const WORKER = process.argv[2] || path.join(__dirname, '..', 'worker.js');
const src = fs.readFileSync(WORKER, 'utf8');

// --- fake upstreams -------------------------------------------------------------------------------------------------
const FEED = [
  { mlsId: 901, listingId: 'X11100001', type: 'MLF', mls: { status: 'Closed' }, address: { full: '1 Test Duplex Street', city: 'Ottawa' }, listPrice: 700000, sales: { closePrice: 690000, closeDate: '2026-12-01' }, property: { type: 'MLF' }, photos: ['https://example.test/a.jpg'] },
  { mlsId: 902, listingId: 'X11100002', type: 'LND', mls: { status: 'Closed' }, address: { full: '2 Test Lot Road', city: 'Ottawa' }, listPrice: 300000, sales: { closePrice: 295000, closeDate: '2026-12-05' }, property: { type: 'LND' }, photos: [] },
  { mlsId: 903, listingId: 'X13000001', type: 'RES', mls: { status: 'Closed' }, address: { full: '3 Test House Avenue', city: 'Ottawa' }, listPrice: 800000, sales: { closePrice: 810000 }, property: { type: 'RES' }, photos: [] },
  // A commercial lease: only returned when the type list names it (like the real feed, 2026-12-15).
  { mlsId: 904, listingId: 'X12395983', type: 'CLE', mls: { status: 'Closed' }, address: { full: '248 Bank Street #1', city: 'Ottawa' }, listPrice: 30, sales: { closePrice: 30, closeDate: '2026-11-20' }, property: { type: 'CLE' }, photos: [] },
  // A residential lease the keyword search cannot match by number (qBlind): found only by its address.
  { mlsId: 905, listingId: 'X12318059', type: 'RNT', qBlind: true, mls: { status: 'Closed' }, address: { full: '388 Clearpath Private', city: 'Ottawa' }, listPrice: 2600, sales: { closePrice: 2600, closeDate: '2026-12-01' }, property: { type: 'RNT' }, photos: [] },
  { mlsId: 906, listingId: 'X11000999', type: 'RNT', mls: { status: 'Closed' }, address: { full: '388 Clearpath Private', city: 'Ottawa' }, listPrice: 2400, sales: { closePrice: 2400, closeDate: '2025-05-01' }, property: { type: 'RNT' }, photos: [] },
];
const TYPE_NAMES = { Commercial: 'CRE', CommercialLease: 'CLE', MultiFamily: 'MLF', Land: 'LND', Farm: 'FRM' };
let feedDown = false, feedCalls = [];
function fakeFeed(u) {
  feedCalls.push(u.search);
  if (feedDown) return new Response('err', { status: 503 });
  const q = (u.searchParams.get('q') || '').toLowerCase();
  const asked = u.searchParams.getAll('type').map((t) => TYPE_NAMES[t] || t);
  const types = asked.length ? asked : ['RES', 'CND', 'RNT']; // no type = residential classes only
  const statuses = u.searchParams.getAll('status');
  const hit = (p) => p.address.full.toLowerCase().includes(q) || (!p.qBlind && p.listingId.toLowerCase().includes(q));
  const rows = FEED.filter((p) => hit(p) && types.includes(p.type) && statuses.includes(p.mls.status));
  return new Response(JSON.stringify(rows), { headers: { 'content-type': 'application/json' } });
}
const WP_LIKES = { posts: [{ ID: 228, like_count: 5 }, { ID: 224, like_count: 0 }] };
async function fakeFetch(input) {
  const u = new URL(typeof input === 'string' ? input : input.url);
  if (u.hostname === 'api.simplyrets.com') return fakeFeed(u);
  if (u.hostname === 'public-api.wordpress.com' && u.pathname.includes('/rest/v1.1/')) return new Response(JSON.stringify(WP_LIKES), { headers: { 'content-type': 'application/json' } });
  return new Response('[]', { headers: { 'content-type': 'application/json' } });
}
function kv() { const m = new Map(); return { m, get: async (k) => (m.has(k) ? m.get(k) : null), put: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); }, list: async () => ({ keys: [] }) }; }

const ctx = { console, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, fetch: fakeFetch, crypto: require('crypto').webcrypto,
  btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, setInterval, clearInterval,
  caches: { default: { match: async () => undefined, put: async () => {} } } };
ctx.globalThis = ctx; vm.createContext(ctx);
const NAMES = ['lookupClosedListingByMls', 'MLS_LOOKUP_MESSAGES', 'handleCommentRequest', 'handleLikeRequest', 'blogAttachEngagement', 'handleAdminBlogComments', 'BLOG_ENGAGE_JS', 'blogEngageHtml'];
const OPTIONAL = ['handleAdminBlogCommentApprove', 'blogPublicComments', 'fetchWpLikeCounts'];
const expose = '\nglobalThis.__T = {' + NAMES.concat(OPTIONAL).map((n) => `${n}: typeof ${n} === "undefined" ? undefined : ${n}`).join(',') + '};\n';
new vm.Script(src.replace('export default {', 'globalThis.__wk = {') + expose, { filename: 'worker.js' }).runInContext(ctx);
const T = ctx.__T;
// No D1, no admin cookie in this harness: the admin check and the agent-feed step are stubbed.
ctx.getAdminSessionUser = async () => ({ id: 1, email: 'admin@example.test' });
ctx.fetchAgentListings = async () => [];
ctx.fetchBlogPosts = async (env) => Promise.all([{ id: 224, title: 'Winter' }, { id: 228, title: 'Probate' }].map(async (p) => Object.assign({}, p, { comments: await ctx.getComments(env, p.id) })));

let pass = 0, fail = 0;
async function check(name, fn) {
  try { await fn(); pass++; console.log('  ok  ', name); } catch (e) { fail++; console.log('  FAIL', name, '-', e.message); }
}
const post = (body) => new Request('https://ottawaidealhomes.ca/x', { method: 'POST', headers: { 'content-type': 'application/json', 'CF-Connecting-IP': '203.0.113.' + Math.floor(Math.random() * 250) }, body: JSON.stringify(body) });

(async () => {
  console.log('smoke_blog_moderation_mls:', WORKER);
  const env = { SIMPLYRETS_API_KEY: 'k', SIMPLYRETS_API_SECRET: 's', BLOG_KV: kv() };

  // --- MLS lookup ---
  await check('MLS: a sold multi-unit (type MLF) is found', async () => {
    const r = await T.lookupClosedListingByMls(env, 'X11100001');
    assert(r.found, 'not found: ' + r.reason);
    assert.equal(r.found.listing.id, 'X11100001');
  });
  await check('MLS: sold land (type LND) is found, typed with spaces and "MLS#"', async () => {
    const r = await T.lookupClosedListingByMls(env, 'MLS# x 11100002');
    assert(r.found, 'not found: ' + r.reason);
  });
  await check('MLS: a plain house still found; digits without the board letter work', async () => {
    assert((await T.lookupClosedListingByMls(env, 'X13000001')).found);
    assert((await T.lookupClosedListingByMls(env, '13000001')).found);
  });
  await check('MLS: every class is named (commercial included) and every status asked', async () => {
    feedCalls = [];
    await T.lookupClosedListingByMls(env, 'X99999999');
    const first = new URLSearchParams(feedCalls[0]);
    for (const t of ['RES', 'CND', 'RNT', 'MLF', 'LND', 'CRE', 'CLE']) assert(first.getAll('type').includes(t), 'type missing: ' + t);
    for (const st of ['Active', 'Pending', 'Closed', 'Withdrawn', 'Expired']) assert(first.getAll('status').includes(st), 'status missing: ' + st);
  });
  await check('MLS: a leased commercial unit (248 Bank Street, CLE) is found by number', async () => {
    const r = await T.lookupClosedListingByMls(env, 'X12395983');
    assert(r.found, 'not found: ' + r.reason);
    assert.equal(r.found.listing.id, 'X12395983');
  });
  await check('MLS: a lease the number search cannot see is found by its address (unit dropped), right record, with a note', async () => {
    const miss = await T.lookupClosedListingByMls(env, 'X12318059');
    assert(!miss.found && miss.reason === 'not_in_feed', 'number alone: ' + miss.reason);
    assert(Array.isArray(miss.probe) && miss.probe.length >= 3 && miss.probe.every((p) => 'q' in p && 'count' in p), 'no probe');
    const r = await T.lookupClosedListingByMls(env, 'X12318059', '388 Clearpath Private, Ottawa');
    assert(r.found, 'not found by address: ' + r.reason);
    assert.equal(r.found.listing.id, 'X12318059', 'picked the wrong record');
    const r2 = await T.lookupClosedListingByMls(env, 'X77777777', 'Unit 1 - 248 Bank St.');
    assert(r2.found && r2.found.listing.id === 'X12395983' && /X12395983/.test(r2.note || ''), 'address fallback note: ' + JSON.stringify(r2.note));
    const r3 = await T.lookupClosedListingByMls(env, 'X77777777', '999 Nowhere Crescent');
    assert(!r3.found && r3.reason === 'not_in_feed_addr', r3.reason);
    assert(T.MLS_LOOKUP_MESSAGES.not_in_feed_addr, 'message missing');
  });
  await check('MLS: a number that is not there says not_in_feed', async () => {
    const r = await T.lookupClosedListingByMls(env, 'X99999999');
    assert(!r.found); assert.equal(r.reason, 'not_in_feed');
  });
  await check('MLS: feed down says feed_error, not "not in the feed"', async () => {
    feedDown = true;
    try {
      const r = await T.lookupClosedListingByMls(env, 'X12318059');
      assert(!r.found); assert.equal(r.reason, 'feed_error');
      assert(T.MLS_LOOKUP_MESSAGES.feed_error, 'no feed_error message');
    } finally { feedDown = false; }
  });

  // --- blog moderation ---
  let commentId;
  await check('comment: stored pending, visitor told it awaits approval', async () => {
    const res = await T.handleCommentRequest(post({ postId: '224', name: 'Test Visitor', email: 'test@nrgtech.ca', text: 'Great post', hp: '' }), env);
    const d = await res.json();
    assert.equal(res.status, 200, JSON.stringify(d));
    assert(d.pending === true && /approved/.test(d.message), 'no pending answer: ' + JSON.stringify(d));
    const stored = JSON.parse(env.BLOG_KV.m.get('blog:comments:224'));
    assert.equal(stored.length, 1); assert.equal(stored[0].status, 'pending'); commentId = stored[0].id;
  });
  await check('comment: a pending comment is NOT on the public page', async () => {
    const [p] = await T.blogAttachEngagement(env, [{ id: 224, titleText: 'Winter' }]);
    assert.equal(p.comments.length, 0, 'pending comment shown publicly');
    const html = T.blogEngageHtml(p, 'https://ottawaidealhomes.ca/blog/x');
    assert(!html.includes('Great post') && html.includes('0 Comments'));
  });
  await check('comment: admin list shows it as pending', async () => {
    const d = await (await T.handleAdminBlogComments(new Request('https://ottawaidealhomes.ca/api/admin/blog-comments'), env)).json();
    const c = (d.comments || []).find((x) => x.id === commentId);
    assert(c && c.status === 'pending' && c.email === 'test@nrgtech.ca', JSON.stringify(d).slice(0, 200));
  });
  await check('comment: Approve publishes it', async () => {
    assert(T.handleAdminBlogCommentApprove, 'approve handler missing');
    const res = await T.handleAdminBlogCommentApprove(post({ commentId, postId: '224' }), env);
    assert.equal(res.status, 200);
    const [p] = await T.blogAttachEngagement(env, [{ id: 224 }]);
    assert.equal(p.comments.length, 1); assert.equal(p.comments[0].text, 'Great post');
    assert(!T.blogEngageHtml(p, 'https://x').includes('test@nrgtech.ca'), 'email leaked to the public page');
  });
  await check('comment: approving an unknown id is a 404', async () => {
    assert.equal((await T.handleAdminBlogCommentApprove(post({ commentId: 'nope', postId: '224' }), env)).status, 404);
  });
  await check('comment: older comments without a status stay public', async () => {
    env.BLOG_KV.m.set('blog:comments:100', JSON.stringify([{ id: 'old1', name: 'A', text: 'old one', ts: 1 }]));
    const [p] = await T.blogAttachEngagement(env, [{ id: 100 }]);
    assert.equal(p.comments.length, 1);
  });

  // --- likes ---
  await check('likes: page count = website likes + WordPress.com likes', async () => {
    env.BLOG_KV.m.set('blog:likes:228', '2');
    const [p] = await T.blogAttachEngagement(env, [{ id: 228 }]);
    assert.equal(p.likeCount, 7);
  });
  await check('likes: clicking Like answers the same combined total', async () => {
    const d = await (await T.handleLikeRequest(post({ postId: '228', action: 'like' }), env)).json();
    assert.equal(d.count, 8);
    const d2 = await (await T.handleLikeRequest(post({ postId: '228', action: 'unlike' }), env)).json();
    assert.equal(d2.count, 7);
  });

  // --- scripts parse ---
  await check('blog page script parses and has no template-literal hazards', () => {
    new Function(T.BLOG_ENGAGE_JS);
    assert(!/[`\\]|\$\{/.test(T.BLOG_ENGAGE_JS), 'backslash, backtick or dollar-brace in BLOG_ENGAGE_JS');
    assert(T.BLOG_ENGAGE_JS.includes('comment-note'), 'thank-you note missing');
  });

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
