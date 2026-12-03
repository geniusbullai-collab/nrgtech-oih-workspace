// OIH admin contact tags (2026-12-01): checks for _checks/patch_admin_contact_tags.py. They run only when the add-on
// is applied; otherwise one SKIP line. Offline: D1 and the admin session are mocked, the panel script runs against a
// stub document; nothing is fetched, written or sent. Fixture addresses are @nrgtech.ca.
'use strict';
module.exports = async function adminContactTagsSmoke({ check, vm, assert, src, inlineScriptsParse }) {
  if (src.indexOf('// ADMIN-TAGS:BEGIN server') === -1) {
    console.log('  SKIP  Contact tags: not applied to this worker.js (see _checks/patch_admin_contact_tags.py)');
    return;
  }
  const NAMES = ['handleAdminContactTagsGet', 'handleAdminContactTagsPost', 'contactTagNormalize', 'contactTagsSummary', 'fetchMailchimpContacts', 'renderAdminDashboardPage', 'FALLBACK_CHROME'];
  const ctx = { console: { log() {}, error() {}, warn() {} }, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, crypto: require('crypto').webcrypto, Intl,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: {} } };
  ctx.globalThis = ctx; vm.createContext(ctx);
  let fetchCalls = 0;
  ctx.fetch = async () => { fetchCalls++; return new Response('{}', { status: 500 }); };
  new vm.Script(src.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__T = {' + NAMES.map((n) => `${n}: typeof ${n} === "undefined" ? undefined : ${n}`).join(',') + '};\n', { filename: 'worker.js' }).runInContext(ctx);
  const T = ctx.__T;
  const block = (name) => { const b = src.indexOf('ADMIN-TAGS:BEGIN ' + name); const e = src.indexOf('ADMIN-TAGS:END ' + name); return b === -1 || e === -1 ? '' : src.slice(b, e); };

  // --- mocks: KV session + an in-memory contact_tags table that understands the four statements the handlers use ---
  const LOGIN = 'narges@ottawaidealhomes.ca';
  let kvWrites = 0;
  const kv = { async get(k) { if (k === 'admin:session:tok') return LOGIN; if (k === 'admin:user:' + LOGIN) return JSON.stringify({ name: 'Narges', email: LOGIN }); return null; }, async put() { kvWrites++; }, async delete() { kvWrites++; } };
  let rows = [];
  let d1Down = false;
  const sqlLog = [];
  function run(sql, a) {
    sqlLog.push(sql);
    if (d1Down) throw new Error('d1 down');
    if (/^CREATE TABLE IF NOT EXISTS contact_tags/.test(sql)) return { results: [] };
    if (/^SELECT email, tag_key, tag FROM contact_tags/.test(sql)) return { results: rows.slice() };
    if (/^INSERT OR IGNORE INTO contact_tags/.test(sql)) { if (!rows.some((r) => r.email === a[0] && r.tag_key === a[1])) rows.push({ email: a[0], tag_key: a[1], tag: a[2], created_at: a[3], added_by: a[4] }); return { meta: { changes: 1 } }; }
    if (/^DELETE FROM contact_tags WHERE email = \? AND tag_key = \?/.test(sql)) { rows = rows.filter((r) => !(r.email === a[0] && r.tag_key === a[1])); return { meta: { changes: 1 } }; }
    throw new Error('unexpected SQL: ' + sql);
  }
  const db = { prepare(sql) { let a = []; const st = { bind(...b) { a = b; return st; }, async run() { return run(sql, a); }, async all() { return run(sql, a); }, async first() { return (run(sql, a).results || [])[0] || null; }, _exec() { return run(sql, a); } }; return st; },
    async batch(list) { batchSizes.push(list.length); return list.map((st) => st._exec()); } };
  const batchSizes = [];
  const env = { BLOG_KV: kv, OIH_DB: db, MAILCHIMP_API_KEY: 'key-us1' };
  const req = (method, body, signedIn = true) => new Request('https://ottawaidealhomes.ca/api/admin/contact-tags', { method, headers: Object.assign({ 'content-type': 'application/json' }, signedIn ? { cookie: 'admin_session=tok' } : {}), body: body === undefined ? undefined : JSON.stringify(body) });
  const post = async (body, signedIn = true) => { const r = await T.handleAdminContactTagsPost(req('POST', body, signedIn), env); return { status: r.status, data: await r.json() }; };
  const get = async (signedIn = true) => { const r = await T.handleAdminContactTagsGet(req('GET', undefined, signedIn), env); return { status: r.status, data: await r.json() }; };

  await check('Contact tags: patch blocks present, template-safe, routes wired, no Mailchimp/FUB writes', () => {
    for (const n of ['server', 'routes', 'mailchimp-tags', 'admin-js', 'load', 'filter', 'header-summary', 'render-refresh', 'select-bar-sync', 'row-website', 'row-fub', 'row-all', 'fub-tags', 'mc-tags', 'merge-fub-tags', 'merge-mc-tags', 'detail-render', 'html-filter', 'html-select-bar', 'html-modals', 'html-detail', 'css', 'css-phone']) assert(block(n), 'block missing: ' + n);
    for (const n of ['allfields-tags', 'row-mailchimp', 'mc-cache-v2']) assert(src.indexOf('/* ADMIN-TAGS:BEGIN ' + n + ' */') !== -1 && src.indexOf('/* ADMIN-TAGS:END ' + n + ' */') !== -1, 'inline swap missing: ' + n);
    for (const n of ['admin-js', 'load', 'filter', 'header-summary', 'render-refresh', 'select-bar-sync', 'row-website', 'row-fub', 'row-all', 'fub-tags', 'mc-tags', 'merge-fub-tags', 'merge-mc-tags', 'detail-render', 'html-filter', 'html-select-bar', 'html-modals', 'html-detail', 'css', 'css-phone']) {
      const t = block(n);
      assert(t.indexOf('\\') === -1 && t.indexOf('`') === -1 && t.indexOf('${') === -1, n + ': backslash, backtick or dollar-brace inside a template literal');
    }
    assert(src.indexOf('url.pathname === "/api/admin/contact-tags" && request.method === "GET"') !== -1 && src.indexOf('url.pathname === "/api/admin/contact-tags" && request.method === "POST"') !== -1, 'routes');
    const server = block('server') + block('admin-js');
    assert(!/api\.mailchimp\.com|followupboss\.com/.test(server) && server.indexOf('.put(') === -1, 'server/admin-js must not call Mailchimp/FUB or write KV');
    assert(src.indexOf("if (false) pairs.push(['Tags',") !== -1, 'old Tags pair in Everything on file switched off');
    assert(block('mailchimp-tags').indexOf('(m.tags || []).map') !== -1, 'Mailchimp tags mapped');
    assert(src.indexOf('const MAILCHIMP_CONTACTS_CACHE_KEY = /* ADMIN-TAGS:BEGIN mc-cache-v2 */ "cache:contacts:mailchimp:v2" /* ADMIN-TAGS:END mc-cache-v2 */;') !== -1 && src.indexOf('"cache:contacts:mailchimp:v1"') === -1, 'Mailchimp contact cache key bumped to v2 (old entries had no tags)');
  });

  await check('Contact tags: GET/POST need an admin session (401); 400 on empty emails, bad tag, nothing to do', async () => {
    assert.equal((await get(false)).status, 401);
    assert.equal((await post({ emails: ['a@nrgtech.ca'], add: ['Agent'] }, false)).status, 401);
    assert.equal((await post({ emails: [], add: ['Agent'] })).status, 400);
    assert.equal((await post({ emails: ['not-an-email'], add: ['Agent'] })).status, 400);
    assert.equal((await post({ emails: ['a@nrgtech.ca'] })).status, 400, 'no add/remove');
    assert.equal((await post({ emails: ['a@nrgtech.ca'], add: ['x'.repeat(31)] })).status, 400, '31 characters refused');
    assert.equal((await post({ emails: ['a@nrgtech.ca'], add: [' , '] })).status, 400, 'empty after normalisation refused');
    const r = await T.handleAdminContactTagsPost(new Request('https://ottawaidealhomes.ca/api/admin/contact-tags', { method: 'POST', headers: { cookie: 'admin_session=tok' }, body: '{not json' }), env);
    assert.equal(r.status, 400);
    assert.equal(rows.length, 0, 'nothing written');
    assert.equal((await get()).data.tags.length, 0);
  });

  await check('Contact tags: add to 3 emails, recount, first-saved casing wins, normalisation + dedupe, email case-insensitive', async () => {
    let r = await post({ emails: ['A@nrgtech.ca', 'b@nrgtech.ca', 'c@nrgtech.ca', 'a@nrgtech.ca'], add: [' agent ', 'AGENT'] });
    assert.equal(r.status, 200); assert.equal(r.data.ok, true); assert.equal(r.data.updated, 3, 'three distinct emails');
    assert.deepEqual(r.data.tags, [{ name: 'agent', key: 'agent', count: 3 }]);
    assert.deepEqual(r.data.byEmail['a@nrgtech.ca'], ['agent']);
    r = await post({ emails: ['d@nrgtech.ca'], add: ['Agent', ' Past   client, '] });
    assert.deepEqual(r.data.byEmail['d@nrgtech.ca'], ['agent', 'Past client'], 'casing of the first save kept; whitespace collapsed, comma stripped');
    const g = await get();
    assert.equal(g.status, 200);
    assert.deepEqual(g.data.tags, [{ name: 'agent', key: 'agent', count: 4 }, { name: 'Past client', key: 'past client', count: 1 }]);
    assert.equal(Object.keys(g.data.byEmail).length, 4);
    r = await post({ emails: ['d@nrgtech.ca'], add: ['AGENT'] });
    assert.equal(r.data.updated, 0, 'already there: no change');
    assert.equal(rows.filter((x) => x.email === 'd@nrgtech.ca').length, 2);
    assert.equal(rows[0].added_by, LOGIN);
  });

  await check('Contact tags: remove; add+remove in one call; 20-tag limit -> tooMany (that contact untouched, the others updated)', async () => {
    let r = await post({ emails: ['a@nrgtech.ca', 'b@nrgtech.ca'], remove: ['Agent'] });
    assert.equal(r.data.updated, 2);
    assert.deepEqual(r.data.byEmail['a@nrgtech.ca'], []);
    assert.deepEqual(r.data.tags, [{ name: 'agent', key: 'agent', count: 2 }, { name: 'Past client', key: 'past client', count: 1 }]);
    r = await post({ emails: ['d@nrgtech.ca'], add: ['Buyer'], remove: ['Past client'] });
    assert.deepEqual(r.data.byEmail['d@nrgtech.ca'], ['agent', 'Buyer']);
    const twenty = []; for (let i = 1; i <= 20; i++) twenty.push('T' + i);
    r = await post({ emails: ['e@nrgtech.ca'], add: twenty });
    assert.equal(r.data.updated, 1); assert.equal(r.data.byEmail['e@nrgtech.ca'].length, 20);
    r = await post({ emails: ['e@nrgtech.ca', 'f@nrgtech.ca'], add: ['T21'] });
    assert.equal(r.status, 200); assert.deepEqual(r.data.tooMany, ['e@nrgtech.ca']); assert.equal(r.data.updated, 1);
    assert.equal(r.data.byEmail['e@nrgtech.ca'].length, 20, 'the 21st was refused'); assert.deepEqual(r.data.byEmail['f@nrgtech.ca'], ['T21']);
    r = await post({ emails: ['e@nrgtech.ca'], add: ['T22'] });
    assert.equal(r.data.error, 'too_many'); assert.equal(r.data.updated, 0);
    r = await post({ emails: ['e@nrgtech.ca'], add: ['T1'] });
    assert.equal(r.data.tooMany.length, 0, 'a tag it already has is not a 21st');
    assert.equal(kvWrites, 0, 'never writes KV'); assert.equal(fetchCalls, 0, 'never calls out');
    assert(sqlLog.some((s) => /^CREATE TABLE IF NOT EXISTS contact_tags \(email TEXT NOT NULL, tag_key TEXT NOT NULL, tag TEXT NOT NULL, created_at TEXT, added_by TEXT, PRIMARY KEY \(email, tag_key\)\)/.test(s)), 'table created on first use with the spec schema');
    d1Down = true;
    assert.equal((await get()).status, 502); assert.equal((await post({ emails: ['a@nrgtech.ca'], add: ['x'] })).status, 502);
    d1Down = false;
  });

  await check('Contact tags: fetchMailchimpContacts maps member tags (names only)', async () => {
    const saved = ctx.fetch;
    ctx.fetch = async () => new Response(JSON.stringify({ members: [{ email_address: 'mc@nrgtech.ca', merge_fields: { FNAME: 'Client', LNAME: 'M' }, status: 'subscribed', timestamp_opt: '2026-01-01T00:00:00Z', tags: [{ id: 1, name: 'Newsletter' }, { id: 2, name: 'VIP' }] }, { email_address: 'mc2@nrgtech.ca', merge_fields: {}, status: 'subscribed' }], total_items: 2 }), { status: 200, headers: { 'content-type': 'application/json' } });
    try {
      const d = await T.fetchMailchimpContacts(env);
      assert.deepEqual(d.contacts[0].tags, ['Newsletter', 'VIP']);
      assert.deepEqual(d.contacts[1].tags, []);
      assert.equal(d.contacts[0].name, 'Client M');
    } finally { ctx.fetch = saved; }
  });

  // --- the panel script against a stub document (pure helpers: chips, filter, header, summary, suggestions) ---
  // The panel script in a stub document. escHtmlAdmin is the real one's behaviour: textContent -> innerHTML escapes
  // & < > and NOT quotes, so attribute escaping has to come from ctAttr.
  function clientStub() {
    const js = block('admin-js').replace(/^.*\n/, ''); // drop the marker line
    const els = {};
    const mk = (id) => ({ id, style: {}, value: '', textContent: '', innerHTML: '', options: [], selectedIndex: 0, disabled: false, title: '', listeners: {}, addEventListener(ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); }, getAttribute() { return null; }, setAttribute() {}, querySelector() { return null; }, querySelectorAll() { return []; }, contains() { return false; }, focus() {} });
    const c = { console: { log() {} }, setTimeout, clearTimeout, JSON, Object, Array, String, Math, parseInt, Error,
      document: { getElementById(id) { return els[id] || (els[id] = mk(id)); }, addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }, activeElement: null },
      escHtmlAdmin: (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'),
      selectedEmails: {}, subscribersCache: { website: null, fub: null, mailchimp: null }, currentSubTab: 'all', currentDetailRecord: null, subVisibleCount: 50, SUB_PAGE_SIZE: 50,
      renderCalls: 0, renderSubscribersTab() { c.renderCalls++; }, fetch: async () => new Response('{}') };
    c.globalThis = c; vm.createContext(c);
    new vm.Script(js + '\nglobalThis.__C = { ctNorm, ctTagsCell, ctForRecord, ctRecordHasKey, ctHeaderWithTags, ctSummary, ctSourceCounts, ctSuggestionPool, ctState, ctMergeSourceTags, ctRefreshFilter, ctSyncBulkButtons, ctAttr, ctChunks, ctPost, ctBulkMessage, ctDoneNote, ctOpenRemove, ctRenderDetail };', { filename: 'admin-js' }).runInContext(c);
    return { C: c.__C, c, els };
  }

  await check('Contact tags: list cell = hers first, then FUB, then Mailchimp; 2 chips + "+N" with hidden names; filter + header + summary', () => {
    const { C, c, els } = clientStub();
    assert.deepEqual(C.ctNorm(' Past   client, '), { name: 'Past client', key: 'past client' });
    assert.equal(C.ctNorm('x'.repeat(31)), null); assert.equal(C.ctNorm('  ,, '), null); assert.deepEqual(C.ctNorm('x'.repeat(30)), { name: 'x'.repeat(30), key: 'x'.repeat(30) });
    C.ctState.byEmail = { 'client.d@nrgtech.ca': ['Lender', 'Agent'] }; C.ctState.tags = [{ name: 'Agent', key: 'agent', count: 2 }, { name: 'Lender', key: 'lender', count: 1 }]; C.ctState.loaded = true;
    const d = { email: 'Client.D@nrgtech.ca', fubTags: ['Referral', 'Buyer'], mcTags: ['Newsletter'] };
    assert.deepEqual(C.ctForRecord(d), { admin: ['Agent', 'Lender'], fub: ['Buyer', 'Referral'], mc: ['Newsletter'] });
    const cell = C.ctTagsCell(d);
    assert((cell.match(/<span class="ctag"/g) || []).length === 2 && cell.indexOf('>Agent<') < cell.indexOf('>Lender<'), 'two filled chips, hers first, alphabetical: ' + cell);
    assert(cell.indexOf('<span class="ctag ctag-src ctag-more" title="Buyer, Referral, Newsletter"><span>+3</span>') !== -1, '+3 lists the hidden names: ' + cell);
    const f = C.ctTagsCell({ email: 'client.b@nrgtech.ca', fubTags: ['Seller'] });
    assert(f.indexOf('<span class="ctag ctag-src" title="From Follow Up Boss"><span>Seller</span>') !== -1 && f.indexOf('class="ctag"') === -1, 'FUB-only: outline chips: ' + f);
    assert(C.ctTagsCell({ email: 'client.c@nrgtech.ca', mcTags: ['News'] }).indexOf('title="From Mailchimp"') !== -1);
    assert.equal(C.ctTagsCell({ email: 'nobody@nrgtech.ca' }), '<td class="ctag-cell"><span class="ctag-empty">—</span></td>');
    assert.equal(C.ctTagsCell({ email: null, fubTags: ['Open house'] }).indexOf('Open house') !== -1, true, 'a no-email contact still shows its FUB tag');
    const esc = C.ctTagsCell({ email: 'x@nrgtech.ca', fubTags: ['<b>bad</b>'] });
    assert(esc.indexOf('<b>') === -1 && esc.indexOf('&lt;b&gt;') !== -1, 'tag names are escaped');
    assert(C.ctRecordHasKey(d, 'buyer') && C.ctRecordHasKey(d, 'agent') && C.ctRecordHasKey(d, 'newsletter') && !C.ctRecordHasKey(d, 'seller'));
    const H = '<th></th><th>Name</th><th>Email</th><th>Phone</th><th>Status</th><th></th>';
    assert.equal(C.ctHeaderWithTags(H), '<th></th><th>Name</th><th>Email</th><th>Phone</th><th>Tags</th><th>Status</th><th></th>');
    assert.equal(C.ctHeaderWithTags(C.ctHeaderWithTags(H)), C.ctHeaderWithTags(H), 'idempotent');
    c.currentSubTab = 'occasions'; assert.equal(C.ctHeaderWithTags(H), H, 'Occasions tab unchanged'); c.currentSubTab = 'all';
    // the merged "All" record unions source tags when the same email appears twice
    const rec = { fubTags: ['Buyer'] }; C.ctMergeSourceTags(rec, 'fubTags', ['Buyer', 'Kanata']); assert.deepEqual(rec.fubTags, ['Buyer', 'Kanata']);
    // filter options from the loaded caches + her tags; the summary names the chosen tag; failure adds Retry
    c.subscribersCache.fub = { contacts: [{ email: 'client.b@nrgtech.ca', tags: ['Seller', 'Buyer'] }, { email: 'client.a@nrgtech.ca', tags: ['Buyer'] }] };
    c.subscribersCache.mailchimp = { contacts: [{ email: 'client.c@nrgtech.ca', tags: ['Newsletter'] }] };
    C.ctState.ver += 1;
    const counts = C.ctSourceCounts();
    assert.equal(counts.fub.buyer.count, 2); assert.equal(counts.fub.seller.count, 1); assert.equal(counts.mc.newsletter.count, 1);
    C.ctRefreshFilter();
    const sel = els['sub-filter-tag'];
    if (src.indexOf('// ADMIN-TAGS-MERGE:BEGIN filter-merge-fn') !== -1) {
      // with patch_admin_tag_filter_merge.py applied: one flat merged list, counts = distinct contacts (her Agent sits on client.d only in byEmail)
      assert.equal(sel.innerHTML, '<option value="">Any tag</option><option value="agent" data-name="Agent">Agent (1)</option><option value="buyer" data-name="Buyer">Buyer (2)</option><option value="lender" data-name="Lender">Lender (1)</option><option value="newsletter" data-name="Newsletter">Newsletter (1)</option><option value="seller" data-name="Seller">Seller (1)</option>', 'merged filter options');
    } else {
      assert(sel.innerHTML.indexOf('<option value="">Any tag</option><optgroup label="Your tags"><option value="agent" data-name="Agent">Agent (2)</option><option value="lender" data-name="Lender">Lender (1)</option></optgroup><optgroup label="Mailchimp tags"><option value="newsletter" data-name="Newsletter">Newsletter (1)</option></optgroup><optgroup label="Follow Up Boss tags"><option value="buyer" data-name="Buyer">Buyer (2)</option><option value="seller" data-name="Seller">Seller (1)</option></optgroup>') === 0, 'filter options: ' + sel.innerHTML);
    }
    sel.value = 'agent'; sel.selectedIndex = 1; sel.options = [null, { getAttribute: () => 'Agent', textContent: 'Agent (2)' }];
    C.ctRefreshFilter(); assert.equal(C.ctState.filterKey, 'agent', 'the chosen value survives a rebuild');
    assert.equal(C.ctSummary('37 of 1,783 unique people across all sources.'), '37 of 1,783 unique people across all sources. &middot; tagged "Agent"');
    C.ctState.failed = true;
    assert(C.ctSummary('x').indexOf('Tags could not be loaded &middot; <a href="#" data-ct-retry="1">Retry</a>') !== -1);
    C.ctSyncBulkButtons(['client.d@nrgtech.ca']);
    assert(els['sub-tag-add-btn'].disabled && els['sub-tag-remove-btn'].disabled, 'buttons disabled while the map failed');
    C.ctState.failed = false; C.ctSyncBulkButtons(['client.d@nrgtech.ca']);
    assert(!els['sub-tag-add-btn'].disabled && !els['sub-tag-remove-btn'].disabled, 'enabled with a selection that has one of her tags');
    C.ctSyncBulkButtons(['client.b@nrgtech.ca']);
    assert(!els['sub-tag-add-btn'].disabled && els['sub-tag-remove-btn'].disabled, 'Remove disabled when no selected contact has one of her tags');
    C.ctSyncBulkButtons([]); assert(els['sub-tag-add-btn'].disabled, 'disabled with nothing selected');
    // suggestions: hers, then source, then the starter list only while she has no tag with that key
    const pool = C.ctSuggestionPool();
    assert.equal(pool.agent.hint, 'your tag'); assert.equal(pool.buyer.hint, 'Follow Up Boss'); assert.equal(pool.newsletter.hint, 'Mailchimp'); assert.equal(pool.investor.hint, 'suggested');
    assert(!pool['past client'] || pool['past client'].hint === 'suggested');
  });

  // Tag names with quotes (QA 2026-12-02 blocker): any character but a comma is a legal tag, and FUB tags come from
  // lead-provider integrations, so every attribute that carries a name must escape quotes and give the name back.
  const QUOTED = 'q" data-pwn="1', APOS = "Narges's list", FUBQ = '"onmouseover="x';
  const unattr = (v) => v.split('&quot;').join('"').split('&#39;').join("'").split('&lt;').join('<').split('&gt;').join('>').split('&amp;').join('&');
  const tagsOnly = (html) => html.replace(/>[^<]*</g, '><'); // markup without text nodes (quotes in text are harmless)
  const attrVal = (html, name) => { const m = new RegExp(name + '="([^"]*)"').exec(html); return m ? unattr(m[1]) : null; }; // what an HTML parser reads
  await check('Contact tags: quoted / apostrophe tag names are attribute-escaped everywhere and Remove round-trips them', async () => {
    const { C, c, els } = clientStub();
    assert.equal(C.ctAttr(`a&b<c>"d'e`), 'a&amp;b&lt;c&gt;&quot;d&#39;e');
    const email = 'quote.test@nrgtech.ca';
    // server: accepted as typed (30-char limit, no comma) and stored under its own key
    let r = await post({ emails: [email], add: [QUOTED, APOS] });
    assert.equal(r.status, 200); assert.deepEqual(r.data.byEmail[email], [APOS, QUOTED]);
    C.ctState.byEmail = { [email]: r.data.byEmail[email] }; C.ctState.tags = r.data.tags; C.ctState.loaded = true; C.ctState.ver += 1;
    const rec = { email, fubTags: [FUBQ], mcTags: [] };
    const cell = C.ctTagsCell(rec);
    for (const html of [tagsOnly(cell)]) assert(html.indexOf('data-pwn="1"') === -1 && html.indexOf('onmouseover="x') === -1, 'no attribute breaks out: ' + html);
    assert.equal(attrVal(cell, 'title'), APOS, 'first chip title reads back as the name');
    assert(cell.indexOf('title="q&quot; data-pwn=&quot;1"') !== -1, 'quoted chip title escaped: ' + cell);
    assert(cell.indexOf('<span>+1</span>') !== -1 && cell.indexOf('title="&quot;onmouseover=&quot;x"') !== -1, 'the FUB tag sits in the +1 title, escaped: ' + cell);
    // filter: option value / data-name read back exactly, so filtering by it matches
    c.subscribersCache.fub = { contacts: [{ email, tags: [FUBQ] }] }; c.subscribersCache.mailchimp = { contacts: [] };
    C.ctRefreshFilter();
    const opts = els['sub-filter-tag'].innerHTML;
    assert(tagsOnly(opts).indexOf('data-pwn="') === -1 && tagsOnly(opts).indexOf('onmouseover="') === -1, 'filter options escaped: ' + opts);
    const optOf = (name) => { const i = opts.indexOf('data-name="' + C.ctAttr(name) + '"'); return i === -1 ? null : opts.slice(opts.lastIndexOf('<option', i), opts.indexOf('</option>', i)); };
    assert.equal(attrVal(optOf(QUOTED), 'value'), QUOTED.toLowerCase()); assert.equal(attrVal(optOf(QUOTED), 'data-name'), QUOTED);
    assert.equal(attrVal(optOf(APOS), 'value'), APOS.toLowerCase()); assert.equal(attrVal(optOf(FUBQ), 'value'), FUBQ.toLowerCase());
    assert(C.ctRecordHasKey(rec, attrVal(optOf(QUOTED), 'value')) && C.ctRecordHasKey(rec, attrVal(optOf(FUBQ), 'value')), 'the decoded filter value matches the record');
    // View Details: remove buttons and aria-labels
    C.ctRenderDetail(rec);
    const det = els['sub-detail-tags'].innerHTML;
    assert(tagsOnly(det).indexOf('data-pwn="') === -1 && tagsOnly(det).indexOf('onmouseover="') === -1, 'detail escaped: ' + det);
    const rmBtns = det.split('data-ct-detail-rm="').slice(1).map((t) => unattr(t.slice(0, t.indexOf('"'))));
    assert.deepEqual(rmBtns, [APOS, QUOTED], 'detail remove buttons carry the exact names');
    // Remove dialog: the checkbox value an HTML parser reads is the exact name; posting it really removes the tag
    C.ctOpenRemove([email], null);
    const list = els['sub-tag-remove-list'].innerHTML;
    assert(tagsOnly(list).indexOf('data-pwn="') === -1, 'remove list escaped: ' + list);
    const values = list.split('<input type="checkbox" value="').slice(1).map((t) => unattr(t.slice(0, t.indexOf('"'))));
    assert.deepEqual(values, [APOS, QUOTED]);
    r = await post({ emails: [email], remove: [values[1]] });
    assert.equal(r.data.updated, 1); assert.deepEqual(r.data.byEmail[email], [APOS], 'the quoted tag is actually removed');
    r = await post({ emails: [email], remove: [values[0]] });
    assert.deepEqual(r.data.byEmail[email], [], 'the apostrophe tag is actually removed');
    assert.equal(rows.filter((x) => x.email === email).length, 0);
  });

  await check('Contact tags: emails x tags capped at 800 per request (400 too_large), one atomic D1 batch per request', async () => {
    const many = (n, p) => Array.from({ length: n }, (_, i) => p + i + '@nrgtech.ca');
    batchSizes.length = 0;
    const before = rows.length;
    let r = await post({ emails: many(500, 'cap'), add: ['Cap A', 'Cap B'] });
    assert.equal(r.status, 400); assert.equal(r.data.detail, 'too_large'); assert.equal(r.data.max, 800);
    r = await post({ emails: many(401, 'cap'), add: ['Cap A'], remove: ['Cap B'] });
    assert.equal(r.status, 400, '401 x 2 = 802 refused');
    assert.equal(rows.length, before, 'nothing written by a refused request'); assert.equal(batchSizes.length, 0);
    r = await post({ emails: many(400, 'cap'), add: ['Cap A', 'Cap B'] });
    assert.equal(r.status, 200); assert.equal(r.data.updated, 400);
    assert.deepEqual(batchSizes, [800], 'all 800 statements in ONE batch (one transaction)');
    r = await post({ emails: many(400, 'cap'), remove: ['Cap A', 'Cap B'] });
    assert.deepEqual(batchSizes, [800, 800]); assert.equal(rows.length, before);
    r = await post({ emails: many(500, 'cap'), add: ['Cap A'] });
    assert.equal(r.status, 200, '500 x 1 is fine'); r = await post({ emails: many(500, 'cap'), remove: ['Cap A'] });
    assert.equal(rows.length, before);
  });

  await check('Contact tags: the admin splits big selections into sequential requests of at most 800 emails x tags, one summary at the end', async () => {
    const { C, c } = clientStub();
    const many = (n) => Array.from({ length: n }, (_, i) => 'bulk' + i + '@nrgtech.ca');
    assert.deepEqual(C.ctChunks(many(900), 2).map((p) => p.length), [400, 400, 100]);
    assert.deepEqual(C.ctChunks(many(1200), 1).map((p) => p.length), [500, 500, 200], 'never more than 500 emails');
    assert.deepEqual(C.ctChunks(many(3), 0).map((p) => p.length), [3]);
    let sent = [], failAt = -1, inFlight = 0, maxInFlight = 0;
    c.fetch = (url, init) => {
      const body = JSON.parse(init.body); const n = sent.push(body); inFlight++; maxInFlight = Math.max(maxInFlight, inFlight);
      return new Promise((res) => setTimeout(() => {
        inFlight--;
        if (n - 1 === failAt) return res(new Response(JSON.stringify({ error: 'upstream_error' }), { status: 502 }));
        const byEmail = {}; body.emails.forEach((e) => { byEmail[e] = body.add.slice(); });
        res(new Response(JSON.stringify({ ok: true, updated: body.emails.length, tooMany: [], tags: [{ name: 'A', key: 'a', count: n }], byEmail }), { status: 200 }));
      }, 2));
    };
    const progress = []; const renders = c.renderCalls;
    let res = await C.ctPost(many(900), ['A', 'B'], [], (i, n) => progress.push(i + '/' + n));
    assert.deepEqual(sent.map((b) => b.emails.length), [400, 400, 100]);
    assert(sent.every((b) => b.emails.length * (b.add.length + b.remove.length) <= 800));
    assert.equal(maxInFlight, 1, 'sequential, never parallel'); assert.deepEqual(progress, ['1/3', '2/3', '3/3']);
    assert.equal(res.ok, true); assert.equal(res.saved, 900); assert.equal(res.failed, 0); assert.equal(res.data.updated, 900);
    assert.equal(c.renderCalls - renders, 1, 'the list re-renders once'); assert.deepEqual(C.ctState.byEmail['bulk899@nrgtech.ca'], ['A', 'B']);
    assert.equal(C.ctBulkMessage(res, 900, false), '', 'success: no message, the dialog closes');
    assert.equal(C.ctDoneNote(['A'], 900, false), '"A" added to 900 contacts'); assert.equal(C.ctDoneNote(['A', 'B'], 1, true), '2 tags removed from 1 contact');
    C.ctState.note = C.ctDoneNote(['A'], 900, false);
    assert.equal(C.ctSummary('5 of 5.'), '5 of 5. <span class="ctag-sum-ok">&middot; "A" added to 900 contacts</span>');
    sent = []; failAt = 1;
    res = await C.ctPost(many(900), [], ['A', 'B']);
    assert.equal(sent.length, 3, 'a failed part does not stop the rest'); assert.equal(res.ok, false); assert.equal(res.data.ok, false); assert.equal(res.saved, 500); assert.equal(res.failed, 400);
    assert.equal(C.ctState.note, '', 'a new post clears the last summary');
    assert.equal(C.ctBulkMessage(res, 900, true), 'Removed from 500 of 900 contacts; 400 could not be updated. Please try again.');
    assert.equal(C.ctBulkMessage(res, 900, false), 'Saved for 500 of 900 contacts; 400 could not be updated. Please try again.');
    assert.equal(C.ctBulkMessage({ saved: 0, failed: 3, data: {} }, 3, false), 'Could not save the tag. Please try again.');
    assert.equal(C.ctBulkMessage({ saved: 3, failed: 0, data: { tooMany: ['x@nrgtech.ca'] } }, 3, false), '1 of the selected contacts already has 20 tags and was skipped.');
    sent = []; failAt = -1; c.fetch = () => Promise.reject(new Error('offline'));
    res = await C.ctPost(['one@nrgtech.ca'], ['A'], []);
    assert.equal(res.ok, false); assert.equal(res.failed, 1, 'a network error is a failed part, not a throw');
  });

  await check('Contact tags: admin page carries the filter, buttons, modals and detail block; every inline script parses', () => {
    const html = T.renderAdminDashboardPage(T.FALLBACK_CHROME, { name: 'Narges' });
    for (const id of ['sub-filter-tag', 'sub-tag-add-btn', 'sub-tag-remove-btn', 'sub-tag-add-overlay', 'sub-tag-remove-overlay', 'sub-tag-add-apply', 'sub-tag-remove-apply', 'sub-detail-tags']) assert(html.indexOf('id="' + id + '"') !== -1, 'missing #' + id);
    const bar = html.slice(html.indexOf('id="sub-select-bar"'), html.indexOf('id="subscribers-table-wrap"'));
    const order = ['sub-compose-btn', 'sub-book-note-btn', 'sub-tag-add-btn', 'sub-tag-remove-btn', 'sub-clear-selection-btn'].map((id) => bar.indexOf('id="' + id + '"'));
    assert(order.every((p, i) => p !== -1 && (i === 0 || p > order[i - 1])), 'selection bar order: Send Email, Book & Note, Add tag, Remove tag, Clear Selection');
    assert(html.indexOf('id="sub-filter-tag"') > html.indexOf('id="sub-sort"') && html.indexOf('id="sub-filter-tag"') < html.indexOf('id="sub-filter-has-phone"'), 'tag filter sits right after the sort select');
    assert(html.indexOf('id="sub-detail-tags"') > html.indexOf('id="sub-detail-meta"') && html.indexOf('id="sub-detail-tags"') < html.indexOf('id="sub-detail-consent"'), 'Tags block sits under the meta line, above consent');
    assert(html.indexOf('#sub-select-bar { flex-wrap:wrap; }') !== -1 && html.indexOf('#sub-select-count { flex:1 1 100%; }') !== -1 && html.indexOf('#sub-select-bar button { flex:1 1 40%; max-width:calc(50% - 4px); box-sizing:border-box; min-height:44px;') !== -1, 'selection bar wrap rules');
    assert(html.indexOf('Mailchimp and Follow Up Boss tags can only be changed there.') !== -1);
    assert(inlineScriptsParse(html, 'admin dashboard (contact tags)') >= 1);
  });
};
