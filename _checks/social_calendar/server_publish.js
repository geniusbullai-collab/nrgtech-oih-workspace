// ===== Publishing (cron + Publish now), Meta boosts (ad plan), approval of the ad plan =====
function socialAbs(url) { return /^https?:\/\//.test(url) ? url : `${SITE_URL}${url}`; }
function socialCaptionFor(post, platform) {
  const extras = (post.script && post.script.extras) || {};
  if (platform === "gbp") return String(extras.gbpSummary || `${post.caption}`).slice(0, 1500);
  const link = post.link ? socialAbs(post.link.replace("{platform}", platform)) : "";
  const parts = [post.caption.trim()];
  if (platform !== "instagram" && link) parts.push(link);
  if (post.hashtags.trim()) parts.push(post.hashtags.trim());
  if (!/Royal LePage/i.test(post.caption)) parts.push("Narges Shahsavarani, REALTOR® · Royal LePage Team Realty, Brokerage");
  return parts.join("\n\n").slice(0, platform === "instagram" ? 2200 : 5000);
}
async function socialIgWait(env, containerId) {
  let code = "IN_PROGRESS", detail = "";
  for (let i = 0; i < 20; i++) {
    const st = await metaGraph(env, "GET", `${containerId}`, { fields: "status_code,status" });
    code = st.status_code || code; detail = st.status || "";
    if (code === "FINISHED" || code === "ERROR" || code === "EXPIRED") break;
    await new Promise((r) => setTimeout(r, 4000));
  }
  if (code !== "FINISHED") throw new Error(`Instagram container ${code}: ${detail || "not ready in time"}`);
}
async function socialPublishInstagram(env, post) {
  if (!vsIgConfigured(env)) throw new Error("Instagram is not connected.");
  const ig = env.META_INSTAGRAM_ACCOUNT_ID;
  const caption = socialCaptionFor(post, "instagram");
  const images = post.media.filter((m) => m.kind === "image"), videos = post.media.filter((m) => m.kind === "video");
  const isStory = /story/i.test(post.format) && !/reel|carousel/i.test(post.format);
  let containerId;
  if (isStory) {
    const m = videos[0] || images[0];
    if (!m) throw new Error("A Story needs an image or video.");
    containerId = (await metaGraph(env, "POST", `${ig}/media`, m.kind === "video" ? { media_type: "STORIES", video_url: socialAbs(m.url) } : { media_type: "STORIES", image_url: socialAbs(m.url) })).id;
  } else if (videos.length && !images.length) {
    containerId = (await metaGraph(env, "POST", `${ig}/media`, { media_type: "REELS", video_url: socialAbs(videos[0].url), caption, share_to_feed: "true" })).id;
  } else if (images.length + videos.length > 1) {
    const children = [];
    for (const m of post.media.slice(0, 10)) {
      const c = await metaGraph(env, "POST", `${ig}/media`, m.kind === "video" ? { media_type: "VIDEO", video_url: socialAbs(m.url), is_carousel_item: "true" } : { image_url: socialAbs(m.url), is_carousel_item: "true" });
      await socialIgWait(env, c.id); children.push(c.id);
    }
    containerId = (await metaGraph(env, "POST", `${ig}/media`, { media_type: "CAROUSEL", children: children.join(","), caption })).id;
  } else if (images.length) {
    containerId = (await metaGraph(env, "POST", `${ig}/media`, { image_url: socialAbs(images[0].url), caption })).id;
  } else throw new Error("Instagram needs an image or a video.");
  await socialIgWait(env, containerId);
  const pub = await metaGraph(env, "POST", `${ig}/media_publish`, { creation_id: containerId });
  let permalink = null; try { permalink = (await metaGraph(env, "GET", `${pub.id}`, { fields: "permalink" })).permalink || null; } catch (err) { permalink = null; }
  return { id: pub.id, url: permalink, kind: isStory ? "story" : videos.length && !images.length ? "reel" : post.media.length > 1 ? "carousel" : "image" };
}
// Facebook Page posts use the Page token (fetched with the system-user token) and its own appsecret_proof.
async function socialFbPageToken(env) {
  const d = await metaGraph(env, "GET", `${env.META_PAGE_ID}`, { fields: "access_token,name" });
  if (!d.access_token) throw new Error("The system user cannot act as the Page (no Page token). Grant the Page in Business settings.");
  return d.access_token;
}
async function socialFbGraph(env, token, method, path, params) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(env.META_APP_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const proof = Array.from(new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(token)))).map((b) => b.toString(16).padStart(2, "0")).join("");
  const u = new URLSearchParams(); for (const [k, v] of Object.entries({ ...params, access_token: token, appsecret_proof: proof })) if (v != null) u.append(k, typeof v === "string" ? v : JSON.stringify(v));
  const res = await fetch(`https://graph.facebook.com/${META_GRAPH_VERSION}/${path}${method === "GET" ? "?" + u.toString() : ""}`, method === "GET" ? {} : { method, headers: { "content-type": "application/x-www-form-urlencoded" }, body: u.toString() });
  const data = await res.json().catch(() => null);
  if (!res.ok || (data && data.error)) throw new Error((data && data.error && (data.error.error_user_msg || data.error.message)) || `Facebook ${res.status}`);
  return data;
}
async function socialPublishFacebook(env, post) {
  if (!(env.META_SYSTEM_USER_TOKEN && env.META_PAGE_ID && env.META_APP_SECRET)) throw new Error("Facebook is not connected.");
  const token = await socialFbPageToken(env);
  const page = env.META_PAGE_ID, message = socialCaptionFor(post, "facebook");
  const images = post.media.filter((m) => m.kind === "image"), videos = post.media.filter((m) => m.kind === "video");
  let id;
  if (videos.length && !images.length) id = (await socialFbGraph(env, token, "POST", `${page}/videos`, { file_url: socialAbs(videos[0].url), description: message })).id;
  else if (images.length > 1) {
    const ids = [];
    for (const m of images.slice(0, 10)) ids.push({ media_fbid: (await socialFbGraph(env, token, "POST", `${page}/photos`, { url: socialAbs(m.url), published: "false" })).id });
    id = (await socialFbGraph(env, token, "POST", `${page}/feed`, { message, attached_media: ids })).id;
  } else if (images.length) id = (await socialFbGraph(env, token, "POST", `${page}/photos`, { url: socialAbs(images[0].url), message })).post_id || (await socialFbGraph(env, token, "GET", `${page}`, { fields: "id" })).id;
  else id = (await socialFbGraph(env, token, "POST", `${page}/feed`, { message, link: post.link ? socialAbs(post.link.replace("{platform}", "facebook")) : undefined })).id;
  return { id, url: `https://www.facebook.com/${id}` };
}
async function socialPublishYoutube(env, post) {
  const v = post.media.find((m) => m.kind === "video");
  if (!v) throw new Error("YouTube needs a video file.");
  const extras = (post.script && post.script.extras) || {};
  const bytes = await vsReadAsset(env, v.file);
  const tags = post.hashtags.split(/\s+/).filter(Boolean).map((h) => h.replace(/^#/, "")).slice(0, 20);
  return vsYoutubeUpload(env, { bytes, title: String(extras.youtubeTitle || post.title).slice(0, 100), description: socialCaptionFor(post, "youtube"), tags, privacy: "public", publishAt: null, lang: post.lang === "fa" ? "fa" : "en" });
}
async function socialPublishGbp(env, post) {
  if (!gbpConfigured(env)) throw new Error("Google Business Profile is not connected.");
  const img = post.media.find((m) => m.kind === "image");
  const link = post.link ? socialAbs(post.link.replace("{platform}", "gbp")) : "";
  const r = await gbpCreatePost(env, { summary: socialCaptionFor(post, "gbp"), topicType: "STANDARD", ctaType: link ? "LEARN_MORE" : "", ctaUrl: link, imageUrl: img ? socialAbs(img.url) : "" });
  return { id: r && (r.name || r.id) || "posted", url: r && r.searchUrl ? r.searchUrl : null };
}
// Publishes every platform of an approved post that has no result yet; records ids for the boost step.
async function socialPublishPost(env, post, actor) {
  const lock = await env.OIH_DB.prepare("UPDATE social_posts SET status = 'publishing', updated_at = ? WHERE id = ? AND status IN ('approved', 'publishing')").bind(Date.now(), post.id).run();
  if (!(lock.meta && lock.meta.changes)) return { post, errors: ["not approved"] };
  const results = { ...(post.publish || {}) }, errors = [];
  for (const platform of post.platforms) {
    if (results[platform] && results[platform].id) continue;
    if (SOCIAL_MANUAL_PLATFORMS.includes(platform)) { results[platform] = { manual: true, at: Date.now() }; continue; }
    try {
      const fn = { instagram: socialPublishInstagram, facebook: socialPublishFacebook, youtube: socialPublishYoutube, gbp: socialPublishGbp }[platform];
      if (!fn) throw new Error(`No publisher for ${platform}`);
      results[platform] = { ...(await fn(env, post)), at: Date.now() };
      await socialLog(env, post.id, actor, `published_${platform}`, results[platform]);
    } catch (err) {
      errors.push(`${SOCIAL_PLATFORMS[platform]}: ${String(err.message || err).slice(0, 240)}`);
      await socialLog(env, post.id, actor, `publish_failed_${platform}`, { error: String(err.message || err).slice(0, 300) });
    }
  }
  const done = post.platforms.every((pl) => results[pl] && (results[pl].id || results[pl].manual));
  const anyOk = post.platforms.some((pl) => results[pl] && results[pl].id);
  const status = errors.length ? (anyOk ? "partly_published" : "failed") : "published";
  const cur = await socialGetPost(env, post.id);
  const updated = await socialUpdatePost(env, cur, { status, publish: results, error: errors.length ? errors.join(" | ") : null }, actor, { bump: false });
  if (errors.length) await sendBrandedEmail(env, { to: SOCIAL_APPROVER_EMAIL, subject: `Social post ${status === "failed" ? "failed" : "partly published"}: ${post.title.slice(0, 60)}`, heading: "A scheduled social post needs attention", bodyHtml: `<p style="margin:0 0 12px 0;">${escapeHtml(post.title)} (${escapeHtml(socialWhenLabel(post))}) did not go out everywhere:</p><p style="margin:0 0 12px 0;white-space:pre-wrap;">${escapeHtml(errors.join("\n"))}</p><p style="margin:0;color:#6e6e73;font-size:13px;">Open the calendar, fix the post and send it for approval again, or mark it posted manually.</p>`, ctaText: "Open the calendar", ctaUrl: `${SITE_URL}${SOCIAL_PATH}` });
  return { post: updated, errors, done };
}
async function runSocialPublishTick(env) {
  if (!env.OIH_DB) return;
  await ensureSocialTables(env);
  const due = await env.OIH_DB.prepare("SELECT * FROM social_posts WHERE status = 'approved' AND publish_at IS NOT NULL AND publish_at <= ? ORDER BY publish_at LIMIT 3").bind(Date.now()).all();
  for (const r of due.results || []) await socialPublishPost(env, socialRowToPost(r), null);
  await runSocialAdsTick(env);
}

// ----- Ads: one plan per month, suggested from the calendar, approved by Narges, enabled by the system -----
// Plan = { month, total, items: [{postId, daily, days, objective}], status: draft|pending_approval|approved|changes_requested, ... }
async function socialLoadAdPlan(env, month) {
  const plan = socialParse(await appStateGet(env, `social:adplan:${month}`), null);
  return plan || { month, total: 0, items: [], status: "draft", version: 1 };
}
async function socialSaveAdPlan(env, plan) { await appStateSet(env, `social:adplan:${plan.month}`, JSON.stringify(plan)); return plan; }
function socialScoreBoost(p) {
  let s = 0;
  if (/program/i.test(p.pillar) || /buyers/.test(p.link)) s += 5;
  if (/market/i.test(p.pillar)) s += 3;
  if (/seller/i.test(p.pillar)) s += 3;
  if (/home-evaluation|consultation|buyer-guide|ottawa-guide/.test(p.link)) s += 2;
  if (/carousel|reel/i.test(p.format)) s += 1;
  if (/relationship|holiday|engagement/i.test(p.pillar + p.category)) s -= 6;
  if (p.platforms.includes("instagram") || p.platforms.includes("facebook")) s += 1; else s -= 10;
  if (p.boost && p.boost.suggested) s += 2;
  return s;
}
// Deterministic suggestion: rank posts, give the top ones flights that fit the month's total (CAD).
function socialSuggestAdPlan(posts, total) {
  const budget = Math.max(0, Number(total) || 0);
  const ranked = posts.filter((p) => !["skipped", "failed"].includes(p.status) && (p.platforms.includes("instagram") || p.platforms.includes("facebook"))).map((p) => ({ p, s: socialScoreBoost(p) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s || a.p.date.localeCompare(b.p.date));
  const items = []; let left = budget;
  for (const { p, s } of ranked) {
    if (left < 30) break;
    const daily = p.boost && p.boost.suggested && p.boost.daily ? p.boost.daily : s >= 6 ? 15 : 10;
    const days = p.boost && p.boost.suggested && p.boost.days ? p.boost.days : s >= 6 ? 5 : 3;
    const cost = Math.min(daily * days, left);
    const d = Math.max(1, Math.floor(cost / daily));
    items.push({ postId: p.id, title: p.title, date: p.date, daily, days: d, objective: (p.boost && p.boost.objective) || (/buyers|home-evaluation|consultation/.test(p.link) ? "traffic" : "engagement"), reason: (p.boost && p.boost.reason) || "Ranked by pillar, call to action and format." });
    left -= daily * d;
    if (items.length >= 6) break;
  }
  return { items, planned: budget - left, total: budget };
}
async function handleSocialAdPlanApi(request, env) {
  const g = await socialGuard(request, env); if (g.res) return g.res;
  const url = new URL(request.url);
  if (request.method === "GET") return socialJson({ plan: await socialLoadAdPlan(env, url.searchParams.get("month") || ottawaDayKey(new Date()).slice(0, 7)), adsConnected: metaConfigured(env) });
  const body = (await metaReadJson(request)) || {};
  const month = /^\d{4}-\d{2}$/.test(String(body.month || "")) ? body.month : ottawaDayKey(new Date()).slice(0, 7);
  let plan = await socialLoadAdPlan(env, month);
  const action = String(body.action || "save");
  if (action === "suggest") {
    const posts = await socialListPosts(env, month);
    const s = socialSuggestAdPlan(posts, body.total != null ? body.total : (plan.total || 300));
    plan = { ...plan, total: s.total, planned: s.planned, items: s.items, status: "draft", version: (plan.version || 1) + 1, suggestedAt: Date.now(), suggestedBy: socialActorLabel(g.actor), approval: null };
    await socialSaveAdPlan(env, plan); return socialJson({ plan });
  }
  if (action === "save") {
    const items = (Array.isArray(body.items) ? body.items : []).map((it) => ({ postId: String(it.postId || ""), title: String(it.title || "").slice(0, 200), date: String(it.date || ""), daily: Math.max(1, Math.min(500, Number(it.daily) || 10)), days: Math.max(1, Math.min(31, parseInt(it.days, 10) || 3)), objective: it.objective === "traffic" ? "traffic" : "engagement", reason: String(it.reason || "").slice(0, 400) })).filter((it) => it.postId);
    plan = { ...plan, total: Math.max(0, Number(body.total) || 0), items, planned: items.reduce((a, it) => a + it.daily * it.days, 0), status: "draft", version: (plan.version || 1) + 1, approval: null, savedBy: socialActorLabel(g.actor), savedAt: Date.now() };
    await socialSaveAdPlan(env, plan); return socialJson({ plan });
  }
  if (action === "submit") {
    if (!plan.items.length) return socialJson({ error: "empty", message: "Add at least one boost first." }, 400);
    const token = await socialApprovalToken(env, "adplan", month, plan.version);
    const link = `${SITE_URL}${SOCIAL_PATH}/approve?t=${encodeURIComponent(token)}`;
    const rows = plan.items.map((it) => `<tr><td style="padding:6px 8px;border-bottom:1px solid #e5e5ea;">${escapeHtml(it.date)}</td><td style="padding:6px 8px;border-bottom:1px solid #e5e5ea;">${escapeHtml(it.title)}</td><td style="padding:6px 8px;border-bottom:1px solid #e5e5ea;white-space:nowrap;">$${it.daily}/day × ${it.days} d = $${it.daily * it.days}</td></tr>`).join("");
    const sent = await sendBrandedEmail(env, { to: SOCIAL_APPROVER_EMAIL, subject: `Approve the ${month} boost plan ($${plan.planned || 0} CAD)`, heading: "A social ads budget is waiting for your approval", bodyHtml: `<p style="margin:0 0 12px 0;">${escapeHtml(socialActorLabel(g.actor))} proposes boosting ${plan.items.length} posts in ${month} for a total of <strong>$${plan.planned || 0} CAD</strong> (budget set: $${plan.total}).</p><table style="border-collapse:collapse;width:100%;font-size:14px;">${rows}</table><p style="margin:12px 0 0 0;color:#6e6e73;font-size:13px;">This approves the budget only. When each of these posts is live you get one more email for that boost, and nothing runs until you approve it there (Meta Housing category, Ottawa 25 km, ages 18+). You can pause any campaign in the admin's Meta Ads tab.</p>`, ctaText: "Review the plan", ctaUrl: link, preheader: `${plan.items.length} boosts, $${plan.planned || 0}` });
    plan = { ...plan, status: "pending_approval", approval: { submittedAt: Date.now(), submittedBy: socialActorLabel(g.actor), version: plan.version, emailed: sent.ok, emailError: sent.error || null, link } };
    await socialSaveAdPlan(env, plan); return socialJson({ plan, emailed: sent.ok, emailError: sent.error || null });
  }
  if (action === "retry") { // after a Meta refusal or a skip: clear the item so the next tick emails Narges again (plan approval kept)
    const it = plan.items.find((x) => x.postId === String(body.postId || ""));
    if (!it) return socialJson({ error: "not_found" }, 404);
    if (it.result) return socialJson({ error: "running", message: "This boost is already running." }, 409);
    delete it.error; delete it.ask; delete it.declined; it.retriedAt = Date.now(); it.retriedBy = socialActorLabel(g.actor);
    await socialSaveAdPlan(env, plan); await socialLog(env, it.postId, g.actor, "boost_retry", {}); return socialJson({ plan });
  }
  if (action === "withdraw") { plan = { ...plan, status: "draft", approval: null, version: (plan.version || 1) + 1 }; await socialSaveAdPlan(env, plan); return socialJson({ plan }); }
  return socialJson({ error: "bad_action" }, 400);
}
async function handleSocialAdPlanApprove(request, env, d, token) {
  const plan = await socialLoadAdPlan(env, d.id);
  const stale = plan.version !== d.v || plan.status !== "pending_approval";
  if (request.method === "GET") return new Response(renderSocialApprovalPage({ state: stale ? "stale" : "review", plan, token: token.t }), { headers: SOCIAL_HEADERS });
  if (stale) return socialJson({ error: "stale", message: plan.status === "approved" ? "Already approved." : "The plan changed after it was sent; ask for a fresh link." }, 409);
  if (token.decision === "approve") {
    const next = { ...plan, status: "approved", approval: { ...(plan.approval || {}), approvedAt: Date.now(), approvedBy: SOCIAL_APPROVER_EMAIL, note: String(token.note || "").slice(0, 1000) } };
    await socialSaveAdPlan(env, next); await socialLog(env, null, { kind: "admin", name: "Narges", email: SOCIAL_APPROVER_EMAIL }, "adplan_approved", { month: plan.month, planned: plan.planned });
    return socialJson({ ok: true, plan: next });
  }
  if (token.decision === "changes") {
    const next = { ...plan, status: "changes_requested", approval: { ...(plan.approval || {}), changesAt: Date.now(), note: String(token.note || "").slice(0, 1000) } };
    await socialSaveAdPlan(env, next); return socialJson({ ok: true, plan: next });
  }
  return socialJson({ error: "bad_request" }, 400);
}
// One email per boost: Narges approves or skips each boost after its post is live (plan approval = the budget only).
async function handleSocialBoostApprove(request, env, d, token) {
  const [month, postId, askAt] = String(d.id || "").split("|");
  const plan = await socialLoadAdPlan(env, month);
  const item = plan.items.find((it) => it.postId === postId);
  const post = await socialGetPost(env, postId);
  const stale = !item || !post || plan.version !== d.v || plan.status !== "approved" || item.result || item.error || item.declined || !item.ask || String(item.ask.sentAt) !== String(askAt);
  if (request.method === "GET") return new Response(renderSocialApprovalPage({ state: stale ? "stale" : "review", boost: { item, post, month }, token: token.t }), { headers: SOCIAL_HEADERS });
  if (stale) return socialJson({ error: "stale", message: item && item.result ? "This boost is already running." : item && item.declined ? "This boost was already skipped." : "The plan changed after this was sent; a newer link will follow." }, 409);
  const approver = { kind: "admin", name: "Narges", email: SOCIAL_APPROVER_EMAIL };
  if (token.decision === "approve") {
    try { item.result = { ...(await socialCreateBoost(env, post, item)), approvedAt: Date.now(), approvedBy: SOCIAL_APPROVER_EMAIL }; await socialLog(env, post.id, approver, "boost_started", item.result); }
    catch (err) { item.error = String(err.message || err).slice(0, 300); await socialLog(env, post.id, approver, "boost_failed", { error: item.error }); await socialSaveAdPlan(env, plan); return socialJson({ error: "boost_failed", message: `Approved, but Meta refused the boost: ${item.error}. The executive can fix the post and ask again.` }, 502); }
    await socialSaveAdPlan(env, plan);
    return socialJson({ ok: true, message: `Approved. The boost is live for ${item.days} days at $${item.daily}/day.` });
  }
  if (token.decision === "changes") {
    item.declined = { at: Date.now(), by: SOCIAL_APPROVER_EMAIL, note: String(token.note || "").slice(0, 1000) };
    await socialLog(env, post.id, approver, "boost_declined", { note: item.declined.note }); await socialSaveAdPlan(env, plan);
    return socialJson({ ok: true, message: "Skipped. No money goes behind this post." });
  }
  return socialJson({ error: "bad_request" }, 400);
}
// Boost = a Housing-category campaign promoting the already-published post (Instagram media or Facebook post).
// Created ACTIVE only from Narges's per-boost approval link (handleSocialBoostApprove); a failure is written on the item and emailed once.
async function socialCreateBoost(env, post, item) {
  const act = env.META_AD_ACCOUNT_ID;
  const pub = post.publish || {};
  const name = `Boost ${post.date} · ${post.title.slice(0, 60)}`;
  const creativeSpec = {};
  if (pub.instagram && pub.instagram.id && env.META_INSTAGRAM_ACCOUNT_ID) { creativeSpec.instagram_user_id = env.META_INSTAGRAM_ACCOUNT_ID; creativeSpec.source_instagram_media_id = pub.instagram.id; }
  else if (pub.facebook && pub.facebook.id) creativeSpec.object_story_id = String(pub.facebook.id).includes("_") ? pub.facebook.id : `${env.META_PAGE_ID}_${pub.facebook.id}`;
  else throw new Error("Nothing to boost yet (no Instagram or Facebook post id).");
  const traffic = item.objective === "traffic" && post.link;
  const start = new Date(); const end = new Date(start.getTime() + item.days * 86400000);
  let campaignId = null;
  try {
    const camp = await metaGraph(env, "POST", `${act}/campaigns`, { name, objective: traffic ? "OUTCOME_TRAFFIC" : "OUTCOME_ENGAGEMENT", status: "ACTIVE", buying_type: "AUCTION", special_ad_categories: ["HOUSING"], special_ad_category_country: ["CA"], is_adset_budget_sharing_enabled: false });
    campaignId = camp.id;
    const adset = await metaGraph(env, "POST", `${act}/adsets`, { name: `${name} — Ad Set`, campaign_id: campaignId, status: "ACTIVE", daily_budget: String(Math.round(item.daily * 100)), billing_event: "IMPRESSIONS", optimization_goal: traffic ? "LINK_CLICKS" : "POST_ENGAGEMENT", bid_strategy: "LOWEST_COST_WITHOUT_CAP", start_time: start.toISOString(), end_time: end.toISOString(), targeting: metaHousingTargeting([META_DEFAULT_LOCATION]) });
    const creative = await metaGraph(env, "POST", `${act}/adcreatives`, { name: `${name} — Creative`, ...creativeSpec });
    const ad = await metaGraph(env, "POST", `${act}/ads`, { name: `${name} — Ad`, adset_id: adset.id, creative: { creative_id: creative.id }, status: "ACTIVE" });
    return { campaignId, adsetId: adset.id, adId: ad.id, startedAt: start.getTime(), endsAt: end.getTime() };
  } catch (err) {
    if (campaignId) { try { await metaGraph(env, "DELETE", campaignId); } catch (e) { /* best effort */ } }
    throw err;
  }
}
async function runSocialAdsTick(env) {
  if (!metaConfigured(env) || !env.OIH_DB) return;
  const month = ottawaDayKey(new Date()).slice(0, 7);
  for (const m of [month, ottawaDayKey(new Date(Date.now() - 20 * 86400000)).slice(0, 7)].filter((v, i, a) => a.indexOf(v) === i)) {
    const plan = await socialLoadAdPlan(env, m);
    if (plan.status !== "approved") continue;
    let changed = false;
    for (const item of plan.items) {
      if (item.result || item.error) continue;
      const post = await socialGetPost(env, item.postId);
      if (!post || !["published", "partly_published"].includes(post.status)) continue;
      const pub = post.publish || {};
      if (!((pub.instagram && pub.instagram.id) || (pub.facebook && pub.facebook.id))) continue;
      if (item.ask || item.declined) continue; // Narges already has (or answered) this boost's own email
      // Each boost gets its own approval (Roozbeh, 2026-12-08): the plan approval is the budget; nothing runs until she approves this one.
      const askAt = Date.now(); // the link is bound to this ask: an "Ask again" later makes the older email's link stale
      const token = await socialApprovalToken(env, "boost", `${m}|${post.id}|${askAt}`, plan.version);
      const link = `${SITE_URL}${SOCIAL_PATH}/approve?t=${encodeURIComponent(token)}`;
      const sent = await sendBrandedEmail(env, { to: SOCIAL_APPROVER_EMAIL, subject: `Boost this post? $${item.daily}/day × ${item.days} — ${post.title.slice(0, 50)}`, heading: "A post is live and ready to boost", bodyHtml: `<p style="margin:0 0 12px 0;"><strong>${escapeHtml(post.title)}</strong> (${escapeHtml(post.date)}) is published. The approved plan sets aside <strong>$${item.daily}/day for ${item.days} days ($${item.daily * item.days} CAD)</strong>, goal: ${item.objective === "traffic" ? "website clicks" : "engagement"}.</p><p style="margin:0 0 12px 0;color:#6e6e73;font-size:13px;">${escapeHtml(item.reason || "")}</p><p style="margin:0;color:#6e6e73;font-size:13px;">Nothing runs until you approve it. Meta Housing category, Ottawa 25 km, ages 18+.</p>`, ctaText: "Review this boost", ctaUrl: link, preheader: `$${item.daily * item.days} boost waiting for your OK` });
      item.ask = { sentAt: askAt, emailed: sent.ok, emailError: sent.error || null, link };
      await socialLog(env, post.id, null, "boost_asked", { daily: item.daily, days: item.days, emailed: sent.ok });
      changed = true;
    }
    if (changed) await socialSaveAdPlan(env, plan);
  }
}
