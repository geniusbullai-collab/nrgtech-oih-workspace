// OIH worker.js pre-deploy smoke suite. Lives in the project (not /tmp) so macOS tmp cleanup can't
// delete it. Run: node _checks/smoke.cjs [path/to/worker.js]   -> exits 0 and writes _checks/SMOKE_OK
// Covers: syntax + every page renderer's inline scripts, the admin dashboard, inbox status model,
// VOW auto-archive, admin + site icons, sitemap/robots/canonical, Calendly links, print short links.
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');
const WORKER = process.argv[2] || path.join(__dirname, '..', 'worker.js');
const OK = path.join(__dirname, 'SMOKE_OK');
try { fs.unlinkSync(OK); } catch (e) {}
let pass = 0, fail = 0;
async function check(name, fn) { try { await fn(); pass++; console.log('  PASS  ' + name); } catch (e) { fail++; console.log('  FAIL  ' + name + ' :: ' + (e && e.message)); } }
const EXPOSE = ['simplifyListingFields', 'MY_LISTINGS', 'listingFacts', 'staticFeaturedListings', 'renderListingsPage', 'renderListingDetailPage', 'renderHomePage','renderAboutPage','renderNargesPage','renderSearchPage','renderHomeEvaluationPage','renderMortgageCalculatorPage','renderNetProceedsCalculatorPage','renderPreApprovalEstimatorPage','renderChatPage','renderServicesPage','renderConsultationPage','renderPrivacyPolicyPage','renderFAQPage','renderResourceHubPage','renderResourceDetailPage','renderCommunityDetailPage','renderTestimonialsPage','renderBlogPage','renderContactPage','renderSubscribePage','renderVowAccessPage','renderAdminLoginPage','renderAdminResetPage','renderAdminDashboardPage','getSharedChrome','FALLBACK_CHROME',
  'INQUIRY_STATUS_META','INQUIRY_STATUS_FLOWS','nextAutoInquiryStatus','inquiryStatusNeedsAction','inquiryArrivesArchived','testInquiryReasons',
  'ADMIN_APP_ICONS','adminIconResponse','adminManifestResponse','SITE_ICONS','siteIconResponse','siteManifestResponse','withoutScrapedSiteIcons',
  'sitemapResponse','robotsResponse','SUBSCRIBER_CONSENT_METHODS','handleAdminAddSubscriber','unsubscribeToken','unsubscribeLink','unsubscribeTokenValid','handleUnsubscribe','brandedEmailShell','sendBulkEmailCore','gbpBuildPost','gbpMapReview','gbpCleanComment','gbpUpdateLocation','HAIPA_TOOLS','fetchGoogleReviews','renderTestimonialsPage','RESOURCE_TOPICS','RESOURCE_DETAIL_PAGES','COMMUNITY_DETAIL_PAGES','OIH_CONSULTATION_URL','printShortLinkTarget','PRINT_SHORT_LINKS','VS_STATUS_META','VS_SCRIPT_TOOL','VS_PERSONA_DEFAULT','vsBuildSystemPrompt','vsBuildUserPrompt','vsAreaFacts','vsCleanBrief','vsCanApprove','vsStatusAfterApprovals','renderBuyersPage','renderBuyersTermsPage','handleBuyersGuideApi','IBP_SHORT_LINKS','ibpShortLinkTarget','ibpGuideDocIds','DOC_LIBRARY','DOCLIB_SEED_HASHES','renderBuyerGuidePage','BUYER_GUIDE_CONTENT','BUYER_GUIDE_PDF_PATH','handleOttawaGuideApi','OTTAWA_GUIDE_CONTENT','OTTAWA_GUIDE_DOC_ID','marketUpdateDefaultRecord','ottawaGuideContentFor','normalizeMarketUpdate','handleAdminMarketUpdate','loadMarketUpdate','RESOURCE_HUB_CONTENT','NEWCOMERS_CONTENT','COMMUNITY_HUB_CONTENT','ADMIN_INBOX_CATEGORIES','SITEMAP_STATIC_PATHS','BUYERS_GUIDE_CONTENT','FIRST_TIME_BUYERS_CONTENT','handlePlan360','renderPlan360Gate','PLAN360_HTML','renderNaigesPage','NAIGES_HUB','robotsResponse','VS_VOICE_TEST_CONFIGS','VS_VOICE_TEST_TEXT','VS_TRIGGER_HASH','vsTtsSettings','VS_HEYGEN_DEFAULTS','vsHeygenSettings','runVideoStudioTick','vsCleanBackground','vsPublishDefaults','VS_YT_SCOPES','runVideoStudioPublishTick','listingCardHtml','renderSoldListingPage','agentSoldRowToFacts','extractListingPagePhotos','normaliseMlsNumber','listingMatchesMls','looksLikeImageUrl','fmtCloseMonth','cachedContacts','fubShapePeople','CONTACT_CACHE_FRESH_MS','buildOccasionDigest','runOccasionDigestTick','getOttawaHour','ottawaDayKey',
  'buildEvaluationUserPrompt','normalizeUpgradesList','normalizeValuationPlan','applyValuationPlanToInputs','valuationPlanIsEmpty','parseJsonObjectLoose','HAIPA_TOOLS','HAIPA_TOOL_SUBREQUESTS','haipaStepLabel','runHaipaTool','VALUATION_SYSTEM_PROMPT','VALUATION_INSTRUCTIONS_SYSTEM_PROMPT','valuationInstructionsUserPrompt','handleAdminValuationRegenerate','handleAdminValuationInterpret','handleAdminValuationVersions','sanitizeHaipaAttachmentRefs','haipaLoadAttachmentBlocks','interpretValuationInstructions','repairTruncatedJson','VALUATION_PLAN_TOOL',
  'guardKvQuota','isKvQuotaError','KV_QUOTA_FLAG_KEY','touchLiveChatPresence','handleLiveChatPresence','runHealthChecks','appStateGet','LIVE_CHAT_PRESENCE_KEY'];
let src = fs.readFileSync(WORKER, 'utf8');
const wpHome = '<html><head><link rel="canonical" href="https://ottawaidealhomes.ca/" /><link rel="icon" href="https://ottawaidealhomes.ca/wp-content/uploads/2026/08/oih-logo.png?w=30" /><link rel="stylesheet" href="/wp.css"></head><body><footer class="wp-block-template-part"><p>Powered by</p></footer></body></html>';
const ctx = { console, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, fetch: async () => new Response(wpHome), crypto: require('crypto').webcrypto,
  btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: {} } };
ctx.globalThis = ctx; vm.createContext(ctx);
const exposeLine = '\nglobalThis.__T = {' + EXPOSE.map((n) => `${n}: typeof ${n} === "undefined" ? undefined : ${n}`).join(',') + '};\n';
function inlineScriptsParse(html, label) {
  // Scans like a browser: once inside a <script>, only "</script" ends it (a comment or string that
  // merely mentions "<script" must not start a new one — that false alarm hit the search page).
  let n = 0, i = 0;
  const lower = html.toLowerCase();
  while ((i = lower.indexOf('<script', i)) !== -1) {
    const gt = lower.indexOf('>', i); if (gt === -1) break;
    const head = html.slice(i, gt);
    const end = lower.indexOf('</script', gt); if (end === -1) throw new Error(label + ': unterminated <script>');
    const body = html.slice(gt + 1, end);
    i = end + 8;
    if (/\ssrc=/.test(head) || /type=["'](application\/ld\+json|application\/json)["']/.test(head) || !body.trim()) continue;
    try { new Function(body); } catch (e) { throw new Error(label + ' inline script #' + (n + 1) + ': ' + e.message + ' | starts: ' + body.trim().slice(0, 60)); }
    n++;
  }
  return n;
}
(async () => {
  console.log('smoke:', WORKER);
  let T;
  await check('worker.js evaluates as a module body', () => {
    const body = src.replace('export default {', 'globalThis.__wk = {'); assert(body !== src, 'export default not found');
    new vm.Script(body + exposeLine, { filename: 'worker.js' }).runInContext(ctx); T = ctx.__T;
    const missing = EXPOSE.filter((n) => T[n] === undefined); assert(!missing.length, 'missing: ' + missing.join(', '));
  });
  if (!T) { console.log('\ncannot continue'); process.exit(1); }
  const chrome = await T.getSharedChrome();
  await check('shared chrome: no dead WordPress icon/canonical, has site icons', () => {
    const h = chrome.headExtra;
    assert(!h.includes('oih-logo.png') && !h.includes('rel="canonical"'), 'dead WP link survived');
    assert(h.includes('href="/apple-touch-icon.png"') && h.includes('/site.webmanifest'), 'site icon tags missing');
  });
  const pages = [
    ['home', () => T.renderHomePage(chrome)], ['about', () => T.renderAboutPage(chrome)], ['narges', () => T.renderNargesPage(chrome)],
    ['search', () => T.renderSearchPage(chrome)], ['home-evaluation', () => T.renderHomeEvaluationPage(chrome)],
    ['mortgage', () => T.renderMortgageCalculatorPage(chrome)], ['net-proceeds', () => T.renderNetProceedsCalculatorPage(chrome)],
    ['pre-approval', () => T.renderPreApprovalEstimatorPage(chrome)], ['hai', () => T.renderChatPage(chrome)],
    ['services', () => T.renderServicesPage(chrome)], ['consultation', () => T.renderConsultationPage(chrome)],
    ['privacy', () => T.renderPrivacyPolicyPage(chrome)], ['faq', () => T.renderFAQPage(chrome)],
    ['contact', () => T.renderContactPage(chrome)], ['subscribe', () => T.renderSubscribePage(chrome)], ['vow-access', () => T.renderVowAccessPage(chrome)],
    ['blog', () => T.renderBlogPage(chrome, [])], ['testimonials', () => T.renderTestimonialsPage(chrome, { reviews: [], rating: 5, total: 5 })],
    ['hub buyers-guide', () => T.renderResourceHubPage(chrome, 'buyers-guide')],
    ['guide detail', () => { const k = Object.keys(T.RESOURCE_DETAIL_PAGES)[0].split('/'); return T.renderResourceDetailPage(chrome, k[0], k[1]); }],
    ['community kanata', () => T.renderCommunityDetailPage(chrome, 'kanata')],
    ['listings index', () => T.renderListingsPage(chrome, { active: T.staticFeaturedListings(), past: [] })],
    ['listings index (empty)', () => T.renderListingsPage(chrome, { active: [], past: [] })],
    ['listings index (hand-added sold)', () => T.renderListingsPage(chrome, { active: [], past: [{ meta: null, facts: T.agentSoldRowToFacts(SOLD_ROW) }] })],
    ['sold listing page', () => T.renderSoldListingPage(chrome, T.agentSoldRowToFacts(SOLD_ROW))],
    ['sold listing page (no photos, lease)', () => T.renderSoldListingPage(chrome, T.agentSoldRowToFacts({ id: 8, address: '251 Tofino Private', city: 'Kanata', close_price: 3200, deal_type: 'lease', photo: 'https://www.royallepage.ca/en/property/x/' }))],
    ['listing detail', () => T.renderListingDetailPage(chrome, T.MY_LISTINGS[0], T.listingFacts(T.MY_LISTINGS[0], null))],
    ['buyers', () => T.renderBuyersPage(chrome, { utm: { source: 'bus', medium: 'offline', campaign: 'ideal-buyer-program' } })],
    ['buyers (no utm)', () => T.renderBuyersPage(chrome)],
    ['buyers terms', () => T.renderBuyersTermsPage(chrome)],
    ['buyer guide', () => T.renderBuyerGuidePage(chrome)],
    ['hub first-time-buyers', () => T.renderResourceHubPage(chrome, 'first-time-buyers')],
    ['hub ottawa-guide', () => T.renderResourceHubPage(chrome, 'ottawa-guide')],
    ['hub newcomers', () => T.renderResourceHubPage(chrome, 'newcomers')],
    ['hub community', () => T.renderResourceHubPage(chrome, 'community-hub')],
    ['admin sign-in', () => T.renderAdminLoginPage(chrome, { bootstrapMode: false })],
    ['admin password reset', () => T.renderAdminResetPage(chrome)],
    ['admin dashboard', () => T.renderAdminDashboardPage(chrome, { name: 'Narges' })],
  ];
  const SOLD_ROW = { id: 5, mls: 'X13858066', mls_id: null, address: '42 Cote Des Neiges', city: 'Nepean', neighbourhood: null, price: 949000, close_price: 940000, close_date: '2026-09-18', beds: 3, baths: 1, sub_type_text: 'Detached', photo: null, deal_type: 'sale', note: 'Sold in nine days.', link: 'https://www.royallepage.ca/en/property/ontario/ottawa/42-cote-des-neiges/1/mlsx1/', photos_json: JSON.stringify(['https://rlp.jumplisting.com/photos/1/2/3/4/1234_0_lg.jpg', 'https://rlp.jumplisting.com/photos/1/2/3/4/1234_1_lg.jpg']) };
  const rendered = {};
  for (const [name, fn] of pages) {
    await check('page renders + inline scripts parse: ' + name, () => {
      const html = fn(); assert(typeof html === 'string' && html.length > 500, 'no html'); rendered[name] = html;
      inlineScriptsParse(html, name);
      if (!name.startsWith('admin')) assert.equal((html.match(/rel="canonical"/g) || []).length <= 1, true, 'more than one canonical');
    });
  }
  await check('sold listings: hand-added card links to its own page, page shows photos + link + facts', () => {
    const facts = T.agentSoldRowToFacts(SOLD_ROW);
    assert.equal(facts.photos.length, 2); assert.equal(facts.photo, facts.photos[0]); assert.equal(facts.listPrice, 949000); assert.equal(facts.priceLabel, '$940,000');
    const card = T.listingCardHtml({ meta: null, facts });
    assert(card.includes('href="/listings/sold/5"'), 'card does not open the sold page'); assert(card.includes('1234_0_lg.jpg'), 'card has no photo');
    const brokenPage = T.agentSoldRowToFacts({ id: 6, address: 'x', deal_type: 'sale', photo: 'https://www.realtor.ca/real-estate/1/42-cote' });
    assert(!T.listingCardHtml({ meta: null, facts: brokenPage }).includes('<img'), 'a page URL must never be rendered as an image');
    const page = rendered['sold listing page'];
    for (const k of ['1234_1_lg.jpg', 'View the original listing', 'Sold for', '$949,000', 'September 2026', 'MLS&reg; X13858066', 'Sold in nine days.', 'id="ns-thumbs"']) assert(page.includes(k), 'sold page missing ' + k);
    const lease = rendered['sold listing page (no photos, lease)'];
    assert(lease.includes('$3,200/mo') && lease.includes('Photos to follow') && !lease.includes('id="ns-thumbs"'), 'lease page');
  });
  await check('sold listings: MLS number normaliser + matcher, listing-page photo reader', () => {
    assert.equal(T.normaliseMlsNumber(' mls# x13858066 '), 'X13858066'); assert.equal(T.normaliseMlsNumber('X138 580-66'), 'X13858066');
    assert.equal(T.listingMatchesMls({ id: 'X13858066' }, '13858066'), true); assert.equal(T.listingMatchesMls({ id: 'X13858066' }, 'X13858067'), false); assert.equal(T.listingMatchesMls({ id: 'X13858066' }, ''), false);
    assert.equal(T.looksLikeImageUrl('https://rlp.jumplisting.com/photos/1/2/3/4/1234_0_lg.jpg'), true); assert.equal(T.looksLikeImageUrl('https://cdn.realtor.ca/listing/TS1/reb82/highres/6/x1_1.jpg'), true);
    assert.equal(T.looksLikeImageUrl('https://www.royallepage.ca/en/property/ontario/ottawa/42-cote/1/mlsx1/'), false); assert.equal(T.looksLikeImageUrl('https://www.realtor.ca/real-estate/1/42-cote-des-neiges'), false);
    const html = '<html><head><meta  name="twitter:image" content="//rlp.jumplisting.com/photos/29/53/13/90/29531390_0.jpg" /><meta property="og:image" content="https://rlp.jumplisting.com/photos/29/53/13/90/29531390_0_lg.jpg"/></head><body>'
      + '<img src="https://rlp.jumplisting.com/photos/29/53/13/90/29531390_2.jpg"><img src="https://rlp.jumplisting.com/photos/29/53/13/90/29531390_1_lg.jpg"><img src="https://rlp.jumplisting.com/photos/29/53/13/90/29531390_10.jpg"><img src="/assets/logo.png"></body></html>';
    const photos = T.extractListingPagePhotos(html, 'https://www.royallepage.ca/en/property/x/');
    assert.deepEqual(photos, ['https://rlp.jumplisting.com/photos/29/53/13/90/29531390_0_lg.jpg', 'https://rlp.jumplisting.com/photos/29/53/13/90/29531390_1_lg.jpg', 'https://rlp.jumplisting.com/photos/29/53/13/90/29531390_2_lg.jpg', 'https://rlp.jumplisting.com/photos/29/53/13/90/29531390_10_lg.jpg'], 'large gallery first, small card thumbnail dropped');
    assert.deepEqual(T.extractListingPagePhotos('<meta property="og:image" content="/img/a.jpg">', 'https://example.com/p/1'), ['https://example.com/img/a.jpg']);
    assert.deepEqual(T.extractListingPagePhotos('<p>nothing</p>', 'https://example.com/'), []);
    assert.equal(T.fmtCloseMonth('2026-09-18'), 'September 2026'); assert.equal(T.fmtCloseMonth('bad'), '');
  });
  await check('subscribers: no-email contact cannot kill View Details; sources render as they arrive', () => {
    const a = rendered['admin dashboard'];
    const i = a.indexOf('function wireSubscriberCheckboxes'); assert(i > 0);
    assert(a.slice(i, i + 600).includes("if (!email) return;"), 'null-email guard missing');
    for (const k of ["take('fub', '/api/admin/subscribers/fub' + q", "Loading Follow Up Boss contacts", "data-sub-refresh", "subscribersCache.fub && subscribersCache.fub.contacts"]) assert(a.includes(k), 'missing ' + k);
    assert(src.includes('handleAdminSubscribersFub(request, env, ctx)') && src.includes('handleAdminContactOccasions(request, env, ctx)') && src.includes('handleAdminSubscribersMailchimp(request, env, ctx)'), 'routes do not pass ctx');
  });
  await check('contact cache: fresh hit, stale-while-revalidate, miss, bypass', async () => {
    const store = {}; let loads = 0;
    const env = { BLOG_KV: { async get(k) { return store[k] || null; }, async put(k, v) { store[k] = v; }, async delete(k) { delete store[k]; } } };
    const loader = async () => ({ people: [{ id: ++loads }], total: 1, defs: [] });
    const waited = []; const ctx = { waitUntil: (p) => waited.push(p) };
    const miss = await T.cachedContacts(env, ctx, 'k', loader); assert.equal(miss.stale, false); assert.equal(loads, 1); assert(store.k, 'not written');
    const hit = await T.cachedContacts(env, ctx, 'k', loader); assert.equal(hit.stale, false); assert.equal(loads, 1, 'fresh hit must not reload');
    store.k = JSON.stringify({ fetchedAt: Date.now() - T.CONTACT_CACHE_FRESH_MS - 1000, data: { people: [{ id: 'old' }], total: 1, defs: [] } });
    const stale = await T.cachedContacts(env, ctx, 'k', loader); assert.equal(stale.stale, true); assert.equal(stale.data.people[0].id, 'old', 'stale copy served at once'); assert.equal(waited.length, 1, 'background refresh scheduled');
    await Promise.all(waited); assert.equal(loads, 2); assert(JSON.parse(store.k).data.people[0].id === 2, 'refresh stored');
    const noCtx = await T.cachedContacts(env, null, 'k2', loader); assert.equal(noCtx.stale, false); assert.equal(loads, 3);
    const bypass = await T.cachedContacts(env, ctx, 'k', loader, { fresh: true }); assert.equal(loads, 4); assert.equal(bypass.stale, false);
    const shaped = T.fubShapePeople({ people: [{ id: 7, name: 'A', emails: [{ value: 'a@x.ca' }], customBirthday: '1990-01-15' }], total: 9, defs: [{ name: 'customBirthday', label: 'Birthday', type: 'date' }] });
    assert.equal(shaped.total, 9); assert.equal(shaped.contacts[0].email, 'a@x.ca'); assert.equal(shaped.contacts[0].occasions.length, 1);
  });
  await check('occasion digest: email body, once-a-day tick, 7 am gate, off switch, test send', async () => {
    const occ = [{ name: 'Jane Doe', email: 'jane@x.ca', kind: 'birthday', daysUntil: 0, nextOn: '2026-11-02', turning: 43 }, { name: 'Sam Lee', email: null, kind: 'anniversary', daysUntil: 5, nextOn: '2026-11-07', years: 2 }];
    const m = T.buildOccasionDigest(occ);
    assert.equal(m.subject, '2 client occasions in the next 7 days (1 today)'); assert(m.bodyHtml.includes('Jane Doe') && m.bodyHtml.includes('turning 43') && m.bodyHtml.includes('2 years in their home') && m.bodyHtml.includes('Nov 7 (in 5 days)'), 'body');
    assert.equal(m.ctaUrl, 'https://ottawaidealhomes.ca/admin#subscribers/occasions');
    assert.equal(T.buildOccasionDigest([occ[0]]).subject, 'Jane Doe: birthday today');
    const a = rendered['admin dashboard'];
    for (const k of ["location.hash === '#subscribers/occasions'", 'occ-digest-test', "/api/admin/occasions/digest"]) assert(a.includes(k), 'admin missing ' + k);
    assert(src.includes('runSavedSearchTick(env), runOccasionDigestTick(env)]))'), 'cron not wired');
    // tick against fakes: app_state in memory, FUB raw people in KV, Resend captured
    const state = {}; const sends = [];
    const db = { prepare(sql) { let args = []; return { bind(...a) { args = a; return this; }, async run() { if (/^INSERT INTO app_state/.test(sql)) state[args[0]] = { value: args[1], exp: args[2] }; if (/^DELETE FROM app_state/.test(sql)) delete state[args[0]]; return {}; }, async first() { const r = state[args[0]]; return r ? { value: r.value, expires_at: r.exp } : null; }, async all() { return { results: [] }; } }; } };
    const people = [{ id: 1, name: 'Jane Doe', emails: [{ value: 'jane@x.ca' }], customBirthday: new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10).replace(/^\d{4}/, '1983') }];
    const kv = { ['cache:contacts:fub:v1']: JSON.stringify({ fetchedAt: Date.now(), data: { people, total: 1, defs: [{ name: 'customBirthday', label: 'Birthday', type: 'date' }] } }) };
    const env = { FUB_API_KEY: 'k', RESEND_API_KEY: 'r', OIH_DB: db, BLOG_KV: { async get(k) { return kv[k] || null; }, async put(k, v) { kv[k] = v; }, async delete(k) { delete kv[k]; } } };
    const realFetch = ctx.fetch; ctx.fetch = async (url, opts) => { if (String(url).includes('api.resend.com')) { sends.push(JSON.parse(opts.body)); return new Response('{"id":"1"}', { status: 200 }); } return new Response('[]', { status: 200 }); };
    try {
      const noon = new Date(); noon.setUTCHours(17, 0, 0, 0); // 12:00 or 13:00 in Ottawa, past the 7 am gate either way
      const early = new Date(); early.setUTCHours(8, 0, 0, 0); // 03:00/04:00 Ottawa
      assert.equal((await T.runOccasionDigestTick(env, { now: early })).skipped, 'too_early');
      const first = await T.runOccasionDigestTick(env, { now: noon }); assert.equal(first.sent, true, JSON.stringify(first)); assert.equal(first.to, 'narges@ottawaidealhomes.ca'); assert.equal(sends.length, 1); assert.equal(sends[0].to[0], 'narges@ottawaidealhomes.ca'); assert(sends[0].html.includes('Jane Doe'));
      assert.equal((await T.runOccasionDigestTick(env, { now: noon })).skipped, 'already_today'); assert.equal(sends.length, 1);
      const test = await T.runOccasionDigestTick(env, { now: noon, force: true, to: 'me@x.ca' }); assert.equal(test.sent, true); assert.equal(sends[1].to[0], 'me@x.ca');
      state['occasions:digest'] = { value: JSON.stringify({ to: 'n@x.ca', enabled: false }), exp: null }; delete state['occasions:digest_sent'];
      assert.equal((await T.runOccasionDigestTick(env, { now: noon })).skipped, 'disabled');
      assert.equal((await T.runOccasionDigestTick(env, { now: noon, force: true })).to, 'n@x.ca');
      assert.equal(T.ottawaDayKey(new Date('2026-11-02T12:00:00Z')), '2026-11-02'); assert.equal(T.getOttawaHour(new Date('2026-11-02T12:00:00Z')), 7);
    } finally { ctx.fetch = realFetch; }
  });
  await check('admin: mobile shell, status helpers, icon tags, single manifest', () => {
    const a = rendered['admin dashboard'];
    for (const k of ['class="m-topbar"', 'class="m-tabbar"', 'function mobileShell', 'function refreshInboxBadge', 'function statusSelectHtml', 'window.__INQ_STATUS', '/admin-icon-180.png'])
      assert(a.includes(k), 'missing ' + k);
    assert.equal((a.match(/rel="manifest"/g) || []).length, 1); assert(!a.includes('/apple-touch-icon.png'), 'public icon leaked into admin');
  });
  await check('inbox status model: flows valid, auto-flip rules, VOW auto-archive', () => {
    for (const [cat, flow] of Object.entries(T.INQUIRY_STATUS_FLOWS)) { assert.equal(flow[0], 'new', cat); assert.equal(flow[flow.length - 1], 'closed', cat); flow.forEach((id) => assert(T.INQUIRY_STATUS_META[id], cat + ' ' + id)); }
    assert.equal(T.nextAutoInquiryStatus('contact', 'new', 'reply_sent'), 'replied');
    assert.equal(T.nextAutoInquiryStatus('contact', 'replied', 'client_replied'), 'client_replied');
    assert.equal(T.nextAutoInquiryStatus('contact', 'closed', 'client_replied'), null);
    assert.equal(T.inquiryArrivesArchived('vow_registration'), true); assert.equal(T.inquiryArrivesArchived('contact'), false);
    assert.deepEqual(T.testInquiryReasons({ email: 'jane.doe@gmail.com', name: 'Jane Doe', message: 'hello' }), []);
  });
  await check('icons: 4 admin + 6 site icon files decode at the right sizes', async () => {
    for (const [p, dim] of [['/admin-icon-32.png', 32], ['/admin-icon-180.png', 180], ['/admin-icon-192.png', 192], ['/admin-icon-512.png', 512]]) {
      const b = Buffer.from(await T.adminIconResponse(T.ADMIN_APP_ICONS[p]).arrayBuffer()); assert.equal(b.readUInt32BE(16), dim, p);
    }
    for (const [p, dim] of [['/favicon-32.png', 32], ['/apple-touch-icon.png', 180], ['/icon-192.png', 192], ['/icon-512.png', 512]]) {
      const b = Buffer.from(await T.siteIconResponse(T.SITE_ICONS[p]).arrayBuffer()); assert.equal(b.readUInt32BE(16), dim, p);
    }
    const ico = Buffer.from(await T.siteIconResponse(T.SITE_ICONS['/favicon.ico']).arrayBuffer()); assert.equal(ico.readUInt16LE(4), 3, 'ico sizes');
    assert.equal(JSON.parse(await T.adminManifestResponse().text()).start_url, '/admin');
    assert.equal(JSON.parse(await T.siteManifestResponse().text()).start_url, '/');
  });
  await check('sitemap + robots', async () => {
    const xml = await T.sitemapResponse().text(); const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    assert(locs.length >= 70, 'only ' + locs.length); assert.equal(locs.length, new Set(locs).size, 'duplicates');
    assert(!locs.some((u) => /admin|client-portal|vow-access|confirm|360plan|\/api\//.test(u)), 'private page listed');
    const r = await T.robotsResponse().text(); assert(r.includes('Sitemap: https://ottawaidealhomes.ca/sitemap.xml') && r.includes('Disallow: /admin'));
    assert(r.includes('Disallow: /360plan'), 'robots must block the 360 plan');
    const c = [...rendered['hai'].matchAll(/<link rel="canonical" href="([^"]+)"/g)].map((m) => m[1]); assert.deepEqual(c, ['https://ottawaidealhomes.ca/hai']);
  });
  await check('Calendly: every Book button -> the one consultation page with a topic', () => {
    for (const [name, cls, n] of [['services', 'modal-cta', 6], ['consultation', 'panel-book', 7]]) {
      const hrefs = [...rendered[name].matchAll(new RegExp('class="' + cls + '" href="([^"]+)"', 'g'))].map((m) => m[1]);
      assert.equal(hrefs.length, n, name + ' button count');
      hrefs.forEach((h) => { const u = new URL(h); assert.equal(u.origin + u.pathname, T.OIH_CONSULTATION_URL); assert(u.searchParams.get('a1')); });
      assert(!/calendly\.com\/ottawaidealhomes\/(buy-and-sell|rental|commercial|valuation|mortgage|renovation)/.test(rendered[name]), 'old event link');
    }
  });
  await check('print QR short links resolve (keys are printed on paper — never remove one)', () => {
    for (const k of ['card', 'brochure', 'value', 'calendar', 'magnet', 'review', 'keychain']) assert(T.printShortLinkTarget(k), 'no target for ' + k);
    assert(T.printShortLinkTarget('value').includes('/home-evaluation?utm_source=print&utm_medium=value'));
    assert.equal(T.printShortLinkTarget('nope'), null);
  });
  await check('Google Business Profile: routes, review mapping, post validation, HAIPA tools, admin tab', async () => {
    for (const r of ['/api/admin/gbp/overview', '/api/admin/gbp/reviews', '/api/admin/gbp/reviews/reply', '/api/admin/gbp/reviews/delete-reply', '/api/admin/gbp/posts', '/api/admin/gbp/posts/delete', '/api/admin/gbp/media', '/api/admin/gbp/media/delete', '/api/admin/gbp/info'])
      assert(src.includes('"' + r + '"'), 'route missing ' + r);
    const m = T.gbpMapReview({ reviewId: 'abc', reviewer: { displayName: 'Jane D.' }, starRating: 'FOUR', comment: 'Great help (Translated by Google) Excellente aide', createTime: '2026-09-01T10:00:00Z', reviewReply: { comment: 'Thank you Jane!' } });
    assert.equal(m.rating, 4); assert.equal(m.text, 'Great help'); assert.equal(m.reply.text, 'Thank you Jane!'); assert.equal(m.author, 'Jane D.');
    assert.equal(T.gbpCleanComment('Merci (Original) Thanks a lot'), 'Thanks a lot');
    assert.equal(T.gbpMapReview({ reviewId: 'x', reviewer: { isAnonymous: true }, starRating: 'FIVE' }).author, 'A Google user');
    const post = T.gbpBuildPost({ summary: 'Open house Saturday', topicType: 'EVENT', eventTitle: 'Open House', startDate: '2026-10-03', endDate: '2026-10-03', ctaType: 'LEARN_MORE', ctaUrl: 'https://ottawaidealhomes.ca/search' });
    assert.equal(post.event.schedule.startDate.month, 10); assert.equal(post.callToAction.actionType, 'LEARN_MORE');
    assert.throws(() => T.gbpBuildPost({ summary: '' }), /post text/);
    assert.throws(() => T.gbpBuildPost({ summary: 'x', ctaType: 'BOOK', ctaUrl: 'http://insecure' }), /https/);
    assert.throws(() => T.gbpBuildPost({ summary: 'x', topicType: 'EVENT' }), /title/);
    assert.equal(T.gbpBuildPost({ summary: 'x', ctaType: 'CALL' }).callToAction.url, undefined);
    const names = T.HAIPA_TOOLS.map((t) => t.name);
    for (const t of ['get_google_reviews', 'draft_gbp_review_reply', 'draft_gbp_post']) assert(names.includes(t), 'HAIPA tool missing ' + t);
    const a = rendered['admin dashboard'];
    for (const k of ['data-panel="googleBusiness"', 'data-panel-content="googleBusiness"', 'id="gbp-content"', 'function loadGbp', 'function gbpRenderReviews', 'function gbpRenderInfo'])
      assert(a.includes(k), 'admin missing ' + k);
    const t = T.renderTestimonialsPage(chrome, { ok: true, rating: 5, total: 1, reviews: [{ author: 'Jane', rating: 5, text: 'Wonderful', relative: 'a week ago', time: 1, reply: 'Thank you!' }] });
    assert(t.includes('Response from Narges') && t.includes('Thank you!'), 'testimonial reply not rendered');
  });
  await check('Manual subscriber add: route, consent methods, form, permission record', () => {
    assert(src.includes('"/api/admin/subscribers/add"'), 'route missing');
    assert(typeof T.handleAdminAddSubscriber === 'function', 'handler missing');
    for (const k of ['in_person', 'phone_call', 'business_card', 'written', 'email_request']) assert(T.SUBSCRIBER_CONSENT_METHODS[k], 'consent method missing: ' + k);
    assert(src.includes('ALTER TABLE subscribers ADD COLUMN'), 'consent columns not added');
    const a = rendered['admin dashboard'];
    for (const k of ['id="sub-add-btn"', 'id="sub-add-overlay"', 'id="sub-add-consent"', 'id="sub-add-confirm"', 'id="sub-detail-consent"', "SUB_CONSENT_METHODS"])
      assert(a.includes(k), 'admin missing ' + k);
    assert(a.includes("consent_method: s.consent_method"), 'consent fields not carried into the rows');
  });
  await check('Unsubscribe: signed links, tamper rejection, page, footer, marketing-only', async () => {
    const env = { UNSUBSCRIBE_SECRET: 'test-secret-value', OIH_DB: null };
    const link = await T.unsubscribeLink(env, 'Jane@Example.com ');
    const u = new URL(link);
    assert.equal(u.origin + u.pathname, 'https://ottawaidealhomes.ca/unsubscribe');
    assert.equal(u.searchParams.get('e'), 'jane@example.com', 'address is normalised');
    const tok = u.searchParams.get('t');
    assert(tok && tok.length === 32, 'token length');
    assert(await T.unsubscribeTokenValid(env, 'jane@example.com', tok), 'valid token rejected');
    assert(!(await T.unsubscribeTokenValid(env, 'someone.else@example.com', tok)), 'token works for another address');
    assert(!(await T.unsubscribeTokenValid(env, 'jane@example.com', tok.slice(0, 31) + 'X')), 'tampered token accepted');
    assert(!(await T.unsubscribeTokenValid({ UNSUBSCRIBE_SECRET: 'other' }, 'jane@example.com', tok)), 'token valid under a different secret');
    // the page itself
    const res = await T.handleUnsubscribe(new Request(link), env, chrome);
    const body = await res.text();
    assert.equal(res.status, 200);
    assert(body.includes('Yes, unsubscribe me') && body.includes('jane@example.com'), 'confirm page');
    const bad = await T.handleUnsubscribe(new Request('https://ottawaidealhomes.ca/unsubscribe?e=jane@example.com&t=wrong'), env, chrome);
    assert.equal(bad.status, 400, 'bad token should not show a working form');
    // footer only when a link is passed
    const withLink = T.brandedEmailShell({ preheader: 'x', heading: 'x', bodyHtml: '<p>hi</p>', unsubscribeUrl: link });
    assert(withLink.includes('Unsubscribe</a>') && withLink.includes(link), 'marketing footer missing');
    const without = T.brandedEmailShell({ preheader: 'x', heading: 'x', bodyHtml: '<p>hi</p>' });
    assert(!without.includes('Unsubscribe</a>'), 'unsubscribe link on a non-marketing email');
    assert(src.includes('marketing: true'), 'no marketing sends flagged');
    assert(src.includes('"List-Unsubscribe-Post": "List-Unsubscribe=One-Click"'), 'one-click header missing');
    const a = rendered['admin dashboard'];
    assert(a.includes('id="sub-detail-unsub"') && a.includes('who unsubscribed'), 'panel does not surface opt-outs');
  });
  await check('MLS number: shown from listingId, never the internal mlsId', async () => {
    // simplifyListingFields: id = the real MLS number (X13818696), mlsId = SimplyRETS-internal.
    const sl = T.simplifyListingFields({ listingId: 'X13818696', mlsId: 247371550, address: '1 Test St' });
    assert.equal(sl.id, 'X13818696', 'id must carry the MLS number');
    assert.equal(sl.mlsId, 247371550, 'mlsId must stay the internal key');
    // every listing card prints the MLS number straight under the address
    const addrLines = src.split('\n').map((l, i) => [l, i]).filter(([l]) => l.includes('<p class="lc-addr">'));
    assert(addrLines.length >= 9, 'card renderers moved: ' + addrLines.length);
    const srcLines = src.split('\n');
    for (const [, i] of addrLines) {
      const next = srcLines[i + 1] || '';
      assert(next.includes('lc-mls') && next.includes('l.id'), 'no MLS line under the address at worker.js:' + (i + 1));
    }
    // and nothing anywhere renders the internal key to a visitor or to Narges
    for (const bad of ["'MLS# ' + details.mlsId", 'MLS&reg; \' + String(l.mlsId)'])
      assert(!src.includes(bad), 'internal mlsId rendered: ' + bad);
    assert(src.includes("current.id ? ('MLS® ' + current.id)"), 'listing modal does not show the MLS number up top');
    assert(src.includes('id="lm-mls"'), 'modal MLS element missing');
    assert(src.includes("details.listingId || details.mlsId"), 'admin inbox still prefers the internal key');
    // HAIPA deep links must use the numeric key, which is all /search/api/listing accepts
    assert(src.includes('listingUrl: l.mlsId ?'), 'HAIPA listing links not built from the numeric key');
    // the rendered pages really contain the new line
    for (const page of ['search', 'home-evaluation', 'hai']) {
      const html = rendered[page];
      if (html) assert(html.includes('lc-mls'), page + ' page has no MLS line');
    }
  });
  await check('Home Evaluation: the lead is saved before any valuation work', async () => {
    // 2026-10-01: a real visitor's evaluation was lost because recordInquiry ran AFTER the engine.
    // A request killed inside the engine never reached it, yet the page said Narges had the details.
    const h = src.indexOf('async function handleHomeEvaluation');
    assert(h > 0, 'handler not found');
    const body = src.slice(h, h + 40000);
    const lead = body.indexOf('recordInquiry(env, {');
    const mail = body.indexOf('sendHomeEvalLead(env, {');
    const engine = body.indexOf('computeEngineValuation(env, {');
    const ai = body.indexOf('https://api.anthropic.com/v1/messages');
    assert(lead > 0 && mail > 0 && engine > 0 && ai > 0, 'landmarks missing');
    assert(lead < engine, 'recordInquiry runs after the valuation engine again');
    assert(mail < engine, 'the lead email runs after the valuation engine again');
    assert(lead < ai && mail < ai, 'lead capture runs after the AI call');
    // and the visitor is never told their details were kept when they were not
    assert(!src.includes('Narges has your details and can follow up'), 'failure message still claims details were kept');
    for (const el of ['hew-recovery', "getElementById('eval-factors-section')"])
      assert(src.includes(el), 'failure-recovery block missing: ' + el);
  });

  await check('Ideal Buyer Program: pages carry the RECO elements, never the banned words, UTM hidden fields', () => {
    const b = rendered['buyers'], t = rendered['buyers terms'];
    for (const k of ['$2,000', 'Welcome Home Gift', 'gift card', 'Conditions apply', 'Royal LePage Team Realty, Brokerage', '/buyers/terms', 'after closing', 'Buyer Representation Agreement', 'Not intended to solicit', 'v-greeting.mp4', 'v-greeting-poster.jpg', 'data-once', 'calendly.com/ottawaidealhomes/consultation?a1=Ideal%20Buyer%20Program', 'id="ibp-guide-form"', '/api/buyers/guide'])
      assert(b.includes(k), '/buyers missing ' + k);
    for (const k of ['$2,000', 'Welcome Home Gift', 'gift card', 'Conditions apply', 'Royal LePage Team Realty, Brokerage', '$[X]', '[Effective date]', '[Broker of Record name]', 'Twelve points', 'Not intended to solicit'])
      assert(t.includes(k), '/buyers/terms missing ' + k);
    // the page body (between header and footer) must never use the words the proposal forbids
    for (const [name, html] of [['buyers', b], ['buyers terms', t]]) {
      const body = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
      for (const w of ['cash back', 'cashback', 'free money', 'guaranteed']) assert(!body.toLowerCase().includes(w), name + ' uses the banned word "' + w + '"');
    }
    // 2026-11-10: the benefit is the Welcome Home Gift (gift cards); the old closing-credit wording must be gone everywhere public
    for (const [name, html] of [['buyers', b], ['buyers terms', t], ['buyer guide', rendered['buyer guide']], ['hub buyers-guide', rendered['hub buyers-guide']], ['hub first-time-buyers', rendered['hub first-time-buyers']], ['home', rendered['home']]])
      assert(!html.toLowerCase().includes('closing credit'), name + ' still says "closing credit"');
    assert(b.includes('one $2,000 gift card from one retailer, or two $1,000 gift cards from two'), '/buyers missing the one-or-two-cards rule');
    assert(t.includes('one $2,000 gift card from one retailer, or two $1,000 gift cards from two'), '/buyers/terms missing the one-or-two-cards rule');
    // the hero states the amount and the timing before the first button (above the fold on a phone)
    assert(b.includes('<section class="ibp-hero ibp-hero-film">'), '/buyers hero is not the scoped film hero');
    assert(rendered['buyer guide'].includes('<section class="ibp-hero ibp-hero-film">') && rendered['buyer guide'].includes('v-greeting.mp4') && rendered['buyer guide'].includes('class="bg-toc"'), '/buyer-guide must carry the film hero (greeting clip) with the TOC below it (2026-11-10)');
    const hero = b.slice(b.indexOf('<section class="ibp-hero ibp-hero-film">'), b.indexOf('class="ibp-cta-row"'));
    assert(hero.includes('$2,000') && hero.includes('after closing'), 'amount/timing not in the hero above the buttons');
    // utm from the query is carried into the form as hidden fields, escaped
    assert(b.includes('id="ibp-utm-source" value="bus"') && b.includes('id="ibp-utm-medium" value="offline"'), 'utm hidden fields');
    const x = T.renderBuyersPage(chrome, { utm: { source: '"><script>alert(1)</script>' } });
    assert(!x.includes('"><script>alert(1)'), 'utm not escaped');
    assert(rendered['buyers (no utm)'].includes('id="ibp-utm-source" value=""'), 'empty utm');
    const c = [...b.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map((m) => m[1]); assert.deepEqual(c, ['https://ottawaidealhomes.ca/buyers']);
    const c2 = [...t.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map((m) => m[1]); assert.deepEqual(c2, ['https://ottawaidealhomes.ca/buyers/terms']);
    // sitemap, admin category, nav, hub bands, homepage link
    assert(T.SITEMAP_STATIC_PATHS.includes('/buyers') && T.SITEMAP_STATIC_PATHS.includes('/buyers/terms'), 'sitemap');
    assert(T.ADMIN_INBOX_CATEGORIES.some((c) => c.id === 'ideal_buyer_program'), 'admin inbox tab');
    assert(T.INQUIRY_STATUS_FLOWS.ideal_buyer_program && T.INQUIRY_STATUS_FLOWS.ideal_buyer_program[0] === 'new', 'status flow');
    assert(rendered['home'].includes('href="/buyers"'), 'homepage link');
    assert(rendered['hub buyers-guide'].includes('href="/buyers"') && rendered['hub first-time-buyers'].includes('href="/buyers"'), 'hub links');
    assert(b.includes('href="/buyers"') && b.split('Ideal Buyer Program').length > 2, 'nav item');
    // the guide is ONE designed PDF in the document library (2026-10-16), seeded through the hash gate
    assert.deepEqual(T.ibpGuideDocIds(), ['guide-ottawa-first-time-buyer']);
    const guideDoc = T.DOC_LIBRARY.find((d) => d.id === 'guide-ottawa-first-time-buyer');
    assert(guideDoc && guideDoc.category === 'Buying' && guideDoc.bytes < 2700000 && guideDoc.pages === 6, 'guide doc entry');
    assert(/^[0-9a-f]{64}$/.test(T.DOCLIB_SEED_HASHES['guide-ottawa-first-time-buyer']), 'guide seed hash');
    assert(b.includes('One PDF, emailed to you') && !b.includes('emailed to you as PDFs'), 'buyers copy says one PDF');
  });
  await check('Buyer Guide page: /buyer-guide carries the full guide, the PDF link, the RECO elements, no banned words', () => {
    const g = rendered['buyer guide'];
    const c = [...g.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map((m) => m[1]); assert.deepEqual(c, ['https://ottawaidealhomes.ca/buyer-guide']);
    for (const k of ['href="/buyer-guide.pdf"', 'id="program"', 'id="checklist"', 'id="tracker"', 'id="condo"', '$2,000', 'Welcome Home Gift', 'Royal LePage Team Realty, Brokerage', '/buyers/terms', 'after closing', 'Not intended to solicit', 'calendly.com/ottawaidealhomes/consultation?a1=Ideal%20Buyer%20Program', 'href="/buyers#ibp-guide"'])
      assert(g.includes(k), '/buyer-guide missing ' + k);
    const body = g.slice(g.indexOf('<main'), g.indexOf('</main>'));
    for (const w of ['cash back', 'cashback', 'free money', 'guaranteed']) assert(!body.toLowerCase().includes(w), 'buyer guide uses the banned word "' + w + '"');
    // every checklist item from the content table is on the page, once, as a checkbox
    const items = [...T.BUYER_GUIDE_CONTENT.checklist, ...T.BUYER_GUIDE_CONTENT.condo].flatMap((s) => s[1]);
    for (const it of items) assert(body.includes(T.escapeHtml ? T.escapeHtml(it) : it.replace(/&/g, '&amp;').replace(/'/g, '&#39;')) || body.includes(it), 'item missing: ' + it);
    assert.equal((body.match(/type="checkbox"/g) || []).length, items.length, 'one checkbox per item');
    assert.equal((body.match(/type="radio"/g) || []).length, T.BUYER_GUIDE_CONTENT.tracker.length * 5, 'five radios per tracker criterion');
    assert(T.SITEMAP_STATIC_PATHS.includes('/buyer-guide'), 'sitemap');
    assert(rendered['buyers'].includes('href="/buyer-guide"'), '/buyers links to the online guide');
    assert.equal(T.BUYER_GUIDE_PDF_PATH, '/buyer-guide.pdf');
  });
  await check('Ideal Buyer Program: /go/<channel> doors keep the print keys and add the campaign UTMs', () => {
    for (const k of ['buyers', 'bus', 'board', 'cinema', 'mail', 'partner', 'seminar', 'radio'])
      assert.equal(T.printShortLinkTarget(k), 'https://ottawaidealhomes.ca/buyers?utm_source=' + k + '&utm_medium=offline&utm_campaign=ideal-buyer-program', k);
    for (const k of Object.keys(T.IBP_SHORT_LINKS)) assert(!T.PRINT_SHORT_LINKS[k], 'key collides with a print key: ' + k);
    assert(T.printShortLinkTarget('value').includes('/home-evaluation?utm_source=print&utm_medium=value'), 'print keys unchanged');
  });
  await check('Ideal Buyer Program: guide form saves the lead first and tells the truth', async () => {
    const h = src.indexOf('async function handleBuyersGuideApi');
    const body = src.slice(h, h + 12000);
    const lead = body.indexOf('recordInquiry(env, {'), docs = body.indexOf('loadDocAttachments(env'), mail = body.indexOf('sendContactEmail(env, {');
    assert(lead > 0 && docs > lead && mail > docs, 'lead must be saved before the guide email');
    const mkReq = (b) => new Request('https://ottawaidealhomes.ca/api/buyers/guide', { method: 'POST', body: JSON.stringify(b), headers: { 'content-type': 'application/json' } });
    const good = { name: 'Smoke Test', email: 'smoke@example.com', timeline: '0-3', preApproved: 'yes', heardAbout: 'transit', consentMarketing: true, utmSource: 'bus' };
    // no database: the visitor must be told nothing was saved
    let r = await T.handleBuyersGuideApi(mkReq(good), {}); let j = await r.json();
    assert.equal(r.status, 503); assert.equal(j.ok, false); assert.equal(j.error, 'not_saved');
    r = await T.handleBuyersGuideApi(mkReq({ name: '', email: 'nope' }), {}); assert.equal(r.status, 400);
    // a mock D1 whose INSERT fails: still a truthful failure
    const mkDb = (opts) => { const calls = []; const stmt = (sql, a) => ({ bind: (...b) => stmt(sql, b), run: async () => { calls.push([sql, a || []]); if (opts.failInsert && sql.startsWith('INSERT INTO inquiries')) throw new Error('boom'); return { meta: { last_row_id: 77 } }; }, first: async () => null, all: async () => ({ results: [] }) }); return { calls, prepare: (sql) => stmt(sql) }; };
    const bad = mkDb({ failInsert: true });
    r = await T.handleBuyersGuideApi(mkReq(good), { OIH_DB: bad }); j = await r.json();
    assert.equal(r.status, 500); assert.equal(j.ok, false);
    // a mock D1 that saves, no mail providers: ok:true, guideEmailed:false, activity note logged
    const db = mkDb({}); ctx.fetch = async () => new Response('ok');
    r = await T.handleBuyersGuideApi(mkReq(good), { OIH_DB: db }); j = await r.json();
    assert.equal(j.ok, true); assert.equal(j.id, 77); assert.equal(j.guideEmailed, false);
    const ins = db.calls.find(([q]) => q.startsWith('INSERT INTO inquiries')); assert(ins && ins[1][0] === 'ideal_buyer_program', 'category');
    assert(ins[1][5].includes('"utmSource":"bus"') && ins[1][5].includes('Bus or transit ad'), 'details carry source + answers');
    assert(db.calls.some(([q, a]) => q.startsWith('UPDATE subscribers SET consent_method') && a[0] === 'written'), 'CASL consent record');
    assert(db.calls.some(([q, a]) => q.startsWith('INSERT INTO inquiry_activity') && /FAILED/.test(a[3])), 'activity note about the failed guide email');
    assert(db.calls.some(([q, a]) => q.startsWith('UPDATE inquiries SET details_json') && /FAILED/.test(a[0])), 'details updated with the email outcome');
    ctx.fetch = async () => new Response(wpHome);
  });
  await check('360 plan: gate without cookie, wrong password rejected, right password -> cookie -> plan + quotes, no-store', async () => {
    const env = { PLAN360_PASSWORD: 'smoke-pass', UNSUBSCRIBE_SECRET: 'smoke-secret' };
    const get = (cookie) => new Request('https://ottawaidealhomes.ca/360plan', { headers: cookie ? { cookie } : {} });
    const post = (pw) => new Request('https://ottawaidealhomes.ca/360plan', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'password=' + encodeURIComponent(pw) });
    let r = await T.handlePlan360(get(), env); let h = await r.text();
    assert.equal(r.status, 200); assert(h.includes('name="password"') && h.includes('Ideal Buyer Program 360 plan'), 'gate form');
    assert(!h.includes('Budget tiers') && !h.includes('Flight plan') && !h.includes('Vendor quote requests') && !h.includes('Pattison'), 'plan text leaked on the gate');
    assert.equal(r.headers.get('cache-control'), 'private, no-store'); inlineScriptsParse(h, 'gate');
    r = await T.handlePlan360(post('wrong'), env); h = await r.text();
    assert.equal(r.status, 200); assert(h.includes('That password is not right.') && !h.includes('Flight plan'), 'wrong password');
    assert(!r.headers.get('set-cookie'), 'no cookie on a wrong password');
    r = await T.handlePlan360(post('smoke-pass'), env);
    assert.equal(r.status, 302); assert.equal(r.headers.get('location'), 'https://ottawaidealhomes.ca/360plan');
    const sc = r.headers.get('set-cookie'); assert(sc && /^plan360=\d+\.[A-Za-z0-9_-]+; Path=\/360plan; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000$/.test(sc), 'cookie shape: ' + sc);
    assert(!sc.includes('smoke-pass'), 'password must not be in the cookie');
    const cookie = sc.split(';')[0];
    r = await T.handlePlan360(get(cookie), env); h = await r.text();
    assert.equal(r.status, 200); assert.equal(r.headers.get('cache-control'), 'private, no-store');
    for (const k of ['Flight plan', 'Vendor quote requests', 'Pattison Outdoor', 'Branded Cities', 'Status tracker', 'noindex,nofollow', 'data:image/png;base64', 'data:image/jpeg;base64', 'Rate sources'])
      assert(h.includes(k), 'plan missing ' + k);
    inlineScriptsParse(h, '360plan');
    assert(h.startsWith('<meta charset="utf-8">'), 'plan must declare its charset');
    assert(src.includes('url.pathname.startsWith("/admin") || url.pathname.startsWith("/360plan")'), 'widget injector must skip /360plan');
    // tampered / expired / foreign-secret cookies are rejected
    r = await T.handlePlan360(get(cookie.slice(0, -2) + 'xx'), env); assert((await r.text()).includes('name="password"'), 'tampered cookie accepted');
    r = await T.handlePlan360(get(cookie), { ...env, UNSUBSCRIBE_SECRET: 'other' }); assert((await r.text()).includes('name="password"'), 'cookie signed with another secret accepted');
    r = await T.handlePlan360(get('plan360=1.abc'), env); assert((await r.text()).includes('name="password"'), 'expired cookie accepted');
    // no secret configured -> nothing is accepted, and no password literal lives in the source
    r = await T.handlePlan360(post('smoke-pass'), { UNSUBSCRIBE_SECRET: 'x' }); assert.equal(r.status, 200, 'gate must accept nothing without the secret');
    r = await T.handlePlan360(post(''), { UNSUBSCRIBE_SECRET: 'x' }); assert.equal(r.status, 200, 'empty password vs empty secret');
    assert(!src.includes('PLAN360_PASSWORD_FALLBACK') && !src.includes('Perpalate'), 'password literal left in worker.js');
  });
  await check('video studio (step 1): tab, routes, tool schema, prompts, approval gate', () => {
    const a = rendered['admin dashboard'];
    assert(a.includes('data-panel="videoStudio"') && a.includes('data-panel-content="videoStudio"'), 'tab or panel missing');
    assert(a.includes("if (name === 'videoStudio') vsInit();"), 'panel loader not wired');
    for (const r of ['/api/admin/video-studio/videos', '/api/admin/video-studio/video', '/api/admin/video-studio/script', '/api/admin/video-studio/settings', '/api/admin/video-studio/lookup', '/api/admin/video-studio/delete'])
      assert(src.includes('url.pathname === "' + r + '"'), 'route missing: ' + r);
    const req = T.VS_SCRIPT_TOOL.input_schema.required;
    for (const k of ['script', 'facts', 'caption', 'description']) assert(req.includes(k), 'tool schema lacks ' + k);
    const settings = { personaSystem: '', disclosureEn: 'DISC-EN', disclosureFa: 'DISC-FA', phone: '613-263-4943' };
    const pFa = T.vsBuildSystemPrompt(settings, 'fa'), pEn = T.vsBuildSystemPrompt(settings, 'en');
    assert(pFa.includes('Narges') && pFa.includes('DISC-FA') && pFa.includes('613-263-4943') && pFa.includes('در واقع'), 'fa prompt');
    assert(pEn.includes('DISC-EN') && pEn.includes('Canadian spelling'), 'en prompt');
    assert(T.VS_PERSONA_DEFAULT.includes('Royal LePage') && !T.VS_PERSONA_DEFAULT.includes('${'), 'persona text');
    const area = T.vsAreaFacts('kanata');
    assert(area && area.facts.length > 3 && area.facts.every((f) => f.claim && f.source), 'area facts');
    assert(T.vsAreaFacts('nowhere') === null, 'unknown area must be null');
    const u = T.vsBuildUserPrompt({ kind: 'neighbourhood', formats: ['9:16'], look: 'A', brief: { targetSeconds: 60, cta: 'dm', humanMoment: 'MOMENT' }, facts: area }, 'en', {});
    assert(u.includes('MOMENT') && u.includes('FACTS YOU MAY USE') && u.includes('Kanata'), 'user prompt');
    assert(T.vsCleanBrief({ kind: 'listing', languages: ['en'], formats: ['9:16'] }).error, 'listing without MLS must be rejected');
    assert(T.vsCleanBrief({ kind: 'qa', languages: ['fa', 'xx'], formats: ['16:9'], topic: 'Q', look: 'B' }).languages.join() === 'fa', 'language filter');
    assert(T.vsCanApprove({ name: 'Narges Shahsavarani', email: 'n@x.ca' }, { approvers: [], allowAnyAdminApprove: false }) === true, 'narges approves by default');
    assert(T.vsCanApprove({ name: 'Roozbeh', email: 'r@x.ca' }, { approvers: [], allowAnyAdminApprove: false }) === false, 'others cannot approve by default');
    assert(T.vsCanApprove({ name: 'Roozbeh', email: 'r@x.ca' }, { approvers: ['r@x.ca'], allowAnyAdminApprove: false }) === true, 'listed approver');
    assert(T.vsStatusAfterApprovals({ languages: ['en', 'fa'], approvedScript: { en: {} } }) === 'script_review', 'partial approval stays in review');
    assert(T.vsStatusAfterApprovals({ languages: ['en', 'fa'], approvedScript: { en: {}, fa: {} } }) === 'script_approved', 'full approval');
    // the dashboard script block must not contain template-literal hazards
    const i = src.indexOf('// --- Video Studio (NAIGES) — step 1'), j = src.indexOf('// --- Meta Ads (Facebook + Instagram) — 2026-09-10 ---');
    assert(i > 0 && j > i, 'js block markers');
    const block = src.slice(i, j);
    // \uXXXX escapes are fine inside the dashboard template literal (they resolve to the character); any other backslash is not.
    assert(!block.includes('`') && !block.includes('${') && !/\\(?!u[0-9a-fA-F]{4})/.test(block), 'template-literal hazard in the Video Studio JS block');
  });

  await check('naiges hub: gated, noindex, every page renders, Farsi is RTL, transcripts present', async () => {
    const hub = T.NAIGES_HUB;
    assert(hub && hub.pages && hub.pages[''] && hub.pages['recording-guide'] && hub.pages['voice-script-fa'] && hub.pages['videos'], 'core pages missing');
    assert(Object.keys(hub.pages).filter((k) => k.startsWith('videos/')).length >= 14, 'fewer than 14 transcripts');
    const gate = T.renderNaigesPage('', null);
    assert(gate.includes('Sign in to the admin') && !gate.includes('Recording guide'), 'gate leaks content');
    for (const k of Object.keys(hub.pages)) {
      const html = T.renderNaigesPage(k, { name: 'Narges', email: 'n@x' });
      assert(html && html.includes('noindex') && html.includes('<main'), 'page broken: ' + k);
      inlineScriptsParse(html, 'naiges ' + k);
    }
    assert(T.renderNaigesPage('voice-script-fa', { name: 'N' }).includes('<main dir="rtl" lang="fa">'), 'Farsi page not RTL');
    assert(T.renderNaigesPage('nope', { name: 'N' }) === null, 'unknown slug must be null');
    assert(src.includes('url.pathname === "/naiges" || url.pathname.startsWith("/naiges/")'), 'route missing');
    const robots = await T.robotsResponse().text();
    assert(robots.includes('Disallow: /naiges'), 'robots must disallow /naiges');
    assert(rendered['admin dashboard'].includes('href="/naiges"'), 'admin has no link to the hub');
  });

  await check('video studio (step 2a): voice routes, blind-test configs, trigger hash, voice card', () => {
    for (const r of ['/api/admin/video-studio/voice', '/api/admin/video-studio/voice-test']) assert(src.includes('url.pathname === "' + r + '"'), 'route missing: ' + r);
    assert(src.includes('url.pathname.startsWith("/api/naiges/voice-test/")'), 'trigger route missing');
    assert(/^[0-9a-f]{64}$/.test(T.VS_TRIGGER_HASH), 'trigger hash not set');
    const ids = T.VS_VOICE_TEST_CONFIGS.map((c) => c.id); assert(new Set(ids).size === ids.length && ids.length >= 6, 'configs');
    assert(T.VS_VOICE_TEST_TEXT.fa.includes('نرگس') && T.VS_VOICE_TEST_TEXT.en.includes('Narges'), 'test text');
    const tts = T.vsTtsSettings({ tts: { fa: { model: 'eleven_v3' } } }); assert(tts.fa.model === 'eleven_v3' && tts.fa.voice === 'fa' && tts.en.model === 'eleven_v4', 'tts merge');
    const a = rendered['admin dashboard'];
    assert(a.includes('function vsVoiceCard(') && a.includes('vsBindVoice(content)') && a.includes('+ vsVoiceCard(rec, lang)') && a.includes("id=\"vss-voicetest\""), 'voice UI not wired');
  });

  await check('video studio (step 2b): render route, cron tick, look defaults, render card', () => {
    assert(src.includes('url.pathname === "/api/admin/video-studio/render"'), 'render route missing');
    assert(src.includes('runVideoStudioTick(env)') && /runVideoStudioTick\(env\), runVideoStudioPublishTick\(env\)(, run\w+Tick\(env\))*\]\)\)/.test(src), 'cron tick not wired');
    assert(/^[0-9a-f]{32}$/.test(T.VS_HEYGEN_DEFAULTS.looks.A.id), 'default look id');
    const h = T.vsHeygenSettings({ heygen: { looks: { B: { id: 'x', label: 'B' } } } }); assert(h.looks.A && h.looks.B && h.engine === 'avatar_v', 'settings merge');
    const a = rendered['admin dashboard'];
    assert(a.includes('function vsRenderCard(') && a.includes('+ vsRenderCard(rec, lang)') && a.includes('vsBindRender(content)'), 'render UI not wired');
    assert(src.includes("engine: { type: hg.engine"), 'engine must be sent as an object');
  });

  await check('video studio (step 3): publish routes, flags, disclosure-first, cron, UI', () => {
    for (const r of ['/api/admin/video-studio/publish', '/api/admin/video-studio/publish-status', '/api/admin/youtube/oauth/start', '/api/admin/youtube/oauth/callback']) assert(src.includes('url.pathname === "' + r + '"'), 'route missing: ' + r);
    assert(src.includes('containsSyntheticMedia: true') && src.includes('is_ai_generated: "true"'), 'AI disclosure flags missing');
    assert(/runVideoStudioPublishTick\(env\)(, run\w+Tick\(env\))*\]\)\)/.test(src), 'publish tick not wired');
    assert(T.VS_YT_SCOPES.includes('youtube.upload'), 'scopes');
    const d = T.vsPublishDefaults({ scriptIds: { en: 's1' }, title: 'T' }, [{ id: 's1', language: 'en', meta: { description: 'body text', title: 'Script title', hashtags: ['a'] } }], { disclosureEn: 'DISCLOSURE LINE', disclosureFa: 'X' }, 'en');
    assert(d.description.startsWith('DISCLOSURE LINE') && d.title === 'Script title', 'disclosure must come first');
    const a = rendered['admin dashboard'];
    assert(a.includes('function vsPublishCard(') && a.includes('+ vsPublishCard(rec, lang)') && a.includes('vsBindPublish()') && a.includes('id="vss-publish"'), 'publish UI not wired');
  });

  await check('Home Evaluation: HAIPA regenerate tool + Ask HAIPA in Edit & Regenerate (2026-11-02)', async () => {
    // 1. The bug: HAIPA's estimate tool sends upgrades as text; the prompt builder must not throw on it.
    const base = { address: '12 Example Dr, Kanata, ON', propertyType: 'multi-family', beds: 3, baths: 2, engine: null, competition: [], marketBenchmark: null, subjectPastSale: null, subjectListing: null };
    const p1 = T.buildEvaluationUserPrompt({ ...base, upgrades: 'new roof, legal basement apartment' });
    assert(p1.includes('Recent upgrades: new roof, legal basement apartment'), 'text upgrades not rendered');
    assert(!T.buildEvaluationUserPrompt({ ...base, upgrades: [] }).includes('NOTES FROM NARGES'), 'notes section must be absent without notes');
    const p2 = T.buildEvaluationUserPrompt({ ...base, upgrades: ['Kitchen'], agentNotes: 'Legal duplex; the basement unit rents for 1,800 a month.' });
    assert(p2.includes('NOTES FROM NARGES') && p2.includes('basement unit rents'), 'agent notes missing from the prompt');
    assert(T.VALUATION_SYSTEM_PROMPT.includes('NOTES FROM NARGES'), 'system prompt does not explain the notes');
    assert.deepEqual(T.normalizeUpgradesList('Kitchen; roof,  windows'), ['Kitchen', 'roof', 'windows']);
    assert.deepEqual(T.normalizeUpgradesList(['Roof']), ['Roof']);
    // 2. The estimate tool runs with text upgrades (withheld here: no feed) and names a real error instead of "service unavailable".
    const env = { SIMPLYRETS_API_KEY: 'k', SIMPLYRETS_API_SECRET: 's' };
    const r = await T.runHaipaTool(env, { email: 'n@x.ca' }, 'estimate_home_value', { address: '12 Example Dr, Kanata, ON', propertyType: 'multi-family', beds: 3, baths: 2, area: 'Kanata', upgrades: 'new roof' });
    assert(r.content && !r.content.error && r.content.estimate && r.content.estimate.withheld === true, 'estimate with text upgrades should run: ' + JSON.stringify(r.content).slice(0, 200));
    assert(!src.includes('error: "Could not produce a value estimate right now'), 'the generic estimate error must be gone');
    assert(src.includes('[HAIPA estimate_home_value]'), 'the estimate failure must be logged');
    // 3. The new tool is registered end to end: schema, budget, step label, system prompt, route, inquiry context.
    const tool = T.HAIPA_TOOLS.find((t) => t.name === 'regenerate_home_evaluation');
    assert(tool && tool.input_schema.required.includes('inquiryId') && tool.input_schema.required.includes('instructions'), 'regenerate_home_evaluation tool missing');
    assert(T.HAIPA_TOOLS.filter((t) => t.name === 'regenerate_home_evaluation').length === 1, 'tool registered twice');
    assert(T.HAIPA_TOOL_SUBREQUESTS.regenerate_home_evaluation >= 20, 'subrequest cost missing');
    assert(/Regenerating the Home Evaluation report for inquiry #7/.test(T.haipaStepLabel('regenerate_home_evaluation', { inquiryId: 7 })), 'step label missing');
    assert(src.includes('"/api/admin/valuations/interpret"') && src.includes('handleAdminValuationInterpret(request, env)'), 'interpret route missing');
    assert(/Internal write tools \([^)]*regenerate_home_evaluation\)/.test(src), 'system prompt does not list the tool');
    assert(src.includes('Home Evaluation reports (regenerate_home_evaluation):'), 'system prompt paragraph missing');
    const bad = await T.runHaipaTool({ OIH_DB: null }, { email: 'n@x.ca' }, 'regenerate_home_evaluation', { instructions: 'x' });
    assert(bad.content.error && /inquiryId/.test(bad.content.error), 'missing inquiryId must be reported: ' + JSON.stringify(bad.content));
    // 4. The plan normaliser: off-list values dropped, ids checked, override only with sane figures.
    const cands = [{ id: '101', address: '12 Example St', status: 'selected' }, { id: '102', address: '45 Sample Cres', status: 'rejected' }];
    const plan = T.normalizeValuationPlan({ inputs: { beds: '4', bathsFull: 2, condition: 'good', basement: 'FINISHED', upgrades: ['kitchen', 'Pool'], storeys: 1, propertyType: 'land', yearBuilt: 1975 }, pin: ['102', '999'], exclude: ['101', '102'], addComps: [{ address: '9 New Rd', closePrice: '805000', closeDate: '2026-08-14T00:00:00Z' }, { address: '' }], rangeOverride: { low: 850000, high: 900000, reason: 'her call' }, guidance: 'Legal duplex.', summary: 'Changed beds.' }, { candidates: cands });
    assert.deepEqual(plan.inputs, { beds: 4, bathsFull: 2, storeys: '1', yearBuilt: 1975, condition: 'Good', basement: 'Finished', upgrades: ['Kitchen'] }, JSON.stringify(plan.inputs));
    assert.deepEqual(plan.pin, ['102']); assert.deepEqual(plan.exclude, ['101']);
    assert.deepEqual(plan.addComps, [{ address: '9 New Rd', closePrice: 805000, closeDate: '2026-08-14', beds: null, baths: null }]);
    assert.deepEqual(plan.rangeOverride, { low: 850000, high: 900000, mostLikely: null, reason: 'her call' });
    assert(plan.guidance === 'Legal duplex.' && plan.summary === 'Changed beds.');
    assert(T.normalizeValuationPlan({ rangeOverride: { low: 900000, high: 850000 } }).rangeOverride === null, 'inverted override must be dropped');
    assert(T.valuationPlanIsEmpty(T.normalizeValuationPlan({})) && T.valuationPlanIsEmpty(T.normalizeValuationPlan(null)), 'empty plan');
    const merged = T.applyValuationPlanToInputs({ address: 'a', beds: 3, bathsFull: 1, bathsHalf: 1, baths: 2 }, { beds: 4, bathsFull: 2 });
    assert(merged.beds === 4 && merged.baths === 3 && merged.address === 'a', 'merge must recompute baths');
    assert.deepEqual(T.parseJsonObjectLoose('```json\n{"a":1}\n```'), { a: 1 });
    assert.deepEqual(T.parseJsonObjectLoose('Sure: {"a":{"b":2}} done'), { a: { b: 2 } });
    assert(T.parseJsonObjectLoose('nope') === null);
    const up = T.valuationInstructionsUserPrompt({ instructions: 'Drop 12 Example St', inputs: { beds: 3 }, candidates: cands.map((c) => ({ ...c, closePrice: 800000, daysAgo: 30 })), manualComps: [], options: null });
    assert(up.includes('id 101: 12 Example St') && up.includes('SELECTED by the engine') && up.includes('Drop 12 Example St') && up.includes('Needs Work'), 'interpreter prompt incomplete');
    assert(T.VALUATION_INSTRUCTIONS_SYSTEM_PROMPT.includes('"rangeOverride"'), 'interpreter system prompt');
    // 4b. The HTTP wrappers answer a signed-out call with a real 401 Response (2026-11-02 regression: a plain object -> 500).
    for (const [name, fn] of [['regenerate', T.handleAdminValuationRegenerate], ['interpret', T.handleAdminValuationInterpret], ['versions', T.handleAdminValuationVersions]]) {
      const res = await fn(new Request('https://x/api/admin/valuations/' + name + '?inquiryId=1', { method: name === 'versions' ? 'GET' : 'POST', body: name === 'versions' ? undefined : '{}' }), {});
      assert(res instanceof Response && res.status === 401, name + ' signed out must be a 401 Response, got ' + (res && res.status));
    }
    // 4c. Attachments (2026-11-02): refs sanitised, haipa_files rows become file blocks, the interpreter sends them.
    assert.deepEqual(T.sanitizeHaipaAttachmentRefs([{ id: '3', name: 'sheet.pdf' }, { id: 0 }, { name: 'x' }, 'junk']), [{ id: 3, name: 'sheet.pdf' }]);
    const fakeDb = { prepare: (sql) => ({ bind: () => ({ all: async () => ({ results: [{ id: 3, file_id: 'file_abc', name: 'sheet.pdf', kind: 'pdf' }, { id: 4, file_id: 'file_img', name: 'kitchen.jpg', kind: 'image' }] }), run: async () => ({}) }), run: async () => ({}) }) };
    const fb = await T.haipaLoadAttachmentBlocks({ OIH_DB: fakeDb }, [{ id: 3, name: 'sheet.pdf' }, { id: 4, name: 'kitchen.jpg' }, { id: 9, name: 'gone.pdf' }]);
    assert.deepEqual(fb.names, ['sheet.pdf', 'kitchen.jpg']); assert.deepEqual(fb.missing, ['gone.pdf']);
    assert(fb.blocks[0].type === 'document' && fb.blocks[0].source.file_id === 'file_abc' && fb.blocks[1].type === 'image' && fb.blocks[1].source.file_id === 'file_img', JSON.stringify(fb.blocks));
    const savedFetch = ctx.fetch; let sentBody = null;
    const capFetch = async (url, opts) => { sentBody = JSON.parse(opts.body); return new Response(JSON.stringify({ content: [{ type: 'text', text: '{"inputs":{"yearBuilt":1978},"pin":[],"exclude":[],"addComps":[],"rangeOverride":null,"guidance":"Roof replaced in 2024 per the inspection.","summary":"Year built from the sheet."}' }] }), { headers: { 'content-type': 'application/json' } }); };
    ctx.fetch = capFetch;
    try {
      const it = await T.interpretValuationInstructions({ ANTHROPIC_API_KEY: 'k', OIH_DB: fakeDb }, { instructions: '', inputs: { beds: 3 }, candidates: [], manualComps: [], options: null, attachments: [{ id: 3, name: 'sheet.pdf' }, { id: 4, name: 'kitchen.jpg' }] });
      assert(it.ok && it.plan.inputs.yearBuilt === 1978 && it.plan.guidance.includes('Roof'), JSON.stringify(it));
      assert.deepEqual(it.attachments, ['sheet.pdf', 'kitchen.jpg']);
      const c = sentBody.messages[0].content;
      assert(Array.isArray(c) && c.length === 3 && c[0].type === 'document' && c[1].type === 'image' && c[2].type === 'text' && /ATTACHED FILES \(sheet\.pdf, kitchen\.jpg\)/.test(c[2].text) && /no typed instructions/.test(c[2].text), 'attachment blocks not sent: ' + JSON.stringify(c).slice(0, 300));
      // 4d. The plan is a forced tool call (2026-11-02 fix for 'unparseable reply'): request carries the tool, a tool_use reply is read directly.
      assert(sentBody.tools && sentBody.tools[0].name === 'submit_revision_plan' && sentBody.tool_choice && sentBody.tool_choice.name === 'submit_revision_plan' && sentBody.max_tokens >= 4000, 'interpreter must force the plan tool: ' + JSON.stringify({ tools: sentBody.tools && sentBody.tools.map((x) => x.name), tc: sentBody.tool_choice, mt: sentBody.max_tokens }));
      ctx.fetch = async () => new Response(JSON.stringify({ stop_reason: 'tool_use', content: [{ type: 'text', text: 'Here is the plan with "Legal Suite" quoted.' }, { type: 'tool_use', name: 'submit_revision_plan', input: { inputs: { beds: 4 }, pin: [], exclude: [], addComps: [], rangeOverride: null, guidance: 'Legal "Suite" with a settled upper tenant.', summary: 'Beds to 4.' } }] }), { headers: { 'content-type': 'application/json' } });
      const tu = await T.interpretValuationInstructions({ ANTHROPIC_API_KEY: 'k' }, { instructions: 'legal suite, 4 beds', inputs: {}, candidates: [], manualComps: [], options: null });
      assert(tu.ok && tu.plan.inputs.beds === 4 && tu.plan.guidance.includes('"Suite"'), 'tool_use plan not read: ' + JSON.stringify(tu));
      ctx.fetch = async () => new Response(JSON.stringify({ stop_reason: 'max_tokens', content: [{ type: 'text', text: '{"inputs":{"beds":4},"pin":[],"exclude":[],"addComps":[],"rangeOverride":null,"guidance":"Legal suite, upper tenant settled, lower unit rea' }] }), { headers: { 'content-type': 'application/json' } });
      const cut = await T.interpretValuationInstructions({ ANTHROPIC_API_KEY: 'k' }, { instructions: 'x', inputs: {}, candidates: [], manualComps: [], options: null });
      assert(cut.ok && cut.plan.inputs.beds === 4 && /Legal suite/.test(cut.plan.guidance), 'truncated text reply must be repaired: ' + JSON.stringify(cut));
      ctx.fetch = async () => new Response(JSON.stringify({ stop_reason: 'max_tokens', content: [{ type: 'text', text: 'I could not' }] }), { headers: { 'content-type': 'application/json' } });
      const none = await T.interpretValuationInstructions({ ANTHROPIC_API_KEY: 'k' }, { instructions: 'x', inputs: {}, candidates: [], manualComps: [], options: null });
      assert(none.error && /cut off/.test(none.error), 'cut-off reply without a plan must say so: ' + JSON.stringify(none));
      assert.deepEqual(JSON.parse(T.repairTruncatedJson('{"a":[1,2,{"b":"x')), { a: [1, 2, { b: 'x' }] });
      assert.deepEqual(JSON.parse(T.repairTruncatedJson('{"a":"say \\"hi\\" ok')), { a: 'say "hi" ok' });
      assert(T.VALUATION_PLAN_TOOL.input_schema.required.includes('summary'));
      ctx.fetch = capFetch;
      const noAtt = await T.interpretValuationInstructions({ ANTHROPIC_API_KEY: 'k' }, { instructions: 'x', inputs: {}, candidates: [], manualComps: [], options: null });
      assert(typeof sentBody.messages[0].content === 'string' && noAtt.ok, 'plain text content without attachments');
      assert((await T.interpretValuationInstructions({ ANTHROPIC_API_KEY: 'k' }, { instructions: '', inputs: {} })).error === 'empty');
    } finally { ctx.fetch = savedFetch; }
    assert(T.VALUATION_INSTRUCTIONS_SYSTEM_PROMPT.includes('Attached files'), 'interpreter prompt lacks the attachments rule');
    // 5. The editor carries the Ask HAIPA box and sends the instructions with the regeneration.
    const html = T.renderAdminDashboardPage(chrome, { name: 'Narges' });
    for (const needle of ['val-haipa-apply', 'Apply with HAIPA', 'valHaipaPayload()', 'valCurrentInputs()', '/api/admin/valuations/interpret', 'regenerate_home_evaluation with inquiryId', 'id="val-haipa-attach"', 'id="val-haipa-file" multiple accept=".pdf,.docx', 'id="val-haipa-chips"', 'haipaWireAttachments(function () { return valHaipaCfg; })']) assert(html.includes(needle), 'editor missing: ' + needle);
  });
  await check('video studio: render-time background option', () => {
    assert(T.vsCleanBackground({ type: 'color', value: '#1D4ED8' }, {}).value === '#1d4ed8', 'colour');
    assert(T.vsCleanBackground({ type: 'color', value: 'red' }, {}) === null, 'bad colour rejected');
    assert(T.vsCleanBackground({ type: 'image', value: 'https://ottawaidealhomes.ca/media/x.jpg' }, {}).url.endsWith('x.jpg'), 'image');
    assert(T.vsCleanBackground({ type: 'image', value: 'http://x' }, {}) === null, 'http rejected');
    assert(T.vsCleanBackground({ type: 'listing_photo' }, { facts: { listing: { photo: 'https://cdn/x.jpg' } } }).label === 'listing photo', 'listing photo');
    assert(src.includes('body.remove_background = true'), 'remove_background not sent');
    const a = rendered['admin dashboard']; assert(a.includes('id="vs-render-bg"') && a.includes('vs-render-bg-color') && a.includes("background: background"), 'bg UI not wired');
  });
  await check('KV daily-write quota (2026-11-03): presence off KV, guard rethrows + flags + health check', async () => {
    // In-memory D1 that understands exactly the app_state statements the helpers issue.
    const rows = new Map(); let d1Writes = 0;
    const fakeDb = { prepare: (sql) => ({ bind: (...args) => ({
      first: async () => { const r = rows.get(args[0]); return r ? { value: r.value, expires_at: r.expires_at } : null; },
      run: async () => { if (sql.startsWith('INSERT')) { d1Writes++; rows.set(args[0], { value: args[1], expires_at: args[2] }); } else if (sql.startsWith('DELETE')) rows.delete(args[0]); return {}; },
    }), run: async () => ({}) }) };
    // Presence: no KV binding at all, two polls inside the 20 s window → one D1 write, visitor sees online.
    const envNoKv = { OIH_DB: fakeDb };
    await T.touchLiveChatPresence(envNoKv); await T.touchLiveChatPresence(envNoKv);
    assert.equal(d1Writes, 1, 'presence must be throttled to one write');
    assert.deepEqual(await (await T.handleLiveChatPresence(new Request('https://x/api/livechat/presence'), envNoKv)).json(), { online: true });
    assert(!src.includes('BLOG_KV.put("admin:livechat_presence"'), 'the per-poll KV presence put is back');
    assert(/async function handleAdminLiveChatList[\s\S]{0,400}await touchLiveChatPresence\(env\)/.test(src), 'admin list must call touchLiveChatPresence');
    assert((src.match(/const env = guardKvQuota\(rawEnv\);/g) || []).length === 2, 'guard must wrap both fetch and scheduled');
    // Guard: quota error → friendly message + app_state flag; other errors untouched; reads pass through.
    const quotaErr = new Error('KV put() limit exceeded for the day.');
    const kv = { get: async (k) => 'v:' + k, getWithMetadata: async () => ({ value: null }), list: async () => ({ keys: [] }), put: async () => { throw quotaErr; }, delete: async () => { throw new Error('boom'); } };
    const env = T.guardKvQuota({ BLOG_KV: kv, OIH_DB: fakeDb, SOME_SECRET: 's' });
    assert(env.SOME_SECRET === 's' && env.OIH_DB === fakeDb && env.BLOG_KV !== kv, 'env must keep its bindings with BLOG_KV wrapped');
    assert.equal(await env.BLOG_KV.get('a'), 'v:a', 'get must pass through');
    let msg = ''; try { await env.BLOG_KV.put('k', 'v'); } catch (e) { msg = e.message; assert(e.kvQuota && e.cause === quotaErr, 'cause kept'); }
    assert(/daily write limit reached/.test(msg) && /midnight UTC/.test(msg) && /limit exceeded for the day/.test(msg), 'friendly message: ' + msg);
    const flag = JSON.parse(await T.appStateGet(env, T.KV_QUOTA_FLAG_KEY)); assert(flag.op === 'write' && flag.at > 0, 'flag not recorded');
    let other = ''; try { await env.BLOG_KV.delete('k'); } catch (e) { other = e.message; } assert.equal(other, 'boom', 'non-quota errors must be rethrown unchanged');
    assert(T.guardKvQuota(env) === env, 'guarding twice must be a no-op');
    assert(T.guardKvQuota({ OIH_DB: fakeDb }).BLOG_KV === undefined, 'no KV binding → untouched');
    // Health check reports the flag (no Anthropic key in this env, so that check fails too — ignore it).
    const hc = await T.runHealthChecks({ OIH_DB: fakeDb });
    const kvCheck = hc.find((r) => /KV daily write limit/.test(r.name)); assert(kvCheck && !kvCheck.ok && /1,000 writes\/day/.test(kvCheck.detail), 'health check must flag the quota');
    rows.delete(T.KV_QUOTA_FLAG_KEY);
    assert(!(await T.runHealthChecks({ OIH_DB: fakeDb })).some((r) => /KV daily write limit/.test(r.name)), 'cleared flag must not report');
  });

  await check('Ottawa Guide: hub page, request form, PDF library entry, admin wiring, cross-links', () => {
    const g = rendered['hub ottawa-guide'];
    for (const k of ['The Ultimate Ottawa Guide', 'id="rh-guide"', 'id="rh-guide-form"', '/api/ottawa-guide', 'name="movingFrom"', 'name="reason"', 'name="timeline"', 'id="rh-guide-consent"', 'href="#rh-guide"',
      'Does this sound familiar?', '$678,512', 'Kanata', 'Stittsville', 'The Glebe &amp; Old Ottawa South', 'rh-anim-glebe', 'rh-anim-rsouth', 'rh-anim-stitts', 'How to Move to and Buy a Home in Ottawa', 'calendly.com/ottawaidealhomes/consultation?a1=Ottawa%20Guide', '/privacy-policy'])
      assert(g.includes(k), '/resources/ottawa-guide missing ' + k);
    // banned wording is checked on the guide's own copy (the shared listing-modal disclaimer legitimately says "not guaranteed")
    const copy = JSON.stringify(T.OTTAWA_GUIDE_CONTENT).toLowerCase();
    for (const bad of ['cash back', 'free money', 'guaranteed', 'appraisal']) assert(!copy.includes(bad), 'guide copy contains ' + JSON.stringify(bad));
    for (const bad of ['${', '&amp;amp;']) assert(!g.includes(bad), 'page contains ' + JSON.stringify(bad));
    const c = [...g.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map((m) => m[1]); assert.deepEqual(c, ['https://ottawaidealhomes.ca/resources/ottawa-guide']);
    assert(g.includes('class="active">Ottawa Guide</a>'), 'topic switcher pill');
    assert(T.RESOURCE_TOPICS['ottawa-guide'] && T.RESOURCE_HUB_CONTENT['ottawa-guide'] === T.OTTAWA_GUIDE_CONTENT, 'registry');
    assert(T.sitemapResponse().headers && T.sitemapResponse().status === 200, 'sitemap renders');
    // the mosaic graphics it uses all exist
    for (const m of T.OTTAWA_GUIDE_CONTENT.mosaic) assert(g.includes('<h3>' + m.title.replace(/&/g, '&amp;') + '</h3>'), 'tile ' + m.title);
    // library file + hash-gated seed
    const doc = T.DOC_LIBRARY.find((d) => d.id === T.OTTAWA_GUIDE_DOC_ID);
    assert(doc && doc.bytes === 819896 && doc.pages === 10 && /Ultimate Ottawa Guide/.test(doc.filename), 'DOC_LIBRARY entry');
    assert.equal(T.DOCLIB_SEED_HASHES[T.OTTAWA_GUIDE_DOC_ID], '3c3444ac5d36a071579cca2c0906658ed35c01c68291c6f7b57de73836f54374');
    const pdf = path.join(__dirname, '..', 'OIH', 'Marketing', 'Ottawa-Guide', 'The-Ultimate-Ottawa-Guide.pdf');
    if (fs.existsSync(pdf)) {
      const buf = fs.readFileSync(pdf); assert.equal(buf.length, doc.bytes, 'local PDF size differs from DOC_LIBRARY');
      assert.equal(require('crypto').createHash('sha256').update(buf).digest('hex'), T.DOCLIB_SEED_HASHES[T.OTTAWA_GUIDE_DOC_ID], 'local PDF hash differs from the seed gate');
    }
    // admin
    assert(T.ADMIN_INBOX_CATEGORIES.some((x) => x.id === 'ottawa_guide'), 'admin inbox tab');
    assert(T.INQUIRY_STATUS_FLOWS.ottawa_guide && T.INQUIRY_STATUS_FLOWS.ottawa_guide[0] === 'new', 'status flow');
    assert.equal((src.match(/ottawa_guide: 'Ottawa Guide'/g) || []).length, 2, 'CATEGORY_LABELS in both admin scripts');
    assert(/"ideal_buyer_program", "ottawa_guide", "vow_registration"\]/.test(src), 'HAIPA get_inquiries filter');
    assert(/movingFrom: 'Moving From', relocatingFor: 'Relocating For'/.test(src), 'detail field labels');
    assert(rendered['admin dashboard'].includes('data-category="ottawa_guide"'), 'admin dashboard tab');
    // cross-links from the Newcomers and Community hubs
    assert(rendered['hub newcomers'].includes('href="/resources/ottawa-guide#rh-guide"') && rendered['hub community'].includes('href="/resources/ottawa-guide#rh-guide"'), 'hub bands');
  });

  await check('Market update: default month, page binding, validation, admin tab, HAIPA tool, route auth', async () => {
    const mu = T.marketUpdateDefaultRecord(); assert(mu.isDefault && mu.month === '2026-10' && mu.label === 'October 2026' && mu.stats.avgPrice === 678512, 'default record');
    const g = rendered['hub ottawa-guide'];
    for (const k of ['The Market Right Now (October 2026)', '$678,512', '25.5 days', '97.5%', 'Months of inventory', 'rh-stats-note', 'Benchmark prices', '$699,200', '$539,800', '$377,500', 'Ottawa Real Estate Board (OREB) Market Update, October 2026', 'For buyers:']) assert(g.includes(k), 'page missing ' + k);
    const alt = T.ottawaGuideContentFor(Object.assign({}, mu, { label: 'November 2026', stats: Object.assign({}, mu.stats, { avgPrice: 700000 }) }));
    assert(alt.statsTitle.includes('November 2026') && alt.stats[0].value === '$700,000' && alt.features[2].body.includes('$700,000') && !alt.features[2].body.includes('$678,512'), 'content binding');
    assert(T.OTTAWA_GUIDE_CONTENT.features[2].body.includes('$678,512') && T.OTTAWA_GUIDE_CONTENT.features[2].body.includes('$699,200'), 'default step 3');
    assert(!T.normalizeMarketUpdate({ month: '2026-13', stats: { avgPrice: 1 } }).ok, 'bad month accepted');
    assert(!T.normalizeMarketUpdate({ month: '2026-10', stats: { avgPrice: 1 }, summary: 'Guaranteed returns' }).ok, 'banned word accepted');
    assert(!T.normalizeMarketUpdate({ month: '2026-10', stats: {} }).ok, 'empty stats accepted');
    const n = T.normalizeMarketUpdate({ month: '2026-11', stats: { avgPrice: '$680,000', avgPriceYoY: '-4.1', medianDom: 'x', sales: 1010.6 } });
    assert(n.ok && n.record.stats.avgPrice === 680000 && n.record.stats.avgPriceYoY === -4.1 && n.record.stats.medianDom === null && n.record.stats.sales === 1011 && n.record.label === 'November 2026' && /OREB/.test(n.record.source), 'normalize');
    const html = T.renderResourceHubPage(chrome, 'ottawa-guide', { marketUpdate: Object.assign({}, mu, { label: 'December 2026', isDefault: false }) });
    assert(html.includes('The Market Right Now (December 2026)'), 'extra.marketUpdate not used'); inlineScriptsParse(html, 'hub ottawa-guide (saved month)');
    const partial = T.renderResourceHubPage(chrome, 'ottawa-guide', { marketUpdate: { month: '2026-11', label: 'November 2026', source: 'OREB', headline: '', summary: '', buyerTakeaway: '', sellerTakeaway: '', stats: { medianPrice: 600000 } } });
    const statsSec = partial.slice(partial.indexOf('<section class="rh-stats">'), partial.indexOf('</section>', partial.indexOf('<section class="rh-stats">')));
    assert(statsSec.includes('$600,000') && !statsSec.includes('null') && !statsSec.includes('undefined') && !statsSec.includes('NaN'), 'partial record renders without holes');
    const a = rendered['admin dashboard'];
    assert(a.includes('data-panel="marketUpdate"') && a.includes('data-panel-content="marketUpdate"') && a.includes('loadMarketUpdatePanel') && a.includes('/api/admin/market-update'), 'admin tab');
    assert(T.HAIPA_TOOLS.some((t) => t.name === 'get_market_update'), 'HAIPA tool');
    assert.equal((await T.handleAdminMarketUpdate(new Request('https://ottawaidealhomes.ca/api/admin/market-update'), {})).status, 401, 'route must need a session');
    const db = { prepare: () => ({ bind: () => ({ run: async () => ({}), first: async () => null, all: async () => ({ results: [] }) }), run: async () => ({}), first: async () => null, all: async () => ({ results: [] }) }) };
    const live = await T.loadMarketUpdate({ OIH_DB: db }); assert(live.isDefault && live.stats.avgPrice === 678512, 'no saved record -> built-in month');
  });
  await check('Ottawa Guide: request handler saves the lead first and tells the truth', async () => {
    const h = src.indexOf('async function handleOttawaGuideApi');
    const body = src.slice(h, h + 12000);
    const lead = body.indexOf('recordInquiry(env, {'), docs = body.indexOf('loadDocAttachments(env'), mail = body.indexOf('sendContactEmail(env, {');
    assert(lead > 0 && docs > lead && mail > docs, 'lead must be saved before the guide email');
    const mkReq = (b) => new Request('https://ottawaidealhomes.ca/api/ottawa-guide', { method: 'POST', body: JSON.stringify(b), headers: { 'content-type': 'application/json' } });
    const good = { name: 'Smoke Test', email: 'smoke@example.com', movingFrom: 'abroad', reason: 'military', timeline: '3-6', consentMarketing: true, page: '/resources/ottawa-guide' };
    let r = await T.handleOttawaGuideApi(mkReq(good), {}); let j = await r.json();
    assert.equal(r.status, 503); assert.equal(j.ok, false); assert.equal(j.error, 'not_saved');
    r = await T.handleOttawaGuideApi(mkReq({ name: '', email: 'nope' }), {}); assert.equal(r.status, 400);
    r = await T.handleOttawaGuideApi(mkReq({ name: 'Bot', email: 'bot@example.com', _honey: 'x' }), {}); j = await r.json(); assert(j.ok === true && j.id === null, 'honeypot swallowed silently');
    const mkDb = (opts) => { const calls = []; const stmt = (sql, a) => ({ bind: (...b) => stmt(sql, b), run: async () => { calls.push([sql, a || []]); if (opts.failInsert && sql.startsWith('INSERT INTO inquiries')) throw new Error('boom'); return { meta: { last_row_id: 78 } }; }, first: async () => null, all: async () => ({ results: [] }) }); return { prepare: (sql) => stmt(sql), calls }; };
    r = await T.handleOttawaGuideApi(mkReq(good), { OIH_DB: mkDb({ failInsert: true }) }); j = await r.json();
    assert.equal(r.status, 500); assert.equal(j.ok, false);
    const db = mkDb({}); ctx.fetch = async () => new Response('ok');
    r = await T.handleOttawaGuideApi(mkReq(good), { OIH_DB: db }); j = await r.json();
    assert.equal(j.ok, true); assert.equal(j.id, 78); assert.equal(j.guideEmailed, false);
    const ins = db.calls.find(([q]) => q.startsWith('INSERT INTO inquiries')); assert(ins && ins[1][0] === 'ottawa_guide', 'category');
    assert(ins[1][5].includes('Outside Canada') && ins[1][5].includes('A military posting') && ins[1][5].includes('3 to 6 months'), 'details carry the mapped answers');
    assert(db.calls.some(([q, a]) => q.startsWith('UPDATE subscribers SET consent_method') && a[0] === 'written'), 'CASL consent record');
    assert(db.calls.some(([q, a]) => q.startsWith('INSERT INTO inquiry_activity') && /FAILED/.test(a[3])), 'activity note about the failed guide email');
    assert(db.calls.some(([q, a]) => q.startsWith('UPDATE inquiries SET details_json') && /FAILED/.test(a[0])), 'details updated with the email outcome');
    ctx.fetch = async () => new Response(wpHome);
  });
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (!fail) fs.writeFileSync(OK, new Date().toISOString());
  process.exit(fail ? 1 : 0);
})();
