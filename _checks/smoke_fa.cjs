// OIH /fa (Persian page) + Persian FAQ smoke checks (2026-11-29), run by smoke.cjs.
// They only run when _checks/patch_oih_fa_page.py has been applied to the worker.js under test (renderFaPage exists);
// otherwise one SKIP line and no checks, so live d145b45b still passes the suite.
// Everything goes through the real Worker entry point (ctx.__wk.fetch) with an empty in-memory BLOG_KV.
'use strict';
const SITE = 'https://ottawaidealhomes.ca';

module.exports = async function faSmoke({ check, ctx, vm, assert, src, inlineScriptsParse }) {
  const X = new vm.Script(`({ render: typeof renderFaPage === "undefined" ? undefined : renderFaPage,
    FA_PAGE: typeof FA_PAGE === "undefined" ? undefined : FA_PAGE,
    FAQ_CATEGORIES: typeof FAQ_CATEGORIES === "undefined" ? undefined : FAQ_CATEGORIES,
    getSharedChrome: typeof getSharedChrome === "undefined" ? undefined : getSharedChrome,
    sitemapResponse: typeof sitemapResponse === "undefined" ? undefined : sitemapResponse,
    consult: typeof OIH_CONSULTATION_URL === "undefined" ? undefined : OIH_CONSULTATION_URL })`).runInContext(ctx);
  if (typeof X.render !== 'function') {
    console.log('  SKIP  OIH /fa Persian page: not applied to this worker.js (see _checks/patch_oih_fa_page.py)');
    return;
  }
  const kv = { get: async () => null, put: async () => {}, delete: async () => {}, list: async () => ({ keys: [] }), getWithMetadata: async () => ({ value: null }) };
  const saved = ctx.fetch;
  ctx.fetch = async (u) => (String(u).includes('public-api.wordpress.com') ? new Response('[]', { headers: { 'x-wp-totalpages': '1' } })
    : new Response('<html><head></head><body><footer class="wp-block-template-part"><p>f</p></footer></body></html>'));
  const go = async (p, method) => {
    const r = await ctx.__wk.fetch(new Request(SITE + p, { method: method || 'GET', redirect: 'manual' }), { BLOG_KV: kv }, { waitUntil() {}, passThroughOnException() {} });
    const html = method === 'HEAD' ? '' : await r.text();
    return { status: r.status, html, loc: r.headers.get('location'), ct: r.headers.get('content-type') || '' };
  };
  const ld = (html) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
  const nodes = (blocks) => blocks.flatMap((b) => (b['@graph'] ? b['@graph'] : [b]));
  const strip = (h) => h.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
  const mainOf = (html) => { const m = html.match(/<main class="fa-wrap" id="main">([\s\S]*?)<\/main>/); assert(m, 'no <main>'); return m[1]; };
  const about = X.FAQ_CATEGORIES.find((c) => c.id === 'about');
  const faItems = (about && about.fa) || [];
  const onPage = faItems.filter((it) => X.FA_PAGE.faqSkip.indexOf(it.id) === -1);
  try {
    const fa = await go('/fa');
    const chrome = await X.getSharedChrome();

    await check('FA page: GET /fa is 200 HTML, <html lang="fa" dir="rtl">, title + meta description from the copy, inline scripts parse', async () => {
      assert.equal(fa.status, 200); assert(fa.ct.includes('text/html'), fa.ct);
      assert(fa.html.startsWith('<!doctype html>\n<html lang="fa" dir="rtl">'), 'html lang/dir');
      assert(fa.html.includes('<title>نرگس شاهسوارانی | مشاور املاک فارسی‌زبان در اتاوا</title>'), 'title');
      assert(fa.html.includes('<meta name="description" content="' + X.FA_PAGE.description + '"'), 'meta description');
      assert(X.FA_PAGE.description.length <= 155, 'description length');
      assert(!fa.html.includes('PAGE NOT FOUND') && !fa.html.includes('<link rel="canonical" href="https://ottawaidealhomes.ca/hai"'), 'fell through to the catch-all');
      const n = inlineScriptsParse(fa.html, '/fa'); assert(n >= 1, 'chrome/widget scripts expected');
    });

    await check('FA page: one canonical (/fa), og:url /fa, og/twitter image = narges-share-1200x630.jpg, hreflang pair fa <-> en (/narges) on both pages', async () => {
      assert.deepEqual([...fa.html.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map((m) => m[1]), [SITE + '/fa']);
      assert(fa.html.includes('<meta property="og:url" content="' + SITE + '/fa" />'), 'og:url');
      for (const k of ['property="og:image"', 'name="twitter:image"']) assert(fa.html.includes('<meta ' + k + ' content="' + SITE + '/media/narges-share-1200x630.jpg" />'), k);
      assert(fa.html.includes('<meta property="og:title" content="نرگس شاهسوارانی، مشاور املاک فارسی‌زبان شما در اتاوا" />'), 'og:title');
      const pair = (h) => [...h.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)" \/>/g)].map((m) => m[1] + '=' + m[2]).sort();
      const want = ['en=' + SITE + '/narges', 'fa=' + SITE + '/fa'];
      assert.deepEqual(pair(fa.html), want, '/fa hreflang');
      const n = await go('/narges'); assert.equal(n.status, 200); assert.deepEqual(pair(n.html), want, '/narges hreflang');
      inlineScriptsParse(n.html, '/narges');
    });

    await check('FA page: shared header and footer exactly as on every page (FALLBACK_NAV header), wrapped dir="ltr"; no NRGTech in the page content', () => {
      assert(fa.html.includes('<div class="fa-chrome" dir="ltr" lang="en">\n' + chrome.header + '\n</div>'), 'header');
      assert(fa.html.includes('<div class="fa-chrome" dir="ltr" lang="en">\n' + chrome.footer + '\n</div>'), 'footer');
      const main = mainOf(fa.html);
      assert(!/nrg\s*tech/i.test(main) && !/nrg\s*tech/i.test(JSON.stringify(ld(fa.html).filter((b) => b['@graph'] && b['@graph'].some((n) => n['@type'] === 'ProfilePage')))), 'NRGTech on /fa');
      assert(!/<script/i.test(main), 'the page content has no script');
    });

    await check('FA page: one CTA, the plain consultation URL (no a1); no incentive, gift or program offer on the page', () => {
      const btns = [...fa.html.matchAll(/<a class="fa-btn" href="([^"]+)"/g)].map((m) => m[1]);
      assert.deepEqual(btns, [X.consult]); assert.equal(X.consult, 'https://calendly.com/ottawaidealhomes/consultation');
      assert.equal((fa.html.match(/class="fa-btn"/g) || []).length, 1, 'button count');
      const main = mainOf(fa.html);
      assert(!/calendly\.com[^"\s<]*\?/.test(main) && !/a1=/.test(main), 'pre-filled Calendly link');
      for (const re of [/Ideal Buyer Program/, /Welcome Home Gift/i, /\$\s?2,000/, /۲٬۰۰۰/, /هدیه/, /gift card/i, /\/buyers["#]/]) assert(!re.test(main), 'incentive on /fa: ' + re);
    });

    await check('FA page: every Latin run in Persian text is in <bdi> (English blocks excepted); prose digits are Persian; ZWNJ kept; no backtick or ${ in the data', () => {
      let t = mainOf(fa.html)
        .replace(/<(section|p|span)\b[^>]*\blang="en"[^>]*>[\s\S]*?<\/\1>/g, ' ')
        .replace(/<bdi>[\s\S]*?<\/bdi>/g, ' ')
        .replace(/<[^>]+>/g, ' ');
      const latin = t.match(/[A-Za-z0-9À-ÿ®@]+/g);
      assert(!latin, 'Latin outside <bdi>: ' + (latin || []).slice(0, 8).join(' | '));
      assert(/[۰-۹]/.test(mainOf(fa.html)), 'Persian digits');
      assert((X.FA_PAGE.mainHtml.match(/‌/g) || []).length > 50, 'ZWNJ (نیم‌فاصله) count');
      for (const s of [X.FA_PAGE.mainHtml, X.FA_PAGE.title, X.FA_PAGE.description, X.FA_PAGE.ogTitle].concat(faItems.flatMap((i) => [i.q, i.a]))) assert(!s.includes('`') && !s.includes('${'), 'template breaker in the data');
      assert(mainOf(fa.html).includes('«<bdi>فارسی / Persian</bdi>»'), 'booking note');
    });

    await check('FA page: copy landmarks (H1, sections 4.1-4.4, contact card, English summary lang="en" dir="ltr")', () => {
      const main = mainOf(fa.html);
      assert(main.includes('<h1>نرگس شاهسوارانی، مشاور املاک فارسی‌زبان شما در اتاوا</h1>'), 'H1');
      for (const h of ['از مهندسی و پژوهش تا مشاوره‌ی املاک', 'کل مسیر را به فارسی برایتان توضیح می‌دهم', 'اتاوا، از کاناتا تا اورلینز', 'اول یک گفت‌وگوی رایگان، بدون هیچ تعهدی']) assert(main.includes('>' + h + '</h2>'), 'H2 ' + h);
      assert(main.includes('>رزرو مشاوره‌ی رایگان</a>'), 'CTA label');
      assert(main.includes('<section class="fa-en" id="english" lang="en" dir="ltr"'), 'English summary block');
      assert(main.includes('Royal LePage Team Realty, Brokerage. Independently Owned and Operated.'), 'card disclosure');
      assert(main.includes('<bdi>1723 Carling Avenue, Ottawa, ON K2A 1C8</bdi>'), 'address');
      assert(!/P\.Eng|Professional Engineer|Information Management|2021|co-?founder/i.test(strip(main)), 'final-facts wording');
    });

    await check('FA page: JSON-LD parses; ProfilePage + Person #narges + FAQPage, inLanguage "fa"; no birthPlace/nationality; FAQPage = the visible Persian FAQ (no incentive entry)', () => {
      const blocks = ld(fa.html); const all = nodes(blocks);
      const prof = all.find((n) => n['@type'] === 'ProfilePage'); const faq = all.find((n) => n['@type'] === 'FAQPage');
      assert(prof && prof.inLanguage === 'fa' && prof.url === SITE + '/fa' && prof.mainEntity['@id'] === SITE + '/#narges', 'ProfilePage');
      const person = all.filter((n) => n['@type'] === 'Person' && n.alumniOf)[0];
      assert(person && person['@id'] === SITE + '/#narges' && person.alternateName === 'نرگس شاهسوارانی', 'Person');
      assert.deepEqual(person.knowsLanguage, ['en', 'fa']); assert.equal(person.alumniOf.name, 'Carleton University');
      assert.equal(person.address.postalCode, 'K2A 1C8'); assert.equal(person.telephone, '+1-613-263-4943');
      assert(person.jobTitle.includes('Sales Representative'), 'jobTitle');
      assert(!/birthPlace|nationality|linkedin/i.test(JSON.stringify(blocks)), 'birthPlace / nationality / LinkedIn in the JSON-LD');
      assert(faq && faq.inLanguage === 'fa' && faq.mainEntity.length === onPage.length && onPage.length === 9, 'FAQPage size ' + (faq && faq.mainEntity.length));
      assert(faq.mainEntity.every((q) => q.inLanguage === 'fa' && q.acceptedAnswer.inLanguage === 'fa' && !/[<>]/.test(q.name + q.acceptedAnswer.text)), 'Question items');
      const visible = [...mainOf(fa.html).matchAll(/<summary>([\s\S]*?)<span class="fa-arrow"/g)].map((m) => strip(m[1]));
      assert.deepEqual(faq.mainEntity.map((q) => q.name), visible, 'JSON-LD questions = visible questions');
      assert(!JSON.stringify(faq).includes('Welcome Home Gift'), 'incentive in /fa FAQPage');
    });

    await check('FA routes: HEAD /fa 200; /fa/ and /fa/?q 301 to /fa (query kept); /fa?x=1 200 with canonical /fa; /FA is not the page', async () => {
      assert.equal((await go('/fa', 'HEAD')).status, 200);
      let x = await go('/fa/'); assert.equal(x.status, 301); assert.equal(x.loc, SITE + '/fa');
      x = await go('/fa/?utm_source=ig'); assert.equal(x.status, 301); assert.equal(x.loc, SITE + '/fa?utm_source=ig');
      x = await go('/fa?x=1'); assert.equal(x.status, 200); assert(x.html.includes('<link rel="canonical" href="' + SITE + '/fa" />'));
      x = await go('/FA'); assert(!x.html.includes('<html lang="fa" dir="rtl">'), '/FA served the page');
      x = await go('/fa', 'POST'); assert(!x.html.includes('<html lang="fa" dir="rtl">'), 'POST served the page');
    });

    await check('FA sitemap: /fa listed once; no duplicates', async () => {
      const locs = [...(await X.sitemapResponse().text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
      assert.equal(locs.filter((u) => u === SITE + '/fa').length, 1); assert.equal(locs.length, new Set(locs).size);
    });

    const faq = await go('/faq');
    await check('FAQ: languages answer replaced (question kept); five new English entries; English count = hero line = meta description', () => {
      assert.equal(faq.status, 200); inlineScriptsParse(faq.html, '/faq');
      const lang = about.items.find((i) => i.q === 'What languages do you speak?');
      assert(lang && lang.a.startsWith('Narges Shahsavarani works with clients in English and Persian (Farsi).'), 'languages answer');
      assert(!faq.html.includes('We work with clients in English and Farsi (Persian). We also host'), 'old languages answer');
      for (const q of ['Are you an Iranian, Persian-speaking real estate agent in Ottawa?', 'Which brokerage is Narges Shahsavarani with?', 'We just arrived in Canada from Iran. Can you help us?', 'Can we do the whole buying or selling process in Persian?', "We're first-time buyers. How can you help?"]) {
        assert.equal(about.items.filter((i) => i.q === q).length, 1, q); assert(faq.html.includes('<summary>' + q + '<span'), 'not shown: ' + q);
      }
      const n = X.FAQ_CATEGORIES.reduce((k, c) => k + c.items.length, 0);
      assert.equal(n, 161, 'English entries');
      assert(faq.html.includes('Straight answers to ' + n + ' of the questions'), 'hero count');
      assert(faq.html.includes('<meta property="og:description" content="Answers to ' + n + ' common questions'), 'description count');
    });

    await check('FAQ: Persian sub-block (lang="fa" dir="rtl") inside the about section with entries fa-1..fa-10 in order, IBP entry included; FAQPage carries them with inLanguage "fa"', () => {
      assert.deepEqual(faItems.map((i) => i.id), ['fa-1', 'fa-2', 'fa-3', 'fa-4', 'fa-5', 'fa-6', 'fa-7', 'fa-8', 'fa-9', 'fa-10']);
      const sec = faq.html.match(/<section class="faq-section" id="about">([\s\S]*?)<\/section>/); assert(sec, 'about section');
      assert(sec[1].includes('<div class="faq-fa" id="about-fa" lang="fa" dir="rtl">'), 'sub-block');
      const ids = [...sec[1].matchAll(/<details class="faq-item" id="(fa-\d+)">/g)].map((m) => m[1]);
      assert.deepEqual(ids, faItems.map((i) => i.id));
      assert(faItems[8].q.includes('Ideal Buyer Program') && faItems[8].a.includes('۲٬۰۰۰ دلار'), 'entry 9 restored');
      assert.equal((faq.html.match(/class="faq-fa"/g) || []).length, 1, 'one Persian block');
      const fq = nodes(ld(faq.html)).find((b) => b['@type'] === 'FAQPage');
      const faQ = fq.mainEntity.filter((q) => q.inLanguage === 'fa');
      assert.equal(faQ.length, 10); assert.equal(fq.mainEntity.length, 171);
      assert(faq.html.includes('family=Vazirmatn'), 'Persian font');
    });

    await check('FAQ: Persian/English links resolve: /buyers#ibp-guide exists on /buyers; Calendly link is the plain consultation URL', async () => {
      const all = about.items.concat(faItems).map((i) => i.a).join(' ');
      const hrefs = [...all.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
      assert(hrefs.includes('/buyers#ibp-guide'), 'guide link');
      const b = await go('/buyers'); assert.equal(b.status, 200); assert(b.html.includes('id="ibp-guide"'), '/buyers#ibp-guide anchor');
      // Rome 2026-11-30 (QA F3): the Persian fa-7 answer links to the guide itself, never into the /buyers offer page.
      const fa7 = faItems.find((i) => i.id === 'fa-7'); assert(fa7 && fa7.a.includes('href="/buyer-guide"') && !/\/buyers["#]/.test(fa7.a), 'fa-7 links /buyer-guide');
      const g = await go('/buyer-guide'); assert.equal(g.status, 200, '/buyer-guide 200');
      // QA F2: entry 7 opens with the answer.
      assert(!/Yes, gladly/.test(all) && all.indexOf('\u0628\u0644\u0647\u060c \u0628\u0627 \u06a9\u0645\u0627\u0644 \u0645\u06cc\u0644') === -1, 'no Yes, gladly');
      for (const h of hrefs.filter((x) => x.startsWith('http'))) assert(h === X.consult || h.startsWith('https://www.') || h.startsWith('https://ottawaidealhomes.ca'), 'external ' + h);
      assert(hrefs.includes(X.consult), 'calendly link');
    });
  } finally { ctx.fetch = saved; }
};
