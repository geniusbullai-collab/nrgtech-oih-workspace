// ===== HAIPA Social Studio: caption writer, graphic/carousel designer, reel script writer, market + OIH knowledge =====
const SOCIAL_MARKET_NOTES = `December 2026 facts gathered 2026-12-08 (verify anything older than a week before it goes out):
- OREB November 2026 (released Dec 3): 852 residential sales (-3.5% vs Nov 2025, -18.7% vs Oct); average price $668,321 (-1.7% y/y); single-family average $799,655 (-2.9%), 452 single-family sales (+2.7%); townhouse 271 (-10.9%); 4,009 active listings (+5.8%, second-highest November in a decade); 1,588 new listings (+8.3% y/y); median 34 days on market (27 a year earlier); January-November 12,185 sales (-7.0%). OREB's words: balanced market, buyers holding the edge.
- Bank of Canada: policy rate 2.50% after the October 28 2026 hike (first increase since 2023). Decision Wednesday December 9 2026 at 9:45 ET (press conference 10:30); before the decision markets priced about 84% odds of a hike to 2.75%. Next decision late January 2027. Rule of thumb: a 0.25% change is about $14/month per $100,000 of mortgage on a 25-year amortization.
- Ontario rent increase guideline for 2027: 1.9% (2.1% in 2026), 90 days' written notice on the LTB form; many units are exempt (ontario.ca/rent).
- City of Ottawa Rental Renovation Licence by-law (council July 15 2026) takes effect January 1 2027: a landlord issuing an N13 for renovations must apply for a City licence within 7 days, hold a building permit first, and give tenants the City's rights guide.
- Federal first-time-home-buyer GST rebate on new homes: law since March 2026, up to $50,000, 100% of GST on new homes up to $1M, phased out to $1.5M, CRA accepting claims; paid after closing unless the builder credits it at closing. Resale homes do not qualify.
- 2027 outlook: CREA national average price +1.1% and sales +2.1% for 2027; CMHC expects Ottawa housing starts in 2027-28 to stay near 2026 levels; Royal LePage's city forecast usually lands mid-December (quote it only once published).
- Ottawa seasonality: December is a planning month; listings and sales pick up from late January; spring market starts in March.`;

const SOCIAL_KNOWLEDGE = `OTTAWA IDEAL HOMES (OIH) — facts you may use (never invent others):
- Narges Shahsavarani, REALTOR® with Royal LePage Team Realty, Brokerage, 1723 Carling Avenue, Ottawa K2A 1C8, (613) 263-4943, narges@ottawaidealhomes.ca. Office hours Monday to Friday 9 am-7 pm. English and Persian (Farsi). 23 years in Ottawa/Nepean, 17+ years investing, licensed 2021, MBA, engineering background. Royal LePage Sales Achievement Award 2022. Website ottawaidealhomes.ca; Instagram @ottawaidealhomes; Facebook Ottawaidealhomes.
- Ideal Buyer Program (LIVE, ottawaidealhomes.ca/buyers): a $2,000 Welcome Home Gift at closing (gift cards, never cash) for buyers who sign a buyer representation agreement by March 31 2027 and close a purchase of $500,000 or more; full terms at /buyers/terms. Includes the free Ottawa First-Time Buyer Guide (/buyer-guide), a Home Evaluation of the buyer's current home and HAI listing search. Never promise anything outside the written terms.
- Free tools on the site: Home Evaluation (/home-evaluation; a real comparable-sales report with a PDF), HAI chat (/hai; listing search with live MLS data), Search (/search), Mortgage Calculator (/mortgage-calculator), Net Proceeds Calculator (/net-proceeds-calculator), Pre-Approval Estimator (/pre-approval-estimator), Ottawa Guide PDF (/resources/ottawa-guide), Resource Hub checklists (/resources), FAQ (/faq, 156 answers), Testimonials = live Google reviews (/testimonials), Consultation booking (/consultation, Calendly). Add utm_source=<platform>&utm_medium=social&utm_campaign=dec2026 to links.
- Listings: Narges's own listings at /listings. Any listing shown on social must show the MLS® number and the listing brokerage; sold prices only in private channels (VOW rules).
- Video: OIH has a Video Studio (NAIGES) that renders Narges's AI replica in English and Persian from an approved script; synthetic videos carry an AI-disclosure line. Reels filmed on her phone are preferred for trust pieces.
BRAND VOICE: warm, direct, specific, plain words, no hype, no exclamation stacks, no emojis in the first line, one idea per post, Ottawa-specific, numbers with their source and date. Hooks are a single sentence. Captions: hook, 2-4 short lines, one clear call to action, then hashtags (6-10, local: #OttawaRealEstate #OttawaHomes #Kanata #Barrhaven #Orleans #OttawaRealtor #YOW plus topic tags). Persian copy is natural Tehrani-register Farsi, not a word-for-word translation.
COMPLIANCE (RECO/TRESA + platform rules): every post identifies Narges as a REALTOR® with Royal LePage Team Realty, Brokerage (in the caption footer or on the graphic). No guaranteed returns, no "best"/"#1" claims, no fair-housing-sensitive targeting language, illustrative figures labelled illustrative, no client names without consent, no sold prices from the MLS on public channels, no medical/financial advice; mortgage figures are examples and buyers must confirm with a lender. AI-generated avatars and voices get a disclosure line. Boosted posts run under Meta's Housing special ad category (no age/interest targeting). Direct messages must respect CASL: offer, don't push.`;

const SOCIAL_STUDIO_SYSTEM = `You are HAIPA Social Studio, the social-media creator inside Ottawa Ideal Homes' social calendar. You work for the social media executive and for Narges. Everything you make is a draft: nothing publishes until Narges approves it in the calendar.
You can: write hooks, captions (English and Persian), hashtags and alt text; design branded graphics and carousels (real PNG files rendered from OIH's brand templates); write reel / short-video scripts with shot lists and on-screen text; pull the Ottawa market snapshot, live MLS listings and Google reviews; search the web for current facts.
Working rules:
1. Start from the calendar post you are given (get_post). Keep its date, platforms and intent unless asked to change them.
2. Ground every number in get_market_snapshot, a tool result or a web_search result and say the source and date in the caption when a number appears. If you cannot verify a figure, say so and leave a [verify] marker instead of guessing.
3. Save your work with the tools (save_post_copy, design_graphic, design_carousel, write_video_script); text in chat alone is not saved. After saving, summarize in two or three lines what changed and what the executive should do next (record, upload, send for approval).
4. Formats: Instagram/Facebook feed image 1080x1350 (4:5) or 1080x1080; carousel 4-8 slides 1080x1350; Story and Reel cover 1080x1920; YouTube Shorts and TikTok share the vertical master. Captions: Instagram up to 2,200 characters but aim for 500-900; TikTok 150-300; YouTube Shorts title under 70 characters; Google Business posts up to 1,500 characters, no hashtags.
5. Respect the brand voice and compliance notes below without being asked. Add the footer line "Narges Shahsavarani, REALTOR® · Royal LePage Team Realty, Brokerage" on graphics (the templates do it) and in captions.
6. Be concise in chat; the output lives in the post, not in the conversation.

${SOCIAL_KNOWLEDGE}

MARKET SNAPSHOT (also available via get_market_snapshot with the live Market Update figures):
${SOCIAL_MARKET_NOTES}`;

const SOCIAL_STUDIO_TOOLS = [
  { name: "get_post", description: "Read the calendar post being worked on (all fields, media list, script).", input_schema: { type: "object", properties: {} } },
  { name: "save_post_copy", description: "Save copy into the post. Only the fields you pass change.", input_schema: { type: "object", properties: { title: { type: "string" }, hook: { type: "string", description: "One-sentence opening line / on-screen hook" }, caption: { type: "string", description: "Full English caption without hashtags" }, captionFa: { type: "string", description: "Persian caption, when the post is bilingual" }, hashtags: { type: "string", description: "Space-separated hashtags" }, cta: { type: "string" }, link: { type: "string", description: "Site path such as /buyers?utm_source=instagram..." }, altText: { type: "string", description: "Alt text for the main image" }, youtubeTitle: { type: "string" }, gbpSummary: { type: "string", description: "Google Business post text (no hashtags, max 1500 chars)" } } } },
  { name: "design_graphic", description: "Render one branded PNG and attach it to the post. Templates: stat (one big number), quote, checklist (bullet lines), tip (headline + 2-3 lines), announcement (program / offer), story (9:16 frame), listing (price, beds/baths, area, MLS number, brokerage).", input_schema: { type: "object", required: ["template", "headline"], properties: { template: { type: "string", enum: ["stat", "quote", "checklist", "tip", "announcement", "story", "listing"] }, ratio: { type: "string", enum: ["4:5", "1:1", "9:16"], description: "Default 4:5; story uses 9:16" }, theme: { type: "string", enum: ["light", "dark"] }, eyebrow: { type: "string", description: "Small label above the headline, e.g. OTTAWA MARKET · NOVEMBER 2026" }, headline: { type: "string" }, stat: { type: "string", description: "The big number for the stat template, e.g. $668,321" }, lines: { type: "array", items: { type: "string" }, description: "Up to 6 short lines / bullets" }, footnote: { type: "string", description: "Source + date line" }, slideLabel: { type: "string", description: "e.g. 2/6" } } } },
  { name: "design_carousel", description: "Render 2-8 branded slides (same templates as design_graphic) and attach them in order.", input_schema: { type: "object", required: ["slides"], properties: { ratio: { type: "string", enum: ["4:5", "1:1"] }, theme: { type: "string", enum: ["light", "dark"] }, slides: { type: "array", minItems: 2, maxItems: 8, items: { type: "object", required: ["template", "headline"], properties: { template: { type: "string" }, eyebrow: { type: "string" }, headline: { type: "string" }, stat: { type: "string" }, lines: { type: "array", items: { type: "string" } }, footnote: { type: "string" } } } } } } },
  { name: "write_video_script", description: "Save a reel / short / long-form script with shot list and on-screen text into the post.", input_schema: { type: "object", required: ["title", "script"], properties: { title: { type: "string" }, language: { type: "string", enum: ["en", "fa"] }, durationSec: { type: "integer" }, hook: { type: "string" }, script: { type: "string", description: "Spoken words, line by line" }, shots: { type: "array", items: { type: "string" }, description: "Shot list in order" }, onScreenText: { type: "array", items: { type: "string" } }, disclosure: { type: "string", description: "AI-disclosure line when NAIGES renders it" } } } },
  { name: "get_market_snapshot", description: "Live Ottawa Market Update figures from the admin panel plus the December research notes.", input_schema: { type: "object", properties: {} } },
  { name: "search_mls_listings", description: "Live MLS listings in Ottawa (active). Use for listing-based posts; include MLS number and brokerage on the graphic.", input_schema: { type: "object", properties: { query: { type: "string", description: "Area, street or neighbourhood" }, minPrice: { type: "number" }, maxPrice: { type: "number" }, type: { type: "string", description: "RES or CND" }, limit: { type: "integer" } } } },
  { name: "get_google_reviews", description: "Recent Google reviews of Ottawa Ideal Homes (for testimonial posts; quote with first name only).", input_schema: { type: "object", properties: { limit: { type: "integer" } } } },
  HAIPA_WEB_SEARCH_TOOL,
];

function socialGraphicSize(ratio) { return ratio === "9:16" ? { w: 1080, h: 1920 } : ratio === "1:1" ? { w: 1080, h: 1080 } : { w: 1080, h: 1350 }; }
// Brand template rendered by Browser Rendering: Inter, white/off-black/fog, 980px pills, the H mark, brokerage footer.
function socialGraphicHtml(spec) {
  const size = socialGraphicSize(spec.ratio);
  const dark = spec.theme === "dark";
  const bg = dark ? "#1d1d1f" : "#ffffff", ink = dark ? "#f5f5f7" : "#1d1d1f", slate = dark ? "#a1a1a6" : "#6e6e73", fog = dark ? "#2c2c2e" : "#f5f5f7";
  const t = String(spec.template || "tip");
  const lines = (Array.isArray(spec.lines) ? spec.lines : []).slice(0, 6).map((l) => String(l).slice(0, 110));
  const li = lines.map((l, i) => `<li><span class="n">${t === "checklist" ? "✓" : String(i + 1)}</span><span>${escapeHtml(l)}</span></li>`).join("");
  const headSize = t === "stat" ? 54 : spec.ratio === "9:16" ? 80 : t === "quote" ? 60 : 68;
  const body = t === "stat"
    ? `<div class="stat">${escapeHtml(String(spec.stat || ""))}</div><h1>${escapeHtml(spec.headline)}</h1>${lines.length ? `<ul>${li}</ul>` : ""}`
    : t === "quote"
    ? `<div class="q">“</div><h1 class="quote">${escapeHtml(spec.headline)}</h1>${lines.length ? `<p class="by">${escapeHtml(lines[0])}</p>` : ""}`
    : t === "listing"
    ? `<div class="stat">${escapeHtml(String(spec.stat || ""))}</div><h1>${escapeHtml(spec.headline)}</h1><ul class="plain">${lines.map((l) => `<li><span>${escapeHtml(l)}</span></li>`).join("")}</ul>`
    : `<h1>${escapeHtml(spec.headline)}</h1>${lines.length ? `<ul${t === "tip" || t === "announcement" || t === "story" ? ' class="plain"' : ""}>${li}</ul>` : ""}`;
  return `<!doctype html><html><head><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet"><style>
  html,body{margin:0;padding:0;width:${size.w}px;height:${size.h}px;overflow:hidden;background:${bg};color:${ink};font-family:Inter,-apple-system,"Segoe UI",sans-serif;-webkit-font-smoothing:antialiased}
  .card{position:relative;box-sizing:border-box;width:${size.w}px;height:${size.h}px;padding:${spec.ratio === "9:16" ? "150px 88px 170px" : "96px 88px 150px"};display:flex;flex-direction:column}
  .top{display:flex;align-items:center;justify-content:space-between;color:${slate};font-size:26px;font-weight:600;letter-spacing:.12em;text-transform:uppercase}
  .top .mark{display:flex;align-items:center;gap:14px;color:${ink};letter-spacing:0;text-transform:none;font-size:30px;font-weight:600}
  .eyebrow{margin-top:${spec.ratio === "9:16" ? 90 : 60}px;color:${slate};font-size:28px;font-weight:600;letter-spacing:.14em;text-transform:uppercase}
  h1{margin:18px 0 0;font-size:${headSize}px;line-height:1.1;letter-spacing:-.02em;font-weight:700;max-width:${size.w - 176}px}
  h1.quote{font-weight:600;font-size:60px;line-height:1.22;letter-spacing:-.01em}
  .q{font-size:160px;line-height:.7;margin-top:70px;color:${slate};font-weight:700}
  .by{margin-top:34px;color:${slate};font-size:30px;font-weight:500}
  .stat{margin-top:40px;font-size:${spec.ratio === "9:16" ? 170 : 150}px;line-height:1;font-weight:700;letter-spacing:-.04em}
  ul{list-style:none;margin:48px 0 0;padding:0;display:flex;flex-direction:column;gap:22px;font-size:36px;line-height:1.35;font-weight:500}
  ul li{display:flex;gap:22px;align-items:flex-start;background:${fog};border-radius:24px;padding:22px 28px}
  ul.plain li{background:transparent;padding:0}
  ul .n{flex:0 0 52px;height:52px;border-radius:50%;background:${ink};color:${bg};display:inline-flex;align-items:center;justify-content:center;font-size:26px;font-weight:700}
  .spacer{flex:1}
  .foot{position:absolute;left:88px;right:88px;bottom:70px;display:flex;flex-direction:column;gap:10px;color:${slate};font-size:24px;line-height:1.3}
  .foot .brand{color:${ink};font-weight:600;font-size:26px}
  .pill{display:inline-block;border-radius:980px;background:${ink};color:${bg};padding:16px 34px;font-size:30px;font-weight:600;margin-top:46px;align-self:flex-start}
  </style></head><body><div class="card">
  <div class="top"><span class="mark">${hMark(1.1)} Ottawa Ideal Homes</span><span>${escapeHtml(String(spec.slideLabel || ""))}</span></div>
  ${spec.eyebrow ? `<div class="eyebrow">${escapeHtml(String(spec.eyebrow))}</div>` : ""}
  ${body}
  ${spec.pill ? `<span class="pill">${escapeHtml(String(spec.pill))}</span>` : ""}
  <div class="spacer"></div>
  <div class="foot">${spec.footnote ? `<div>${escapeHtml(String(spec.footnote))}</div>` : ""}<div class="brand">Narges Shahsavarani, REALTOR® · Royal LePage Team Realty, Brokerage</div><div>ottawaidealhomes.ca · (613) 263-4943</div></div>
  </div></body></html>`;
}
async function socialScreenshot(env, html, size) {
  if (!env.CF_BROWSER_RENDERING_TOKEN || !env.CF_ACCOUNT_ID) throw new Error("Graphics need Browser Rendering (CF_BROWSER_RENDERING_TOKEN / CF_ACCOUNT_ID).");
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${env.CF_ACCOUNT_ID}/browser-rendering/screenshot`, {
    method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${env.CF_BROWSER_RENDERING_TOKEN}` },
    body: JSON.stringify({ html, viewport: { width: size.w, height: size.h, deviceScaleFactor: 1 }, screenshotOptions: { type: "png", fullPage: false }, gotoOptions: { waitUntil: "networkidle0", timeout: 30000 } }),
  });
  if (!res.ok) throw new Error(`Browser Rendering ${res.status}: ${(await res.text().catch(() => "")).slice(0, 200)}`);
  const ct = res.headers.get("content-type") || "";
  if (ct.includes("application/json")) { const j = await res.json(); if (j && j.result && typeof j.result === "string") return base64ToBytes(j.result).buffer; throw new Error("Browser Rendering returned no image."); }
  return await res.arrayBuffer();
}
async function socialRenderGraphic(env, spec) {
  const size = socialGraphicSize(spec.ratio);
  const png = await socialScreenshot(env, socialGraphicHtml(spec), size);
  const stored = await socialStoreMedia(env, png, "png");
  return { id: vsId("sm"), kind: "image", file: stored.file, url: stored.url, bytes: stored.bytes, name: `${spec.template || "graphic"}-${spec.ratio || "4:5"}.png`, source: "haipa", template: spec.template, at: Date.now(), width: size.w, height: size.h };
}

async function socialRunStudioTool(env, actor, post, name, input) {
  const refresh = async () => socialGetPost(env, post.id);
  const touch = async (patch, event, detail) => {
    const cur = await refresh();
    const status = ["idea", "pending_approval", "approved", "changes_requested", "failed", "partly_published"].includes(cur.status) ? "drafting" : cur.status;
    const updated = await socialUpdatePost(env, cur, { ...patch, status, approval: status === "drafting" ? null : cur.approval }, actor);
    await socialLog(env, cur.id, actor, event, detail);
    return updated;
  };
  if (name === "get_post") return { content: await refresh() };
  if (name === "get_market_snapshot") {
    let mu = null; try { mu = await loadMarketUpdate(env); } catch (err) { mu = null; }
    return { content: { marketUpdate: mu, notes: SOCIAL_MARKET_NOTES } };
  }
  if (name === "search_mls_listings" || name === "get_google_reviews") return runHaipaTool(env, { name: actor.name, email: actor.email || "social@ottawaidealhomes.ca" }, name, input);
  if (name === "save_post_copy") {
    const patch = {};
    for (const k of ["title", "hook", "caption", "captionFa", "hashtags", "cta", "link"]) if (typeof input[k] === "string") patch[k] = input[k];
    const cur = await refresh();
    const extras = { ...(cur.script && cur.script.extras ? cur.script.extras : {}) };
    for (const k of ["altText", "youtubeTitle", "gbpSummary"]) if (typeof input[k] === "string") extras[k] = input[k];
    if (Object.keys(extras).length) patch.script = { ...(cur.script || {}), extras };
    const updated = await touch(patch, "copy_saved", { fields: Object.keys(input) });
    return { content: { ok: true, saved: Object.keys(patch) }, post: updated };
  }
  if (name === "design_graphic") {
    const item = await socialRenderGraphic(env, { ...input, ratio: input.ratio || (input.template === "story" ? "9:16" : "4:5"), theme: input.theme || "light" });
    const cur = await refresh();
    const updated = await touch({ media: cur.media.concat([item]) }, "graphic_rendered", { template: input.template, file: item.file });
    return { content: { ok: true, url: `${SITE_URL}${item.url}`, mediaId: item.id }, post: updated, media: item };
  }
  if (name === "design_carousel") {
    const slides = (Array.isArray(input.slides) ? input.slides : []).slice(0, 8);
    if (slides.length < 2) return { content: { error: "Give at least two slides." } };
    const items = [];
    for (let i = 0; i < slides.length; i++) items.push(await socialRenderGraphic(env, { ...slides[i], ratio: input.ratio || "4:5", theme: input.theme || "light", slideLabel: `${i + 1}/${slides.length}` }));
    const cur = await refresh();
    const updated = await touch({ media: cur.media.concat(items) }, "carousel_rendered", { slides: items.length });
    return { content: { ok: true, slides: items.map((m) => `${SITE_URL}${m.url}`) }, post: updated, media: items };
  }
  if (name === "write_video_script") {
    const cur = await refresh();
    const script = { ...(cur.script || {}), title: String(input.title || "").slice(0, 150), language: input.language === "fa" ? "fa" : "en", durationSec: parseInt(input.durationSec, 10) || null, hook: String(input.hook || "").slice(0, 300), script: String(input.script || "").slice(0, 8000), shots: (Array.isArray(input.shots) ? input.shots : []).slice(0, 20).map((s) => String(s).slice(0, 200)), onScreenText: (Array.isArray(input.onScreenText) ? input.onScreenText : []).slice(0, 20).map((s) => String(s).slice(0, 120)), disclosure: String(input.disclosure || "").slice(0, 300), savedAt: Date.now() };
    const updated = await touch({ script }, "script_saved", { title: script.title, language: script.language });
    return { content: { ok: true, next: "Record on phone and upload the MP4 to the post, or (admin) open Video Studio to render it with NAIGES, then upload the render here." }, post: updated };
  }
  return { content: { error: `Unknown tool ${name}` } };
}
function socialStepLabel(name, input) {
  return { get_post: "Reading the post…", get_market_snapshot: "Pulling the Ottawa market snapshot…", search_mls_listings: "Searching live listings…", get_google_reviews: "Reading Google reviews…", save_post_copy: "Saving the copy…", design_graphic: `Designing a ${input.template || ""} graphic…`, design_carousel: `Rendering ${(input.slides || []).length} slides…`, write_video_script: "Writing the script…" }[name] || `Running ${name}…`;
}

// POST {postId, messages:[{role, content}]} → NDJSON stream: text / text_reset / step / post / media / done / error
async function handleSocialStudio(request, env) {
  const g = await socialGuard(request, env); if (g.res) return g.res;
  if (!env.ANTHROPIC_API_KEY) return socialJson({ error: "not_configured", message: "HAIPA is not connected (ANTHROPIC_API_KEY)." }, 500);
  const body = await metaReadJson(request);
  if (!body || !body.postId) return socialJson({ error: "bad_request" }, 400);
  const post = await socialGetPost(env, body.postId);
  if (!post) return socialJson({ error: "not_found" }, 404);
  const history = haipaSanitizeHistory(Array.isArray(body.messages) ? body.messages : []).slice(-20);
  if (!history.length || history[history.length - 1].role !== "user") return socialJson({ error: "bad_request" }, 400);
  const { readable, writable } = new TransformStream();
  const writer = writable.getWriter();
  const enc = new TextEncoder();
  const emit = (o) => writer.write(enc.encode(JSON.stringify(o) + "\n")).catch(() => {});
  const heartbeat = setInterval(() => emit({ type: "ping" }), 15000);
  (async () => {
    const budget = { used: 0, limit: 40 };
    try {
      const ctxMsg = `Calendar post in the studio (id ${post.id}):\n${JSON.stringify({ date: post.date, time: post.time, platforms: post.platforms, pillar: post.pillar, title: post.title, format: post.format, hook: post.hook, caption: post.caption, captionFa: post.captionFa, hashtags: post.hashtags, cta: post.cta, link: post.link, kpi: post.kpi, why: post.why, how: post.how, lang: post.lang, stories: post.stories, media: post.media.map((m) => ({ id: m.id, kind: m.kind, name: m.name, url: SITE_URL + m.url })), script: post.script }, null, 1)}`;
      const apiMessages = [{ role: "user", content: ctxMsg }, { role: "assistant", content: "Understood. I have the post; tell me what to build." }].concat(history.map((m) => ({ role: m.role, content: m.content })));
      let finalText = null, round = 0, pending = null;
      while (finalText === null) {
        if (pending) {
          const results = [];
          for (const block of pending.blocks) {
            await emit({ type: "step", text: socialStepLabel(block.name, block.input || {}) });
            let result;
            try { result = await socialRunStudioTool(env, g.actor, post, block.name, block.input || {}); } catch (err) { result = { content: { error: String(err.message || err).slice(0, 300) } }; }
            if (result.post) await emit({ type: "post", post: result.post });
            if (result.media) await emit({ type: "media", media: result.media });
            results.push({ type: "tool_result", tool_use_id: block.id, content: JSON.stringify(result.content).slice(0, 60000) });
          }
          apiMessages.push({ role: "assistant", content: pending.assistant });
          apiMessages.push({ role: "user", content: results });
          pending = null;
        }
        if (round >= 10) break;
        const last = round === 9;
        const req = { model: MODEL, max_tokens: 8000, system: SOCIAL_STUDIO_SYSTEM, messages: apiMessages, tools: SOCIAL_STUDIO_TOOLS };
        if (last) req.tool_choice = { type: "none" };
        await emit({ type: "text_reset" });
        const data = await haipaCallClaude(env, req, { budget, onText: (t) => emit({ type: "text", text: t }), onRetry: async (attempt, err) => { await emit({ type: "text_reset" }); await emit({ type: "step", text: haipaRetryLabel(err, attempt) }); } });
        round++;
        if (data.stop_reason === "pause_turn") { apiMessages.push({ role: "assistant", content: data.content }); continue; }
        const tools = (data.content || []).filter((x) => x.type === "tool_use");
        if (data.stop_reason === "tool_use" && tools.length) { pending = { assistant: data.content, blocks: tools }; continue; }
        finalText = (data.content || []).filter((x) => x.type === "text").map((x) => x.text).join("\n\n");
      }
      if (!finalText) finalText = "I ran out of steps before finishing; ask me to continue.";
      await emit({ type: "done", text: finalText, post: await socialGetPost(env, post.id) });
    } catch (err) {
      await emit({ type: "error", message: String((err && err.message) || err).slice(0, 300) });
    } finally {
      clearInterval(heartbeat);
      try { await writer.close(); } catch (err) { /* closed */ }
    }
  })();
  return new Response(readable, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" } });
}
