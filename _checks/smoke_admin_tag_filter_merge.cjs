// OIH admin tag filter merge (2026-12-02): checks for _checks/patch_admin_tag_filter_merge.py (one merged tag list in
// the Contacts & Occasions tag filter). They run only when the add-on is applied; otherwise one SKIP line. Offline: the
// panel script runs against a stub document with SAMPLE DATA (@nrgtech.ca addresses); nothing is fetched or written.
'use strict';
module.exports = async function adminTagFilterMergeSmoke({ check, vm, assert, src, inlineScriptsParse }) {
  if (src.indexOf('// ADMIN-TAGS-MERGE:BEGIN filter-merge-fn') === -1) {
    console.log('  SKIP  Tag filter merge: not applied to this worker.js (see _checks/patch_admin_tag_filter_merge.py)');
    return;
  }
  const block = (name) => { const b = src.indexOf('ADMIN-TAGS:BEGIN ' + name); const e = src.indexOf('ADMIN-TAGS:END ' + name); return b === -1 || e === -1 ? '' : src.slice(b, e); };
  const mblock = (name) => { const b = src.indexOf('ADMIN-TAGS-MERGE:BEGIN ' + name); const e = src.indexOf('ADMIN-TAGS-MERGE:END ' + name); return b === -1 || e === -1 ? '' : src.slice(b, e); };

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
    new vm.Script(js + '\nglobalThis.__C = { ctRecordHasKey, ctSourceCounts, ctSuggestionPool, ctState, ctRefreshFilter, ctMergedFilterOptions, ctSummary };', { filename: 'admin-js' }).runInContext(c);
    return { C: c.__C, c, els };
  }
  const option = (key, name, n) => '<option value="' + key + '" data-name="' + name + '">' + name + ' (' + n + ')</option>';

  await check('Tag filter merge: blocks present inside admin-js, template-safe, three-optgroup build gone, suggestions untouched', () => {
    assert(mblock('filter-merge-fn') && mblock('filter-html') && mblock('filter-comment'), 'a block is missing');
    const js = block('admin-js');
    assert(js.indexOf('ADMIN-TAGS-MERGE:BEGIN filter-merge-fn') !== -1 && js.indexOf('ADMIN-TAGS-MERGE:BEGIN filter-html') !== -1, 'blocks sit inside the ADMIN-TAGS admin-js block');
    for (const n of ['filter-merge-fn', 'filter-html', 'filter-comment']) { const t = mblock(n); assert(t.indexOf('\\') === -1 && t.indexOf('`') === -1 && t.indexOf('${') === -1, n + ': backslash, backtick or dollar-brace inside a template literal'); }
    assert(js.indexOf("ctOptGroup('Your tags', admin) + ctOptGroup('Mailchimp tags', src.mc) + ctOptGroup('Follow Up Boss tags', src.fub)") === -1, 'the three-optgroup build is gone');
    assert(js.indexOf("'<option value=\"\">Any tag</option>' + /* ADMIN-TAGS-MERGE:BEGIN filter-html */ ctMergedFilterOptions(admin, src)") !== -1, 'ctRefreshFilter uses the merged list');
    assert(mblock('filter-merge-fn').indexOf('<optgroup') === -1, 'flat list: no optgroup');
    assert(mblock('filter-merge-fn').indexOf('.put(') === -1 && mblock('filter-merge-fn').indexOf('fetch(') === -1, 'built from loaded data only');
    assert(js.indexOf("hint: 'your tag'") !== -1 || js.indexOf('your tag') !== -1, 'Add-tag suggestions keep their per-source hints');
  });

  await check('Tag filter merge: "Agent" once across hers + Mailchimp + FUB, her casing, distinct-contact count, alphabetical, value kept', () => {
    const { C, c, els } = clientStub();
    // her tags: Agent on client.d and client.f; Lender on client.d
    C.ctState.byEmail = { 'client.d@nrgtech.ca': ['Lender', 'Agent'], 'client.f@nrgtech.ca': ['Agent'] };
    C.ctState.tags = [{ name: 'Agent', key: 'agent', count: 2 }, { name: 'Lender', key: 'lender', count: 1 }];
    C.ctState.loaded = true;
    // Mailchimp: "agent" (lowercase) on client.c and again on client.d (already hers -> counted once); FUB: "AGENT" on
    // client.a and on client.d (again once), "Buyer" on a and b, a no-email walk-in with "Open house" twice (two people)
    c.subscribersCache.mailchimp = { contacts: [{ email: 'client.c@nrgtech.ca', tags: ['agent', 'Newsletter'] }, { email: 'Client.D@nrgtech.ca', tags: ['agent'] }] };
    c.subscribersCache.fub = { contacts: [{ email: 'client.a@nrgtech.ca', tags: ['AGENT', 'Buyer'] }, { email: 'client.b@nrgtech.ca', tags: ['Buyer', 'Seller'] }, { email: 'client.d@nrgtech.ca', tags: ['AGENT'] }, { email: '', tags: ['Open house'] }, { email: null, tags: ['Open house'] }] };
    C.ctState.ver += 1;
    C.ctRefreshFilter();
    const sel = els['sub-filter-tag'];
    const want = '<option value="">Any tag</option>' + option('agent', 'Agent', 4) + option('buyer', 'Buyer', 2) + option('lender', 'Lender', 1) + option('newsletter', 'Newsletter', 1) + option('open house', 'Open house', 2) + option('seller', 'Seller', 1);
    assert.equal(sel.innerHTML, want, 'merged filter options');
    assert((sel.innerHTML.match(/data-name="Agent"/g) || []).length === 1 && sel.innerHTML.indexOf('optgroup') === -1, 'Agent listed once, no optgroups');
    // the per-source counts (still used by the suggestions) are unchanged by the merge
    const counts = C.ctSourceCounts();
    assert.equal(counts.mc.agent.count, 2); assert.equal(counts.fub.agent.count, 2); assert.equal(counts.fub['open house'].count, 2);
    // the filter value is the shared key; it matches a record tagged in any one source, and survives a rebuild
    assert(C.ctRecordHasKey({ email: 'client.c@nrgtech.ca', mcTags: ['agent'] }, 'agent'), 'Mailchimp-only Agent matches');
    assert(C.ctRecordHasKey({ email: 'client.a@nrgtech.ca', fubTags: ['AGENT'] }, 'agent'), 'FUB-only AGENT matches');
    assert(C.ctRecordHasKey({ email: 'client.f@nrgtech.ca' }, 'agent'), 'her Agent matches');
    assert(!C.ctRecordHasKey({ email: 'client.b@nrgtech.ca', fubTags: ['Buyer', 'Seller'] }, 'agent'));
    sel.value = 'agent'; sel.selectedIndex = 1; sel.options = [null, { getAttribute: () => 'Agent', textContent: 'Agent (4)' }];
    C.ctRefreshFilter(); assert.equal(C.ctState.filterKey, 'agent', 'the chosen value survives a rebuild');
    assert.equal(C.ctSummary('5 of 9 unique people across all sources.'), '5 of 9 unique people across all sources. &middot; tagged "Agent"');
    // source casing is used only when she has no tag with that key; Mailchimp's name wins over FUB's
    C.ctState.byEmail = {}; C.ctState.tags = []; C.ctState.ver += 1;
    c.subscribersCache.mailchimp = { contacts: [{ email: 'x@nrgtech.ca', tags: ['past Client'] }] };
    c.subscribersCache.fub = { contacts: [{ email: 'y@nrgtech.ca', tags: ['PAST CLIENT'] }] };
    assert.equal(C.ctMergedFilterOptions({}, C.ctSourceCounts()), option('past client', 'past Client', 2));
    // nothing loaded yet: only "Any tag"
    c.subscribersCache.mailchimp = null; c.subscribersCache.fub = null; C.ctState.ver += 1;
    C.ctRefreshFilter(); assert.equal(els['sub-filter-tag'].innerHTML, '<option value="">Any tag</option>');
    // escaping: a quoted tag name stays inside its attributes
    c.subscribersCache.fub = { contacts: [{ email: 'z@nrgtech.ca', tags: ['q" data-pwn="1'] }] }; C.ctState.ver += 1;
    const html = C.ctMergedFilterOptions({}, C.ctSourceCounts());
    const markup = html.replace(/>[^<]*</g, '><'); // attributes only; a quote in the option's text is harmless
    assert(markup.indexOf('data-pwn="') === -1 && html.indexOf('value="q&quot; data-pwn=&quot;1" data-name="q&quot; data-pwn=&quot;1"') !== -1, 'quoted tag name escaped: ' + html);
  });

  await check('Tag filter merge: admin page still renders and every inline script parses', () => {
    const ctx = { console: { log() {}, error() {}, warn() {} }, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, crypto: require('crypto').webcrypto, Intl,
      btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: {} }, fetch: async () => new Response('{}', { status: 500 }) };
    ctx.globalThis = ctx; vm.createContext(ctx);
    new vm.Script(src.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__T = { renderAdminDashboardPage, FALLBACK_CHROME };\n', { filename: 'worker.js' }).runInContext(ctx);
    const html = ctx.__T.renderAdminDashboardPage(ctx.__T.FALLBACK_CHROME, { name: 'Narges' });
    assert(html.indexOf('id="sub-filter-tag"') !== -1 && html.indexOf('function ctMergedFilterOptions(admin, src)') !== -1, 'filter + merged builder on the page');
    assert(inlineScriptsParse(html, 'admin dashboard (tag filter merge)') >= 1);
  });
};
