// Blog pages smoke checks (2026-11-24), run by smoke.cjs. They only run when _checks/patch_blog_pages.py has been
// applied to the worker.js under test; otherwise they print one SKIP line and add no checks.
// Everything runs through the real Worker entry point (ctx.__wk.fetch) with a mocked WordPress REST API
// (130 published posts over two WordPress pages, with and without featured images) and an in-memory BLOG_KV.
const SITE = 'https://ottawaidealhomes.ca';

module.exports = async function blogSmoke({ check, ctx, vm, assert, inlineScriptsParse }) {
  const B = new vm.Script(`({ handleBlogRoute: typeof handleBlogRoute === "undefined" ? undefined : handleBlogRoute,
    BLOG_ENGAGE_JS: typeof BLOG_ENGAGE_JS === "undefined" ? undefined : BLOG_ENGAGE_JS,
    fetchBlogPosts: typeof fetchBlogPosts === "undefined" ? undefined : fetchBlogPosts,
    sitemapResponse: typeof sitemapResponse === "undefined" ? undefined : sitemapResponse,
    blogPlainText: typeof blogPlainText === "undefined" ? undefined : blogPlainText,
    blogImageUrl: typeof blogImageUrl === "undefined" ? undefined : blogImageUrl })`).runInContext(ctx);
  if (typeof B.handleBlogRoute !== 'function') {
    console.log('  SKIP  Blog pages: not applied to this worker.js (see _checks/patch_blog_pages.py)');
    return;
  }

  // --- mock WordPress: posts 1..130 (130 newest). Every 3rd post has a featured image; every 5th post without
  // one has an image in its content; post 251 carries two categories (schedule label = the second); 99 links the old
  // workers.dev origin; 7 is a draft (public API: 401 on /posts/7, absent from lists). ---
  const WP = 'https://public-api.wordpress.com/wp/v2/sites/info7dc9d1b16a5-ruvta.wordpress.com';
  const CATS = [{ id: 1, name: 'Uncategorized' }, { id: 30256, name: 'Buying' }, { id: 11730034, name: 'Ottawa Neighbourhoods' }, { id: 793301413, name: 'Estates &amp; Downsizing' }];
  const posts = [];
  for (let i = 130; i >= 1; i--) {
    const id = i === 51 ? 251 : i;
    const day = String(1 + (i % 28)).padStart(2, '0');
    const month = String(1 + Math.floor(i / 28)).padStart(2, '0');
    const featured = i % 3 === 0 ? `https://info7dc9d1b16a5-ruvta.wordpress.com/wp-content/uploads/2026/11/photo-${i}.jpg` : '';
    let content = `<p>Body of post ${i}.</p>`;
    if (featured) content = `<p>Quick answer ${i}.</p>\n<figure class="wp-block-image size-large"><img data-orig-file="${featured}" src="${featured}?w=1024" alt="Alt text ${i} &amp; more" class="wp-image-9" /></figure>\n<h2>More</h2>`;
    else if (i % 5 === 0) content = `<p>Intro ${i}.</p><figure class="wp-block-image"><img src="https://info7dc9d1b16a5-ruvta.wordpress.com/wp-content/uploads/2026/11/inline-${i}.jpg?w=400&amp;h=300" alt="" /></figure>`;
    if (i === 99) content = '<div class="wp-block-group"><p>INSURANCE</p></div><div class="wp-block-group"><p>Body</p><a href="https://oih-ai-search.roab81.workers.dev/consultation">Book</a></div>';
    if (i === 7) continue; // draft: never in public lists
    posts.push({ id, date: `2026-${month}-${day}T09:00:00`, date_gmt: `2026-${month}-${day}T14:00:00`, modified_gmt: `2026-${month}-${day}T15:30:00`, slug: `post-${i}-title`,
      title: { rendered: `Post ${i} Home&#8217;s &amp; Title` }, excerpt: { rendered: `<p>Excerpt for ${i} [&hellip;]</p>` }, content: { rendered: content },
      categories: id === 251 ? [30256, 11730034] : (i === 100 ? [793301413] : [1]), featured_media: featured ? 9 : 0, jetpack_featured_media_url: featured, status: 'publish' });
  }
  const pick = (p, fields) => { if (!fields) return p; const o = {}; for (const f of fields.split(',')) if (f in p) o[f] = p[f]; return o; };
  const calls = [];
  let wpDown = false;
  const savedFetch = ctx.fetch;
  const wpFetch = async (u, opts) => {
    const s = String(u);
    if (!s.startsWith(WP)) return savedFetch(u, opts);
    calls.push(s);
    if (wpDown) return new Response('{"code":"down"}', { status: 503 });
    assert(opts && opts.cf && opts.cf.cacheTtl === 300, 'WordPress fetch without the 300 s cache: ' + s);
    const url = new URL(s); const q = url.searchParams; const fields = q.get('_fields');
    if (url.pathname.endsWith('/categories')) return new Response(JSON.stringify(CATS));
    const one = /\/posts\/([0-9]+)$/.exec(url.pathname);
    if (one) { const p = posts.find((x) => x.id === +one[1]); return p ? new Response(JSON.stringify(pick(p, fields))) : new Response('{"code":"rest_forbidden"}', { status: 401 }); }
    if (q.get('slug') !== null) { const sl = decodeURIComponent(q.get('slug')).toLowerCase(); return new Response(JSON.stringify(posts.filter((p) => p.slug === sl).map((p) => pick(p, fields)))); }
    if (q.get('include')) { const ids = q.get('include').split(',').map(Number); return new Response(JSON.stringify(posts.filter((p) => ids.includes(p.id)).map((p) => pick(p, fields)))); }
    const per = +q.get('per_page') || 10; const page = +q.get('page') || 1; const total = Math.ceil(posts.length / per);
    if (page > total) return new Response('{"code":"rest_post_invalid_page_number"}', { status: 400 });
    return new Response(JSON.stringify(posts.slice((page - 1) * per, page * per).map((p) => pick(p, fields))), { headers: { 'x-wp-total': String(posts.length), 'x-wp-totalpages': String(total) } });
  };
  const kvStore = { 'blog:likes:130': '4', 'blog:comments:130': JSON.stringify([{ id: 'c1', name: 'Ana <b>', text: 'Great', email: 'secret@nrgtech.ca', ts: 1 }]) };
  let kvReads = 0; const kvWrites = [];
  const kv = { get: async (k) => { kvReads++; return kvStore[k] == null ? null : kvStore[k]; }, put: async (k) => { kvWrites.push(k); }, delete: async (k) => { kvWrites.push(k); }, list: async () => ({ keys: [] }), getWithMetadata: async () => ({ value: null }) };
  const env = { BLOG_KV: kv };
  const go = async (path, method) => {
    calls.length = 0; kvReads = 0;
    const r = await ctx.__wk.fetch(new Request(SITE + path, { method: method || 'GET' }), env, { waitUntil() {}, passThroughOnException() {} });
    return { r, status: r.status, loc: r.headers.get('location'), html: r.status === 301 ? '' : await r.text(), wp: calls.slice(), kv: kvReads };
  };
  const canon = (h) => [...h.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map((m) => m[1]);
  const locations = [];
  const go301 = async (path, want) => { const x = await go(path); assert.equal(x.status, 301, path + ' status ' + x.status); assert.equal(x.loc, want, path); locations.push(x.loc); return x; };

  ctx.fetch = wpFetch;
  try {
    await check('Blog: /blog page 1 = 12 newest cards linking /blog/<slug>, featured / content-image / no-image cards, pager, counts for this page only', async () => {
      const x = await go('/blog');
      assert.equal(x.status, 200);
      const h = x.html; inlineScriptsParse(h, 'blog page 1');
      const links = [...h.matchAll(/<a class="blog-card-link" href="([^"]+)"/g)].map((m) => m[1]);
      assert.equal(links.length, 12); assert.equal(links[0], '/blog/post-130-title'); assert.equal(links[11], '/blog/post-119-title');
      assert.deepEqual(canon(h), [SITE + '/blog']);
      assert(h.includes('photo-129.jpg?w=720') && !h.includes('photo-129.jpg?w=1024'), 'featured image card (resized)');
      assert(h.includes('inline-125.jpg?w=720'), 'content-image fallback card');
      assert(/<article class="blog-card">\s*<a class="blog-card-link" href="\/blog\/post-128-title">\s*<p class="blog-date">/.test(h), 'no-image card keeps the old look');
      assert(h.includes('Page 1 of 11') && h.includes('href="/blog?page=2"') && !h.includes('rel="prev"'), 'pager');
      assert(!h.includes('modal-overlay') && !h.includes('data-modal='), 'modal still present');
      assert(h.includes('data-like data-post-id="130"') && h.includes('<span class="like-count">4</span>') && h.includes('href="/blog/post-130-title#comments-wrap-130"'), 'card counts');
      assert(h.includes('Post 130 Home&#8217;s &amp; Title') && h.includes('Excerpt for 130 …'), 'title/excerpt');
      assert.equal(x.kv, 24, 'KV reads must be 2 per card on this page only, got ' + x.kv);
      assert.equal(x.wp.length, 4, 'WordPress calls (2 list pages + categories + 1 content lookup): ' + x.wp.join(' | '));
      assert(x.wp.some((u) => u.includes('per_page=100&page=2')), 'second WordPress page not fetched');
      assert(!h.includes('secret@nrgtech.ca'), 'comment email leaked');
    });

    await check('Blog: /blog?page=2 and the last page; past the end = 404 in chrome', async () => {
      const x = await go('/blog?page=2');
      assert.equal(x.status, 200); inlineScriptsParse(x.html, 'blog page 2');
      assert.deepEqual(canon(x.html), [SITE + '/blog?page=2']);
      assert(x.html.includes('href="/blog/post-118-title"') && x.html.includes('href="/blog/post-107-title"') && !x.html.includes('href="/blog/post-119-title"'), 'page 2 slice');
      assert(x.html.includes('rel="prev" href="/blog"') && x.html.includes('href="/blog?page=3"') && x.html.includes('Page 2 of 11'), 'page 2 pager');
      assert(x.html.includes('<title>Blog — Page 2 — Ottawa Ideal Homes</title>'));
      const last = await go('/blog?page=11');
      assert.equal(last.status, 200); assert.equal((last.html.match(/class="blog-card-link"/g) || []).length, 9, '129 published posts -> 9 on page 11');
      assert(!last.html.includes('rel="next"'));
      const past = await go('/blog?page=12'); assert.equal(past.status, 404); assert(past.html.includes('noindex') && past.html.includes('href="/blog"'));
      for (const big of ['9999', '99999', '999999999999']) assert.equal((await go('/blog?page=' + big)).status, 404, 'page=' + big);
      const junk = await go('/blog?page=abc'); assert.equal(junk.status, 200); assert.deepEqual(canon(junk.html), [SITE + '/blog']);
    });

    await check('Blog: /blog/<slug> post page: canonical, OG/Twitter, Article JSON-LD, title, hero without duplicate, widgets, scripts parse', async () => {
      const x = await go('/blog/post-129-title');
      assert.equal(x.status, 200); const h = x.html; inlineScriptsParse(h, 'blog post');
      assert.deepEqual(canon(h), [SITE + '/blog/post-129-title']);
      assert(h.includes('<title>Post 129 Home’s &amp; Title &mdash; Ottawa Ideal Homes</title>'), 'page title');
      for (const k of ['<meta property="og:type" content="article" />', `<meta property="og:url" content="${SITE}/blog/post-129-title" />`, '<meta property="og:image" content="https://info7dc9d1b16a5-ruvta.wordpress.com/wp-content/uploads/2026/11/photo-129.jpg?w=1200" />',
        '<meta name="twitter:card" content="summary_large_image" />', '<meta property="og:description" content="Excerpt for 129 …" />', '<meta name="description" content="Excerpt for 129 …" />'])
        assert(h.includes(k), 'missing ' + k);
      const ld = JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(h)[1]);
      assert.equal(ld['@type'], 'Article'); assert.equal(ld.headline, 'Post 129 Home’s & Title'); assert.equal(ld.author.name, 'Narges Shahsavarani'); assert.equal(ld.publisher.name, 'Ottawa Ideal Homes');
      assert(ld.datePublished.startsWith('2026-') && ld.datePublished.endsWith('Z') && ld.dateModified.endsWith('Z')); assert.deepEqual(ld.image, ['https://info7dc9d1b16a5-ruvta.wordpress.com/wp-content/uploads/2026/11/photo-129.jpg?w=1200']);
      assert.equal(ld.mainEntityOfPage['@id'], SITE + '/blog/post-129-title');
      assert(h.includes('class="post-hero"') && h.includes('alt="Alt text 129 &amp; more"'), 'hero + its alt');
      assert.equal((h.match(/photo-129\.jpg/g) || []).length, 4, 'featured image must appear once in the page body (hero) + og/twitter/ld');
      assert(h.includes('href="/blog">&larr; Back to the blog</a>') && h.includes('data-like data-post-id="129"') && h.includes('class="comment-form" data-post-id="129"') && h.includes('data-share-url="' + SITE + '/blog/post-129-title"'), 'widgets/back link');
      assert(h.includes('<p class="post-eyebrow">UNCATEGORIZED</p>') === false && h.includes('<p class="post-eyebrow">BLOG</p>'), 'Uncategorized must never be the label');
      assert.equal(x.kv, 2); assert.equal(x.wp.length, 2, 'post + categories: ' + x.wp.join(' | '));
      assert(h.includes('id="oih-lc-widget"') || h.includes('oih-lc'), 'site-wide injections still applied');
    });

    await check('Blog: phone ergonomics: 44 px tap targets, 16 px comment inputs, short email placeholder, WordPress constrained layout flattened', async () => {
      const h = (await go('/blog/post-129-title')).html; const l = (await go('/blog')).html;
      const rule = (html, sel) => { const i = html.indexOf('  ' + sel + ' {'); assert(i !== -1, 'no CSS rule ' + sel); return html.slice(i, html.indexOf('}', i)); };
      for (const sel of ['.engage-btn', '.comment-submit', '.blog-back', '.post-back-top']) assert(/min-height:44px/.test(rule(h, sel)) && /display:inline-flex/.test(rule(h, sel)), sel + ' tap target');
      for (const sel of ['.engage-sm', '.pager-btn']) assert(/min-height:44px/.test(rule(l, sel)), sel + ' tap target');
      assert(/font-size:16px/.test(rule(h, '.comment-input, .comment-textarea')), 'comment inputs must be 16px (iOS zoom)');
      assert(h.includes('placeholder="Your email (private, never shown)"'), 'email placeholder');
      assert(h.includes('.post-body .is-layout-constrained > * { max-width:none !important; margin-left:0 !important; margin-right:0 !important; }') && h.includes('.post-body .wp-block-group { padding:0 !important; }'), 'constrained layout');
    });

    await check('Blog: category label follows the schedule, entities decoded; old workers.dev links made same-site; first header group stripped', async () => {
      const a = await go('/blog/post-51-title'); assert(a.html.includes('<p class="post-eyebrow">OTTAWA NEIGHBOURHOODS</p>'), 'schedule label');
      const b = await go('/blog/post-100-title'); assert(b.html.includes('<p class="post-eyebrow">ESTATES &amp; DOWNSIZING</p>'), 'decoded category');
      assert(b.html.includes('inline-100.jpg?w=1200'), 'content image used for og:image when no featured image');
      const c = await go('/blog/post-99-title'); assert(c.html.includes('<a href="/consultation">Book</a>') && !c.html.includes('workers.dev/consultation'), 'workers.dev link');
      assert(!c.html.includes('<p>INSURANCE</p>'), 'header group not stripped');
    });

    await check('Blog: unknown slug, nested path and WordPress outage give real chrome pages (404/503), never HAI', async () => {
      for (const p of ['/blog/no-such-post', '/blog/a/b', '/blog/%3Cscript%3E']) {
        const x = await go(p); assert.equal(x.status, 404, p); assert(x.html.includes('noindex') && x.html.includes('Back to the blog') && !canon(x.html).includes(SITE + '/hai'), p + ' served HAI');
      }
      wpDown = true;
      try {
        const d = await go('/blog/post-129-title'); assert.equal(d.status, 503); assert.equal(d.r.headers.get('retry-after'), '120');
        const l = await go('/blog'); assert.equal(l.status, 503, '/blog with WordPress down'); assert.equal(l.r.headers.get('retry-after'), '120');
        assert(l.html.includes('We could not load the blog just now') && l.html.includes('noindex'), '/blog outage page');
        assert.equal((await go('/blog?page=2')).status, 503);
        const s = await go('/sitemap.xml'); assert.equal(s.status, 200); assert(!s.html.includes('/blog/post-'));
      } finally { wpDown = false; }
    });

    await check('Blog: 301s: ?post=<id>, /YYYY/MM/DD/<slug>[/], /blog/<slug>/, /blog/, wrong case; drafts and unknown dates keep today\'s behaviour', async () => {
      let x = await go('/blog?post=223'); assert.equal(x.status, 200, 'unknown id redirected'); // 223 is not in the mock
      await go301('/blog?post=125', SITE + '/blog/post-125-title');
      await go301('/blog?post=125&utm_source=wa', SITE + '/blog/post-125-title?utm_source=wa');
      x = await go('/blog?post=7'); assert.equal(x.status, 200, 'draft id must not redirect');
      await go301('/2026/11/24/post-125-title/', SITE + '/blog/post-125-title');
      await go301('/2026/11/24/post-125-title', SITE + '/blog/post-125-title');
      await go301('/blog/post-125-title/', SITE + '/blog/post-125-title');
      await go301('/blog/', SITE + '/blog');
      await go301('/blog/Post-125-Title', SITE + '/blog/post-125-title');
      // Unknown WordPress permalinks fall to the site's catch-all: the HAI page (200) before the 2026-11-28 clean-up,
      // the trailing-slash 301 then a real 404 after it (_checks/patch_oih_cleanup_2026_11_28.py). Never a blog redirect.
      const soft404Fixed = new vm.Script('typeof oihFallbackResponse === "function"').runInContext(ctx);
      for (const p of ['/2026/11/24/not-a-post/', '/2026/11/24/post-125-title/attachment-page/']) {
        x = await go(p);
        if (soft404Fixed) { assert.equal(x.status, 301, p); assert.equal(x.loc, SITE + p.slice(0, -1), p); }
        else { assert.equal(x.status, 200, p); assert.deepEqual(canon(x.html), [SITE + '/hai'], 'unknown WordPress permalink must keep the HAI fallback'); }
      }
    });

    await check('Blog: open-redirect attempts never leave the site', async () => {
      for (const p of ['/blog?post=//evil.example', '/blog?post=%2F%2Fevil.example', '/blog?post=https://evil.example', '/blog?post=125%0d%0aLocation:%20https://evil.example']) {
        const x = await go(p); assert.equal(x.status, 200, p); assert.equal(x.loc, null, p);
      }
      for (const p of ['/blog/%2F%2Fevil.example/', '/blog//evil.example', '/2026/01/01/%2F%2Fevil.example/', '/blog/' + encodeURIComponent('https://evil.example') + '/']) {
        // After the 2026-11-28 clean-up the site catch-all may 301 an unknown path to itself without the trailing slash
        // (same origin, checked below); every other 301 here must stay inside /blog/.
        const x = await go(p);
        const slashStrip = new vm.Script('typeof oihFallbackResponse === "function"').runInContext(ctx) && x.loc === SITE + p.replace(/\/+$/, '');
        assert(x.status !== 301 || x.loc.startsWith(SITE + '/blog/') || slashStrip, p + ' -> ' + x.loc);
        if (x.loc) locations.push(x.loc);
      }
      const x = await go('/blog/?x=//evil.example'); assert.equal(x.loc, SITE + '/blog?x=//evil.example'); locations.push(x.loc);
      for (const l of locations) assert(new URL(l).origin === SITE, 'off-site Location ' + l);
    });

    await check('Blog: sitemap lists every published post with lastmod; no-argument sitemapResponse() unchanged', async () => {
      const x = await go('/sitemap.xml'); assert.equal(x.status, 200);
      const locs = [...x.html.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
      const blog = locs.filter((u) => u.startsWith(SITE + '/blog/'));
      assert.equal(blog.length, 129); assert.equal(locs.length, new Set(locs).size, 'duplicates');
      assert(x.html.includes(`<url><loc>${SITE}/blog/post-130-title</loc><lastmod>2026-05-19T15:30:00.000Z</lastmod></url>`), 'lastmod');
      assert(!x.html.includes('post-7-title'), 'draft listed');
      const plain = await B.sitemapResponse().text(); assert(!plain.includes('/blog/post-') && plain.includes(SITE + '/blog</loc>'));
    });

    await check('Blog: no KV writes from any blog view; admin comments list still gets every post with comments, never likes', async () => {
      assert.deepEqual(kvWrites, []);
      const all = await B.fetchBlogPosts(env);
      assert.equal(all.length, 129); const p130 = all.find((p) => p.id === 130); assert.equal(p130.comments.length, 1); assert.equal(p130.title, 'Post 130 Home&#8217;s &amp; Title');
    });

    await check('Blog: BLOG_ENGAGE_JS obeys the template-literal rule and runs against a fake DOM (like, share, comment)', async () => {
      const js = B.BLOG_ENGAGE_JS;
      const moderated = js.includes('comment-note'); // BLOG-MODERATION (2026-12-15): comments wait for approval
      assert(!js.includes('\\') && !js.includes('`') && !js.includes('$' + '{'), 'template-literal rule');
      const mk = (attrs, kids) => { const handlers = {}; const cls = new Set(); const el = { attrs: Object.assign({}, attrs), handlers, disabled: false, textContent: '', style: {}, value: '', children: [],
        classList: { add: (c) => cls.add(c), remove: (c) => cls.delete(c), has: (c) => cls.has(c) }, cls,
        getAttribute: (k) => (k in el.attrs ? el.attrs[k] : null), setAttribute: (k, v) => { el.attrs[k] = String(v); },
        addEventListener: (t, f) => { handlers[t] = f; }, querySelector: (s) => (kids || {})[s] || null, querySelectorAll: (s) => (s === '.comment-item' ? el.children.filter((c) => c.className === 'comment-item') : []),
        appendChild: (c) => { el.children.push(c); }, remove: () => { el.removed = true; }, reset: () => { el.wasReset = true; }, scrollIntoView: () => { el.scrolled = true; } }; return el; };
      const likeCount = mk({}); const like = mk({ 'data-post-id': '129' }, { '.like-count': likeCount });
      const shareLabel = mk({}); shareLabel.textContent = 'Share'; const share = mk({ 'data-share-url': SITE + '/blog/post-129-title', 'data-share-title': 'T' }, { '.share-label': shareLabel });
      const wrap = mk({}); const scroll = mk({ 'data-scroll-comments': 'comments-wrap-129' });
      const noComments = mk({}); const list = mk({}, { '.no-comments': noComments }); const countLabel = mk({});
      const inputs = { 'input[name="name"]': mk({}), 'input[name="email"]': mk({}), 'textarea[name="text"]': mk({}), 'input[name="hp"]': mk({}), '.comment-error': mk({}), '.comment-submit': mk({}) };
      inputs['input[name="name"]'].value = 'Sam'; inputs['textarea[name="text"]'].value = 'Hello';
      const form = mk({ 'data-post-id': '129' }, inputs);
      const byId = { 'comments-wrap-129': wrap, 'comments-list-129': list };
      const document = { querySelectorAll: (s) => ({ '[data-like]': [like], '[data-share]': [share], '[data-scroll-comments]': [scroll], '.comment-form': [form] }[s] || []),
        getElementById: (id) => byId[id] || null, createElement: () => mk({}), querySelector: (s) => (s === '[data-scroll-comments="comments-wrap-129"] .comment-count-label' ? countLabel : null) };
      const store = {}; const localStorage = { getItem: (k) => store[k] || null, setItem: (k, v) => { store[k] = v; } };
      const sent = []; const fetch = (u, o) => { sent.push([u, JSON.parse(o.body)]); const data = u === '/blog/api/like' ? { count: 5 } : moderated ? { pending: true, message: 'Thank you! awaiting approval' } : { comment: { name: 'Sam', text: 'Hello' } }; return Promise.resolve({ ok: true, json: () => Promise.resolve(data) }); };
      let shared = null; const navigator = { share: (d) => { shared = d; return Promise.resolve(); } };
      new Function('document', 'fetch', 'localStorage', 'navigator', 'location', 'setTimeout', js)(document, fetch, localStorage, navigator, { href: 'x' }, setTimeout);
      const tick = () => new Promise((r) => setImmediate(r));
      like.handlers.click(); for (let i = 0; i < 5; i++) await tick();
      assert.deepEqual(sent[0], ['/blog/api/like', { postId: '129', action: 'like' }]); assert.equal(likeCount.textContent, 5); assert(like.cls.has('liked')); assert.equal(store.oih_liked_posts, '["129"]'); assert.equal(like.disabled, false);
      share.handlers.click(); assert.deepEqual(shared, { title: 'T', url: SITE + '/blog/post-129-title' });
      scroll.handlers.click(); assert(wrap.scrolled);
      let prevented = false; form.handlers.submit({ preventDefault: () => { prevented = true; } }); for (let i = 0; i < 6; i++) await tick();
      assert(prevented); assert.deepEqual(sent[1], ['/blog/api/comment', { postId: '129', name: 'Sam', email: '', text: 'Hello', hp: '' }]);
      if (moderated) {
        const note = form.children.find((c) => c.className === 'comment-note');
        assert(note && /approval/.test(note.textContent) && form.wasReset && !list.children.length && !noComments.removed, 'pending comment: no thank-you note, or comment shown before approval');
      } else {
        assert(noComments.removed && list.children.length === 1 && countLabel.textContent === '1 Comment' && form.wasReset, 'comment not appended');
      }
    });
  } finally {
    ctx.fetch = savedFetch;
  }
};
