// Visibility A + B smoke checks (2026-11-24), run by smoke.cjs. They only run when _checks/patch_vis_ab.py has been
// applied to the worker.js under test; otherwise one SKIP line and no checks.
// The placeholder gate FAILS on the real worker.js (the file deploy.sh uploads) while any VIS_FACTS value still
// starts "__CONFIRM__", so an unfinished graph cannot ship; on a copy it passes and lists what is left.
const SITE = 'https://ottawaidealhomes.ca';

module.exports = async function visSmoke({ check, ctx, vm, assert, src, realFile }) {
  const names = ['VIS_FACTS', 'VIS_JSONLD_HTML', 'VIS_SAME_AS', 'FALLBACK_CHROME', 'OG_IMAGE_URL', 'LISTING_MEDIA_SEED_HASHES', 'stripPageSpecificHead', 'getSharedChrome', 'ogTags',
    'renderHomePage', 'renderNargesPage', 'renderFAQPage', 'renderAboutPage', 'renderListingDetailPage', 'MY_LISTINGS', 'listingFacts', 'renderBlogPostPage', 'blogNormalizePost', 'renderBlogPage', 'VIS_HOME_TITLE', 'VIS_HOME_DESCRIPTION', 'VIS_BROKERAGE_FOOTER_HTML', 'VIS_TAGLINE', 'VIS_IS_REALTOR', 'VIS_BROKERAGE_DISCLOSURE', 'FAQ_CATEGORIES', 'VIS_PUBLIC_TITLE', 'VIS_EDUCATION', 'visFooterFixes'];
  const V = new vm.Script('({' + names.map((n) => `${n}: typeof ${n} === "undefined" ? undefined : ${n}`).join(',') + '})').runInContext(ctx);
  if (!V.VIS_FACTS) {
    console.log('  SKIP  Visibility A+B: not applied to this worker.js (see _checks/patch_vis_ab.py)');
    return;
  }
  const CONFIRM = '__CONFIRM__';
  const unconfirmed = (o, at) => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? unconfirmed(v, at + k + '.') : (typeof v === 'string' && v.startsWith(CONFIRM) ? [at + k] : [])));
  const todo = unconfirmed(V.VIS_FACTS, '');
  const bare = (u) => (typeof u === 'string' && u.startsWith(CONFIRM) ? u.slice(CONFIRM.length) : u);
  const ldBlocks = (html) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
  const meta = (html, attr, key) => { const m = new RegExp('<meta ' + attr + '="' + key.replace(/[:]/g, '[:]') + '" content="([^"]*)"').exec(html); return m ? m[1] : null; };
  const urlsIn = (node, out) => {
    if (Array.isArray(node)) node.forEach((n) => urlsIn(n, out));
    else if (node && typeof node === 'object') for (const [k, v] of Object.entries(node)) { if (['url', 'image', 'logo', 'sameAs', '@id'].includes(k)) [].concat(v).forEach((x) => typeof x === 'string' && out.push(x)); urlsIn(v, out); }
    return out;
  };
  const keysIn = (node, out) => { if (node && typeof node === 'object') for (const [k, v] of Object.entries(node)) { out.add(k); keysIn(v, out); } return out; };

  // Chrome built from a WordPress head that still carries WordPress's own http:// graph.
  const savedFetch = ctx.fetch;
  const wpHead = '<html><head><title>x</title><script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"Organization","@id":"http://ottawaidealhomes.ca/#organization","logo":{"url":"https://ottawaidealhomes.ca/wp-content/uploads/2026/08/oih-logo.png"}}]}</script></head>'
    + '<body><footer class="wp-block-template-part"><div class="wp-block-group"><p class="has-text-align-center has-small-font-size wp-block-paragraph">Powered by</p></div></footer></body></html>';
  ctx.fetch = async () => new Response(wpHead);
  let chrome;
  try { chrome = await V.getSharedChrome(); } finally { ctx.fetch = savedFetch; }

  const pages = { '/': V.renderHomePage(chrome), '/narges': V.renderNargesPage(chrome), '/about': V.renderAboutPage(chrome) };
  if (typeof V.renderBlogPostPage === 'function') {
    const post = V.blogNormalizePost({ id: 225, date: '2026-11-24T01:56:40', date_gmt: '2026-11-24T06:56:40', modified_gmt: '2026-11-24T06:56:40', slug: 'why-isnt-my-ottawa-home-selling',
      title: { rendered: 'Why Isn&#8217;t My Ottawa Home Selling?' }, excerpt: { rendered: '<p>Price, presentation or exposure.</p>' }, content: { rendered: '<p>Body</p>' }, categories: [], jetpack_featured_media_url: '' }, new Map());
    pages['/blog/<slug>'] = V.renderBlogPostPage(chrome, Object.assign(post, { likeCount: 0, comments: [] }));
  }

  await check('Visibility A: one entity graph (Person/RealEstateAgent/Organization) on /, /narges, /about' + (pages['/blog/<slug>'] ? ', a blog post' : '') + '; scraped WordPress graph gone', () => {
    assert(!chrome.headExtra.includes('#organization') && !chrome.headExtra.includes('oih-logo.png'), 'scraped WordPress graph survived in headExtra');
    assert.equal((V.FALLBACK_CHROME.headExtra.match(/"@graph"/g) || []).length, 1, 'fallback chrome has no graph');
    for (const [p, html] of Object.entries(pages)) {
      const blocks = ldBlocks(html);
      const graphs = blocks.filter((b) => b['@graph']);
      assert.equal(graphs.length, 1, p + ': expected exactly one @graph, got ' + graphs.length);
      const g = graphs[0]['@graph'];
      const byId = Object.fromEntries(g.map((n) => [n['@id'], n]));
      const person = byId[SITE + '/#narges'], biz = byId[SITE + '/#business'], brk = byId[SITE + '/#brokerage'];
      assert(person && person['@type'] === 'Person' && biz && biz['@type'] === 'RealEstateAgent' && brk && brk['@type'] === 'Organization', p + ': nodes/@ids');
      assert.deepEqual(person.knowsLanguage, ['en', 'fa']); assert.deepEqual(biz.knowsLanguage, ['en', 'fa']);
      assert(!('address' in person), p + ': Person must not carry an address');
      assert.equal(person.worksFor['@id'], brk['@id']); assert.equal(biz.founder['@id'], person['@id']); assert.equal(biz.parentOrganization['@id'], brk['@id']);
      assert.equal(person.telephone, '+1-613-263-4943'); assert.equal(biz.address.streetAddress, V.VIS_FACTS.addressStreet); assert.equal(biz.address.postalCode, V.VIS_FACTS.addressPostal); assert.ok(/1723 Carling Avenue/.test(biz.address.streetAddress)); assert.equal(biz.address.addressLocality, 'Ottawa');
      assert.equal(graphs[0]['@context'], 'https://schema.org');
      for (const u of urlsIn(blocks, [])) assert(/^https:\/\//.test(bare(u)), p + ': non-https URL ' + u);
      const keys = new Set(); blocks.forEach((b) => keysIn(b, keys));
      assert(!keys.has('aggregateRating') && !keys.has('review'), p + ': rating/review markup');
      assert(!html.includes('ottawaidealhomes.ca/#organization'), p + ': old WordPress @id');
      if (p === '/blog/<slug>') {
        const art = blocks.find((b) => b['@type'] === 'Article');
        assert(art && art.author['@id'] === SITE + '/#narges' && art.publisher['@id'] === SITE + '/#business', 'Article author/publisher must point at the graph @ids');
      }
    }
    assert.deepEqual(V.VIS_SAME_AS.filter((u) => !/^https:\/\//.test(u)), []);
  });

  await check('Visibility A: /narges ProfilePage -> #narges; FAQPage and RealEstateListing blocks kept', () => {
    const prof = ldBlocks(pages['/narges']).find((b) => b['@type'] === 'ProfilePage');
    assert(prof && prof.mainEntity['@id'] === SITE + '/#narges' && prof.url === SITE + '/narges', 'ProfilePage');
    assert(!ldBlocks(pages['/']).some((b) => b['@type'] === 'ProfilePage'), 'ProfilePage must be /narges only');
    const faq = V.renderFAQPage(chrome); assert(ldBlocks(faq).some((b) => b['@type'] === 'FAQPage'), 'FAQPage gone');
    const m = V.MY_LISTINGS[0]; const listing = V.renderListingDetailPage(chrome, m, V.listingFacts(m, null));
    assert(ldBlocks(listing).some((b) => b['@type'] === 'RealEstateListing'), 'RealEstateListing gone');
  });

  await check('Visibility B: share images: /narges = 1200x630 portrait card, default = 1200x630 OIH card, wordpress.com 600x315 PNG gone', () => {
    const n = pages['/narges'];
    assert.equal(meta(n, 'property', 'og:image'), V.VIS_FACTS.portraitCard); assert.equal(meta(n, 'name', 'twitter:image'), V.VIS_FACTS.portraitCard);
    assert.equal(meta(n, 'property', 'og:image:width'), '1200'); assert.equal(meta(n, 'property', 'og:image:height'), '630');
    for (const p of ['/', '/about']) {
      const h = pages[p];
      assert.equal(meta(h, 'property', 'og:image'), V.VIS_FACTS.defaultShareImage, p); assert.equal(meta(h, 'name', 'twitter:image'), V.VIS_FACTS.defaultShareImage, p);
      assert.equal(meta(h, 'property', 'og:image:width'), '1200', p); assert.equal(meta(h, 'property', 'og:image:height'), '630', p);
    }
    assert.equal(V.OG_IMAGE_URL, V.VIS_FACTS.defaultShareImage);
    for (const k of ['portraitSquare', 'portraitCard', 'logo', 'defaultShareImage']) assert(/^https:\/\/ottawaidealhomes\.ca\/media\/[a-z0-9.-]+$/.test(bare(V.VIS_FACTS[k])), k + ' must be a first-party /media/ URL');
    for (const h of Object.values(pages)) assert(!h.includes('oih-og-image-1.png') && !h.includes('content="600"'), 'old 600x315 share image still used');
    const custom = V.ogTags({ title: 't', description: 'd', path: '/x', image: 'https://example.com/a.jpg?x=1&y=2' });
    assert(custom.includes('content="https://example.com/a.jpg?x=1&amp;y=2"') && !custom.includes('og:image:width'), 'a page image gets no invented size, and is escaped');
  });

  await check('Visibility H: homepage title/description/H1 have no trusted/expert/best and no years claim; facts come from VIS_FACTS', () => {
    const h = pages['/'];
    const title = (/<title>([\s\S]*?)<\/title>/.exec(h) || [])[1] || '';
    const desc = meta(h, 'name', 'description'); const ogT = meta(h, 'property', 'og:title'); const ogD = meta(h, 'property', 'og:description');
    const h1 = (/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(h) || [])[1] || '';
    const intro = (/<\/h1>\s*<p[^>]*>([\s\S]*?)<\/p>/.exec(h) || [])[1] || '';
    assert(title.includes('Narges Shahsavarani, Ottawa Real Estate') && title.startsWith('Ottawa Ideal Homes |'), 'title: ' + title);
    assert.equal(ogT, title.replace(/&amp;/g, '&')); assert.equal(desc, ogD);
    for (const [label, text] of [['title', title], ['description', desc], ['og:title', ogT], ['H1', h1], ['intro', intro]]) {
      assert(text, label + ' missing');
      assert(!/\b(trusted|expert|experts|best)\b/i.test(text), label + ' uses trusted/expert/best: ' + text);
      assert(!/\b[0-9]+\s*\+?\s*years?\b/i.test(text), label + ' makes a years claim: ' + text);
    }
    for (const k of ['brokerageName', 'languagesLine']) assert(desc.includes(V.VIS_FACTS[k].replace(/&/g, '&amp;')), 'description must be built from VIS_FACTS.' + k);
    assert(desc.includes('Narges Shahsavarani, ' + V.VIS_PUBLIC_TITLE + ' with ' + V.VIS_FACTS.brokerageName), 'public title beside the brokerage name: ' + desc);
    assert(desc.includes('Narges Shahsavarani') && desc.includes('Ottawa'), 'description');
    assert.equal(h1, V.VIS_TAGLINE.replace(/&/g, '&amp;')); assert(!V.VIS_FACTS.homepageHeadline.startsWith(CONFIRM), 'headline template is filled, for Roozbeh to approve');
    assert(V.VIS_TAGLINE.endsWith(V.VIS_FACTS.languagesLine) && V.VIS_FACTS.homepageHeadline.includes('{languages}'), 'the languages part of the H1 comes from the gated languagesLine');
    // the old tagline is gone from the head, the body and every JSON-LD block; RealEstateAgent.description = the new line
    for (const [p, html] of Object.entries(pages)) {
      assert(!/Trusted Ottawa Real Estate Expert/i.test(html), p + ': old tagline still present');
      for (const b of ldBlocks(html)) assert(!/trusted|expert/i.test(JSON.stringify(b)), p + ': trusted/expert in JSON-LD');
    }
    const g = ldBlocks(h).find((b) => b['@graph'])['@graph'];
    assert.equal(g.find((n) => n['@type'] === 'RealEstateAgent').description, V.VIS_TAGLINE);
    assert.equal((h.match(/<meta name="description"/g) || []).length, 1, 'exactly one meta description on /');
  });

  await check('Visibility H: RECO brokerage line exactly once in the footer of /, /faq, /blog, /narges' + (pages['/blog/<slug>'] ? ', a blog post' : '') + ' and the fallback chrome (corrected order, never split); built from VIS_FACTS', async () => {
    const line = V.VIS_BROKERAGE_FOOTER_HTML;
    const RIGHT = 'Royal LePage Team Realty, Brokerage, Independently Owned and Operated', SPLIT = 'Independently Owned and Operated, Brokerage';
    assert.equal(V.VIS_BROKERAGE_DISCLOSURE, RIGHT);
    assert(line.includes('Narges Shahsavarani, ' + V.VIS_PUBLIC_TITLE + ' &middot; ' + RIGHT), 'name, public title and the corrected brokerage string in one footer line');
    for (const k of ['addressStreet', 'addressPostal']) assert(line.includes(V.VIS_FACTS[k].replace(/&/g, '&amp;')), 'footer line must use VIS_FACTS.' + k);
    assert(line.includes('Narges Shahsavarani, ') && /Brokerage/.test(V.VIS_FACTS.brokerageName) && /font-size:1[3-9]px/.test(line), 'name, "Brokerage", >= 13px');
    const all = Object.assign({ '/faq': V.renderFAQPage(chrome), '/blog': V.renderBlogPage(chrome, []), 'fallback chrome': V.FALLBACK_CHROME.footer }, pages);
    for (const p of ['/', '/faq', '/blog', '/narges', '/blog/<slug>', 'fallback chrome', '/about']) {
      if (!all[p]) continue;
      assert.equal((all[p].match(/class="oih-ftr-brokerage"/g) || []).length, 1, p + ': brokerage line count');
      const f = all[p].indexOf('<footer'); const b = all[p].indexOf('class="oih-ftr-brokerage"'); const e = all[p].indexOf('</footer>');
      assert(f !== -1 && f < b && b < e, p + ': brokerage line must sit inside the footer');
    }
    assert(chrome.footer.indexOf('oih-ftr-brokerage') < chrome.footer.indexOf('Rate Us on Google') && chrome.footer.indexOf('Rate Us on Google') < chrome.footer.indexOf('Powered by'), 'live chrome: brokerage line above the review button, above Powered by');
    for (const [p, html] of Object.entries(all)) {
      assert.equal(html.split(RIGHT).length - 1, 1, p + ': corrected brokerage string must appear exactly once');
      assert(!html.includes(SPLIT), p + ': split brokerage form present');
    }
    // Served pages carry the Royal LePage badge too (maybeInjectLiveChatWidget): still exactly one statement, never split.
    const saved = ctx.fetch; ctx.fetch = async () => new Response(wpHead);
    try {
      for (const p of ['/', '/faq', '/narges']) {
        const r = await ctx.__wk.fetch(new Request(SITE + p), { BLOG_KV: { get: async () => null, put: async () => {}, delete: async () => {}, list: async () => ({ keys: [] }) } }, { waitUntil() {}, passThroughOnException() {} });
        const html = await r.text();
        assert(html.includes('id="oih-rlp-badge"'), p + ': badge not injected');
        assert.equal(html.split(RIGHT).length - 1, 1, p + ' (served): corrected brokerage string count'); assert(!html.includes(SPLIT), p + ' (served): split form present');
      }
    } finally { ctx.fetch = saved; }
    // No patch marker may reach visible page text (a "//" marker inside an HTML template renders as text).
    for (const [p, html] of Object.entries(all)) {
      const visible = html.replace(/<!--[\s\S]*?-->/g, '').replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');
      const m = /[A-Z0-9-]{3,}:(BEGIN|END) [a-z0-9-]+/.exec(visible);
      assert(!m, p + ': patch marker visible on the page: ' + (m && m[0]));
    }
  });

  await check('Visibility H: REALTOR® switch: creaMember "yes" keeps today\'s wording; "no" (evaluated on a copy) swaps /narges and the /faq answer to her registered title', async () => {
    const who = (cats) => { for (const c of cats) for (const it of (c.items || c.questions || c.faqs || [])) if (/Who is Narges Shahsavarani/.test(it.q)) return it.a; return null; };
    assert(V.VIS_IS_REALTOR, 'placeholder or "yes" must keep REALTOR®');
    const n = pages['/narges'];
    for (const k of ['Founder &amp; CEO, Ottawa Ideal Homes<br>REALTOR®, Royal LePage Team Realty, Brokerage</p>', 'Alongside her work as a REALTOR® with Royal LePage Team Realty, Brokerage, she has', 'content="Founder &amp; CEO of Ottawa Ideal Homes, REALTOR® with Royal LePage Team Realty, Brokerage — ']) assert(n.includes(k), 'yes: missing ' + k);
    assert(/^Narges is a REALTOR® with Royal LePage Team Realty, Brokerage\. She has /.test(who(V.FAQ_CATEGORIES)), 'yes: FAQ answer: ' + who(V.FAQ_CATEGORIES));
    const mark = 'creaMember: "' + V.VIS_FACTS.creaMember + '"'; assert(src.includes(mark), 'creaMember line not found in the source');
    const c2 = { console, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, crypto: ctx.crypto, btoa: ctx.btoa, atob: ctx.atob, setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: {} }, fetch: async () => new Response(wpHead) };
    c2.globalThis = c2; vm.createContext(c2);
    new vm.Script(src.replace(mark, 'creaMember: "no"').replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__N = { renderNargesPage, renderFAQPage, getSharedChrome, FAQ_CATEGORIES, VIS_IS_REALTOR, VIS_FACTS };', { filename: 'worker-no.js' }).runInContext(c2);
    const N = c2.__N; assert.equal(N.VIS_IS_REALTOR, false);
    const ch2 = await N.getSharedChrome(); const n2 = N.renderNargesPage(ch2); const f2 = N.renderFAQPage(ch2);
    assert(!/REALTOR/.test(n2), 'no: /narges still says REALTOR');
    const t = N.VIS_FACTS.personJobTitle;
    assert(n2.includes('Founder &amp; CEO, Ottawa Ideal Homes<br>' + t.replace(/&/g, '&amp;') + ', Royal LePage Team Realty, Brokerage</p>') && n2.includes('Alongside her work as a ' + t + ' with Royal LePage Team Realty, Brokerage, she has'), 'no: /narges wording');
    assert(n2.includes('content="Founder &amp; CEO of Ottawa Ideal Homes, ' + t + ' with Royal LePage Team Realty, Brokerage — analytical'), 'no: /narges meta description');
    const a2 = who(N.FAQ_CATEGORIES); assert(a2.startsWith('Narges is a ' + t + ' with Royal LePage Team Realty, Brokerage. She has ') && !/REALTOR/.test(a2), 'no: FAQ answer');
    const fq = ldBlocks(f2).find((b) => b['@type'] === 'FAQPage'); const ent = fq.mainEntity.find((q) => /Who is Narges Shahsavarani/.test(q.name));
    assert(ent && !/REALTOR/.test(JSON.stringify(ent)), 'no: FAQPage JSON-LD answer still says REALTOR');
    for (const b of ldBlocks(n2)) assert(!/REALTOR/.test(JSON.stringify(b)), 'no: JSON-LD on /narges says REALTOR');
  });

  await check('Visibility, claims hygiene rows 22/23: /narges meta states investment years (or registration year), bio drops "a rare combination", P.Eng. only while pEngLicensed is yes', async () => {
    const n = pages['/narges']; const F = V.VIS_FACTS;
    const meta = (/<meta property="og:description" content="([^"]*)"/.exec(n) || [])[1] || '';
    assert(!/20 years of Ottawa real estate/.test(n), 'old "20 years of Ottawa real estate" claim still on /narges');
    assert(!/rare combination/.test(n), '"a rare combination" still on /narges');
    if (F.yearsInvesting) assert(meta.includes('analytical rigour, genuine warmth, and ' + F.yearsInvesting + ' years of investment experience in Ottawa.'), 'meta with years: ' + meta);
    assert(n.includes('Narges brings analytical rigour and genuine warmth to Ottawa real estate.'), 'bio opening');
    const pengOn = F.pEngLicensed.split('__CONFIRM__').join('').toLowerCase() !== 'no';
    assert.equal(/P\.Eng/.test(n), pengOn, 'P.Eng. must follow pEngLicensed');
    // Fallback / "no" answers, evaluated on a copy: no number, registration year, no P.Eng.
    const swap = (txt, k, v) => { const m = k + ': "' + F[k] + '"'; assert(txt.includes(m), k + ' line not found'); return txt.replace(m, k + ': "' + v + '"'); };
    let alt = swap(swap(swap(src, 'yearsInvesting', ''), 'pEngLicensed', 'no'), 'licensedSince', '2021');
    const c3 = { console, URL, URLSearchParams, TextEncoder, TextDecoder, Response, Request, Headers, crypto: ctx.crypto, btoa: ctx.btoa, atob: ctx.atob, setTimeout, clearTimeout, setInterval, clearInterval, caches: { default: {} }, fetch: async () => new Response(wpHead) };
    c3.globalThis = c3; vm.createContext(c3);
    new vm.Script(alt.replace('export default {', 'globalThis.__wk = {') + '\nglobalThis.__A = { renderNargesPage, getSharedChrome };', { filename: 'worker-fallback.js' }).runInContext(c3);
    const n3 = c3.__A.renderNargesPage(await c3.__A.getSharedChrome());
    const m3 = (/<meta property="og:description" content="([^"]*)"/.exec(n3) || [])[1] || '';
    assert(m3.endsWith('with Royal LePage Team Realty, Brokerage since 2021 — analytical rigour and genuine warmth.') && !/years/.test(m3), 'fallback meta: ' + m3);
    assert(n3.includes('an engineering background, an MBA and a PhD in Management from Carleton University') && !/P\.Eng/.test(n3), 'P.Eng. "no": /narges must not show P.Eng.');
  });

  await check('Visibility, final facts (2026-11-25) on the lines vis owns: /narges, the FAQ "Who is Narges" answer, the footer', async () => {
    const F = V.VIS_FACTS;
    // The vis add-on (_checks/patch_vis_addon.py, VIS_ADDON record) adds the 2022 award and Monday-Friday hours; its exact
    // strings are checked in smoke_vis_addon.cjs, so they are lifted out here and everything else stays banned.
    const addon = new vm.Script('typeof VIS_ADDON === "undefined" ? undefined : VIS_ADDON').runInContext(ctx);
    const banned = [/P\.Eng/, /Professional Engineer/, /Information Management/, /\(2014\)/, /Sprott/, /licensed since/i, /since 2021/, /Sales Achievement/, /Red Diamond/, /20 years/, /rare combination/, /co-founder of NRGTech/i];
    let n = pages['/narges'].replace(/<script[\s\S]*?<\/script>/gi, (m) => (/ld\+json/.test(m) ? m : ''));
    if (addon) n = n.split(JSON.stringify(addon.award)).join('""');
    // bio paragraph 2 (award sentence, Nepean years) is patch_claims_hygiene.py's line (row 24): checked there
    const p2 = (/<p[^>]*>As Founder &amp; CEO of Ottawa Ideal Homes, Narges[\s\S]*?<\/p>/.exec(n) || [''])[0];
    const nv = n.replace(p2, '');
    for (const re of banned) assert(!re.test(nv), '/narges (vis-owned text) still matches ' + re);
    if (F.yearsInvesting) assert(n.includes(F.yearsInvesting + ' years of investment experience'), '/narges years wording');
    const who = (() => { for (const c of V.FAQ_CATEGORIES) for (const it of c.items || []) if (/Who is Narges Shahsavarani/.test(it.q)) return it.a; })();
    for (const re of banned) assert(!re.test(who), 'FAQ "Who is Narges" still matches ' + re);
    assert(who.includes(V.VIS_EDUCATION), 'FAQ education wording');
    // footer: the WordPress template's hours become VIS_FACTS.officeHours; the facts sheet has no award, no openingHours
    const fixed = V.visFooterFixes('<div style="margin-bottom:10px">Monday to Friday<br>8am to 5pm</div>');
    assert.equal(fixed, '<div style="margin-bottom:10px">' + F.officeHours + '</div>');
    const g = ldBlocks(pages['/']).find((b) => b['@graph']); const txt = JSON.stringify(g);
    if (!addon) assert(!/openingHours/.test(txt) && !/"award"/.test(txt), 'no openingHours / award in the graph');
    else assert.equal((txt.match(/"award"/g) || []).length, 1, 'the add-on adds exactly one award (Person)');
    const person = g['@graph'].find((x) => x['@type'] === 'Person');
    assert.equal(person.jobTitle, 'Sales Representative'); assert.deepEqual(person.alternateName, ['نرگس شاهسوارانی']);
    assert.deepEqual(person.image, ['https://ottawaidealhomes.ca/media/narges-square-1200.jpg', 'https://ottawaidealhomes.ca/media/narges-share-1200x630.jpg']);
    assert.deepEqual(V.VIS_SAME_AS, ['https://www.instagram.com/ottawaidealhomes/', 'https://www.youtube.com/@ottawaidealhomes', 'https://www.facebook.com/Ottawaidealhomes', 'https://www.royallepage.ca/en/agent/ontario/ottawa/narges-shahsavarani/75007/', 'https://www.realtor.ca/agent/2135650/narges-shahsavarani-1723-carling-avenue-suite-1-ottawa-ontario-k2a1c8', 'https://iranianagent.com/agent/narges-shahsavarani']);
  });

  await check('Visibility A+B: placeholder gate (fails on the real worker.js while a VIS_FACTS value starts __CONFIRM__); seed route takes only real hashes', () => {
    for (const [name, hash] of Object.entries(V.VIS_FACTS.mediaSeedHashes)) {
      assert.equal(Object.prototype.hasOwnProperty.call(V.LISTING_MEDIA_SEED_HASHES, name), /^[0-9a-f]{64}$/.test(hash), name + ': seed registration');
    }
    if (todo.length) {
      if (realFile) throw new Error('VIS_FACTS still has ' + todo.length + ' __CONFIRM__ placeholder(s): ' + todo.join(', ') + ' -- fill them in _checks/patch_vis_ab.py and re-apply with --strict');
      console.log('        (copy, so allowed: ' + todo.length + ' placeholder(s) left: ' + todo.join(', ') + ')');
    }
  });
};
