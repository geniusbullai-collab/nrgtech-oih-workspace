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
const EXPOSE = ['simplifyListingFields', 'MY_LISTINGS', 'listingFacts', 'staticFeaturedListings', 'renderListingsPage', 'renderListingDetailPage', 'renderHomePage','renderAboutPage','renderNargesPage','renderSearchPage','renderHomeEvaluationPage','renderMortgageCalculatorPage','renderNetProceedsCalculatorPage','renderPreApprovalEstimatorPage','renderChatPage','renderServicesPage','renderConsultationPage','renderPrivacyPolicyPage','renderFAQPage','renderResourceHubPage','renderResourceDetailPage','renderCommunityDetailPage','renderTestimonialsPage','renderBlogPage','renderContactPage','renderSubscribePage','renderVowAccessPage','renderAdminLoginPage','renderAdminDashboardPage','getSharedChrome','FALLBACK_CHROME',
  'INQUIRY_STATUS_META','INQUIRY_STATUS_FLOWS','nextAutoInquiryStatus','inquiryStatusNeedsAction','inquiryArrivesArchived','testInquiryReasons',
  'ADMIN_APP_ICONS','adminIconResponse','adminManifestResponse','SITE_ICONS','siteIconResponse','siteManifestResponse','withoutScrapedSiteIcons',
  'sitemapResponse','robotsResponse','SUBSCRIBER_CONSENT_METHODS','handleAdminAddSubscriber','unsubscribeToken','unsubscribeLink','unsubscribeTokenValid','handleUnsubscribe','brandedEmailShell','sendBulkEmailCore','gbpBuildPost','gbpMapReview','gbpCleanComment','gbpUpdateLocation','HAIPA_TOOLS','fetchGoogleReviews','renderTestimonialsPage','RESOURCE_TOPICS','RESOURCE_DETAIL_PAGES','COMMUNITY_DETAIL_PAGES','OIH_CONSULTATION_URL','printShortLinkTarget','PRINT_SHORT_LINKS','VS_STATUS_META','VS_SCRIPT_TOOL','VS_PERSONA_DEFAULT','vsBuildSystemPrompt','vsBuildUserPrompt','vsAreaFacts','vsCleanBrief','vsCanApprove','vsStatusAfterApprovals','renderBuyersPage','renderBuyersTermsPage','handleBuyersGuideApi','IBP_SHORT_LINKS','ibpShortLinkTarget','ibpGuideDocIds','DOC_LIBRARY','DOCLIB_SEED_HASHES','ADMIN_INBOX_CATEGORIES','SITEMAP_STATIC_PATHS','BUYERS_GUIDE_CONTENT','FIRST_TIME_BUYERS_CONTENT'];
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
    ['listing detail', () => T.renderListingDetailPage(chrome, T.MY_LISTINGS[0], T.listingFacts(T.MY_LISTINGS[0], null))],
    ['buyers', () => T.renderBuyersPage(chrome, { utm: { source: 'bus', medium: 'offline', campaign: 'ideal-buyer-program' } })],
    ['buyers (no utm)', () => T.renderBuyersPage(chrome)],
    ['buyers terms', () => T.renderBuyersTermsPage(chrome)],
    ['hub first-time-buyers', () => T.renderResourceHubPage(chrome, 'first-time-buyers')],
    ['admin sign-in', () => T.renderAdminLoginPage(chrome, { bootstrapMode: false })],
    ['admin dashboard', () => T.renderAdminDashboardPage(chrome, { name: 'Narges' })],
  ];
  const rendered = {};
  for (const [name, fn] of pages) {
    await check('page renders + inline scripts parse: ' + name, () => {
      const html = fn(); assert(typeof html === 'string' && html.length > 500, 'no html'); rendered[name] = html;
      inlineScriptsParse(html, name);
      if (!name.startsWith('admin')) assert.equal((html.match(/rel="canonical"/g) || []).length <= 1, true, 'more than one canonical');
    });
  }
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
    assert(!locs.some((u) => /admin|client-portal|vow-access|confirm|\/api\//.test(u)), 'private page listed');
    const r = await T.robotsResponse().text(); assert(r.includes('Sitemap: https://ottawaidealhomes.ca/sitemap.xml') && r.includes('Disallow: /admin'));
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
    for (const k of ['$2,000', 'Conditions apply', 'Royal LePage Team Realty, Brokerage', '/buyers/terms', 'paid after closing', 'Buyer Representation Agreement', 'Not intended to solicit', 'calendly.com/ottawaidealhomes/consultation?a1=Ideal%20Buyer%20Program', 'id="ibp-guide-form"', '/api/buyers/guide'])
      assert(b.includes(k), '/buyers missing ' + k);
    for (const k of ['$2,000', 'Conditions apply', 'Royal LePage Team Realty, Brokerage', '$[X]', '[Effective date]', '[Broker of Record name]', 'Twelve points', 'Not intended to solicit'])
      assert(t.includes(k), '/buyers/terms missing ' + k);
    // the page body (between header and footer) must never use the words the proposal forbids
    for (const [name, html] of [['buyers', b], ['buyers terms', t]]) {
      const body = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
      for (const w of ['cash back', 'cashback', 'free money', 'guaranteed']) assert(!body.toLowerCase().includes(w), name + ' uses the banned word "' + w + '"');
    }
    // the hero states the amount and the timing before the first button (above the fold on a phone)
    const hero = b.slice(b.indexOf('<section class="ibp-hero">'), b.indexOf('class="ibp-cta-row"'));
    assert(hero.includes('$2,000') && hero.includes('paid after closing'), 'amount/timing not in the hero above the buttons');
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
    assert(!block.includes('`') && !block.includes('${') && !block.includes('\\'), 'template-literal hazard in the Video Studio JS block');
  });
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (!fail) fs.writeFileSync(OK, new Date().toISOString());
  process.exit(fail ? 1 : 0);
})();
