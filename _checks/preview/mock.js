// Stand-in API for the local admin preview (no sign-in needed). Set window.__gbpDisabled = true in
// the console and reload the tab to see the "enable the API" state.
(function () {
  var now = Date.now(), D = 86400000;
  function iso(ms) { return new Date(ms).toISOString(); }
  var reviews = [
    { id: 'r1', author: 'Alexandra Montgomery-Fitzgerald', photo: null, rating: 5, text: 'Narges helped us buy our first home in Barrhaven. She explained every step, found us a place under budget, and even came back after closing to check in. Could not recommend her more.', createTime: iso(now - 3 * D), relative: '3 days ago', reply: null },
    { id: 'r2', author: 'Ismail Aydin', photo: null, rating: 5, text: 'Very professional and data-driven. Her home evaluation was spot on.', createTime: iso(now - 20 * D), relative: '2 weeks ago', reply: { text: 'Thank you, Ismail! It was a pleasure working with you.' } },
    { id: 'r3', author: 'A Google user', photo: null, rating: 4, text: '', createTime: iso(now - 60 * D), relative: '2 months ago', reply: null },
  ];
  var vsMeta = { statuses: { draft: { label: 'Draft', color: '#6e6e73', bg: '#f0f0f2', waiting: false }, script_review: { label: 'Script — waiting for approval', color: '#8a5a00', bg: '#fff4e0', waiting: true }, script_changes: { label: 'Script — changes requested', color: '#c0392b', bg: '#fdecea', waiting: false }, script_approved: { label: 'Script approved', color: '#177a44', bg: '#e6f4ec', waiting: false }, published: { label: 'Published', color: '#177a44', bg: '#e6f4ec', waiting: false } },
    kinds: { listing: 'Listing', neighbourhood: 'Neighbourhood', qa: 'Q&A', market: 'Market update', service: 'Service / intro', custom: 'Custom' },
    looks: { A: 'Look A — Royal LePage office (red wall, armchair)', B: 'Look B — rocking chair, notebook', C: 'Look C — kitchen island' }, langs: { en: 'English', fa: 'Farsi' }, formats: { '9:16': 'Reel / Short (9:16)', '16:9': 'YouTube (16:9)' },
    ctas: { dm: 'DM me / send a message', book: 'Book a free consultation', site: 'Visit ottawaidealhomes.ca', hai: 'Try HAI on the website', call: 'Call or text 613-263-4943' }, areas: [{ slug: 'kanata', label: 'Kanata' }, { slug: 'barrhaven', label: 'Barrhaven' }, { slug: 'orleans', label: 'Orléans' }] };
  var vsVideo = { id: 'nv_demo1', createdAt: now - 2 * 3600000, createdBy: 'roozbeh@nrgtech.ca', updatedAt: now - 3600000, status: 'script_review', kind: 'listing', languages: ['en', 'fa'], formats: ['9:16'], look: 'A',
    brief: { mls: 'X13818696', targetSeconds: 60, cta: 'dm', humanMoment: 'the first snow of the year this morning' }, facts: { listing: {}, facts: [{ claim: 'Address: 251 Tofino Private, Kanata', source: 'MLS® X13818696' }, { claim: 'List price: $649,900', source: 'MLS® X13818696' }, { claim: 'Bedrooms: 3', source: 'MLS® X13818696' }] },
    scriptIds: { en: 'ns_en1', fa: 'ns_fa1' }, approvedScript: {}, title: '251 Tofino Private — bright 3-bed townhouse in Kanata', costCents: 0, error: null, statusMeta: { label: 'Script — waiting for approval', color: '#8a5a00', bg: '#fff4e0', waiting: true } };
  var vsVideo2 = { id: 'nv_demo2', createdAt: now - 5 * D, createdBy: 'roozbeh@nrgtech.ca', updatedAt: now - 4 * D, status: 'script_approved', kind: 'neighbourhood', languages: ['en'], formats: ['9:16', '16:9'], look: 'B', brief: { area: 'kanata', targetSeconds: 90, cta: 'book' }, facts: null, scriptIds: { en: 'ns_en2' }, approvedScript: { en: { by: 'narges@ottawaidealhomes.ca', at: now - 4 * D } }, title: 'Why Kanata keeps topping the sales list', costCents: 0, error: null, statusMeta: { label: 'Script approved', color: '#177a44', bg: '#e6f4ec', waiting: false } };
  var vsScripts = [
    { id: 'ns_en1', videoId: 'nv_demo1', version: 1, language: 'en', body: 'Give me just one minute. I will show you 251 Tofino Private in Kanata, and at the end you will know if this is the right home for you.' + String.fromCharCode(10) + String.fromCharCode(10) + 'The first thing you need to know is the layout. Three bedrooms, three bathrooms, and an open main floor where the kitchen looks right onto the living room.' + String.fromCharCode(10) + String.fromCharCode(10) + 'If you want to see it in person, send me a message or DM me. I will be happy to help.', meta: { title: '251 Tofino Private — bright 3-bed townhouse in Kanata', caption: 'Just listed in Kanata. 3 beds, 3 baths, bright open main floor.', description: 'This video features an AI-generated likeness and voice of Narges Shahsavarani, created and used with her consent.' + String.fromCharCode(10) + String.fromCharCode(10) + '251 Tofino Private, Kanata. Listed at $649,900.', hashtags: ['ottawarealestate', 'kanata', 'justlisted'], estimated_seconds: 58, facts: [{ claim: 'Three bedrooms, three bathrooms', source: 'MLS® X13818696' }, { claim: 'Open main floor', source: 'MLS® X13818696 public remarks' }, { claim: 'Two minutes to the park', source: 'guess' }], shot_notes: [{ at: 'Give me just one minute', visual: 'Narges to camera' }, { at: 'The first thing you need to know', visual: 'listing photo: kitchen' }] }, model: 'claude-sonnet-5', createdAt: now - 2 * 3600000, createdBy: 'ai', note: null },
    { id: 'ns_fa1', videoId: 'nv_demo1', version: 1, language: 'fa', body: 'سلام دوستان، نرگس هستم. امروز می‌خوام خونه‌ی ۲۵۱ Tofino Private توی Kanata رو بهتون نشون بدم.' + String.fromCharCode(10) + String.fromCharCode(10) + 'یکی اینکه این یه townhouse سه‌خوابه با سه سرویسه و طبقه‌ی اصلیش open concept هست.' + String.fromCharCode(10) + String.fromCharCode(10) + 'اگر سؤالی داشتین با من تماس بگیرین، خوشحال می‌شم دیتیل بیشتری رو براتون فراهم کنم.', meta: { title: 'خونه‌ی ۲۵۱ Tofino Private در Kanata', caption: 'تازه listing شده توی Kanata. سه خواب، سه سرویس.', description: 'این ویدیو شامل نسخهٔ ساخته‌شده با هوش مصنوعی از چهره و صدای نرگس شهسوارانی است.', hashtags: ['اتاوا', 'kanata'], estimated_seconds: 62, facts: [{ claim: 'سه خواب، سه سرویس', source: 'MLS® X13818696' }], shot_notes: [] }, model: 'claude-sonnet-5', createdAt: now - 2 * 3600000, createdBy: 'ai', note: null },
    { id: 'ns_en2', videoId: 'nv_demo2', version: 2, language: 'en', body: 'Kanata did not top the sales list by accident...', meta: { facts: [], shot_notes: [], caption: '', description: '', hashtags: [] }, model: 'human', createdAt: now - 4 * D, createdBy: 'narges@ottawaidealhomes.ca', note: 'edited' }
  ];
  function vsList() { return { ok: true, videos: [vsVideo, vsVideo2], waiting: 1, canApprove: true, me: 'narges@ottawaidealhomes.ca', meta: vsMeta }; }
  function vsRecord() { return { ok: true, video: vsVideo, scripts: vsScripts.filter(function (s) { return s.videoId === 'nv_demo1'; }), events: [{ id: 2, at: now - 2 * 3600000, actor: 'ai', event: 'script_generated', detail: { language: 'en', version: 1 } }, { id: 1, at: now - 2 * 3600000, actor: 'roozbeh@nrgtech.ca', event: 'created', detail: null }], canApprove: true, me: 'narges@ottawaidealhomes.ca' }; }
  var routes = {
    '/api/admin/gbp/overview': function () {
      if (window.__gbpDisabled) return { ok: true, location: loc, performance: perf, reviewsError: { error: 'api_disabled', activationUrl: 'https://console.developers.google.com/apis/api/mybusiness.googleapis.com/overview?project=118310257966' } };
      return { ok: true, location: loc, performance: perf, reviews: { averageRating: 4.9, total: reviews.length, needsReply: reviews.filter(function (r) { return !r.reply; }).length, latest: reviews.slice(0, 3) } };
    },
    '/api/admin/gbp/reviews': function () { return window.__gbpDisabled ? { error: 'api_disabled', activationUrl: 'https://console.developers.google.com/' } : { ok: true, averageRating: 4.9, totalReviewCount: reviews.length, reviews: reviews }; },
    '/api/admin/gbp/posts': { ok: true, posts: [{ name: 'accounts/1/locations/2/localPosts/9', topicType: 'EVENT', state: 'LIVE', summary: 'Open house this Saturday, 1-3 pm at 12 Glenarden Drive. Come see the renovated kitchen and the south-facing yard.', createTime: iso(now - 5 * D), event: { title: 'Open House: 12 Glenarden Drive' }, image: null, searchUrl: 'https://local.google.com/place?id=1' }] },
    '/api/admin/gbp/media': { ok: true, total: 3, items: [
      { name: 'accounts/1/locations/2/media/a', thumb: 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=300', category: 'COVER', views: 1520 },
      { name: 'accounts/1/locations/2/media/b', thumb: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=300', category: 'EXTERIOR', views: 842 },
      { name: 'accounts/1/locations/2/media/c', thumb: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=300', category: 'INTERIOR', views: 311 } ] },
    '/api/admin/subscribers': function () { return { subscribers: subs }; },
    '/api/admin/subscribers/fub': { contacts: [], total: 0 },
    '/api/admin/subscribers/mailchimp': { contacts: [], total: 0 },
    '/api/admin/subscribers/add': function () { return lastAdd; },
    '/api/admin/inbox/needs-action': { count: 2, comparisons: 0 },
    '/api/admin/inquiries': { inquiries: [] },
    '/api/admin/mail-sync/status': { configured: false },
    '/api/admin/panel-config': { calendlyUrl: 'https://calendly.com/ottawaidealhomes/consultation' },
    '/api/admin/livechat/list': { chats: [] },
    '/api/admin/haipa/conversations': { conversations: [] },
    '/api/admin/video-studio/videos': function () { return vsList(); },
    '/api/admin/video-studio/video': function () { return vsRecord(); },
    '/api/admin/video-studio/script': function () { return vsRecord(); },
    '/api/admin/video-studio/delete': { ok: true },
    '/api/admin/video-studio/lookup': { ok: true, listing: { mls: 'X13818696', address: '251 Tofino Private', city: 'Kanata', priceLabel: '$649,900', beds: 3, baths: 3, type: 'Townhouse', status: 'Active', photo: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=300' }, facts: [1, 2, 3, 4, 5, 6, 7, 8] },
    '/api/admin/video-studio/settings': { ok: true, me: 'narges@ottawaidealhomes.ca', canApprove: true, defaultModel: 'claude-sonnet-5', personaDefault: 'You write short video scripts that Narges will say to camera...', settings: { approvers: [], allowAnyAdminApprove: false, model: 'claude-sonnet-5', phone: '613-263-4943', disclosureEn: 'This video features an AI-generated likeness and voice of Narges Shahsavarani, created and used with her consent.', disclosureFa: 'این ویدیو شامل نسخهٔ ساخته‌شده با هوش مصنوعی از چهره و صدای نرگس شهسوارانی است.', personaSystem: '' } },
  };
  var loc = { title: 'Ottawa Ideal Homes by Narges Shahsavarani', address: '1723 Carling Avenue, Suite 1, Ottawa, ON, K2A 1C8', phone: '(613) 263-4943', website: 'http://ottawaidealhomes.ca/',
    description: 'Ottawa Ideal Homes helps buyers, sellers and renters across Ottawa, Kanata, Nepean, Barrhaven, Orléans and Gatineau.', primaryCategory: 'Real estate agent', otherCategories: ['Real estate consultant'],
    hours: [{ day: 'MONDAY', open: '09:00', close: '18:00' }, { day: 'TUESDAY', open: '09:00', close: '18:00' }, { day: 'WEDNESDAY', open: '09:00', close: '18:00' }, { day: 'THURSDAY', open: '09:00', close: '18:00' }, { day: 'FRIDAY', open: '09:00', close: '18:00' }, { day: 'SATURDAY', open: '10:00', close: '16:00' }],
    mapsUri: 'https://maps.google.com/maps?cid=1' };
  var perf = { days: 30, from: iso(now - 31 * D).slice(0, 10), to: iso(now - D).slice(0, 10), views: 1843, calls: 27, websiteClicks: 64, directions: 19, messages: 0, searchViews: 1210, mapsViews: 633 };
  var subs = [{ name: 'Maria Kowalczyk', email: 'maria.kowalczyk@rogers.com', phone: '', source: 'Contact Form', created_at: iso(now - 7 * D) }];
  var lastAdd = { ok: true, existed: false, email: '', mailchimp: { ok: true }, fub: { ok: false, detail: 'FUB not configured' } };
  var real = window.fetch;
  window.__mockLog = [];
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : input.url, p = url.split('?')[0];
    if (p.indexOf('/api/') === 0) {
      var r = routes[p]; var body = typeof r === 'function' ? r() : (r || { ok: true });
      window.__mockLog.push(((init && init.method) || 'GET') + ' ' + url);
      if (p === '/api/admin/subscribers/add' && init && init.body) {
        var a = JSON.parse(init.body);
        lastAdd = { ok: true, existed: false, email: a.email, mailchimp: a.syncMailchimp ? { ok: true } : null, fub: a.syncFub ? { ok: false, detail: 'FUB not configured' } : null };
        subs.unshift({ name: a.name, email: a.email, phone: a.phone, source: 'Added by hand — ' + (a.source || ''), created_at: iso(Date.now()), consent_method: a.consentMethod, consent_note: a.consentNote });
        window.__lastAddPayload = a;
        body = lastAdd;
      }
      if (p === '/api/admin/video-studio/videos' && init && init.method === 'POST') { body = vsRecord(); }
      if (p === '/api/admin/gbp/reviews/reply' && init && init.body) { var b = JSON.parse(init.body); reviews.forEach(function (x) { if (x.id === b.reviewId) x.reply = { text: b.comment }; }); }
      return new Promise(function (res) { setTimeout(function () { res(new Response(JSON.stringify(body), { status: body.error ? 503 : 200, headers: { 'content-type': 'application/json' } })); }, 40); });
    }
    return real.apply(this, arguments);
  };
})();
