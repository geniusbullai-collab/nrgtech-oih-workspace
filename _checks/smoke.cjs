// OIH worker.js pre-deploy smoke suite. Lives in the project (not /tmp) so macOS tmp cleanup can't
// delete it. Run: node _checks/smoke.cjs [path/to/worker.js]   -> exits 0 and writes _checks/SMOKE_OK
// Covers: syntax + every page renderer's inline scripts, the admin dashboard, inbox status model,
// VOW auto-archive, admin + site icons, sitemap/robots/canonical, Calendly links, print short links.
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');
const WORKER = process.argv[2] || path.join(__dirname, '..', 'worker.js');
// SMOKE_OK vouches for the real worker.js only; a run against another file (e.g. a patched copy) writes
// SMOKE_OK.other instead, so it can never look like a pass for the file deploy.sh uploads.
const OK = path.join(__dirname, path.resolve(WORKER) === path.resolve(__dirname, '..', 'worker.js') ? 'SMOKE_OK' : 'SMOKE_OK.other');
try { fs.unlinkSync(OK); } catch (e) {}
let pass = 0, fail = 0, finished = false;
// A check that awaits a promise which never settles lets Node drain its event loop and exit 0 mid-run, with no
// summary and no SMOKE_OK. Make that a loud failure instead of a silent exit 0.
process.on('exit', () => { if (!finished) { console.log('\nSMOKE DID NOT FINISH: a check never settled (after ' + pass + ' passed, ' + fail + ' failed)'); process.exitCode = 1; } });
async function check(name, fn) { try { await fn(); pass++; console.log('  PASS  ' + name); } catch (e) { fail++; console.log('  FAIL  ' + name + ' :: ' + (e && e.message)); } }
const EXPOSE = ['simplifyListingFields', 'MY_LISTINGS', 'listingFacts', 'staticFeaturedListings', 'renderListingsPage', 'renderListingDetailPage', 'renderHomePage','renderAboutPage','renderNargesPage','renderSearchPage','renderHomeEvaluationPage','renderMortgageCalculatorPage','renderNetProceedsCalculatorPage','renderPreApprovalEstimatorPage','renderChatPage','renderServicesPage','renderConsultationPage','renderPrivacyPolicyPage','renderFAQPage','renderResourceHubPage','renderResourceDetailPage','renderCommunityDetailPage','renderTestimonialsPage','renderBlogPage','renderContactPage','renderSubscribePage','renderVowAccessPage','renderAdminLoginPage','renderAdminResetPage','renderAdminDashboardPage','getSharedChrome','FALLBACK_CHROME',
  'INQUIRY_STATUS_META','INQUIRY_STATUS_FLOWS','nextAutoInquiryStatus','inquiryStatusNeedsAction','inquiryArrivesArchived','testInquiryReasons',
  'ADMIN_APP_ICONS','adminIconResponse','adminManifestResponse','SITE_ICONS','siteIconResponse','siteManifestResponse','withoutScrapedSiteIcons',
  'sitemapResponse','robotsResponse','SUBSCRIBER_CONSENT_METHODS','handleAdminAddSubscriber','unsubscribeToken','unsubscribeLink','unsubscribeTokenValid','handleUnsubscribe','brandedEmailShell','sendBulkEmailCore','gbpBuildPost','gbpMapReview','gbpCleanComment','gbpUpdateLocation','HAIPA_TOOLS','fetchGoogleReviews','renderTestimonialsPage','RESOURCE_TOPICS','RESOURCE_DETAIL_PAGES','COMMUNITY_DETAIL_PAGES','OIH_CONSULTATION_URL','printShortLinkTarget','PRINT_SHORT_LINKS','VS_STATUS_META','VS_SCRIPT_TOOL','VS_PERSONA_DEFAULT','vsBuildSystemPrompt','vsBuildUserPrompt','vsAreaFacts','vsCleanBrief','vsCanApprove','vsStatusAfterApprovals','renderBuyersPage','renderBuyersTermsPage','handleBuyersGuideApi','IBP_SHORT_LINKS','ibpShortLinkTarget','ibpGuideDocIds','DOC_LIBRARY','DOCLIB_SEED_HASHES','renderBuyerGuidePage','BUYER_GUIDE_CONTENT','BUYER_GUIDE_PDF_PATH','handleOttawaGuideApi','OTTAWA_GUIDE_CONTENT','OTTAWA_GUIDE_DOC_ID','marketUpdateDefaultRecord','ottawaGuideContentFor','normalizeMarketUpdate','handleAdminMarketUpdate','loadMarketUpdate','RESOURCE_HUB_CONTENT','NEWCOMERS_CONTENT','COMMUNITY_HUB_CONTENT','ADMIN_INBOX_CATEGORIES','SITEMAP_STATIC_PATHS','BUYERS_GUIDE_CONTENT','FIRST_TIME_BUYERS_CONTENT','handlePlan360','renderPlan360Gate','PLAN360_HTML','renderNaigesPage','NAIGES_HUB','robotsResponse','VS_VOICE_TEST_CONFIGS','VS_VOICE_TEST_TEXT','VS_TRIGGER_HASH','vsTtsSettings','VS_HEYGEN_DEFAULTS','vsHeygenSettings','runVideoStudioTick','vsCleanBackground','vsPublishDefaults','VS_YT_SCOPES','runVideoStudioPublishTick','listingCardHtml','renderSoldListingPage','agentSoldRowToFacts','extractListingPagePhotos','normaliseMlsNumber','listingMatchesMls','looksLikeImageUrl','fmtCloseMonth','cachedContacts','fubShapePeople','CONTACT_CACHE_FRESH_MS','buildOccasionDigest','runOccasionDigestTick','getOttawaHour','ottawaDayKey',
  'buildEvaluationUserPrompt','normalizeUpgradesList','normalizeValuationPlan','applyValuationPlanToInputs','valuationPlanIsEmpty','parseJsonObjectLoose','HAIPA_TOOLS','HAIPA_TOOL_SUBREQUESTS','haipaStepLabel','runHaipaTool','VALUATION_SYSTEM_PROMPT','VALUATION_INSTRUCTIONS_SYSTEM_PROMPT','valuationInstructionsUserPrompt','handleAdminValuationRegenerate','handleAdminValuationInterpret','handleAdminValuationVersions','sanitizeHaipaAttachmentRefs','haipaLoadAttachmentBlocks','interpretValuationInstructions','repairTruncatedJson','VALUATION_PLAN_TOOL',
  'handleGuideUnlockApi','guideGateValid','guideGateCookieHeader','gatedDownloads','handleAssetDownload','handleBuyerGuidePdf','GUIDE_GATE_JS','GUIDE_GATE_HTML','WP_HOSTED_DOWNLOADS','guardKvQuota','isKvQuotaError','KV_QUOTA_FLAG_KEY','touchLiveChatPresence','handleLiveChatPresence','runHealthChecks','appStateGet','LIVE_CHAT_PRESENCE_KEY',
  'ibpGoogleAdsConversion','ibpGoogleAdsHead',
  'handleVowForgot','handleVowResetWithToken','handleVowLogin','renderVowResetPage','vowResetTokenState','vowSafeRedirect','hashPassword','FROM_NARGES','homeEvalWidgetMarkup'];
// B5 (Documents from NRG Agent) lives in _checks/patch_b5_nrg_docs.py until it ships; these names exist only in a
// patched copy, so they are exposed when present but never required.
const EXPOSE_B5 = ['nrgDocsUpstreamAddress', 'handleAdminNrgAgentDocuments', 'handleAdminNrgAgentDocumentFile', 'fetchNrgAgentDocuments', 'oihContactCmaDocuments', 'nrgDocRow', 'NRG_DOCS_ADMIN_JS', 'ADMIN_DASHBOARD_JS', 'nrgDocsCache'];
// B6 (own report PDFs attached) lives in _checks/patch_b6_cma_attach.py until it ships: exposed when present, never required.
const EXPOSE_B6 = ['attachOwnReportPdfs', 'ownReportFilesInMessage', 'logOwnReportAttachOutcome', 'handleAdminSendInquiryReply', 'handleHaipaDraftSend', 'OUTLOOK_ATTACHMENT_LIMIT_BYTES', 'generateHomeCmaPdf', 'storeCmaAsset64', 'REPORT_ENCODE_INLINE_MAX_BYTES'];
// CRON-CPU:BEGIN smoke-expose
EXPOSE.push('syncMailboxToInquiries', 'loadKnownContactEmails', 'fubKnownEmails', 'MAIL_SYNC_FUB_CACHE_KEY', 'MAIL_SYNC_MAINT_KEY', 'MAIL_SYNC_FUB_CACHE_MS');
// CRON-CPU:END smoke-expose
let src = fs.readFileSync(WORKER, 'utf8');
const wpHome = '<html><head><link rel="canonical" href="https://ottawaidealhomes.ca/" /><link rel="icon" href="https://ottawaidealhomes.ca/wp-content/uploads/2026/08/oih-logo.png?w=30" /><link rel="stylesheet" href="/wp.css"></head><body><footer class="wp-block-template-part"><p>Powered by</p></footer></body></html>';
const ctx = { console, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, fetch: async () => new Response(wpHome), crypto: require('crypto').webcrypto,
  btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: {} } };
ctx.globalThis = ctx; vm.createContext(ctx);
// B5b (Narges's own contact, _checks/patch_b5b_owner_docs.py): exposed when present, never required.
const EXPOSE_B5B = ['nrgDocsForContact', 'nrgDocsIsOwnerEmail', 'OIH_OWNER_EMAILS', 'NRG_AGENT_OWNER_EMAIL'];
const exposeLine = '\nglobalThis.__T = {' + EXPOSE.concat(EXPOSE_B5, EXPOSE_B5B, EXPOSE_B6).map((n) => `${n}: typeof ${n} === "undefined" ? undefined : ${n}`).join(',') + '};\n';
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
    ['vow-access (forgot open)', () => T.renderVowAccessPage(chrome, { forgot: '1', redirect: '/client-portal' })],
    ['vow reset (invalid link)', () => T.renderVowResetPage(chrome, { token: 'bad', state: 'invalid' })],
    ['vow reset (form)', () => T.renderVowResetPage(chrome, { token: 'a'.repeat(64), state: 'ok' })],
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
  // FEATURED-BROKERAGE (2026-12-14): skipped on a worker.js without the patch.
  if (src.includes('FEATURED-BROKERAGE')) await check('featured brokerage listings: office filter in the feed URL, other brokerages dropped, section renders under hers', async () => {
    let url = '';
    const raw = (id, office, photo) => ({ mlsId: id, listingId: 'X' + id, listPrice: 700000, address: { full: id + ' Test St', city: 'Kanata' }, property: { bedrooms: 3, bathsFull: 2, type: 'RES' }, mls: { status: 'Active' }, office: { name: office }, photos: photo ? ['https://cdn.example.com/' + id + '.jpg'] : [] });
    const saved = { fetch: ctx.fetch, caches: ctx.caches };
    const urls = []; let brokersAnswer = null;
    const rows = [raw(1, 'ROYAL LEPAGE TEAM REALTY', false), raw(2, 'ROYAL LEPAGE INTEGRITY REALTY', true), raw(3, 'Royal LePage Team Realty', true)];
    rows[0].office.brokerid = 'RLPTR1';
    ctx.fetch = async (u) => { url = String(u); urls.push(url); return new Response(JSON.stringify(/brokers=/.test(url) && brokersAnswer ? brokersAnswer : rows)); };
    ctx.caches = { default: { match: async () => undefined, put: async () => {} } };
    try {
      const list = await vm.runInContext('fetchBrokerageFeatured', ctx)({ SIMPLYRETS_API_KEY: 'k', SIMPLYRETS_API_SECRET: 's' });
      assert(/[?&]brokers=506800/.test(url) && /type=RES&type=CND/.test(url) && /counties=Ottawa/.test(url), 'feed URL: ' + url);
      assert.deepEqual(list.map((l) => l.mlsId), [3, 1], 'other brokerage kept or photo-first order wrong');
      assert.equal(list.source, 'office-id'); assert.equal(urls.length, 1, 'office id path must be one feed call');
      // brokers= finds nothing (live 2026-12-14): one more call without brokers, kept by office name only.
      brokersAnswer = [raw(9, 'ROYAL LEPAGE INTEGRITY REALTY', true)]; urls.length = 0;
      const fb = await vm.runInContext('fetchBrokerageFeatured', ctx)({ SIMPLYRETS_API_KEY: 'k', SIMPLYRETS_API_SECRET: 's' });
      assert.equal(urls.length, 2, 'fallback calls'); assert(!/brokers=/.test(urls[1]) && /limit=500/.test(urls[1]) && /counties=Ottawa/.test(urls[1]), 'fallback URL: ' + urls[1]);
      assert.deepEqual(fb.map((l) => l.mlsId), [3, 1], 'fallback must keep Team Realty only'); assert.equal(fb.source, 'office-name'); assert.deepEqual(Array.from(fb.officeIds), ['RLPTR1']);
    } finally { ctx.fetch = saved.fetch; ctx.caches = saved.caches; }
    const facts = T.listingFacts(null, { mlsId: 3, id: 'X3', address: '3 Test St', city: 'Kanata', price: 700000, status: 'Active', officeName: 'Royal LePage Team Realty', photo: 'https://cdn.example.com/3.jpg' });
    const empty = T.renderListingsPage(chrome, { active: [], past: [], featured: [{ meta: null, facts }], featuredInfo: { source: 'office-name', officeIds: ['RLPTR1'] } });
    assert(empty.includes('data-source="office-name"') && empty.includes('data-office-ids="RLPTR1"'), 'section does not say which path ran');
    inlineScriptsParse(empty, 'listings featured');
    for (const k of ['Featured Ottawa Listings', 'id="featured"', 'href="#featured"', 'href="/search?mlsId=3"', 'Listed by Royal LePage Team Realty, Brokerage']) assert(empty.includes(k), 'missing ' + k);
    const mine = T.renderListingsPage(chrome, { active: T.staticFeaturedListings(), past: [], featured: [{ meta: null, facts }] });
    assert(mine.indexOf('/listings/251-tofino-private-kanata') < mine.indexOf('Featured Ottawa Listings'), 'her own listing must come first');
    assert(!T.renderListingsPage(chrome, { active: [], past: [] }).includes('Featured Ottawa Listings'), 'no feed rows must mean no section');
    assert(/featured = got\.filter[\s\S]{0,400}!x\.facts\.isLease/.test(src), 'rentals must be dropped from the featured list (for sale only)');
  });
  // SHOW-MORE (2026-12-14): skipped on a worker.js without the patch.
  if (src.includes('SHOW-MORE:BEGIN')) await check('listings show more: every section shows 6 cards, the rest under one Show More (n); 6 or fewer = no Show More; Past listings has no eyebrow', () => {
    const one = (id, extra) => ({ meta: null, facts: T.listingFacts(null, Object.assign({ mlsId: id, id: 'X' + id, address: id + ' Test St', city: 'Kanata', price: 600000, status: 'Active', photo: 'https://cdn.example.com/' + id + '.jpg' }, extra || {})) });
    const many = (from, n, extra) => Array.from({ length: n }, (_, i) => one(from + i, extra));
    const daily = { day: '2026-12-14', newCount: 9, dropCount: 3, fresh: many(100, 9), drops: many(200, 3) };
    const past = many(300, 8, { status: 'Closed' });
    const html = T.renderListingsPage(chrome, { active: many(1, 7), past, featured: many(50, 12), daily });
    inlineScriptsParse(html, 'listings show more');
    const sec = (id) => { const i = html.indexOf('id="' + id + '"'); assert(i > 0, 'section ' + id); const j = html.indexOf('</section>', i); return html.slice(i, j); };
    const count = (h) => (h.match(/class="nl-card[" ]/g) || []).length;
    for (const [id, total] of [['narges-listings', 7], ['featured', 12], ['new-today', 9], ['price-decrease', 3]]) {
      const h = sec(id); const k = h.indexOf('<details class="nl-more">');
      if (total > 6) { assert(k > 0, id + ' needs Show More'); assert.equal(count(h.slice(0, k)), 6, id + ' first view'); assert.equal(count(h.slice(k)), total - 6, id + ' hidden'); assert(h.includes('Show More (' + (total - 6) + ')'), id + ' label'); assert.equal((h.match(/nl-more"/g) || []).length, 1, id + ' one pill'); }
      else assert(k < 0 && count(h) === total, id + ' must not have Show More');
    }
    assert(html.includes('<h2 class="nl-h2">Past listings</h2>') && !/Recently (sold|leased)<\/p><h2 class="nl-h2">Past listings/.test(html), 'past eyebrow still there');
    assert(html.includes('Show More (2)'), 'past listings 8 -> Show More (2)');
  });
  // LISTINGS-NAV (2026-12-14): skipped on a worker.js without the patch.
  if (src.includes('LISTINGS-NAV')) await check('listings nav: no listing of hers = no Narges section and no Narges link; jump links only for sections on the page; Featured has no eyebrow', () => {
    const one = (id) => ({ meta: null, facts: T.listingFacts(null, { mlsId: id, id: 'X' + id, address: id + ' Test St', city: 'Kanata', price: 600000, status: 'Active', photo: 'https://cdn.example.com/' + id + '.jpg' }) });
    const daily = { day: '2026-12-14', newCount: 1, dropCount: 0, fresh: [one(2)], drops: [] };
    const nav = (html) => { const m = /<nav class="nl-jump"[^>]*>([\s\S]*?)<\/nav>/.exec(html); return m ? [...m[1].matchAll(/<a href="#([a-z-]+)">([^<]+)<\/a>/g)].map((x) => x[1] + '=' + x[2]) : []; };
    const none = T.renderListingsPage(chrome, { active: [], past: [], featured: [one(1)], daily });
    inlineScriptsParse(none, 'listings nav (none of hers)');
    assert(!none.includes('Homes listed by Narges') && !none.includes('id="narges-listings"') && !none.includes("doesn't have an active listing"), 'her empty section still shows');
    assert.equal((none.match(/<h1[ >]/g) || []).length, 1, 'one h1'); assert(none.includes('Ottawa Homes for Sale'), 'intro h1');
    assert.deepEqual(nav(none), ['featured=Featured Listings', 'new-today=New Listings', 'price-decrease=Price Decrease'], 'links: ' + nav(none));
    assert(!/From Royal LePage Team Realty<\/p><h2 class="nl-h2">Featured/.test(none) && none.includes('<div class="nl-wrap"><h2 class="nl-h2">Featured Ottawa Listings</h2>'), 'featured eyebrow still there');
    const mine = T.renderListingsPage(chrome, { active: T.staticFeaturedListings(), past: [], featured: [one(1)], daily });
    assert(mine.includes('id="narges-listings"') && mine.includes('Homes listed by Narges'), 'her section missing');
    assert.deepEqual(nav(mine), ["narges-listings=Narges's Listings", 'featured=Featured Listings', 'new-today=New Listings', 'price-decrease=Price Decrease'], 'links with hers: ' + nav(mine));
    const down = T.renderListingsPage(chrome, { active: [], past: [], featured: [], daily: null });
    assert.deepEqual(nav(down), [], 'no sections = no links'); assert(down.includes('Ottawa Homes for Sale'), 'intro must still render');
  });
  // DAILY-MARKET (2026-12-14): skipped on a worker.js without the patch.
  if (src.includes('DAILY-MARKET')) await check('daily market: New Listings = entered today (Ottawa date), Price Decrease = price change updated today below original; rentals out; sections in order with alternating bands', async () => {
    const urls = [];
    const raw = (id, o) => ({ mlsId: id, listingId: 'X' + id, listPrice: o.price, originalListPrice: o.orig, modified: o.mod, address: { full: id + ' Test St', city: 'Kanata' }, property: { bedrooms: 3, bathsFull: 2, type: o.type || 'RES' }, mls: { status: 'Active', statusText: o.st, originalEntryTimestamp: o.ent }, office: { name: 'ROYAL LEPAGE TEAM REALTY' }, photos: ['https://cdn.example.com/' + id + '.jpg'] });
    const rows = [
      raw(1, { st: 'New', ent: '2026-12-14T15:00:00Z', mod: '2026-12-14T16:00:00Z', price: 700000, orig: 700000 }),
      raw(2, { st: 'Price Change', ent: '2026-10-01T15:00:00Z', mod: '2026-12-14T15:30:00Z', price: 500000, orig: 550000 }),
      raw(3, { st: 'Price Change', ent: '2026-10-01T15:00:00Z', mod: '2026-12-14T15:00:00Z', price: 600000, orig: 550000 }),
      raw(6, { st: 'New', ent: '2026-12-14T14:00:00Z', mod: '2026-12-14T14:30:00Z', price: 2500, orig: 2500, type: 'RNT' }),
      raw(5, { st: 'New', ent: '2026-12-14T03:00:00Z', mod: '2026-12-14T06:00:00Z', price: 650000, orig: 650000 }),
      raw(4, { st: 'Price Change', ent: '2026-10-01T15:00:00Z', mod: '2026-12-13T20:00:00Z', price: 400000, orig: 450000 }),
    ];
    const saved = { fetch: ctx.fetch, caches: ctx.caches };
    ctx.fetch = async (u) => { urls.push(String(u)); return new Response(JSON.stringify(rows)); };
    ctx.caches = { default: { match: async () => undefined, put: async () => {} } };
    let d;
    try { d = await vm.runInContext('fetchDailyMarket', ctx)({ SIMPLYRETS_API_KEY: 'k', SIMPLYRETS_API_SECRET: 's' }, new Date('2026-12-14T17:00:00Z')); }
    finally { ctx.fetch = saved.fetch; ctx.caches = saved.caches; }
    assert.equal(urls.length, 1, 'one feed call for a short page');
    assert(/sort=-modified/.test(urls[0]) && /type=RES&type=CND/.test(urls[0]) && /counties=Ottawa/.test(urls[0]) && /status=Active/.test(urls[0]) && !/brokers=/.test(urls[0]), 'feed URL: ' + urls[0]);
    assert.equal(d.day, '2026-12-14');
    assert.deepEqual(d.fresh.map((l) => l.mlsId), [1], 'new today wrong (Dec 13 22:00 Ottawa is not today; rentals out)');
    assert.deepEqual(d.drops.map((l) => l.mlsId), [2], 'price decrease wrong (increase and yesterday out)');
    const tidy = vm.runInContext('tidyOfficeName', ctx);
    assert.equal(tidy('ROYAL LEPAGE TEAM REALTY'), 'Royal LePage Team Realty'); assert.equal(tidy('RE/MAX HALLMARK REALTY GROUP'), 'RE/MAX Hallmark Realty Group'); assert.equal(tidy('EXP REALTY'), 'EXP Realty'); assert.equal(tidy('Mixed Case Inc.'), 'Mixed Case Inc.');
    const f = (l) => ({ meta: null, facts: T.listingFacts(null, { mlsId: l, id: 'X' + l, address: l + ' Test St', city: 'Kanata', price: 500000, originalListPrice: 550000, statusText: 'Price Change', status: 'Active', officeName: 'RE/MAX HALLMARK REALTY GROUP', photo: 'https://cdn.example.com/a.jpg', beds: 3, baths: 2 }) });
    const featured = [{ meta: null, facts: T.listingFacts(null, { mlsId: 9, id: 'X9', address: '9 Test St', city: 'Kanata', price: 700000, status: 'Active', photo: 'https://cdn.example.com/9.jpg' }) }];
    const html = T.renderListingsPage(chrome, { active: [], past: [{ meta: null, facts: T.agentSoldRowToFacts(SOLD_ROW) }], featured, daily: { day: '2026-12-14', newCount: 30, dropCount: 1, fresh: [f(11)], drops: [f(12)] } });
    inlineScriptsParse(html, 'listings daily');
    const at = (k) => html.indexOf(k);
    assert(at('id="featured"') > 0 && at('id="featured"') < at('id="new-today"') && at('id="new-today"') < at('id="price-decrease"') && at('id="price-decrease"') < at('Past listings'), 'section order');
    const bands = [...html.matchAll(/<section class="nl-section( soft)?"(?: id="([a-z-]+)")?/g)].map((m) => (m[2] || '-') + (m[1] ? ':soft' : ':white'));
    assert(bands.includes('featured:soft') && bands.includes('new-today:white') && bands.includes('price-decrease:soft'), 'bands ' + bands.join(' '));
    const drop = html.slice(at('id="price-decrease"'), at('Past listings'));
    for (const k of ['Price Decrease', 'Was $550,000', '$50,000 less</b> (9.1%)', 'Listed by RE/MAX Hallmark Realty Group, Brokerage']) assert(drop.includes(k), 'drop section missing ' + k);
    const fresh = html.slice(at('id="new-today"'), at('id="price-decrease"'));
    assert(fresh.includes('New Listings') && fresh.includes('30 so far') && fresh.includes('Showing 1 of 30 today') && !fresh.includes('Was $'), 'new section');
    const empty = T.renderListingsPage(chrome, { active: [], past: [], featured: [], daily: { day: '2026-12-14', newCount: 0, dropCount: 0, fresh: [], drops: [] } });
    assert(empty.includes('No new Ottawa listings yet today') && empty.includes('No price decreases on Ottawa listings yet today'), 'empty-day notes');
    const down = T.renderListingsPage(chrome, { active: [], past: [], featured: [], daily: null });
    assert(!down.includes('id="new-today"') && !down.includes('id="price-decrease"'), 'feed failure must hide both sections');
  });
  // CARD-NO-ROOMS (2026-12-14): skipped on a worker.js without the patch.
  if (src.includes('CARD-NO-ROOMS')) await check('listing cards: land (0 bed, 0 bath) shows no bed/bath line; a studio keeps "0 bed 1 bath"; a house unchanged', () => {
    const card = (beds, baths) => T.listingCardHtml({ meta: null, facts: T.listingFacts(null, { mlsId: 7, id: 'X7', address: '7 Test St', city: 'Kanata', price: 500000, status: 'Active', beds, baths, subTypeText: 'Vacant Land' }) });
    const land = card(0, 0); assert(!/ bed<\/span>/.test(land) && !/ bath<\/span>/.test(land) && land.includes('Vacant Land'), 'land still shows rooms');
    assert(card(0, 1).includes('<b>0</b> bed') && card(0, 1).includes('<b>1</b> bath'), 'studio lost its rooms');
    assert(card(3, 2).includes('<b>3</b> bed') && card(3, 2).includes('<b>2</b> bath'), 'house lost its rooms');
    assert(!/ bed<\/span>/.test(card(null, null)), 'missing rooms');
  });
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
    // CRON-CPU:BEGIN smoke-pin-occasions
    { const sch = src.slice(src.indexOf('async scheduled(event, rawEnv, ctx)'), src.indexOf('async scheduled(event, rawEnv, ctx)') + 2500); assert(sch.includes('runSavedSearchTick(env)') && sch.includes('runOccasionDigestTick(env)'), 'cron not wired'); }
    // CRON-CPU:END smoke-pin-occasions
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
    for (const k of ['$2,000', 'Welcome Home Gift', 'gift card', 'Conditions apply', 'Royal LePage Team Realty, Brokerage', '$500,000', 'March 31, 2027', 'Commercial property', 'outside the Ottawa area', 'Twelve points', 'Not intended to solicit'])
      assert(t.includes(k), '/buyers/terms missing ' + k);
    // 2026-12-07: placeholders filled by _checks/patch_ibp_terms_fill.py. Accept the old bracketed page (so this
    // suite still passes on a tree without the patch), but once filled, every value must be there and no bracket left.
    if (t.includes('IBP terms filled 2026-12-07')) {
      for (const k of ['Effective November 11, 2026', 'REALTOR&reg;', '1723 Carling Avenue, Ottawa, ON K2A 1C8', '(613) 263-4943', 'Version 3.1'])
        assert(t.includes(k), '/buyers/terms (filled) missing ' + k);
      assert(!/class="ph">\[/.test(t), '/buyers/terms (filled) still shows a bracket placeholder');
      assert(!/approved in writing/i.test(t), '/buyers/terms (filled) must not claim written approval');
    } else {
      for (const k of ['[Effective date]', '[Broker of Record name]']) assert(t.includes(k), '/buyers/terms missing ' + k);
    }
    // the page body (between header and footer) must never use the words the proposal forbids
    for (const [name, html] of [['buyers', b], ['buyers terms', t]]) {
      const body = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
      for (const w of ['cash back', 'cashback', 'free money', 'guaranteed']) assert(!body.toLowerCase().includes(w), name + ' uses the banned word "' + w + '"');
    }
    // 2026-11-10: the benefit is the Welcome Home Gift (gift cards); the old closing-credit wording must be gone everywhere public
    for (const [name, html] of [['buyers', b], ['buyers terms', t], ['buyer guide', rendered['buyer guide']], ['hub buyers-guide', rendered['hub buyers-guide']], ['hub first-time-buyers', rendered['hub first-time-buyers']], ['home', rendered['home']]])
      assert(!html.toLowerCase().includes('closing credit'), name + ' still says "closing credit"');
    assert(b.includes('one $2,000 gift card from one retailer, or two $1,000 gift cards from two'), '/buyers missing the one-or-two-cards rule');
    // 2026-11-11: $500,000 minimum purchase price, BRA signed by March 31, 2027, no leftover broker placeholders for the minimum / exclusions / accountant
    for (const k of ['$500,000', 'March 31, 2027']) { assert(b.includes(k), '/buyers missing ' + k); assert(rendered['buyer guide'].includes(k), '/buyer-guide missing ' + k); }
    for (const bad of ['$[X]', '$[Y]', 'accountant on', 'program minimum', 'Minimum commission']) { assert(!t.includes(bad), '/buyers/terms still has ' + bad); assert(!b.includes(bad), '/buyers still has ' + bad); }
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
    // CRON-CPU:BEGIN smoke-pin-video
    { const sch = src.slice(src.indexOf('async scheduled(event, rawEnv, ctx)'), src.indexOf('async scheduled(event, rawEnv, ctx)') + 2500); assert(sch.includes('runVideoStudioTick(env)') && sch.includes('runVideoStudioPublishTick(env)'), 'cron tick not wired'); }
    // CRON-CPU:END smoke-pin-video
    assert(/^[0-9a-f]{32}$/.test(T.VS_HEYGEN_DEFAULTS.looks.A.id), 'default look id');
    const h = T.vsHeygenSettings({ heygen: { looks: { B: { id: 'x', label: 'B' } } } }); assert(h.looks.A && h.looks.B && h.engine === 'avatar_v', 'settings merge');
    const a = rendered['admin dashboard'];
    assert(a.includes('function vsRenderCard(') && a.includes('+ vsRenderCard(rec, lang)') && a.includes('vsBindRender(content)'), 'render UI not wired');
    assert(src.includes("engine: { type: hg.engine"), 'engine must be sent as an object');
  });

  await check('video studio (step 3): publish routes, flags, disclosure-first, cron, UI', () => {
    for (const r of ['/api/admin/video-studio/publish', '/api/admin/video-studio/publish-status', '/api/admin/youtube/oauth/start', '/api/admin/youtube/oauth/callback']) assert(src.includes('url.pathname === "' + r + '"'), 'route missing: ' + r);
    assert(src.includes('containsSyntheticMedia: true') && src.includes('is_ai_generated: "true"'), 'AI disclosure flags missing');
    // CRON-CPU:BEGIN smoke-pin-publish
    { const sch = src.slice(src.indexOf('async scheduled(event, rawEnv, ctx)'), src.indexOf('async scheduled(event, rawEnv, ctx)') + 2500); assert(sch.includes('runVideoStudioPublishTick(env)'), 'publish tick not wired'); }
    // CRON-CPU:END smoke-pin-publish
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
    assert(/"ideal_buyer_program", "ottawa_guide", "guide_download", "vow_registration"\]/.test(src), 'HAIPA get_inquiries filter');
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
  await check('Ideal Buyer Program: Google Ads conversion hook on /buyers is secret-gated (2026-11-13)', () => {
    // no secret, blank or malformed → null, and the page carries no Google tag at all
    for (const bad of [undefined, '', 'AW-123', 'AW-123456789', 'AW-123456789/', 'AW-123456789/lab el', '123456789/abc', 'AW-123456789/abc/def/ghi', '<script>'])
      assert.equal(T.ibpGoogleAdsConversion({ GOOGLE_ADS_CONVERSION_IBP: bad }), null, 'should reject ' + JSON.stringify(bad));
    assert.equal(T.ibpGoogleAdsConversion({}), null); assert.equal(T.ibpGoogleAdsConversion(undefined), null);
    const plain = rendered['buyers'];
    assert(!plain.includes('googletagmanager.com') && !plain.includes('gtag(') , '/buyers must carry no Google tag without the secret');
    // the firing points exist in the page JS regardless, as guarded no-ops
    assert(plain.includes("window.oihIbpConv('guide')") && plain.includes("window.oihIbpConv('book')") && plain.includes('a[href*="calendly.com"]'), 'firing points');
    // one label → guide only; two labels → guide + book
    assert.deepEqual(T.ibpGoogleAdsConversion({ GOOGLE_ADS_CONVERSION_IBP: ' AW-123456789/AbC-dE_f ' }), { id: 'AW-123456789', guide: 'AbC-dE_f', book: '' });
    const two = T.ibpGoogleAdsConversion({ GOOGLE_ADS_CONVERSION_IBP: 'AW-123456789/guideLbl/bookLbl' });
    assert.deepEqual(two, { id: 'AW-123456789', guide: 'guideLbl', book: 'bookLbl' });
    const tagged = T.renderBuyersPage(chrome, { utm: { source: 'google', medium: 'cpc', campaign: 'ideal-buyer-program' }, gads: two });
    assert(tagged.includes('<script async src="https://www.googletagmanager.com/gtag/js?id=AW-123456789"></script>'), 'gtag.js loader');
    assert(tagged.includes('gtag("config","AW-123456789")') && tagged.includes('"guide":"AW-123456789/guideLbl"') && tagged.includes('"book":"AW-123456789/bookLbl"'), 'send_to map');
    assert(tagged.indexOf('googletagmanager.com') < tagged.indexOf('</head>'), 'tag lives in <head>');
    assert(!/gtag\("event","conversion"[^;]*\);\s*<\/script>/.test(tagged.split('oihIbpConv')[0]), 'no conversion fires on page view');
    assert(tagged.includes('id="ibp-utm-source" value="google"'), 'utm still carried');
    assert(inlineScriptsParse(tagged, '/buyers with Google tag') >= 2, 'inline scripts parse with the tag');
    const one = T.renderBuyersPage(chrome, { gads: T.ibpGoogleAdsConversion({ GOOGLE_ADS_CONVERSION_IBP: 'AW-123456789/guideLbl' }) });
    assert(one.includes('"guide":"AW-123456789/guideLbl"') && !one.includes('"book":'), 'one label → guide only');
    assert.equal(T.ibpGoogleAdsHead(null), ''); assert.equal(T.ibpGoogleAdsHead({ id: 'AW-1', guide: '' }), '');
  });
  // --- Guide download gate (2026-11-13) ---------------------------------------------------------
  const gateDb = (opts) => { const calls = []; const stmt = (sql, a) => ({ bind: (...b) => stmt(sql, b), run: async () => { calls.push([sql, a || []]); if (opts.failInsert && sql.startsWith('INSERT INTO inquiries')) throw new Error('boom'); return { meta: { last_row_id: 77 } }; }, first: async () => null, all: async () => ({ results: [] }) }); return { calls, prepare: (sql) => stmt(sql) }; };
  await check('Guide gate: cookie signed + verified, unlock API saves the lead first, sets the cookie, bots and failures get none', async () => {
    const env = { UNSUBSCRIBE_SECRET: 'smoke-secret' };
    const cookie = await T.guideGateCookieHeader(env);
    assert(/^oih_guide=\d+\.[A-Za-z0-9_-]{43}; Path=\/; HttpOnly; Secure; SameSite=Lax; Max-Age=15552000$/.test(cookie), cookie);
    const val = cookie.split(';')[0];
    const req = (c) => new Request('https://ottawaidealhomes.ca/buyer-guide.pdf', { headers: c ? { cookie: 'other=1; ' + c } : {} });
    assert.equal(await T.guideGateValid(req(val), env), true, 'valid cookie');
    assert.equal(await T.guideGateValid(req(null), env), false, 'no cookie');
    assert.equal(await T.guideGateValid(req(val.slice(0, -1) + (val.endsWith('x') ? 'y' : 'x')), env), false, 'tampered');
    assert.equal(await T.guideGateValid(req(val), { UNSUBSCRIBE_SECRET: 'other' }), false, 'other secret');
    assert.equal(await T.guideGateValid(req('oih_guide=1000.' + val.split('.')[1]), env), false, 'expired');
    const mkReq = (b) => new Request('https://ottawaidealhomes.ca/api/guide-unlock', { method: 'POST', body: JSON.stringify(b), headers: { 'content-type': 'application/json' } });
    const good = { name: 'Smoke Test', email: 'smoke@example.com', consentMarketing: true, guide: 'Moving Checklist', file: 'moving-checklist.pdf', page: '/resources/buyers-guide/moving-checklist', action: 'download' };
    let r = await T.handleGuideUnlockApi(mkReq(good), env); let j = await r.json();
    assert.equal(r.status, 503); assert.equal(j.ok, false); assert.equal(j.error, 'not_saved'); assert(!r.headers.get('set-cookie'), 'no DB -> no cookie');
    r = await T.handleGuideUnlockApi(mkReq({ name: '', email: 'nope' }), env); assert.equal(r.status, 400);
    r = await T.handleGuideUnlockApi(mkReq(Object.assign({}, good, { _honey: 'bot' })), env); j = await r.json();
    assert.equal(j.ok, true); assert.equal(j.id, null); assert(!r.headers.get('set-cookie'), 'bot gets no cookie');
    const bad = gateDb({ failInsert: true });
    r = await T.handleGuideUnlockApi(mkReq(good), { UNSUBSCRIBE_SECRET: 'smoke-secret', OIH_DB: bad }); j = await r.json();
    assert.equal(r.status, 500); assert.equal(j.ok, false); assert(!r.headers.get('set-cookie'), 'failed save -> no cookie');
    const db = gateDb({}); ctx.fetch = async () => new Response('ok');
    r = await T.handleGuideUnlockApi(mkReq(good), { UNSUBSCRIBE_SECRET: 'smoke-secret', OIH_DB: db }); j = await r.json();
    assert.equal(j.ok, true); assert.equal(j.id, 77);
    const sc = r.headers.get('set-cookie'); assert(sc && sc.startsWith('oih_guide='), 'cookie set');
    assert.equal(await T.guideGateValid(req(sc.split(';')[0]), env), true, 'cookie from the API verifies');
    const ins = db.calls.find(([q]) => q.startsWith('INSERT INTO inquiries')); assert(ins && ins[1][0] === 'guide_download', 'category');
    assert(ins[1][5].includes('"file":"moving-checklist.pdf"') && ins[1][5].includes('Downloaded the PDF') && ins[1][5].includes('"guide":"Moving Checklist"'), 'details');
    assert(db.calls.some(([q, a]) => q.startsWith('UPDATE subscribers SET consent_method') && a[0] === 'written'), 'CASL consent record');
    ctx.fetch = async () => new Response(wpHome);
    const h = src.indexOf('async function handleGuideUnlockApi'); const hb = src.slice(h, h + 6000);
    assert(hb.indexOf('recordInquiry(env, {') > 0 && hb.indexOf('recordInquiry(env, {') < hb.indexOf('guideGateCookieHeader(env)'), 'lead saved before the cookie');
  });
  await check('Guide gate: /buyer-guide.pdf + hub checklists redirect without the cookie and serve with it; CMA PDFs + media untouched; WordPress checklists proxied', async () => {
    const pdf = () => new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]).buffer;
    const env = { UNSUBSCRIBE_SECRET: 'smoke-secret', BLOG_KV: { get: async (k) => (k === 'doclib:guide-ottawa-first-time-buyer' || k === 'asset:open-house-prep-checklist.pdf' || k === 'asset:cma-abc.pdf' || k === 'asset:v-greeting.mp4') ? pdf() : null } };
    const cookie = (await T.guideGateCookieHeader(env)).split(';')[0];
    const get = (p, c) => new Request('https://ottawaidealhomes.ca' + p, { headers: c ? { cookie: c } : {} });
    let r = await T.handleBuyerGuidePdf(get('/buyer-guide.pdf'), env);
    assert.equal(r.status, 302); assert.equal(r.headers.get('location'), 'https://ottawaidealhomes.ca/buyer-guide?unlock=buyer-guide.pdf'); assert.equal(r.headers.get('cache-control'), 'no-store');
    r = await T.handleBuyerGuidePdf(get('/buyer-guide.pdf', cookie), env);
    assert.equal(r.status, 200); assert.equal(r.headers.get('content-type'), 'application/pdf'); assert.equal(r.headers.get('cache-control'), 'private, no-store');
    const gated = T.gatedDownloads();
    assert.deepEqual(Object.keys(gated).sort(), ['buyer-checklist.pdf', 'change-of-address-checklist.pdf', 'moving-checklist.pdf', 'open-house-prep-checklist.pdf', 'photography-prep-checklist.pdf', 'pre-listing-checklist.pdf', 'seller-closing-checklist.pdf']);
    assert.equal(gated['moving-checklist.pdf'].page, '/resources/buyers-guide/moving-checklist'); assert.equal(gated['buyer-checklist.pdf'].page, '/resources/buyers-guide');
    for (const k of Object.keys(T.WP_HOSTED_DOWNLOADS)) assert(gated[k], k + ' must be gated');
    r = await T.handleAssetDownload(get('/downloads/open-house-prep-checklist.pdf'), env);
    assert.equal(r.status, 302); assert(r.headers.get('location').endsWith('?unlock=open-house-prep-checklist.pdf'), r.headers.get('location'));
    r = await T.handleAssetDownload(get('/downloads/open-house-prep-checklist.pdf', cookie), env);
    assert.equal(r.status, 200); assert.equal(r.headers.get('cache-control'), 'private, no-store');
    r = await T.handleAssetDownload(get('/downloads/cma-abc.pdf'), env); assert.equal(r.status, 200, 'CMA reports stay public'); assert.equal(r.headers.get('cache-control'), 'public, max-age=86400');
    r = await T.handleAssetDownload(get('/media/v-greeting.mp4'), env); assert.equal(r.status, 200, 'media untouched');
    r = await T.handleAssetDownload(get('/downloads/moving-checklist.pdf'), env); assert.equal(r.status, 302, 'WordPress-hosted checklist is gated');
    r = await T.handleAssetDownload(get('/downloads/moving-checklist.pdf', cookie), env); assert.equal(r.status, 404, 'HTML from the fetch mock is not served as a PDF');
    ctx.fetch = async (u) => String(u).includes('wordpress.com') ? new Response(new Uint8Array(200).map((_, i) => [0x25, 0x50, 0x44, 0x46][i] || 0x20), { status: 200 }) : new Response(wpHome);
    r = await T.handleAssetDownload(get('/downloads/moving-checklist.pdf', cookie), env);
    assert.equal(r.status, 200); assert.equal(r.headers.get('content-type'), 'application/pdf'); assert.equal(r.headers.get('content-length'), '200'); assert.equal(r.headers.get('cache-control'), 'private, no-store');
    ctx.fetch = async () => new Response(wpHome);
    r = await T.handleAssetDownload(get('/downloads/nothing.pdf', cookie), env); assert.equal(r.status, 404);
    assert(!src.includes('fileUrl: "https://info7dc9d1b16a5'), 'no PDF is linked straight from WordPress any more');
    const robots = await T.robotsResponse().text(); assert(robots.includes('Disallow: /downloads/') && robots.includes('Disallow: /buyer-guide.pdf'), 'robots');
  });
  await check('Guide gate: pages carry the form, gated buttons, print lock + unlocked state; admin + HAIPA wiring', () => {
    const g = rendered['buyer guide'];
    assert(g.includes('id="oig-form"') && g.includes("fetch('/api/guide-unlock'") && g.includes('<body data-guide-print-lock="1">'), 'locked /buyer-guide');
    assert(/<a class="ibp-btn primary" href="\/buyer-guide\.pdf"[^>]*data-gate="download"[^>]*data-gate-file="buyer-guide\.pdf"/.test(g), 'download button is gated');
    assert(/id="bg-print" data-gate="print"/.test(g) && !g.includes("if (p) p.addEventListener('click', function () { window.print(); });"), 'print button is gated');
    assert(g.includes('class="bg-print-locked"') && g.includes('body:not([data-guide-unlocked="1"]) main { display:none !important; }'), 'print lock stylesheet');
    const gu = T.renderBuyerGuidePage(chrome, { unlocked: true }); assert(gu.includes('<body data-guide-unlocked="1" data-guide-print-lock="1">'), 'unlocked /buyer-guide'); inlineScriptsParse(gu, 'buyer guide unlocked');
    const hub = rendered['hub buyers-guide'];
    assert(hub.includes('id="oig-form"') && /href="\/downloads\/buyer-checklist\.pdf"[^>]*data-gate="download"[^>]*data-gate-file="buyer-checklist\.pdf"[^>]*data-gate-kind="checklist"/.test(hub) && hub.includes('<body class="rh-body">'), 'hub gate');
    const hubU = T.renderResourceHubPage(chrome, 'buyers-guide', { unlocked: true }); assert(hubU.includes('<body class="rh-body" data-guide-unlocked="1">'), 'hub unlocked'); inlineScriptsParse(hubU, 'hub unlocked');
    assert(!rendered['hub first-time-buyers'].includes('id="oig-form"'), 'no gate on pages without downloads');
    const det = T.renderResourceDetailPage(chrome, 'buyers-guide', 'moving-checklist'); inlineScriptsParse(det, 'moving checklist detail');
    assert(det.includes('id="oig-form"') && (det.match(/<a class="rd-download-btn"[^>]*data-gate="download"/g) || []).length === 2 && det.includes('data-gate-file="change-of-address-checklist.pdf"') && det.includes('.oig-overlay'), 'detail gate');
    const detU = T.renderResourceDetailPage(chrome, 'buyers-guide', 'moving-checklist', { unlocked: true }); assert(detU.includes('<body class="rd-body rh-body" data-guide-unlocked="1">'), 'detail unlocked');
    assert(!T.renderResourceDetailPage(chrome, 'buyers-guide', 'closing-costs').includes('id="oig-form"'), 'detail page without downloads has no gate');
    for (const [f, meta] of Object.entries(T.gatedDownloads())) {
      const segs = meta.page.split('/').filter(Boolean).slice(1);
      const html = segs.length === 2 ? T.renderResourceDetailPage(chrome, segs[0], segs[1]) : T.renderResourceHubPage(chrome, segs[0]);
      assert(html && html.includes('data-gate-file="' + f + '"') && html.includes('id="oig-form"'), f + ': its page must carry the gated button + form');
    }
    assert.equal((src.match(/guideEmailed, via \}, 200, \{ "set-cookie": await guideGateCookieHeader\(env\) \}/g) || []).length, 2, 'both guide-request forms set the cookie');
    assert(T.ADMIN_INBOX_CATEGORIES.some((c) => c.id === 'guide_download'), 'inbox tab');
    assert(T.INQUIRY_STATUS_FLOWS.guide_download && T.INQUIRY_STATUS_FLOWS.guide_download[0] === 'new' && !T.inquiryArrivesArchived('guide_download'), 'status flow');
    assert.equal((src.match(/guide_download: 'Guide Download'/g) || []).length, 2, 'CATEGORY_LABELS in both admin scripts');
    assert(/"ottawa_guide", "guide_download", "vow_registration"\]/.test(src), 'HAIPA get_inquiries filter');
    assert(!T.GUIDE_GATE_JS.includes('\\'), 'no backslashes in the gate script (template-literal rule)'); new Function(T.GUIDE_GATE_JS);
    for (const k of ['id="oig-name"', 'id="oig-email"', 'id="oig-consent"', 'class="oig-honey"', 'id="oig-open"', 'id="oig-print"', '/privacy-policy', 'Royal LePage Team Realty, Brokerage']) assert(T.GUIDE_GATE_HTML.includes(k), k);
    for (const w of ['cash back', 'free money', 'guaranteed']) assert(!(T.GUIDE_GATE_HTML + T.GUIDE_GATE_JS).toLowerCase().includes(w), 'banned word ' + w);
  });


  // --- VOW forgot-password flow (2026-11-24) ---
  // In-memory D1 (app_state + inquiry_activity) and KV, Resend captured; nothing leaves the process.
  const mkVowDb = (opts) => {
    const state = {}; const acts = []; let writes = 0;
    // latency: every D1 call yields for 1-15 ms first, like the network, so parallel requests interleave
    const lat = () => (opts && opts.latency ? new Promise((r) => setTimeout(r, 1 + Math.random() * 14)) : Promise.resolve());
    const db = { state, acts, get writes() { return writes; }, prepare(sql) { let a = []; const st = {
      bind(...b) { a = b; return st; },
      async run() {
        await lat();
        if (/^CREATE TABLE|^ALTER TABLE/.test(sql)) return { meta: { changes: 0 } };
        writes++;
        if (/^INSERT INTO app_state/.test(sql)) { state[a[0]] = { value: a[1], exp: a[2] }; return { meta: { changes: 1 } }; }
        if (/^UPDATE app_state SET value = \?, updated_at = \? WHERE key = \? AND value = \?/.test(sql)) { const r = state[a[2]]; if (r && r.value === a[3]) { r.value = a[0]; return { meta: { changes: 1 } }; } return { meta: { changes: 0 } }; }
        if (/^DELETE FROM app_state WHERE key = \?/.test(sql)) { delete state[a[0]]; return { meta: { changes: 1 } }; }
        if (/^DELETE FROM app_state WHERE key LIKE 'vow:%'/.test(sql)) { for (const k of Object.keys(state)) if (k.startsWith('vow:') && state[k].exp && state[k].exp < a[0]) delete state[k]; return { meta: { changes: 0 } }; }
        if (/^INSERT INTO inquiry_activity/.test(sql)) { acts.push({ email: a[1], type: a[2], detail: a[3], actor: a[4] }); return { meta: { changes: 1 } }; }
        throw new Error('unexpected SQL in VOW flow: ' + sql.slice(0, 60));
      },
      async first() {
        await lat();
        if (/^INSERT INTO app_state .* ON CONFLICT\(key\) DO UPDATE SET value = CASE .* RETURNING value$/.test(sql)) {
          // one atomic step, as in D1: [key, expiresAt, now]
          writes++; const r = state[a[0]];
          if (!r || !r.exp || r.exp < a[2]) state[a[0]] = { value: '1', exp: a[1] }; else r.value = String((parseInt(r.value, 10) || 0) + 1);
          return { value: state[a[0]].value };
        }
        if (/FROM app_state WHERE key = \?/.test(sql)) {
          // readBarrier: hold token reads until N are waiting, to force a real double-submit race
          if (db.readBarrier && String(a[0]).startsWith('vow:reset:')) { const b = db.readBarrier; b.waiting.push(null); if (b.waiting.length >= b.n) { db.readBarrier = null; b.release(); } else await b.gate; }
          const r = state[a[0]]; return r ? { value: r.value, expires_at: r.exp } : null;
        }
        return null;
      },
      async all() { return { results: [] }; },
    }; return st; } };
    return db;
  };
  const mkVowKv = () => { const store = {}; const kv = { store, puts: 0, async get(k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; }, async put(k, v) { kv.puts++; store[k] = v; }, async delete(k) { delete store[k]; } }; return kv; };
  const vowReq = (path, body, ip) => new Request('https://ottawaidealhomes.ca' + path, { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json', 'CF-Connecting-IP': ip || '203.0.113.7' } });
  const mkVowUser = async (email, pw) => { const h = await T.hashPassword(pw); return JSON.stringify({ name: 'Smoke Reset', email, phone: '', passwordHash: h.hash, passwordSalt: h.salt, passwordSetAt: Date.now() - 100 * 86400000, createdAt: Date.now() - 100 * 86400000 }); };

  await check('VOW forgot: /vow-access + both Home Evaluation sign-in forms carry Forgot password + Create one', () => {
    const v = rendered['vow-access'];
    for (const k of ['id="forgot-toggle"', '>Forgot password?</button>', 'id="forgot-box" style="display:none"', 'id="forgot-submit"', 'If an account exists for that email, a reset link is on its way. Check your junk folder too.', 'No account yet? <button type="button" class="link-btn" id="forgot-create">Create one</button>', "fetch('/api/vow/forgot'", 'if (false) setForgotMode(true);'])
      assert(v.includes(k), '/vow-access missing ' + k);
    const f = rendered['vow-access (forgot open)'];
    assert(f.includes('if (true) setForgotMode(true);') && /class="tab-btn active" type="button" data-tab="login"/.test(f) && f.includes('var resetRedirect = "/client-portal";'), 'forgot=1 opens on the Sign In tab, forgot step');
    const page = rendered['home-evaluation'];
    assert(page.includes('href="/vow-access?forgot=1&amp;redirect=/home-evaluation"') && page.includes('id="auth-to-register"') && page.includes("document.getElementById('auth-to-register').addEventListener"), 'Home Evaluation page form');
    const w = T.homeEvalWidgetMarkup();
    assert(w.includes('href="/vow-access?forgot=1&amp;redirect=/home-evaluation"') && w.includes('data-hew="auth-to-register"') && src.includes(`q('[data-hew="auth-to-register"]').addEventListener`), 'Home Evaluation widget form');
    const fbox = v.slice(v.indexOf('id="forgot-box"'), v.indexOf('id="forgot-back"')); for (const w2 of ['appraisal', 'cash back', 'guaranteed']) assert(!fbox.toLowerCase().includes(w2), 'banned word ' + w2);
  });

  await check('VOW forgot: redirect sanitiser closes the </script> + //host holes on /vow-access', () => {
    for (const good of ['/home-evaluation', '/client-portal?x=1', '/search?type=RES,CND', "/listings/o'connor-st", '/home-evaluation?address=12 Main St', '/home-evaluation?address=12%20Main%20St', '/search?q=a@b:c!*();$'])
      assert.equal(T.vowSafeRedirect(good), good, 'refused ' + good);
    for (const bad of ['//evil.example', '/\\evil.example', 'https://evil.example', 'javascript:alert(1)', ' /x', '/x</script><script>alert(1)</script>', '/a"b', '/a>b', '/a\\b', '/a b', '/x?y=\u0007', '/x\n', '/x?a=`', '', null, undefined])
      assert.equal(T.vowSafeRedirect(bad), '/client-portal', 'accepted ' + JSON.stringify(bad));
    assert.equal(T.vowSafeRedirect('//evil', '/home-evaluation'), '/home-evaluation');
    const okq = T.renderVowAccessPage(chrome, { redirect: "/listings/o'connor-st?address=12 Main St" }); inlineScriptsParse(okq, 'vow-access quote redirect');
    assert(okq.includes('href="/listings/o&#39;connor-st?address=12 Main St"'), 'continue link escaped');
    const h = T.renderVowAccessPage(chrome, { redirect: '/x</script><script>alert(1)</script>' });
    assert(!h.includes('alert(1)') && h.includes('window.location.href = "/home-evaluation"'), 'reflected script survived');
    inlineScriptsParse(h, 'vow-access hostile redirect');
  });

  await check('VOW forgot: reset page states (invalid/expired/used/ok), noindex + no-referrer, token only echoed when valid', () => {
    const bad = rendered['vow reset (invalid link)'];
    assert(bad.includes('This reset link is not valid.') && bad.includes('id="reset-form" style="display:none"') && bad.includes('id="reset-token" value=""') && bad.includes('href="/vow-access?forgot=1"'), 'invalid state');
    assert(bad.includes('<meta name="robots" content="noindex, nofollow" />') && bad.includes('<meta name="referrer" content="no-referrer" />'), 'meta');
    const ok = rendered['vow reset (form)'];
    assert(ok.includes('id="reset-state" style="display:none"') && ok.includes('value="' + 'a'.repeat(64) + '"') && ok.includes('REPEAT NEW PASSWORD'), 'form state');
    for (const [st, txt] of [['expired', 'has expired'], ['used', 'already been used'], ['nonsense', 'is not valid']]) { const h = T.renderVowResetPage(chrome, { token: 'a'.repeat(64), state: st }); assert(h.includes(txt) && h.includes('id="reset-token" value=""'), st); inlineScriptsParse(h, 'reset ' + st); }
    assert(!T.renderVowResetPage(chrome, { token: '"><script>x</script>', state: 'ok' }).includes('<script>x'), 'token not escaped');
    assert.equal(ok.indexOf(chrome.header) > 0 && ok.indexOf(chrome.footer) > 0, true, 'site header/footer');
    const cssA = rendered['vow-access'].match(/<style>([\s\S]*?)<\/style>/g).pop(); const cssB = ok.match(/<style>([\s\S]*?)<\/style>/g).pop(); assert.equal(cssA, cssB, 'reset page CSS identical to /vow-access');
  });

  await check('VOW forgot: unknown email -> 200 {ok:true}, no email, no KV write; bad input -> 400', async () => {
    const db = mkVowDb(); const kv = mkVowKv(); const sends = []; const saved = ctx.fetch;
    ctx.fetch = async (u, o) => { if (String(u).includes('api.resend.com')) { sends.push(JSON.parse(o.body)); return new Response('{"id":"x"}'); } return new Response('ok'); };
    try {
      const env = { RESEND_API_KEY: 'r', OIH_DB: db, BLOG_KV: kv };
      const r = await T.handleVowForgot(vowReq('/api/vow/forgot', { email: 'Nobody-Here@nrgtech.ca' }), env);
      assert.equal(r.status, 200); assert.deepEqual(await r.json(), { ok: true });
      assert.equal(sends.length, 0, 'email sent for an unknown address'); assert.equal(kv.puts, 0, 'KV written on the no-account path'); assert.equal(db.acts.length, 0, 'audit row for a non-account');
      assert.equal((await T.handleVowForgot(vowReq('/api/vow/forgot', { email: 'no-at-sign' }), env)).status, 400);
      assert.equal((await T.handleVowForgot(new Request('https://x/api/vow/forgot', { method: 'POST', body: 'not json' }), env)).status, 400);
    } finally { ctx.fetch = saved; }
  });

  await check('VOW forgot: narges@ottawaidealhomes.ca with no account -> {ok:true}, nothing sent', async () => {
    const db = mkVowDb(); const kv = mkVowKv(); const sends = []; const saved = ctx.fetch;
    ctx.fetch = async (u, o) => { if (String(u).includes('api.resend.com')) sends.push(1); return new Response('{}'); };
    try { const r = await T.handleVowForgot(vowReq('/api/vow/forgot', { email: 'narges@ottawaidealhomes.ca' }), { RESEND_API_KEY: 'r', OIH_DB: db, BLOG_KV: kv }); assert.deepEqual(await r.json(), { ok: true }); assert.equal(sends.length, 0); assert.equal(kv.puts, 0); } finally { ctx.fetch = saved; }
  });

  await check('VOW forgot: happy path (@nrgtech.ca): request -> emailed token -> reset -> old password refused, new one signs in; token single-use; older links die', async () => {
    const email = 'smoke-happy@nrgtech.ca';
    const db = mkVowDb(); const kv = mkVowKv(); const sends = []; const saved = ctx.fetch;
    kv.store['vow:user:' + email] = await mkVowUser(email, 'OldPassword1');
    ctx.fetch = async (u, o) => { if (String(u).includes('api.resend.com')) { sends.push(JSON.parse(o.body)); return new Response('{"id":"x"}'); } return new Response('ok'); };
    try {
      const env = { RESEND_API_KEY: 'r', OIH_DB: db, BLOG_KV: kv };
      let r = await T.handleVowLogin(vowReq('/api/vow/login', { email, password: 'OldPassword1' }), env); assert.equal(r.status, 200, 'old password works before the reset');
      const putsBefore = kv.puts;
      r = await T.handleVowForgot(vowReq('/api/vow/forgot', { email: ' Smoke-Happy@NRGTech.ca ', redirect: '/home-evaluation' }), env);
      assert.equal(r.status, 200); assert.deepEqual(await r.json(), { ok: true });
      assert.equal(kv.puts, putsBefore, 'request path wrote KV');
      assert.equal(sends.length, 1); const m = sends[0];
      assert.equal(m.to[0], email); assert.equal(m.from, T.FROM_NARGES); assert.equal(m.subject, 'Reset your Ottawa Ideal Homes password');
      for (const k of ['Choose a New Password', 'expires in 30 minutes', 'Narges Shahsavarani', 'Royal LePage Team Realty, Brokerage']) assert(m.html.includes(k), 'email missing ' + k);
      for (const w of ['appraisal', 'cash back']) assert(!m.html.toLowerCase().includes(w), 'banned word ' + w);
      const tok = (m.html.match(/https:\/\/ottawaidealhomes\.ca\/vow-access\/reset\?token=([0-9a-f]{64})/) || [])[1]; assert(tok, 'no reset link in the email');
      assert(!JSON.stringify(db.state).includes(tok), 'raw token stored'); 
      assert(db.acts.some((a) => a.type === 'vow_password_reset_requested' && a.email === email && /and emailed \(IP 203\.0\.113\.7\)/.test(a.detail)), 'request audit line');
      assert.equal((await T.vowResetTokenState(env, tok)).state, 'ok');
      r = await T.handleVowResetWithToken(vowReq('/api/vow/reset-with-token', { token: tok, newPassword: 'short' }), env); assert.equal(r.status, 400); assert.equal((await r.json()).error, 'weak_password');
      const putsMid = kv.puts;
      r = await T.handleVowResetWithToken(vowReq('/api/vow/reset-with-token', { token: tok, newPassword: 'NewPassword2' }), env); let j = await r.json();
      assert.equal(r.status, 200, JSON.stringify(j)); assert.equal(j.ok, true); assert.equal(j.signedIn, true); assert.equal(j.redirect, '/home-evaluation');
      assert((r.headers.get('set-cookie') || '').startsWith('vow_session='), 'not signed in');
      assert.equal(kv.puts - putsMid, 2, 'completion should cost exactly 2 KV writes (user + session)');
      assert(db.acts.some((a) => a.type === 'vow_password_reset' && a.email === email && a.actor === 'Website'), 'reset audit line');
      const u = JSON.parse(kv.store['vow:user:' + email]); assert(Date.now() - u.passwordSetAt < 5000, 'passwordSetAt not refreshed'); assert.equal(u.name, 'Smoke Reset');
      r = await T.handleVowResetWithToken(vowReq('/api/vow/reset-with-token', { token: tok, newPassword: 'Another333' }), env); assert.equal(r.status, 410); assert.equal((await r.json()).error, 'used');
      assert.equal((await T.vowResetTokenState(env, tok)).state, 'used');
      r = await T.handleVowLogin(vowReq('/api/vow/login', { email, password: 'OldPassword1' }), env); assert.equal(r.status, 401, 'old password still works');
      r = await T.handleVowLogin(vowReq('/api/vow/login', { email, password: 'NewPassword2' }), env); assert.equal(r.status, 200, 'new password refused');
      r = await T.handleVowResetWithToken(vowReq('/api/vow/reset-with-token', { token: 'f'.repeat(64), newPassword: 'NewPassword2' }), env); assert.equal(r.status, 400); assert.equal((await r.json()).error, 'invalid');
      // expired link
      await T.handleVowForgot(vowReq('/api/vow/forgot', { email }), env); const tok2 = sends[1].html.match(/token=([0-9a-f]{64})/)[1];
      const key2 = Object.keys(db.state).find((k) => k.startsWith('vow:reset:') && JSON.parse(db.state[k].value).usedAt === undefined);
      const rec2 = JSON.parse(db.state[key2].value); rec2.exp = Date.now() - 1000; db.state[key2].value = JSON.stringify(rec2);
      assert.equal((await T.vowResetTokenState(env, tok2)).state, 'expired');
      r = await T.handleVowResetWithToken(vowReq('/api/vow/reset-with-token', { token: tok2, newPassword: 'NewPassword3' }), env); assert.equal(r.status, 410); assert.equal((await r.json()).error, 'expired');
      r = await T.handleVowLogin(vowReq('/api/vow/login', { email, password: 'NewPassword2' }), env); assert.equal(r.status, 200, 'expired link changed the password');
      // two links out, the first one used: the second is dead ("used"), on the API and on the page
      delete db.state['vow:forgot:email:' + email]; // this account already used its 3 requests this hour above
      await T.handleVowForgot(vowReq('/api/vow/forgot', { email }, '203.0.113.20'), env); const tokA = sends[sends.length - 1].html.match(/token=([0-9a-f]{64})/)[1];
      await new Promise((res) => setTimeout(res, 3));
      await T.handleVowForgot(vowReq('/api/vow/forgot', { email }, '203.0.113.21'), env); const tokB = sends[sends.length - 1].html.match(/token=([0-9a-f]{64})/)[1];
      assert.notEqual(tokA, tokB);
      r = await T.handleVowResetWithToken(vowReq('/api/vow/reset-with-token', { token: tokA, newPassword: 'NewPassword4' }), env); assert.equal(r.status, 200, 'link A');
      assert.equal((await T.vowResetTokenState(env, tokB)).state, 'used', 'link B survived the reset');
      r = await T.handleVowResetWithToken(vowReq('/api/vow/reset-with-token', { token: tokB, newPassword: 'NewPassword5' }), env); assert.equal(r.status, 410); assert.equal((await r.json()).error, 'used');
      const pageB = await (await ctx.__wk.fetch(new Request('https://ottawaidealhomes.ca/vow-access/reset?token=' + tokB), env, { waitUntil() {} })).text();
      assert(pageB.includes('already been used') && pageB.includes('id="reset-form" style="display:none"'), 'page for link B');
      r = await T.handleVowLogin(vowReq('/api/vow/login', { email, password: 'NewPassword4' }), env); assert.equal(r.status, 200);
      // two taps at once on one fresh link: exactly one wins
      await new Promise((res) => setTimeout(res, 3)); delete db.state['vow:forgot:email:' + email];
      await T.handleVowForgot(vowReq('/api/vow/forgot', { email }, '203.0.113.8'), env); const tok3 = sends[sends.length - 1].html.match(/token=([0-9a-f]{64})/)[1];
      let release; db.readBarrier = { n: 2, waiting: [], gate: new Promise((res) => { release = res; }), release: () => release() };
      await new Promise((res) => setTimeout(res, 3)); // tok3 must postdate the last password change
      const both = await Promise.all([T.handleVowResetWithToken(vowReq('/api/vow/reset-with-token', { token: tok3, newPassword: 'RaceOne111' }), env), T.handleVowResetWithToken(vowReq('/api/vow/reset-with-token', { token: tok3, newPassword: 'RaceTwo222' }), env)]);
      assert.deepEqual(both.map((x) => x.status).sort(), [200, 410], 'concurrent double submit: ' + both.map((x) => x.status).join(','));
    } finally { ctx.fetch = saved; }
  });

  await check('VOW forgot: rate limits (3/email/hour, 10/IP/hour) answer {ok:true} but send nothing; Resend failure is audited, visitor still gets {ok:true}', async () => {
    const db = mkVowDb(); const kv = mkVowKv(); const sends = []; const saved = ctx.fetch; let resendDown = false;
    kv.store['vow:user:smoke-reset@nrgtech.ca'] = await mkVowUser('smoke-reset@nrgtech.ca', 'OldPassword1');
    ctx.fetch = async (u, o) => { if (String(u).includes('api.resend.com')) { if (resendDown) return new Response('down', { status: 500 }); sends.push(JSON.parse(o.body)); return new Response('{"id":"x"}'); } return new Response('ok'); };
    try {
      const env = { RESEND_API_KEY: 'r', OIH_DB: db, BLOG_KV: kv };
      for (let i = 0; i < 5; i++) { const r = await T.handleVowForgot(vowReq('/api/vow/forgot', { email: 'smoke-reset@nrgtech.ca' }, '198.51.100.' + i), env); assert.deepEqual(await r.json(), { ok: true }); }
      assert.equal(sends.length, 3, 'per-email limit');
      for (let i = 0; i < 12; i++) await T.handleVowForgot(vowReq('/api/vow/forgot', { email: 'other' + i + '@nrgtech.ca' }, '192.0.2.9'), env);
      assert.equal(db.state['vow:forgot:ip:192.0.2.9'].value, '11', 'over-limit counter should stop being written at max+1'); assert(db.state['vow:forgot:ip:192.0.2.9'].exp > Date.now(), 'counter has an expiry');
      db.state['vow:forgot:ip:192.0.2.9'].exp = Date.now() - 1; await T.handleVowForgot(vowReq('/api/vow/forgot', { email: 'reset-window@nrgtech.ca' }, '192.0.2.9'), env); assert.equal(db.state['vow:forgot:ip:192.0.2.9'].value, '1', 'expired window restarts at 1');
      db.state['vow:forgot:ip:192.0.2.9'] = { value: '11', exp: Date.now() + 3600000 }; // back over the limit for the next step
      kv.store['vow:user:smoke-reset2@nrgtech.ca'] = await mkVowUser('smoke-reset2@nrgtech.ca', 'OldPassword1');
      const before = sends.length;
      const ipLimited = await T.handleVowForgot(vowReq('/api/vow/forgot', { email: 'smoke-reset2@nrgtech.ca' }, '192.0.2.9'), env); assert.deepEqual(await ipLimited.json(), { ok: true }); assert.equal(sends.length, before, 'per-IP limit');
      resendDown = true;
      const r = await T.handleVowForgot(vowReq('/api/vow/forgot', { email: 'smoke-reset2@nrgtech.ca' }, '192.0.2.50'), env);
      assert.equal(r.status, 200); assert.deepEqual(await r.json(), { ok: true });
      assert(db.acts.some((a) => a.email === 'smoke-reset2@nrgtech.ca' && a.type === 'vow_password_reset_requested' && /NOT sent \(Resend 500: down\)/.test(a.detail)), 'failed send not audited: ' + JSON.stringify(db.acts.slice(-1)));
      // no storage -> truthful 503, same for every address
      assert.equal((await T.handleVowForgot(vowReq('/api/vow/forgot', { email: 'x@nrgtech.ca' }), { BLOG_KV: kv })).status, 503);
    } finally { ctx.fetch = saved; }
  });

  await check('VOW forgot: 10 parallel requests to one account with D1 latency send at most 3 emails (atomic counter)', async () => {
    const db = mkVowDb({ latency: true }); const kv = mkVowKv(); const sends = []; const saved = ctx.fetch;
    kv.store['vow:user:smoke-race@nrgtech.ca'] = await mkVowUser('smoke-race@nrgtech.ca', 'OldPassword1');
    const kvGet = kv.get; kv.get = async (k) => { await new Promise((r) => setTimeout(r, 1 + Math.random() * 14)); return kvGet(k); };
    ctx.fetch = async (u, o) => { if (String(u).includes('api.resend.com')) { sends.push(JSON.parse(o.body)); return new Response('{"id":"x"}'); } return new Response('ok'); };
    try {
      const env = { RESEND_API_KEY: 'r', OIH_DB: db, BLOG_KV: kv };
      const rs = await Promise.all(Array.from({ length: 10 }, (_, i) => T.handleVowForgot(vowReq('/api/vow/forgot', { email: 'smoke-race@nrgtech.ca' }, '203.0.113.' + (100 + i)), env)));
      for (const r of rs) assert.deepEqual(await r.json(), { ok: true });
      assert(sends.length <= 3, 'parallel burst sent ' + sends.length + ' emails'); assert.equal(sends.length, 3);
      const ipRs = await Promise.all(Array.from({ length: 14 }, (_, i) => T.handleVowForgot(vowReq('/api/vow/forgot', { email: 'nobody' + i + '@nrgtech.ca' }, '198.51.100.77'), env)));
      assert.equal(ipRs.length, 14); assert(parseInt(db.state['vow:forgot:ip:198.51.100.77'].value, 10) <= 14);
      const before = sends.length; kv.store['vow:user:smoke-race2@nrgtech.ca'] = kv.store['vow:user:smoke-race@nrgtech.ca'];
      await T.handleVowForgot(vowReq('/api/vow/forgot', { email: 'smoke-race2@nrgtech.ca' }, '198.51.100.77'), env); assert.equal(sends.length, before, 'per-IP limit under parallel load');
    } finally { ctx.fetch = saved; }
  });

  await check('VOW forgot: counter fails closed when D1 cannot count; token written after the reply (waitUntil); tap targets 44 px; token leaves the address bar', async () => {
    const kv = mkVowKv(); kv.store['vow:user:smoke-fc@nrgtech.ca'] = await mkVowUser('smoke-fc@nrgtech.ca', 'OldPassword1'); const sends = []; const saved = ctx.fetch;
    ctx.fetch = async (u, o) => { if (String(u).includes('api.resend.com')) sends.push(1); return new Response('{}'); };
    try {
      const broken = { prepare() { const st = { bind() { return st; }, async run() { throw new Error('D1 down'); }, async first() { throw new Error('D1 down'); }, async all() { throw new Error('D1 down'); } }; return st; } };
      const r = await T.handleVowForgot(vowReq('/api/vow/forgot', { email: 'smoke-fc@nrgtech.ca' }), { RESEND_API_KEY: 'r', OIH_DB: broken, BLOG_KV: kv }); assert.deepEqual(await r.json(), { ok: true }); assert.equal(sends.length, 0, 'sent without a working counter');
      const db = mkVowDb(); const waits = [];
      const r2 = await T.handleVowForgot(vowReq('/api/vow/forgot', { email: 'smoke-fc@nrgtech.ca' }, '203.0.113.60'), { RESEND_API_KEY: 'r', OIH_DB: db, BLOG_KV: kv }, { waitUntil: (p) => waits.push(p) });
      assert.deepEqual(await r2.json(), { ok: true }); assert.equal(waits.length, 1);
      assert(!Object.keys(db.state).some((k) => k.startsWith('vow:reset:')), 'token written before the reply');
      await Promise.all(waits); assert(Object.keys(db.state).some((k) => k.startsWith('vow:reset:')), 'token never written'); assert.equal(sends.length, 1);
    } finally { ctx.fetch = saved; }
    const v = rendered['vow-access']; const css = v.match(/\.link-btn \{[^}]*\}/)[0]; assert(css.includes('min-height:44px') && css.includes('display:inline-flex'), '.link-btn tap target');
    const reset = rendered['vow reset (invalid link)']; assert(/\.reset-state \.back-link a \{[^}]*min-height:44px/.test(reset), 'reset page Back to sign in');
    for (const h of [rendered['home-evaluation'], T.homeEvalWidgetMarkup()]) { assert(/style="display:inline-flex;align-items:center;min-height:44px;vertical-align:middle;color:#1d1d1f;">Forgot password\?</.test(h), 'Forgot link 44 px'); assert(/min-height:44px;[^"]*">Create one<\/button>/.test(h), 'Create one 44 px'); }
    const form = rendered['vow reset (form)'];
    assert.equal((form.match(/history\.replaceState\(null, '', '\/vow-access\/reset'\)/g) || []).length, 2, 'replaceState in <head> and in the page script');
    assert(form.indexOf("history.replaceState(null, '', '/vow-access/reset')") < form.indexOf('</head>'), 'head copy runs before analytics');
  });

  await check('VOW forgot: routes wired; /vow-access/reset?token=bad renders the invalid state through the Worker', async () => {
    for (const k of ['url.pathname === "/api/vow/forgot" && request.method === "POST"', 'return handleVowForgot(request, env, ctx);', 'url.pathname === "/api/vow/reset-with-token" && request.method === "POST"', 'url.pathname === "/vow-access/reset"', 'forgot: url.searchParams.get("forgot")'])
      assert(src.includes(k), 'route missing ' + k);
    const db = mkVowDb(); const env = { OIH_DB: db, BLOG_KV: mkVowKv() };
    const r = await ctx.__wk.fetch(new Request('https://ottawaidealhomes.ca/vow-access/reset?token=bad'), env, { waitUntil() {}, passThroughOnException() {} });
    const h = await r.text();
    assert.equal(r.status, 200); assert(h.includes('This reset link is not valid.') && h.includes('id="reset-form" style="display:none"'), 'route did not render the invalid state');
    assert.equal(r.headers.get('cache-control'), 'no-store'); assert.equal(r.headers.get('referrer-policy'), 'no-referrer');
  });

  await check('VOW forgot: client scripts run against a fake DOM (forgot step, send, Create one, reset form)', async () => {
    const fakeDom = (html) => {
      const els = {}; const tags = html.match(/<[a-z0-9]+[^>]*\sid="[^"]+"[^>]*>/gi) || [];
      for (const t of tags) {
        const id = t.match(/\sid="([^"]+)"/)[1]; const st = (t.match(/\sstyle="([^"]*)"/) || [])[1] || ''; const val = (t.match(/\svalue="([^"]*)"/) || [])[1] || '';
        const handlers = {}; const cls = new Set(((t.match(/\sclass="([^"]*)"/) || [])[1] || '').split(' ').filter(Boolean));
        els[id] = { id, style: { display: /display:none/.test(st) ? 'none' : '' }, value: val, textContent: '', disabled: false, checked: false, attrs: {}, handlers,
          classList: { add: (c) => cls.add(c), remove: (c) => cls.delete(c), toggle: (c, on) => { (on === undefined ? !cls.has(c) : on) ? cls.add(c) : cls.delete(c); }, contains: (c) => cls.has(c) },
          addEventListener(type, f) { (handlers[type] = handlers[type] || []).push(f); }, click() { (handlers.click || []).forEach((f) => f({})); }, focus() { dom.focused = id; },
          getAttribute(k) { return this.attrs[k] === undefined ? null : this.attrs[k]; }, setAttribute(k, v) { this.attrs[k] = String(v); } };
      }
      const tabs = (html.match(/<button class="tab-btn[^"]*" type="button" data-tab="[a-z]+">/g) || []).map((t) => { const e = { handlers: {}, attrs: { 'data-tab': t.match(/data-tab="([a-z]+)"/)[1] }, cls: new Set(), addEventListener(ty, f) { (this.handlers[ty] = this.handlers[ty] || []).push(f); }, click() { (this.handlers.click || []).forEach((f) => f({})); }, getAttribute(k) { return this.attrs[k]; } }; e.classList = { add: (c) => e.cls.add(c), remove: (c) => e.cls.delete(c), toggle: (c, on) => { on ? e.cls.add(c) : e.cls.delete(c); } }; return e; });
      const dom = { els, tabs, focused: null, document: { getElementById: (id) => els[id] || null, querySelectorAll: (sel) => (sel === '.tab-btn' ? tabs : []) } };
      return dom;
    };
    const scriptWith = (html, marker) => { const re = /<script>([\s\S]*?)<\/script>/g; let m; while ((m = re.exec(html))) if (m[1].includes(marker)) return m[1]; throw new Error('script not found: ' + marker); };
    const tick = () => new Promise((r) => setImmediate(r));
    // /vow-access forgot step
    const html = T.renderVowAccessPage(chrome, { redirect: '/client-portal' }); const d = fakeDom(html); const calls = [];
    const fetchOk = (body) => async (u, o) => { calls.push([u, JSON.parse(o.body)]); return { ok: true, json: async () => body }; };
    const win = { location: { href: '' } };
    new Function('document', 'fetch', 'window', 'setTimeout', scriptWith(html, 'forgot-toggle'))(d.document, fetchOk({ ok: true }), win, (f) => f());
    assert.equal(d.els['forgot-box'].style.display, 'none'); d.els['forgot-toggle'].click();
    assert.equal(d.els['login-password-row'].style.display, 'none'); assert.equal(d.els['login-submit'].style.display, 'none'); assert.equal(d.els['forgot-box'].style.display, ''); assert.equal(d.focused, 'login-email');
    d.els['forgot-submit'].click(); assert.equal(calls.length, 0, 'sent with no email'); assert.equal(d.els['forgot-err'].style.display, 'block');
    d.els['login-email'].value = 'smoke-reset@nrgtech.ca'; d.els['forgot-submit'].click(); await tick(); await tick();
    assert.deepEqual(calls[0], ['/api/vow/forgot', { email: 'smoke-reset@nrgtech.ca', redirect: '/client-portal' }]); assert.equal(d.els['forgot-ok'].style.display, 'block'); assert.equal(d.els['forgot-submit'].textContent, 'Send reset link');
    d.els['forgot-create'].click();
    assert.equal(d.els['panel-register'].classList.contains('active'), true, 'Create one did not open the register form'); assert.equal(d.els['reg-email'].value, 'smoke-reset@nrgtech.ca'); assert.equal(d.els['forgot-box'].style.display, 'none'); assert.equal(d.els['login-password-row'].style.display, '');
    d.tabs[1].click(); d.els['forgot-toggle'].click(); d.els['forgot-back'].click(); assert.equal(d.els['login-submit'].style.display, ''); assert.equal(d.els['forgot-box'].style.display, 'none');
    // ?forgot=1 opens straight on the step
    const h2 = T.renderVowAccessPage(chrome, { forgot: '1' }); const d2 = fakeDom(h2);
    new Function('document', 'fetch', 'window', 'setTimeout', scriptWith(h2, 'forgot-toggle'))(d2.document, fetchOk({ ok: true }), win, (f) => f());
    assert.equal(d2.els['forgot-box'].style.display, ''); assert.equal(d2.els['panel-login'].classList.contains('active'), true);
    // reset page
    const rh = T.renderVowResetPage(chrome, { token: 'b'.repeat(64), state: 'ok' }); const rd = fakeDom(rh); const rcalls = []; const win2 = { location: { href: '' } };
    let reply = { status: 200, body: { ok: true, signedIn: true, redirect: '/home-evaluation' } };
    const rfetch = async (u, o) => { rcalls.push([u, JSON.parse(o.body)]); return { ok: reply.status === 200, json: async () => reply.body }; };
    const hist = []; win2.history = { replaceState: (a, b, c) => hist.push(c) };
    new Function('document', 'fetch', 'window', 'setTimeout', 'history', scriptWith(rh, 'reset-with-token'))(rd.document, rfetch, win2, (f) => f(), win2.history);
    assert.deepEqual(hist, ['/vow-access/reset'], 'token not removed from the address bar');
    rd.els['reset-password'].value = 'NewPassword2'; rd.els['reset-password2'].value = 'Different22'; rd.els['reset-submit'].click();
    assert.equal(rcalls.length, 0); assert.equal(rd.els['reset-err'].textContent, 'The two passwords do not match.');
    rd.els['reset-password2'].value = 'NewPassword2'; rd.els['reset-submit'].click(); await tick(); await tick();
    assert.deepEqual(rcalls[0], ['/api/vow/reset-with-token', { token: 'b'.repeat(64), newPassword: 'NewPassword2' }]);
    assert.equal(rd.els['reset-done'].style.display, ''); assert.equal(rd.els['reset-form'].style.display, 'none'); assert.equal(win2.location.href, '/home-evaluation');
    const rd2 = fakeDom(rh); reply = { status: 410, body: { error: 'used' } };
    new Function('document', 'fetch', 'window', 'setTimeout', scriptWith(rh, 'reset-with-token'))(rd2.document, rfetch, { location: { href: '' } }, (f) => f());
    rd2.els['reset-password'].value = 'NewPassword2'; rd2.els['reset-password2'].value = 'NewPassword2'; rd2.els['reset-submit'].click(); await tick(); await tick();
    assert.equal(rd2.els['reset-state'].style.display, ''); assert(rd2.els['reset-state-text'].textContent.includes('already been used'));
    for (const h of [html, h2, rh]) { const sc = scriptWith(h, h === rh ? 'reset-with-token' : 'forgot-toggle'); assert(!sc.includes('`') && !sc.includes('\\'), 'backtick/backslash in an inline script'); }
  });

  // --- B5: Documents from NRG Agent (only when _checks/patch_b5_nrg_docs.py has been applied) ---
  if (typeof T.handleAdminNrgAgentDocuments !== 'function') {
    console.log('  SKIP  B5 Documents from NRG Agent: not applied to this worker.js (see _checks/patch_b5_nrg_docs.py)');
  } else {
    const T0 = Date.UTC(2026, 10, 20);
    const b5Kv = (signedIn) => ({ async get(k) { if (!signedIn) return null; if (k === 'admin:session:tok') return 'narges@ottawaidealhomes.ca'; if (k === 'admin:user:narges@ottawaidealhomes.ca') return JSON.stringify({ name: 'Narges', email: 'narges@ottawaidealhomes.ca' }); return null; }, async put() {}, async delete() {} });
    const b5Db = (opts) => ({ prepare(sql) { let a = []; const st = { bind(...b) { a = b; return st; }, async run() { return { meta: {} }; }, async first() { return null; },
      async all() {
        if (/FROM valuations/.test(sql)) { if (opts && opts.noValuations) throw new Error('no such table: valuations'); return { results: [{ id: 3, inquiry_id: 9, version: 2, address: '251 Tofino Private', report_url: '/downloads/cma-abc.pdf', created_at: T0 + 3000 }, { id: 4, inquiry_id: 9, version: 1, address: '251 Tofino Private', report_url: 'https://evil.example/x.pdf', created_at: T0 + 2500 }] }; }
        if (/FROM inquiries/.test(sql)) return { results: [{ id: 9, category: 'home_evaluation', details_json: JSON.stringify({ address: '251 Tofino Private', reportUrl: '/downloads/cma-abc.pdf' }), created_at: T0 + 2000 }, { id: 10, category: 'home_valuation_compare', details_json: JSON.stringify({ address: '1 Main St', finalReportUrl: 'https://ottawaidealhomes.ca/downloads/cmp-1.pdf' }), created_at: T0 }] };
        return { results: [] };
      } }; return st; } });
    const b5Env = (extra) => Object.assign({ BLOG_KV: b5Kv(true), OIH_DB: b5Db(), NRG_AGENT_LEAD_KEY: 'lead-key' }, extra || {});
    const b5Req = (path, signedIn) => new Request('https://ottawaidealhomes.ca' + path, { headers: signedIn === false ? {} : { cookie: 'admin_session=tok' } });
    const NRG_LIST = { ok: true, documents: [
      { id: 2, title: 'CMA – 251 Tofino Private, Ottawa, ON', kind: 'cma', clientEmail: null, clientName: null, address: '251 Tofino Private', oihInquiryId: null, createdAt: T0 + 5000, contentType: 'application/pdf', bytes: 120000 },
      { id: 7, title: 'Seller letter <b>', kind: 'brochure', clientEmail: 'jane@nrgtech.ca', clientName: 'Jane', address: null, oihInquiryId: null, createdAt: T0 + 1000, contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', bytes: 9000 },
      { id: '../etc', title: 'bad id', kind: 'cma', createdAt: T0 + 9000 } ] };

    await check('B5 Documents: routes return 401 signed out (list JSON, file text); routes wired', async () => {
      const env = b5Env({ BLOG_KV: b5Kv(false) });
      let r = await T.handleAdminNrgAgentDocuments(b5Req('/api/admin/nrg-agent-documents?email=a@nrgtech.ca', false), env); assert.equal(r.status, 401); assert.equal((await r.json()).error, 'unauthorized');
      r = await T.handleAdminNrgAgentDocumentFile(b5Req('/api/admin/nrg-agent-documents/file?id=d1', false), env); assert.equal(r.status, 401);
      r = await T.handleAdminNrgAgentDocuments(b5Req('/api/admin/nrg-agent-documents?email=a@nrgtech.ca'), b5Env({ NRG_AGENT_LEAD_KEY: undefined })); assert.equal(r.status, 200, 'signed-in admin refused');
      for (const k of ['url.pathname === "/api/admin/nrg-agent-documents" && request.method === "GET") return handleAdminNrgAgentDocuments(request, env);', 'url.pathname === "/api/admin/nrg-agent-documents/file" && request.method === "GET") return handleAdminNrgAgentDocumentFile(request, env);']) assert(src.includes(k), 'route ' + k);
      assert(!src.match(/BLOG_KV\.put\([^)]*nrg/i), 'NRG docs must never write KV');
    });

    await check('B5 Documents: merged list = OIH CMAs + NRG Agent docs, newest first, key server-side, unknown kind -> other, bad ids dropped, 60 s cache', async () => {
      const calls = []; const saved = ctx.fetch;
      ctx.fetch = async (u, o) => { calls.push([String(u), o && o.headers]); return new Response(JSON.stringify(NRG_LIST), { headers: { 'content-type': 'application/json' } }); };
      try {
        const env = b5Env();
        const r = await T.handleAdminNrgAgentDocuments(b5Req('/api/admin/nrg-agent-documents?email=Narges@OttawaIdealHomes.ca&address=' + encodeURIComponent('251 Tofino Private')), env);
        const j = await r.json();
        assert.equal(r.status, 200); assert.equal(j.nrgAgent, 'ok');
        assert.deepEqual(j.documents.map((d) => d.source + ':' + d.id), ['nrg-agent:2', 'oih:oih-v3', 'nrg-agent:7', 'oih:oih-i10'], 'merge/order/dedupe: ' + j.documents.map((d) => d.id).join(','));
        assert.equal(j.documents[2].kind, 'other'); assert.equal(j.documents[1].url, '/downloads/cma-abc.pdf'); assert.equal(j.documents[3].url, '/downloads/cmp-1.pdf'); assert.equal(j.documents[3].kind, 'report');
        assert(!JSON.stringify(j).includes('evil.example'), 'foreign report URL surfaced'); assert(!JSON.stringify(j).includes('lead-key'), 'key leaked to the browser');
        assert.equal(calls.length, 1); const u = new URL(calls[0][0]);
        assert.equal(u.origin + u.pathname, 'https://app.nrgtech.ca/api/leads/documents'); assert.equal(u.searchParams.get('email'), 'narges@ottawaidealhomes.ca'); assert.equal(u.searchParams.get('address'), '251 Tofino Private'); assert.equal(u.searchParams.get('limit'), '50');
        assert.equal(calls[0][1].Authorization, 'Bearer lead-key');
        await T.handleAdminNrgAgentDocuments(b5Req('/api/admin/nrg-agent-documents?email=narges@ottawaidealhomes.ca&address=' + encodeURIComponent('251 Tofino Private')), env);
        assert.equal(calls.length, 1, 'second open within 60 s must come from the cache');
        const empty = await (await T.handleAdminNrgAgentDocuments(b5Req('/api/admin/nrg-agent-documents'), env)).json(); assert.deepEqual(empty, { documents: [], nrgAgent: 'skipped' }); assert.equal(calls.length, 1);
      } finally { ctx.fetch = saved; }
    });

    await check('B5 Documents: NRG Agent 404/401/500/throw/timeout/no key -> OIH rows + nrgAgent "unavailable", never an error', async () => {
      const saved = ctx.fetch;
      try {
        const cases = [['404', async () => new Response('Not found', { status: 404 })], ['401', async () => new Response('{"ok":false,"error":"unauthorized"}', { status: 401 })], ['400', async () => new Response('{"ok":false,"error":"email or address required"}', { status: 400 })], ['okfalse', async () => new Response('{"ok":false,"documents":[]}')], ['500', async () => new Response('boom', { status: 500 })], ['throw', async () => { throw new Error('network'); }], ['badjson', async () => new Response('{"nope":1}')], ['timeout', () => new Promise(() => {})]];
        for (const [name, f] of cases) {
          ctx.fetch = f; const t0 = Date.now();
          const r = await T.handleAdminNrgAgentDocuments(b5Req('/api/admin/nrg-agent-documents?email=' + name + '@nrgtech.ca'), b5Env(), { timeoutMs: 40 });
          const j = await r.json();
          assert.equal(r.status, 200, name); assert.equal(j.nrgAgent, 'unavailable', name); assert(j.documents.length >= 2 && j.documents.every((d) => d.source === 'oih'), name + ': OIH rows missing');
          assert(Date.now() - t0 < 2000, name + ' took too long');
        }
        const nk = await (await T.handleAdminNrgAgentDocuments(b5Req('/api/admin/nrg-agent-documents?email=nokey@nrgtech.ca'), b5Env({ NRG_AGENT_LEAD_KEY: undefined }))).json();
        assert.equal(nk.nrgAgent, 'unavailable'); assert.equal(nk.nrgAgentReason, 'not_configured');
        const nv = await (await T.handleAdminNrgAgentDocuments(b5Req('/api/admin/nrg-agent-documents?email=novals@nrgtech.ca'), b5Env({ OIH_DB: b5Db({ noValuations: true }), NRG_AGENT_LEAD_KEY: undefined }))).json();
        assert.deepEqual(nv.documents.map((d) => d.id), ['oih-i9', 'oih-i10'], 'missing valuations table must not hide inquiry reports');
        assert(src.includes('const NRG_DOCS_CACHE_MS = 60 * 1000;') && src.includes('{ timeoutMs = 5000 }'), '60 s cache / 5 s timeout defaults');
        // 429 (60 list calls / 10 min): honour retry-after, so the next 10 minutes of opens do not call NRG Agent
        let n429 = 0; ctx.fetch = async () => { n429++; return new Response('{"ok":false,"error":"rate_limited"}', { status: 429, headers: { 'retry-after': '600' } }); };
        const r429 = await (await T.handleAdminNrgAgentDocuments(b5Req('/api/admin/nrg-agent-documents?email=busy@nrgtech.ca'), b5Env())).json();
        assert.equal(r429.nrgAgent, 'unavailable'); assert.equal(r429.nrgAgentReason, 'http_429'); assert(r429.documents.length >= 2, '429 hid the OIH rows');
        const ent = T.nrgDocsCache.get('busy@nrgtech.ca|'); assert(ent && ent.until - Date.now() > 590000, '429 not cached for retry-after');
        await T.handleAdminNrgAgentDocuments(b5Req('/api/admin/nrg-agent-documents?email=busy@nrgtech.ca'), b5Env()); assert.equal(n429, 1, 'called NRG Agent again during retry-after');
        const okEnt = T.nrgDocsCache.get('404@nrgtech.ca|'); assert(okEnt && okEnt.until - Date.now() <= 60000, 'ordinary failures cache 60 s');
      } finally { ctx.fetch = saved; }
    });

    await check('B5 Documents: "813, Maplecrest Avenue, ..." (comma after the number) is joined before NRG Agent, so its agStreetKey matches; Google-format addresses unchanged', async () => {
      const cases = [
        ['251, Tofino Private, Kanata, Ottawa, Eastern Ontario, Ontario, K2W 0B1, Canada', '251 Tofino Private, Kanata, Ottawa, Eastern Ontario, Ontario, K2W 0B1, Canada', '251 tofino pvt'],
        ['813, Maplecrest Avenue, Glabar Park, Bay, Ottawa, Eastern Ontario, Ontario, K2C 0W7, Canada', '813 Maplecrest Avenue, Glabar Park, Bay, Ottawa, Eastern Ontario, Ontario, K2C 0W7, Canada', '813 maplecrest ave'],
        ['  12B,   Main Street, Ottawa', '12B Main Street, Ottawa', '12b main st'],
        ['251 Tofino Private', '251 Tofino Private', '251 tofino pvt'],
        ['251 Tofino Private, Kanata, Ottawa, ON K2W 0B1, Canada', '251 Tofino Private, Kanata, Ottawa, ON K2W 0B1, Canada', '251 tofino pvt'],
        ['251 Tofino Pvt, Ottawa', '251 Tofino Pvt, Ottawa', '251 tofino pvt'],
        ['Unit 5, 251 Tofino Private', 'Unit 5, 251 Tofino Private', '251 tofino pvt'],
        ['251 TOFINO PRIVATE', '251 TOFINO PRIVATE', '251 tofino pvt'],
        ['16-164 Barrow Crescent, Ottawa', '16-164 Barrow Crescent, Ottawa', '164 barrow cres'],
      ];
      // NRG Agent's real address key, read (never written) from nrg-ai/src/b0_agent_app.js
      let agStreetKey = null;
      try {
        const agSrc = fs.readFileSync(path.join(__dirname, '..', 'nrg-ai', 'src', 'b0_agent_app.js'), 'utf8');
        const a = agSrc.indexOf('const AG_STREET_SUFFIX = '); const z = agSrc.indexOf('\nfunction agSameStreet(', a);
        if (a !== -1 && z !== -1) { const box = {}; vm.createContext(box); new vm.Script(agSrc.slice(a, z) + '\nglobalThis.__k = agStreetKey;').runInContext(box); agStreetKey = box.__k; }
      } catch (e) { agStreetKey = null; }
      const saved = ctx.fetch; const sent = [];
      ctx.fetch = async (u) => { sent.push(new URL(String(u)).searchParams.get('address')); return new Response(JSON.stringify({ ok: true, documents: [] })); };
      try {
        for (const [input, upstream, key] of cases) {
          assert.equal(T.nrgDocsUpstreamAddress(input), upstream, 'normalised: ' + input);
          const r = await T.handleAdminNrgAgentDocuments(b5Req('/api/admin/nrg-agent-documents?address=' + encodeURIComponent(input)), b5Env());
          assert.equal(r.status, 200);
          assert.equal(sent[sent.length - 1], upstream, 'upstream URL got: ' + sent[sent.length - 1]);
          if (agStreetKey) assert.equal(agStreetKey(upstream).key, key, 'agStreetKey(' + upstream + ')');
        }
        if (agStreetKey) { assert.equal(agStreetKey(cases[1][0]).key, null, 'QA premise: the raw comma form does not key'); assert.equal(agStreetKey('251 Tofino Private, Ottawa, ON').key, '251 tofino pvt'); }
        else console.log('        (nrg-ai/src/b0_agent_app.js agStreetKey not found: key comparison skipped, URL checks ran)');
      } finally { ctx.fetch = saved; }
    });

    await check('B5 Documents: file proxy streams the body, passes type + disposition, forces attachment on download=1, sandboxes non-PDF, 404 passthrough', async () => {
      const saved = ctx.fetch; const calls = []; let upstream;
      ctx.fetch = async (u, o) => { calls.push([String(u), o && o.headers]); return upstream(); };
      try {
        const pdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31]);
        upstream = () => new Response(pdf, { headers: { 'content-type': 'application/pdf', 'content-disposition': 'attachment; filename="251-tofino-cma.pdf"' } });
        let r = await T.handleAdminNrgAgentDocumentFile(b5Req('/api/admin/nrg-agent-documents/file?id=2&download=1'), b5Env());
        assert.equal(r.status, 200); assert.equal(r.headers.get('content-disposition'), 'attachment; filename="251-tofino-cma.pdf"'); assert.equal(r.headers.get('content-type'), 'application/pdf');
        assert.deepEqual(new Uint8Array(await r.arrayBuffer()), pdf); assert.equal(r.headers.get('content-security-policy'), null, 'PDFs must not be sandboxed (Chrome refuses to render them)');
        assert.equal(calls[0][0], 'https://app.nrgtech.ca/api/leads/documents/2/file?download=1'); assert.equal(calls[0][1].Authorization, 'Bearer lead-key');
        upstream = () => new Response(pdf, { headers: { 'content-type': 'application/pdf', 'content-disposition': 'inline; filename="x.pdf"' } });
        r = await T.handleAdminNrgAgentDocumentFile(b5Req('/api/admin/nrg-agent-documents/file?id=d1&download=1'), b5Env()); assert.equal(r.headers.get('content-disposition'), 'attachment; filename="x.pdf"');
        r = await T.handleAdminNrgAgentDocumentFile(b5Req('/api/admin/nrg-agent-documents/file?id=d1'), b5Env()); assert.equal(r.headers.get('content-disposition'), 'inline; filename="x.pdf"'); assert.equal(calls[calls.length - 1][0], 'https://app.nrgtech.ca/api/leads/documents/d1/file');
        upstream = () => new Response('<script>alert(1)</script>', { headers: { 'content-type': 'text/html; charset=utf-8' } });
        r = await T.handleAdminNrgAgentDocumentFile(b5Req('/api/admin/nrg-agent-documents/file?id=d9'), b5Env()); assert.equal(r.headers.get('content-security-policy'), "sandbox; default-src 'none'; img-src https: data:; style-src 'unsafe-inline'"); assert.equal(r.headers.get('content-disposition'), 'inline');
        upstream = () => new Response('{"ok":false,"error":"rate_limited"}', { status: 429, headers: { 'retry-after': '600' } });
        r = await T.handleAdminNrgAgentDocumentFile(b5Req('/api/admin/nrg-agent-documents/file?id=2'), b5Env()); assert.equal(r.status, 429); assert.equal(r.headers.get('retry-after'), '600');
        upstream = () => new Response('Not found', { status: 404 });
        r = await T.handleAdminNrgAgentDocumentFile(b5Req('/api/admin/nrg-agent-documents/file?id=other-tenant'), b5Env()); assert.equal(r.status, 404);
        const before = calls.length;
        r = await T.handleAdminNrgAgentDocumentFile(b5Req('/api/admin/nrg-agent-documents/file?id=' + encodeURIComponent('../../x')), b5Env()); assert.equal(r.status, 404); assert.equal(calls.length, before, 'bad id must not reach NRG Agent');
        ctx.fetch = async () => { throw new Error('down'); };
        r = await T.handleAdminNrgAgentDocumentFile(b5Req('/api/admin/nrg-agent-documents/file?id=d1'), b5Env()); assert.equal(r.status, 502);
      } finally { ctx.fetch = saved; }
    });

    await check('B5 Documents: admin page carries the card above Activity / above History, injected script parses', () => {
      const a = rendered['admin dashboard']; assert(a, 'admin dashboard not rendered');
      inlineScriptsParse(a, 'admin dashboard (B5)');
      assert(a.includes('function contactDocumentsHtml(data)') && a.includes('function loadContactDocuments(el, email, address)'), 'card functions not injected');
      const fi = a.indexOf('function openInquiryDetail(it)'); const body = a.slice(fi, fi + 20000);
      assert(body.indexOf('id="inquiry-detail-documents"') > 0 && body.indexOf('id="inquiry-detail-documents"') < body.indexOf('>Activity</h4>'), 'Documents not just above Activity');
      assert(body.includes("loadContactDocuments(document.getElementById('inquiry-detail-documents'), it.email || '', (details && details.address) || '');"), 'inquiry address not passed');
      assert(a.indexOf('id="sub-detail-documents"') > 0 && a.indexOf('id="sub-detail-documents"') < a.indexOf('id="sub-detail-history"'), 'Documents not above History');
      assert(a.includes("loadContactDocuments(document.getElementById('sub-detail-documents'), record.email || '', '');"), 'subscriber loader');
      assert(!T.NRG_DOCS_ADMIN_JS.includes('\\') && !T.NRG_DOCS_ADMIN_JS.includes('`') && !T.NRG_DOCS_ADMIN_JS.includes('$' + '{'), 'template-literal rule');
      assert(src.indexOf('const NRG_DOCS_ADMIN_JS') < src.indexOf('const ADMIN_DASHBOARD_JS'), 'NRG_DOCS_ADMIN_JS must be defined above ADMIN_DASHBOARD_JS');
    });

    await check('B5 Documents: card renderer + loader run with mock data (both sources, escaping, unavailable line, stale-response guard)', async () => {
      let pending = [];
      const fakeFetch = (url) => new Promise((res) => pending.push({ url, res }));
      const api = new Function('fetch', T.NRG_DOCS_ADMIN_JS + '; return { contactDocumentsHtml: contactDocumentsHtml, loadContactDocuments: loadContactDocuments };')(fakeFetch);
      const data = { nrgAgent: 'ok', documents: [{ source: 'nrg-agent', id: 'd1', title: '251 Tofino <b>CMA</b>', kind: 'cma', createdAt: T0 + 5000 }, { source: 'oih', id: 'oih-v3', title: 'Home Evaluation CMA', kind: 'cma', createdAt: T0, url: '/downloads/cma-abc.pdf' }, { source: 'nrg-agent', id: 'd2', title: 'Letter', kind: 'mystery', createdAt: null }] };
      const h = api.contactDocumentsHtml(data);
      assert(h.includes('251 Tofino &lt;b&gt;CMA&lt;/b&gt;') && !h.includes('<b>CMA'), 'title not escaped');
      assert(h.includes('href="/api/admin/nrg-agent-documents/file?id=d1" target="_blank"') && h.includes('href="/api/admin/nrg-agent-documents/file?id=d1&amp;download=1">Download'), 'NRG Agent open/download');
      assert(h.includes('href="/downloads/cma-abc.pdf" download>Download') && h.includes('>Website</span>') && h.includes('>NRG Agent</span>'), 'OIH row / badges');
      assert(h.includes('>Document</p>') || h.includes('Document'), 'unknown kind label'); assert(h.includes('Nov') && h.includes('2026'), 'date');
      assert(!h.includes('not connected yet'), 'unavailable line shown while connected');
      const u = api.contactDocumentsHtml({ nrgAgent: 'unavailable', documents: [data.documents[1]] }); assert(u.includes('NRG Agent documents not connected yet.') && u.includes('Home Evaluation CMA'), 'unavailable state');
      const why = (reason) => api.contactDocumentsHtml({ nrgAgent: 'unavailable', nrgAgentReason: reason, documents: [] });
      assert(why('http_429').includes('NRG Agent is busy — try again in a few minutes.'), '429 text');
      for (const r of ['timeout', 'http_500', 'http_503', 'network']) assert(why(r).includes('NRG Agent did not answer just now.'), r + ' text');
      for (const r of ['http_401', 'http_404', 'not_configured', 'bad_response', null]) assert(why(r).includes('NRG Agent documents not connected yet.'), r + ' text');
      assert(api.contactDocumentsHtml({ documents: [], nrgAgent: 'ok' }).includes('No documents for this contact yet.'));
      assert(api.contactDocumentsHtml({ error: 'unauthorized' }).includes('Could not load documents.'));
      const el = { innerHTML: '', attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k]; } };
      api.loadContactDocuments(el, '', ''); assert(el.innerHTML.includes('No email or address on file.')); assert.equal(pending.length, 0);
      const pA = api.loadContactDocuments(el, 'a@nrgtech.ca', '251 Tofino Private'); assert(el.innerHTML.includes('Loading'));
      assert.equal(pending[0].url, '/api/admin/nrg-agent-documents?email=a%40nrgtech.ca&address=251%20Tofino%20Private');
      const pB = api.loadContactDocuments(el, 'narges@ottawaidealhomes.ca', '');
      pending[1].res({ json: async () => ({ nrgAgent: 'ok', documents: [data.documents[0]] }) }); await pB;
      pending[0].res({ json: async () => ({ nrgAgent: 'unavailable', documents: [] }) }); await pA;
      assert(el.innerHTML.includes('251 Tofino') && !el.innerHTML.includes('not connected'), 'a stale response overwrote the newer contact');
      api.loadContactDocuments(el, 'x@nrgtech.ca', ''); pending[2].res({ json: async () => { throw new Error('bad'); } }); await new Promise((r) => setImmediate(r)); await new Promise((r) => setImmediate(r));
      assert(el.innerHTML.includes('Could not load documents.'));
    });
  }

  // --- Blog pages (only when _checks/patch_blog_pages.py has been applied; checks live in smoke_blog.cjs) ---
  await require('./smoke_blog.cjs')({ check, ctx, vm, assert, inlineScriptsParse });
  // --- Visibility A+B (only when _checks/patch_vis_ab.py has been applied; checks live in smoke_vis.cjs) ---
  await require('./smoke_vis.cjs')({ check, ctx, vm, assert, src, realFile: path.resolve(WORKER) === path.resolve(__dirname, '..', 'worker.js') });
  // --- Claims hygiene (only when _checks/patch_claims_hygiene.py has been applied; checks live in smoke_hygiene.cjs) ---
  await require('./smoke_hygiene.cjs')({ check, ctx, vm, assert, src, inlineScriptsParse, realFile: path.resolve(WORKER) === path.resolve(__dirname, '..', 'worker.js') });
  // --- Robots training opt-out (only when _checks/patch_robots_training.py has been applied; checks live in smoke_robots.cjs) ---
  await require('./smoke_robots.cjs')({ check, ctx, assert });
  // --- workers.dev redirect (only when _checks/patch_workers_dev_redirect.py has been applied; checks live in smoke_workers_dev.cjs) ---
  await require('./smoke_workers_dev.cjs')({ check, ctx, assert, src });
  // --- Visibility add-on (only when _checks/patch_vis_addon.py has been applied; checks live in smoke_vis_addon.cjs) ---
  await require('./smoke_vis_addon.cjs')({ check, ctx, vm, assert, src, inlineScriptsParse });
  // --- Visibility add-on 2 (only when _checks/patch_vis_addon2.py has been applied; checks live in smoke_vis_addon2.cjs) ---
  await require('./smoke_vis_addon2.cjs')({ check, ctx, vm, assert, src, inlineScriptsParse });
  // --- B5b owner documents (only when _checks/patch_b5b_owner_docs.py has been applied; checks live in smoke_b5b.cjs) ---
  await require('./smoke_b5b.cjs')({ check, ctx, assert, src });
  // --- VOW listing gate (only when _checks/patch_vow_listing_api_gate.py has been applied; checks live in smoke_vow_gate.cjs) ---
  await require('./smoke_vow_gate.cjs')({ check, vm, assert, src, inlineScriptsParse });
  // --- OIH admin redesign phase A, CMA comparable links (only when _checks/patch_admin_redesign_a_cma_links.py has been applied; checks live in smoke_cma_links.cjs) ---
  await require('./smoke_cma_links.cjs')({ check, vm, assert, src, inlineScriptsParse });
  // --- VOW contract-date add-on (only when _checks/patch_vow_contract_date.py has been applied; checks live in smoke_vow_contract_date.cjs) ---
  await require('./smoke_vow_contract_date.cjs')({ check, vm, assert, src });
  // --- VOW hygiene (only when _checks/patch_vow_hygiene.py has been applied; checks live in smoke_vow_hygiene.cjs) ---
  await require('./smoke_vow_hygiene.cjs')({ check, vm, assert, src, inlineScriptsParse });
  // --- VOW Q1 "any email counts" (only when _checks/patch_vow_q1_inbound.py has been applied; checks live in smoke_vow_q1_inbound.cjs) ---
  if (fs.existsSync(path.join(__dirname, 'smoke_vow_q1_inbound.cjs'))) await require('./smoke_vow_q1_inbound.cjs')({ check, vm, assert, src, inlineScriptsParse });
  else console.log('  SKIP  VOW Q1 any-email-counts: smoke_vow_q1_inbound.cjs not present');
  // --- VOW Q1 option (a), known before the account (only when _checks/patch_vow_q1_known_before.py has been applied) ---
  if (fs.existsSync(path.join(__dirname, 'smoke_vow_q1_known_before.cjs'))) await require('./smoke_vow_q1_known_before.cjs')({ check, vm, assert, src });
  // --- OIH clean-up 2026-11-28 (only when _checks/patch_oih_cleanup_2026_11_28.py has been applied; checks live in smoke_cleanup_1128.cjs) ---
  await require('./smoke_cleanup_1128.cjs')({ check, ctx, vm, assert, src, inlineScriptsParse });
  // --- OIH /fa Persian page + Persian FAQ (only when _checks/patch_oih_fa_page.py has been applied; checks live in smoke_fa.cjs) ---
  await require('./smoke_fa.cjs')({ check, ctx, vm, assert, src, inlineScriptsParse });
  // --- OIH admin redesign phase K, NRG Agent tab (only when _checks/patch_admin_redesign_k_nrg_tab.py has been applied; checks live in smoke_phase_k.cjs) ---
  await require('./smoke_phase_k.cjs')({ check, vm, assert, src, inlineScriptsParse });
  // --- OIH admin redesign phase B, Today page (only when _checks/patch_admin_redesign_b_today.py has been applied; checks live in smoke_admin_today.cjs) ---
  if (fs.existsSync(path.join(__dirname, 'smoke_admin_today.cjs'))) await require('./smoke_admin_today.cjs')({ check, vm, assert, src, inlineScriptsParse });
  else console.log('  SKIP  Today page (phase B): smoke_admin_today.cjs not present');
  // --- OIH admin contact tags (only when _checks/patch_admin_contact_tags.py has been applied) ---
  if (fs.existsSync(path.join(__dirname, 'smoke_admin_contact_tags.cjs'))) await require('./smoke_admin_contact_tags.cjs')({ check, vm, assert, src, inlineScriptsParse });
  // --- OIH admin tag filter merge (only when _checks/patch_admin_tag_filter_merge.py has been applied) ---
  if (fs.existsSync(path.join(__dirname, 'smoke_admin_tag_filter_merge.cjs'))) await require('./smoke_admin_tag_filter_merge.cjs')({ check, vm, assert, src, inlineScriptsParse });
  // --- OIH admin redesign phase C, Active buyers (only when _checks/patch_admin_redesign_c_buyers.py has been applied) ---
  if (fs.existsSync(path.join(__dirname, 'smoke_admin_buyers.cjs'))) await require('./smoke_admin_buyers.cjs')({ check, vm, assert, src, inlineScriptsParse });
  // --- OIH admin redesign phase D, Closing soon (only when _checks/patch_admin_redesign_d_closings.py has been applied) ---
  if (fs.existsSync(path.join(__dirname, 'smoke_admin_closings.cjs'))) await require('./smoke_admin_closings.cjs')({ check, vm, assert, src, inlineScriptsParse });
  // --- OIH admin redesign round 2, phase L: Transactions & Conditions (checks live in smoke_admin_transactions.cjs; SKIP if absent, DEPLOY-LOCK rule 5) ---
  if (fs.existsSync(path.join(__dirname, 'smoke_admin_transactions.cjs'))) await require('./smoke_admin_transactions.cjs')({ check, vm, assert, src, inlineScriptsParse });
  else console.log('  SKIP  Transactions & Conditions (phase L): smoke_admin_transactions.cjs not present');
  // --- OIH admin redesign round 2, phase N: Goals & GCI (checks live in smoke_admin_goals.cjs; SKIP if absent, DEPLOY-LOCK rule 5) ---
  if (fs.existsSync(path.join(__dirname, 'smoke_admin_goals.cjs'))) await require('./smoke_admin_goals.cjs')({ check, vm, assert, src, inlineScriptsParse });
  else console.log('  SKIP  Goals & GCI (phase N): smoke_admin_goals.cjs not present');
  // --- OIH admin redesign phases E (Today landing, phone tabs) and F (sidebar headings), only when applied ---
  if (fs.existsSync(path.join(__dirname, 'smoke_admin_landing.cjs'))) await require('./smoke_admin_landing.cjs')({ check, vm, assert, src, inlineScriptsParse });
  if (fs.existsSync(path.join(__dirname, 'smoke_admin_sidebar.cjs'))) await require('./smoke_admin_sidebar.cjs')({ check, vm, assert, src, inlineScriptsParse });
  // --- OIH admin redesign phase J, Inbox quick actions (only when applied) ---
  if (fs.existsSync(path.join(__dirname, 'smoke_admin_inbox_j.cjs'))) await require('./smoke_admin_inbox_j.cjs')({ check, vm, assert, src, inlineScriptsParse });
  // --- OIH admin redesign phase G, Today counters (only when applied) ---
  if (fs.existsSync(path.join(__dirname, 'smoke_admin_counters.cjs'))) await require('./smoke_admin_counters.cjs')({ check, vm, assert, src, inlineScriptsParse });
  // --- HAI sold search by street (only when _checks/patch_hai_sold_street.py has been applied; checks live in smoke_hai_sold_street.cjs) ---
  await require('./smoke_hai_sold_street.cjs')({ check, vm, assert, src });
  // --- VOW terms + privacy (only when _checks/patch_vow_terms_privacy.py has been applied; checks live in smoke_vow_terms_privacy.cjs) ---
  await require('./smoke_vow_terms_privacy.cjs')({ check, vm, assert, src, inlineScriptsParse });
  // --- HAI chat rate limit (only when _checks/patch_hai_chat_rate_limit.py has been applied; checks live in smoke_hai_rate_limit.cjs) ---
  if (fs.existsSync(path.join(__dirname, 'smoke_hai_rate_limit.cjs'))) await require('./smoke_hai_rate_limit.cjs')({ check, vm, assert, src, inlineScriptsParse });
  // --- OIH admin 2026-12-01: Inbox "Needs you" pins + Today deep link, Today blog 30-day window, Active buyers FUB tag (each only when its patch is applied) ---
  if (fs.existsSync(path.join(__dirname, 'smoke_admin_needs_you.cjs'))) await require('./smoke_admin_needs_you.cjs')({ check, vm, assert, src, inlineScriptsParse });
  if (fs.existsSync(path.join(__dirname, 'smoke_admin_blog_window.cjs'))) await require('./smoke_admin_blog_window.cjs')({ check, vm, assert, src, inlineScriptsParse });
  if (fs.existsSync(path.join(__dirname, 'smoke_admin_buyers_fub_tag.cjs'))) await require('./smoke_admin_buyers_fub_tag.cjs')({ check, vm, assert, src });
  // --- OIH admin 2026-12-07: HAIPA Today / This Week "Needs Attention" cards open and act (only when _checks/patch_haipa_agenda_actions.py is applied) ---
  if (fs.existsSync(path.join(__dirname, 'smoke_haipa_agenda_actions.cjs'))) await require('./smoke_haipa_agenda_actions.cjs')({ check, vm, assert, src, inlineScriptsParse });
  if (fs.existsSync(path.join(__dirname, 'smoke_haipa_agenda_drafts.cjs'))) await require('./smoke_haipa_agenda_drafts.cjs')({ check, vm, assert, src, inlineScriptsParse });
  // --- OIH 2026-12-10: Glebe / Riverside South / Stittsville community pages (only when _checks/patch_community_three_pages.py is applied) ---
  if (fs.existsSync(path.join(__dirname, 'smoke_community_three_pages.cjs'))) await require('./smoke_community_three_pages.cjs')({ check, vm, assert, src, inlineScriptsParse });
  if (fs.existsSync(path.join(__dirname, 'smoke_referral_directory.cjs'))) await require('./smoke_referral_directory.cjs')({ check, vm, assert, src, inlineScriptsParse });

  // --- B6: own report PDFs attached to admin emails (only when _checks/patch_b6_cma_attach.py has been applied) ---
  if (typeof T.attachOwnReportPdfs !== 'function') {
    console.log('  SKIP  B6 report PDFs attached: not applied to this worker.js (see _checks/patch_b6_cma_attach.py)');
  } else {
    const CMA = 'cma-30ddd23a-1588-4ec1-9b35-dd3bc794d6cc.pdf';
    const pdfBytes = (n) => { const u = new Uint8Array(n); u.set([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]); for (let i = 8; i < n; i++) u[i] = (i * 31) & 0xff; return u; };
    const B6_ADDRESS = '813, Maplecrest Avenue, Glabar Park, Bay, Ottawa, Eastern Ontario, Ontario, K2C 0W7, Canada';
    const b6Setup = (opts) => {
      opts = opts || {};
      const kvStore = Object.assign({}, opts.kv || {}); const kvReads = [];
      const kv = { async get(k, type) { kvReads.push(k); if (k === 'admin:session:tok') return 'narges@ottawaidealhomes.ca'; if (k === 'admin:user:narges@ottawaidealhomes.ca') return JSON.stringify({ name: 'Narges', email: 'narges@ottawaidealhomes.ca' }); if (k === 'msgraph:token') return 'graph-token';
        const v = kvStore[k]; if (v == null) return null; if (type === 'arrayBuffer') return v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength); return v; }, async put() {}, async delete() {} };
      const acts = []; const draftUpdates = [];
      const db = { prepare(sql) { let a = []; const st = { bind(...b) { a = b; return st; },
        async run() { if (/^INSERT INTO inquiry_activity/.test(sql)) acts.push({ email: a[1], type: a[2], detail: a[3] }); if (/^UPDATE haipa_drafts SET status = 'sent'/.test(sql)) draftUpdates.push(a); return { meta: { changes: 1, last_row_id: 1 } }; },
        async first() { if (/FROM valuations WHERE report_url = \?/.test(sql)) return a[0] === '/downloads/' + CMA ? { address: B6_ADDRESS, email: opts.owner === undefined ? 'smoke-b6@nrgtech.ca' : opts.owner } : null;
          if (/FROM comparisons WHERE report_url = \?/.test(sql)) return { email: opts.cmpOwner === undefined ? 'smoke-b6@nrgtech.ca' : opts.cmpOwner }; if (/FROM haipa_drafts WHERE id = \?/.test(sql)) return opts.draft || null; if (/FROM mailbox_messages WHERE direction = 'inbound' AND counterpart_email = \?/.test(sql)) return opts.inbound ? { graph_id: opts.inbound } : null; return null; },
        async all() { return { results: [] }; } }; return st; } };
      const env = { BLOG_KV: kv, OIH_DB: db, RESEND_API_KEY: 'r' };
      if (opts.graph !== false) Object.assign(env, { MS_GRAPH_TENANT_ID: 't', MS_GRAPH_CLIENT_ID: 'c', MS_GRAPH_CLIENT_SECRET: 's', MS_GRAPH_MAILBOX: 'narges@ottawaidealhomes.ca' });
      const graph = []; const resend = [];
      const fetchMock = async (u, o) => { const url = String(u);
        if (url.includes('api.resend.com')) { resend.push(JSON.parse(o.body)); return new Response('{"id":"r1"}'); }
        if (url.startsWith('https://graph.microsoft.com/')) { graph.push({ url, method: o.method, body: o.body ? JSON.parse(o.body) : null }); if (url.endsWith('/createReply')) return new Response('{"id":"draft-1"}'); return new Response(o.method === 'POST' && url.endsWith('/sendMail') ? '' : '{}', { status: url.endsWith('/sendMail') ? 202 : 200 }); }
        return new Response('{}'); };
      return { env, kvReads, acts, draftUpdates, graph, resend, fetchMock };
    };
    const replyReq = (body) => new Request('https://ottawaidealhomes.ca/api/admin/inquiries/reply', { method: 'POST', headers: { cookie: 'admin_session=tok', 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const draftReq = (id) => new Request('https://ottawaidealhomes.ca/api/admin/haipa/drafts/send', { method: 'POST', headers: { cookie: 'admin_session=tok', 'content-type': 'application/json' }, body: JSON.stringify({ id }) });
    const withFetch = async (f, fn) => { const saved = ctx.fetch; ctx.fetch = f; try { return await fn(); } finally { ctx.fetch = saved; } };
    const reportMsg = 'Hi Bill,\n\nYour updated report is here: https://ottawaidealhomes.ca/downloads/' + CMA + '\n\nWarm regards,\nNarges';

    await check('B6 report PDFs: link finder (own cma/cmp PDFs only, absolute or relative, deduped, max 3)', () => {
      assert.deepEqual(T.ownReportFilesInMessage('a https://ottawaidealhomes.ca/downloads/' + CMA + ' b /downloads/' + CMA + ' c /downloads/cmp-0b1c2d3e-aaaa.pdf'), [CMA, 'cmp-0b1c2d3e-aaaa.pdf']);
      for (const good of ['https://ottawaidealhomes.ca/downloads/' + CMA, 'http://ottawaidealhomes.ca/downloads/' + CMA, 'ottawaidealhomes.ca/downloads/' + CMA, 'www.ottawaidealhomes.ca/downloads/' + CMA,
        'HTTPS://WWW.OttawaIdealHomes.CA/downloads/' + CMA, 'https://ottawaidealhomes.ca/downloads/' + CMA.toUpperCase(), '(see /downloads/' + CMA + ')', '<https://ottawaidealhomes.ca/downloads/' + CMA + '>', 'Here it is: /downloads/' + CMA + '.', '/downloads/' + CMA + ', thanks'])
        assert.deepEqual(T.ownReportFilesInMessage('x ' + good + ' y'), [CMA], 'refused: ' + good);
      const hostile = ['https://evil.example/downloads/' + CMA, 'https://ottawaidealhomes.ca.evil.com/downloads/' + CMA, 'https://evilottawaidealhomes.ca/downloads/' + CMA, 'evilottawaidealhomes.ca/downloads/' + CMA,
        'https://ottawaidealhomes.ca@evil.com/downloads/' + CMA, 'https://evil.com/?u=https://ottawaidealhomes.ca/downloads/' + CMA, 'https://evil.com/r/https://ottawaidealhomes.ca/downloads/' + CMA, 'https://evil.com/%2Fottawaidealhomes.ca/downloads/' + CMA,
        'www.other.ca/downloads/' + CMA, 'javascript:/downloads/' + CMA, 'data:text/html,/downloads/' + CMA, '//evil.com/downloads/' + CMA, 'https://ottawaidealhomes.ca/x/../downloads/' + CMA, 'ottawaidealhomes.ca:8080/downloads/' + CMA,
        '/downloads/' + CMA + '.exe', '/downloads/' + CMA.replace('.pdf', '.pdfx'), '/downloads/' + CMA + '/x', '/downloads/buyer-checklist.pdf', '/downloads/cma-x.pdf', '/downloads/cma-' + 'a'.repeat(81) + '.pdf', 'user@ottawaidealhomes.ca/downloads/' + CMA];
      for (const bad of hostile) assert.deepEqual(T.ownReportFilesInMessage('x ' + bad + ' y'), [], 'accepted hostile: ' + bad);
      assert.equal(T.ownReportFilesInMessage(['1', '2', '3', '4'].map((i) => '/downloads/cma-0000000' + i + '.pdf').join(' ')).length, 3);
      assert.deepEqual(T.ownReportFilesInMessage(''), []);
    });

    await check('B6 report PDFs: reply composer / "Send to client" via Outlook (Graph) attaches the CMA (name, type, base64), link stays in the body', async () => {
      const pdf = pdfBytes(412345); const t = b6Setup({ kv: { ['asset:' + CMA]: pdf } });
      const r = await withFetch(t.fetchMock, () => T.handleAdminSendInquiryReply(replyReq({ email: 'smoke-b6@nrgtech.ca', subject: 'Your updated home evaluation', message: reportMsg, noThread: true }), t.env));
      const j = await r.json(); assert.equal(r.status, 200, JSON.stringify(j)); assert.equal(j.via, 'outlook');
      const send = t.graph.find((g) => g.url.endsWith('/sendMail')); assert(send, 'no Graph sendMail');
      const att = send.body.message.attachments; assert(att && att.length === 1, 'attachment missing');
      assert.equal(att[0]['@odata.type'], '#microsoft.graph.fileAttachment'); assert.equal(att[0].name, 'OIH Home Evaluation - 813 Maplecrest Avenue.pdf'); assert.equal(att[0].contentType, 'application/pdf');
      assert.equal(att[0].contentBytes, Buffer.from(pdf).toString('base64'), 'base64 content differs from the stored PDF');
      assert(send.body.message.body.content.includes('/downloads/' + CMA), 'link removed from the body');
      const sent = t.acts.find((a) => a.type === 'draft_sent'); assert(sent && sent.detail.includes('Attachments: OIH Home Evaluation - 813 Maplecrest Avenue.pdf'), 'activity line lacks the attachment');
      assert(!t.acts.some((a) => a.type === 'report_not_attached'));
      assert(t.resend.length === 0);
    });

    await check('B6 report PDFs: threaded reply (createReply) posts the attachment to the reply draft; asset64 copy preferred', async () => {
      const pdf = pdfBytes(5000); const t = b6Setup({ kv: { ['asset64:' + CMA]: Buffer.from(pdf).toString('base64'), ['asset:' + CMA]: pdfBytes(10) }, inbound: 'AAMk-inbound-1' });
      const r = await withFetch(t.fetchMock, () => T.handleAdminSendInquiryReply(replyReq({ email: 'smoke-b6@nrgtech.ca', subject: 'Re: your home', message: reportMsg }), t.env));
      assert.equal(r.status, 200);
      const post = t.graph.find((g) => g.url.endsWith('/messages/draft-1/attachments')); assert(post, 'attachment not posted to the reply draft');
      assert.equal(post.body.contentBytes, Buffer.from(pdf).toString('base64')); assert(!t.kvReads.includes('asset:' + CMA), 'read the raw PDF although the base64 copy exists');
      assert(t.graph.some((g) => g.url.endsWith('/messages/draft-1/send')));
    });

    await check('B6 report PDFs: Resend fallback (no Outlook connection) carries the PDF as {filename, content}', async () => {
      const pdf = pdfBytes(20000); const t = b6Setup({ graph: false, kv: { ['asset:' + CMA]: pdf } });
      const r = await withFetch(t.fetchMock, () => T.handleAdminSendInquiryReply(replyReq({ email: 'smoke-b6@nrgtech.ca', subject: 'Your report', message: reportMsg }), t.env));
      assert.equal((await r.json()).via, 'resend'); assert.equal(t.resend.length, 1);
      assert.deepEqual(t.resend[0].attachments, [{ filename: 'OIH Home Evaluation - 813 Maplecrest Avenue.pdf', content: Buffer.from(pdf).toString('base64') }]);
    });

    await check('B6 report PDFs: over 2.7 MB or missing from storage -> sent with the link only, Activity says why', async () => {
      const big = b6Setup({ kv: { ['asset:' + CMA]: pdfBytes(T.OUTLOOK_ATTACHMENT_LIMIT_BYTES + 1) } });
      let r = await withFetch(big.fetchMock, () => T.handleAdminSendInquiryReply(replyReq({ email: 'smoke-b6@nrgtech.ca', subject: 'Your report', message: reportMsg, noThread: true }), big.env));
      assert.equal(r.status, 200); let send = big.graph.find((g) => g.url.endsWith('/sendMail'));
      assert(send && !send.body.message.attachments, 'oversize PDF attached'); assert(send.body.message.body.content.includes('/downloads/' + CMA));
      let note = big.acts.find((a) => a.type === 'report_not_attached'); assert(note && /the PDF is 2\.7 MB, over the 2\.7 MB mailbox limit/.test(note.detail) && note.detail.includes('link only'), 'oversize note: ' + (note && note.detail));
      const gone = b6Setup({ kv: {} });
      r = await withFetch(gone.fetchMock, () => T.handleAdminSendInquiryReply(replyReq({ email: 'smoke-b6@nrgtech.ca', subject: 'Your report', message: reportMsg, noThread: true }), gone.env));
      assert.equal(r.status, 200); send = gone.graph.find((g) => g.url.endsWith('/sendMail')); assert(send && !send.body.message.attachments);
      note = gone.acts.find((a) => a.type === 'report_not_attached'); assert(note && note.detail.includes('no longer in storage'), 'missing note');
      // the document library's own selection counts toward the same limit
      const mix = await T.attachOwnReportPdfs({ BLOG_KV: { async get(k, type) { return k === 'asset:' + CMA ? pdfBytes(300000).buffer : null; } } }, { message: reportMsg, attachments: [{ id: 'form-x', bytes: T.OUTLOOK_ATTACHMENT_LIMIT_BYTES - 1000, base64: 'x' }] });
      assert.equal(mix.attachments.length, 1); assert.equal(mix.skipped[0].reason, 'over_budget');
      const budgetT = b6Setup({ kv: {} }); await T.logOwnReportAttachOutcome(budgetT.env, { email: 'smoke-b6@nrgtech.ca', outcome: mix, actor: 'a' });
      assert(/adding the 0\.3 MB PDF would push this email over the 2\.7 MB mailbox limit/.test(budgetT.acts[0].detail), 'budget wording: ' + budgetT.acts[0].detail);
    });

    await check('B6 report PDFs: an ordinary reply with no report link is unchanged (no attachments, no extra Activity, no KV asset reads)', async () => {
      const t = b6Setup({ kv: { ['asset:' + CMA]: pdfBytes(1000) } });
      const r = await withFetch(t.fetchMock, () => T.handleAdminSendInquiryReply(replyReq({ email: 'smoke-b6@nrgtech.ca', subject: 'Quick question', message: 'Hi Bill,\n\nAre you free Tuesday?\n\nNarges', noThread: true }), t.env));
      assert.equal(r.status, 200); const send = t.graph.find((g) => g.url.endsWith('/sendMail'));
      assert(send && send.body.message.attachments === undefined, 'attachments key appeared'); assert.equal(t.acts.length, 1); assert(!/Attachments:/.test(t.acts[0].detail));
      assert(!t.kvReads.some((k) => k.startsWith('asset')), 'read KV assets for a plain reply');
    });

    await check('B6 report PDFs: every new CMA also stores asset64:cma-<uuid>.pdf; a refused write never fails the CMA (guardKvQuota flags it)', async () => {
      const pdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 1, 2, 3, 4, 5]);
      const genFetch = async (u) => (String(u).includes('browser-rendering') || String(u).includes('/pdf') ? new Response(pdf, { headers: { 'content-type': 'application/pdf' } }) : new Response('', { status: 404 }));
      const input = { inputs: { address: '1 Test St', propertyType: 'detached', beds: 3, baths: 2, upgrades: [] }, estimate: { mostLikely: 500000, low: 450000, high: 550000, confidence: 'medium' }, competition: [], soldComps: [], soldCompsMonthsBack: 6, engineResult: null, marketBenchmark: null, preparedFor: 'Smoke', point: { lat: 45.4, lng: -75.7 } };
      const puts = []; const kv = { async get() { return null; }, async put(k, v) { puts.push([k, v]); }, async delete() {} };
      const url = await withFetch(genFetch, () => T.generateHomeCmaPdf({ CF_BROWSER_RENDERING_TOKEN: 't', CF_ACCOUNT_ID: 'a', BLOG_KV: kv }, input));
      const file = (url || '').replace('/downloads/', ''); assert(/^cma-[0-9a-f-]{36}\.pdf$/.test(file), 'no CMA url: ' + url);
      assert.deepEqual(puts.map((p) => p[0]), ['asset:' + file, 'asset64:' + file], 'KV writes per CMA');
      assert.equal(puts[1][1], Buffer.from(pdf).toString('base64'), 'asset64 copy is not the PDF');
      // refused write (quota) through the real guardKvQuota wrapper: CMA still returned, flag recorded in app_state
      const flags = []; const raw = { async get() { return null; }, async put(k) { if (k.startsWith('asset64:')) throw new Error('KV put() limit exceeded for the day.'); }, async delete() {} };
      const db = { prepare(sql) { let a = []; const st = { bind(...b) { a = b; return st; }, async run() { if (/^INSERT INTO app_state/.test(sql)) flags.push(a[0]); return {}; }, async first() { return null; }, async all() { return { results: [] }; } }; return st; } };
      const genv = T.guardKvQuota({ CF_BROWSER_RENDERING_TOKEN: 't', CF_ACCOUNT_ID: 'a', BLOG_KV: raw, OIH_DB: db });
      const errs = []; const savedErr = console.error; console.error = (...m) => errs.push(m.join(' '));
      let url2; try { url2 = await withFetch(genFetch, () => T.generateHomeCmaPdf(genv, input)); } finally { console.error = savedErr; }
      assert(url2 && url2.startsWith('/downloads/cma-'), 'refused asset64 write failed the CMA');
      // guardKvQuota turned the refusal into its friendly quota error (the app_state flag itself is throttled to once per 10 min per isolate)
      assert(errs.some((e) => e.startsWith('[cma asset64] not stored: Cloudflare KV daily write limit reached')), 'quota refusal did not pass through guardKvQuota: ' + errs.join(' | '));
      assert.equal(await T.storeCmaAsset64({ BLOG_KV: { async put() { throw new Error('boom'); } } }, 'x', pdf), false);
      // the visitor's first Home Evaluation write gets the same copy
      assert(/await env\.BLOG_KV\.put\(`asset:cma-\$\{token\}\.pdf`, pdfBytes, \{ expirationTtl: 31536000 \}\);\n        \/\/ B6-CMA-ATTACH:BEGIN cma-asset64-eval\n        await storeCmaAsset64\(env, token, pdfBytes\);/.test(src), 'first-time evaluation does not store asset64');
    });

    await check('B6 report PDFs: send-time encode cap = Outlook budget (Workers Paid): 2 MB raw is attached, just over 2.7 MB stays a link', async () => {
      assert.equal(T.REPORT_ENCODE_INLINE_MAX_BYTES, T.OUTLOOK_ATTACHMENT_LIMIT_BYTES);
      const two = pdfBytes(2000000); const t = b6Setup({ kv: { ['asset:' + CMA]: two } });
      await withFetch(t.fetchMock, () => T.handleAdminSendInquiryReply(replyReq({ email: 'smoke-b6@nrgtech.ca', subject: 'Report', message: reportMsg, noThread: true }), t.env));
      const s1 = t.graph.find((g) => g.url.endsWith('/sendMail')); assert(s1 && s1.body.message.attachments && s1.body.message.attachments[0].contentBytes === Buffer.from(two).toString('base64'), '2 MB raw not attached');
      const over = b6Setup({ kv: { ['asset:' + CMA]: pdfBytes(T.OUTLOOK_ATTACHMENT_LIMIT_BYTES + 1) } });
      await withFetch(over.fetchMock, () => T.handleAdminSendInquiryReply(replyReq({ email: 'smoke-b6@nrgtech.ca', subject: 'Report', message: reportMsg, noThread: true }), over.env));
      const s2 = over.graph.find((g) => g.url.endsWith('/sendMail')); assert(s2 && !s2.body.message.attachments, 'over-budget raw attached'); assert(over.acts.some((a) => a.type === 'report_not_attached'));
      const r = await T.attachOwnReportPdfs({ BLOG_KV: { async get(k) { return null; } } }, { message: reportMsg, attachments: [], to: 'x@nrgtech.ca' }); assert.equal(r.skipped[0].reason, 'missing');
    });

    await check('B6 report PDFs: a report made for another contact is never attached (no other email in Activity); a CC owner is fine', async () => {
      const t = b6Setup({ kv: { ['asset:' + CMA]: pdfBytes(5000) }, owner: 'someone-else@nrgtech.ca' });
      const r = await withFetch(t.fetchMock, () => T.handleAdminSendInquiryReply(replyReq({ email: 'smoke-b6@nrgtech.ca', subject: 'Report', message: reportMsg, noThread: true }), t.env)); assert.equal(r.status, 200);
      const s = t.graph.find((g) => g.url.endsWith('/sendMail')); assert(s && !s.body.message.attachments, 'another contact\u2019s report attached');
      const note = t.acts.find((a) => a.type === 'report_not_attached'); assert(note && note.detail.startsWith('Report NOT attached: it belongs to another contact (link left in the email).'), 'note: ' + (note && note.detail));
      assert(!t.acts.some((a) => a.detail.includes('someone-else')), 'other contact\u2019s email written to Activity'); assert(!t.kvReads.some((k) => k.startsWith('asset')), 'read the other contact\u2019s PDF');
      const cc = b6Setup({ kv: { ['asset:' + CMA]: pdfBytes(5000) }, owner: 'Someone-Else@nrgtech.ca' });
      await withFetch(cc.fetchMock, () => T.handleAdminSendInquiryReply(replyReq({ email: 'smoke-b6@nrgtech.ca', cc: ['someone-else@nrgtech.ca'], subject: 'Report', message: reportMsg, noThread: true }), cc.env));
      assert(cc.graph.find((g) => g.url.endsWith('/sendMail')).body.message.attachments, 'CC owner not attached');
      const CMP = 'cmp-11111111-2222-3333-4444-555555555555.pdf';
      const cmp = b6Setup({ kv: { ['asset64:' + CMP]: 'JVBERi0=' }, cmpOwner: 'other@nrgtech.ca' });
      const out = await T.attachOwnReportPdfs(cmp.env, { message: 'see /downloads/' + CMP, attachments: [], to: 'smoke-b6@nrgtech.ca', cc: [] }); assert.equal(out.skipped[0].reason, 'other_contact');
      const unknown = await T.attachOwnReportPdfs(b6Setup({ kv: { ['asset:' + CMA]: pdfBytes(100) }, owner: null }).env, { message: reportMsg, attachments: [], to: 'smoke-b6@nrgtech.ca' }); assert.equal(unknown.added.length, 1, 'no owner on file should still attach');
    });

    await check('B6 report PDFs: Edit & Regenerate "Draft Email" -> Approve & Send (the Meyer path) attaches the CMA; final comparison not attached twice', async () => {
      const pdf = pdfBytes(250000);
      const draft = { id: 34, type: 'follow_up_email', status: 'pending', target_email: 'smoke-b6@nrgtech.ca', subject: 'Your updated home evaluation — 813, Maplecrest Avenue', body: reportMsg.split('https://ottawaidealhomes.ca').join('https://ottawaidealhomes.ca'), meta_json: JSON.stringify({ kind: 'valuation_revision', inquiryId: 175, version: 2, reportUrl: '/downloads/' + CMA, cc: [] }) };
      const t = b6Setup({ kv: { ['asset:' + CMA]: pdf }, draft });
      const r = await withFetch(t.fetchMock, () => T.handleHaipaDraftSend(draftReq(34), t.env)); const j = await r.json();
      assert.equal(r.status, 200, JSON.stringify(j));
      const send = t.graph.find((g) => g.url.endsWith('/sendMail')); assert(send && send.body.message.attachments && send.body.message.attachments.length === 1, 'draft send without attachment');
      assert.equal(send.body.message.attachments[0].contentBytes, Buffer.from(pdf).toString('base64'));
      const sent = t.acts.find((a) => a.type === 'draft_sent'); assert(sent && sent.detail.includes('Attachments: OIH Home Evaluation - 813 Maplecrest Avenue.pdf'), 'draft_sent lacks Attachments line');
      const CMP = 'cmp-11111111-2222-3333-4444-555555555555.pdf';
      const cmpDraft = { id: 40, type: 'follow_up_email', status: 'pending', target_email: 'smoke-b6@nrgtech.ca', subject: 'Your comparison', body: 'Here it is: https://ottawaidealhomes.ca/downloads/' + CMP, meta_json: JSON.stringify({ kind: 'comparison_final', inquiryId: 9, reportUrl: '/downloads/' + CMP, cc: [], assetAttachments: [{ key: 'asset64:' + CMP, name: 'OIH Home Comparison - A vs B.pdf', bytes: 3 }] }) };
      const t2 = b6Setup({ kv: { ['asset64:' + CMP]: 'JVBE' }, draft: cmpDraft });
      const r2 = await withFetch(t2.fetchMock, () => T.handleHaipaDraftSend(draftReq(40), t2.env)); assert.equal(r2.status, 200);
      const s2 = t2.graph.find((g) => g.url.endsWith('/sendMail')); assert.deepEqual(s2.body.message.attachments.map((a) => a.name), ['OIH Home Comparison - A vs B.pdf'], 'comparison attached twice');
      const big = b6Setup({ kv: { ['asset:' + CMA]: pdfBytes(T.OUTLOOK_ATTACHMENT_LIMIT_BYTES + 5) }, draft });
      const r3 = await withFetch(big.fetchMock, () => T.handleHaipaDraftSend(draftReq(34), big.env)); assert.equal(r3.status, 200);
      assert(big.acts.some((a) => a.type === 'report_not_attached'), 'oversize not logged on the draft path');
    });
  }

  // MAIL-SYNC-ORDER:BEGIN smoke-check
  await check('Mailbox sync order (2026-12-09): activity is filed oldest first across Inbox + Sent Items (our email, then the client reply that came after it)', async () => {
    const state = new Map(); const writes = [];
    const stmt = (sql, args) => ({
      bind: (...a) => stmt(sql, a),
      first: async () => { if (/FROM app_state/.test(sql)) { const r = state.get(args[0]); return r ? { value: r, expires_at: null } : null; } return null; },
      all: async () => ({ results: [] }),
      run: async () => { if (/^INSERT INTO inquiry_activity/.test(sql)) writes.push({ type: args[2], email: args[1] }); if (/^INSERT INTO app_state/.test(sql)) state.set(args[0], args[1]); return { meta: {} }; },
    });
    const db = { prepare: (sql) => stmt(sql, []), batch: async () => [] };
    const T0 = Date.now() - 10 * 60 * 1000, iso = (ms) => new Date(ms).toISOString(), client = 'client.test@example.com', box = 'narges@ottawaidealhomes.ca';
    const msg = (id, from, to, at, subject) => ({ id, subject, from: { emailAddress: { address: from, name: from } }, toRecipients: [{ emailAddress: { address: to } }], receivedDateTime: iso(at), sentDateTime: iso(at), body: { contentType: 'text', content: 'hello' }, internetMessageId: '<' + id + '@x>', conversationId: 'c1', isDraft: false });
    const realFetch = ctx.fetch;
    ctx.fetch = async (u) => {
      const url = String(u && u.url || u);
      if (url.includes('followupboss.com/v1/events')) return new Response(JSON.stringify({ events: [{ id: 1, personId: 7, source: 'Zillow', person: { name: 'Client Test', emails: [{ value: client }] } }] }));
      if (url.includes('mailFolders/inbox')) return new Response(JSON.stringify({ value: [msg('in1', client, box, T0 + 2 * 60 * 1000, 'Re: Showing request')], '@odata.deltaLink': 'https://graph.microsoft.com/v1.0/delta?t=i' })); // the client's reply, 2 min AFTER our email, read FIRST
      if (url.includes('mailFolders/sentitems')) return new Response(JSON.stringify({ value: [msg('out1', box, client, T0, 'Re: Showing request')], '@odata.deltaLink': 'https://graph.microsoft.com/v1.0/delta?t=s' })); // our email (sent by NRG Agent from the mailbox), read SECOND
      return new Response('{}');
    };
    try {
      const env = { OIH_DB: db, FUB_API_KEY: 'k', MS_GRAPH_TENANT_ID: 't', MS_GRAPH_CLIENT_ID: 'c', MS_GRAPH_CLIENT_SECRET: 's', MS_GRAPH_MAILBOX: box, BLOG_KV: { get: async (k) => (k === 'msgraph:token' ? 'tok' : null), put: async () => {}, delete: async () => {} } };
      const s = await T.syncMailboxToInquiries(env, { reason: 'manual:test' });
      assert(s.ok, 'sync must succeed: ' + JSON.stringify(s));
      assert.equal(s.matched, 2, 'both messages match the known contact');
      const kinds = writes.filter((w) => w.type === 'draft_sent' || w.type === 'inbound_reply').map((w) => w.type);
      assert.deepEqual(kinds, ['draft_sent', 'inbound_reply'], 'our email (older) must be filed before the client reply (newer), whatever folder was read first: ' + JSON.stringify(kinds));
    } finally { ctx.fetch = realFetch; }
  });
  // MAIL-SYNC-ORDER:END smoke-check
  // CRON-CPU:BEGIN smoke-check
  await check('Cron CPU (2026-11-24): FUB contacts cached 30 min, repair/rematch hourly on cron, per-job log line', async () => {
    const state = new Map(); const sqls = [];
    const stmt = (sql, args) => ({
      bind: (...a) => stmt(sql, a),
      first: async () => { sqls.push(sql); if (/FROM app_state/.test(sql)) { const r = state.get(args[0]); return r ? { value: r, expires_at: null } : null; } return null; },
      all: async () => { sqls.push(sql); return { results: [] }; },
      run: async () => { sqls.push(sql); if (/^INSERT INTO app_state/.test(sql)) state.set(args[0], args[1]); return { meta: {} }; },
    });
    const db = { prepare: (sql) => stmt(sql, []), batch: async () => [] };
    const calls = [];
    const realFetch = ctx.fetch, realConsole = ctx.console; const logs = [];
    ctx.fetch = async (u) => {
      const url = String(u && u.url || u); calls.push(url);
      if (url.includes('followupboss.com/v1/events')) return new Response(JSON.stringify({ events: [{ id: 1, personId: 7, source: 'Zillow', person: { name: 'A B', emails: [{ value: 'Fub.Only@Example.com' }] } }] }));
      if (url.includes('graph.microsoft.com')) return new Response(JSON.stringify({ value: [], '@odata.deltaLink': 'https://graph.microsoft.com/v1.0/delta?t=1' }));
      return new Response('{}');
    };
    try {
      const env = { OIH_DB: db, FUB_API_KEY: 'k', MS_GRAPH_TENANT_ID: 't', MS_GRAPH_CLIENT_ID: 'c', MS_GRAPH_CLIENT_SECRET: 's', MS_GRAPH_MAILBOX: 'narges@ottawaidealhomes.ca', BLOG_KV: { get: async (k) => (k === 'msgraph:token' ? 'tok' : null), put: async () => {}, delete: async () => {} } };
      const fubCalls = () => calls.filter((u) => u.includes('followupboss.com')).length;
      const rematchQueries = () => sqls.filter((s) => /matched = 0 AND direction = 'inbound'/.test(s)).length;
      const s1 = await T.syncMailboxToInquiries(env, { reason: 'cron' });
      assert(s1.ok && s1.maintenance === true, 'first cron run must do the hourly housekeeping: ' + JSON.stringify(s1));
      assert.equal(fubCalls(), 1, 'first cron run pulls FUB once');
      assert.equal(rematchQueries(), 1, 'first cron run rematches');
      assert.deepEqual(JSON.parse(state.get(T.MAIL_SYNC_FUB_CACHE_KEY)).emails, ['fub.only@example.com'], 'FUB emails cached in app_state');
      assert(state.get(T.MAIL_SYNC_MAINT_KEY), 'maintenance time stamped');
      const s2 = await T.syncMailboxToInquiries(env, { reason: 'cron' });
      assert(s2.ok && s2.maintenance === false, 'second cron run inside the hour skips housekeeping');
      assert.equal(fubCalls(), 1, 'second cron run must reuse the cached FUB emails (no FUB call)');
      assert.equal(rematchQueries(), 1, 'second cron run must not rematch');
      assert((await T.loadKnownContactEmails(env, { fubMaxAgeMs: T.MAIL_SYNC_FUB_CACHE_MS })).has('fub.only@example.com'), 'cached FUB contact still known');
      const s3 = await T.syncMailboxToInquiries(env, { reason: 'manual:info@nrgtech.ca' });
      assert(s3.ok && s3.maintenance === true && fubCalls() === 2 && rematchQueries() === 2, 'Sync now must pull FUB live and run housekeeping');
      state.set(T.MAIL_SYNC_FUB_CACHE_KEY, JSON.stringify({ at: Date.now() - T.MAIL_SYNC_FUB_CACHE_MS - 1000, emails: ['old@example.com'] }));
      await T.loadKnownContactEmails(env, { fubMaxAgeMs: T.MAIL_SYNC_FUB_CACHE_MS });
      assert.equal(fubCalls(), 3, 'a cache older than 30 min must be refreshed');
      ctx.fetch = async () => new Response('down', { status: 503 });
      state.set(T.MAIL_SYNC_FUB_CACHE_KEY, JSON.stringify({ at: 1, emails: ['kept@example.com'] }));
      assert((await T.loadKnownContactEmails(env, { fubMaxAgeMs: T.MAIL_SYNC_FUB_CACHE_MS })).has('kept@example.com'), 'a FUB outage must keep the last good list');
      assert.equal(JSON.parse(state.get(T.MAIL_SYNC_FUB_CACHE_KEY)).emails[0], 'kept@example.com', 'an outage must not overwrite the cache');
      // scheduled(): all eight jobs still run, one log line with every job's time, a throwing job does not reject the tick
      const sch = src.slice(src.indexOf('async scheduled(event, rawEnv, ctx)'), src.indexOf('async scheduled(event, rawEnv, ctx)') + 2500);
      for (const fn of ['handleScheduledHealthCheck(env)', 'syncMailboxToInquiries(env, { reason: "cron" })', 'runEngineLearningTick(env)', 'runListingTrackerTick(env)', 'runVideoStudioTick(env)', 'runVideoStudioPublishTick(env)', 'runSavedSearchTick(env)', 'runOccasionDigestTick(env)'])
        assert(sch.includes(fn), 'scheduled() lost ' + fn);
      ctx.console = Object.assign({}, realConsole, { log: (...a) => logs.push(a.join(' ')), error: () => {} });
      let tick; await ctx.__wk.scheduled({}, {}, { waitUntil: (p) => { tick = p; } }); await tick;
      const line = logs.find((l) => l.startsWith('[cron] '));
      assert(line && ['health=', 'mail=', 'learn=', 'tracker=', 'video=', 'publish=', 'search=', 'occasions=', 'total='].every((k) => line.includes(k)), 'per-job log line missing: ' + line);
    } finally { ctx.fetch = realFetch; ctx.console = realConsole; }
  });

  // CRON-CPU:END smoke-check
  // SOCIAL-CAL:BEGIN smoke-check
  // Social Media Calendar (2026-12-08): lives in _checks/patch_social_calendar.py until it ships; checked when present, never required.
  if (typeof ctx.renderSocialCalendarPage === 'function') await check('Social calendar: login / no-password / app pages render, inline scripts parse, noindex; approval pages (post + ad plan) render', async () => {
    const login = ctx.renderSocialCalendarPage({ mode: 'login' }), app = ctx.renderSocialCalendarPage({ mode: 'app', actor: { kind: 'admin', name: 'x' } }), nopw = ctx.renderSocialCalendarPage({ mode: 'no_password' });
    assert(login.includes('Calendar password') && inlineScriptsParse(login, 'social login') === 1, 'login page');
    assert(nopw.includes('No calendar password') && inlineScriptsParse(nopw, 'social nopw') === 0, 'no-password page');
    assert(app.includes('id="cal"') && app.includes('noindex') && inlineScriptsParse(app, 'social app') === 1, 'app page');
    const post = ctx.socialRowToPost({ id: 'sp_1', date: '2026-12-10', time: '11:00', platforms_json: '["instagram"]', title: 'T <i>', caption: 'c <b>', status: 'pending_approval', version: 1, media_json: '[]', created_at: 1, updated_at: 1 });
    const rev = ctx.renderSocialApprovalPage({ state: 'review', post, token: 'a.b' });
    assert(rev.includes('&lt;b&gt;') && rev.includes('data-token="a.b"') && inlineScriptsParse(rev, 'social approve') === 1, 'approval page');
    const plan = ctx.renderSocialApprovalPage({ state: 'review', plan: { month: '2026-12', planned: 75, items: [{ date: '2026-12-10', title: 'IBP', daily: 15, days: 5 }] }, token: 'a.b' });
    assert(plan.includes('$75') && inlineScriptsParse(plan, 'social plan approve') === 1, 'ad plan approval page');
    for (const st of ['stale', 'expired', 'missing']) assert(ctx.renderSocialApprovalPage({ state: st, post, token: '' }).includes('<!doctype html>'), 'approval ' + st);
    if (typeof ctx.handleSocialBoostApprove === 'function') { // per-boost approval (2026-12-08 evening): one email per boost, nothing runs on the plan approval alone
      const bo = ctx.renderSocialApprovalPage({ state: 'review', boost: { item: { postId: 'sp_1', daily: 15, days: 5, objective: 'traffic', reason: 'r <i>' }, post, month: '2026-12' }, token: 'a.b' });
      assert(bo.includes('Boost this post?') && bo.includes('$75 CAD') && bo.includes('data-kind="boost"') && bo.includes('&lt;i&gt;') && inlineScriptsParse(bo, 'social boost approve') === 1, 'boost approval page');
      assert(!src.includes('item.result = await socialCreateBoost(env, post, item); await socialLog(env, post.id, null, "boost_started"'), 'the ads tick must not create boosts by itself');
      assert(src.includes('socialApprovalToken(env, "boost"') && src.includes('if (d.k === "boost") return handleSocialBoostApprove'), 'boost token + dispatcher wired');
    }
    assert.equal(new Date(ctx.socialPublishAt('2026-12-09', '12:00')).toISOString(), '2026-12-09T17:00:00.000Z', 'Ottawa 12:00 EST = 17:00Z');
    assert(src.includes('timed("social", () => runSocialPublishTick(env))'), 'scheduled() runs the social publish tick');
  });
  // SOCIAL-CAL:END smoke-check
  finished = true;
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (!fail) fs.writeFileSync(OK, new Date().toISOString());
  process.exit(fail ? 1 : 0);
})();
