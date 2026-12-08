// ===== OIH Social Media Calendar (2026-12-08) — core: storage, access, posts API, approval =====
// Page: /social-media-calendar (password for the social media executive; a signed-in admin walks in without it).
// Flow: idea → drafting (HAIPA Social Studio builds copy/media) → pending_approval (email to Narges) → approved →
// published by the cron tick on schedule (Instagram, Facebook, YouTube, Google Business; TikTok stays manual).
const SOCIAL_PATH = "/social-media-calendar";
const SOCIAL_APPROVER_EMAIL = "narges@ottawaidealhomes.ca";
const SOCIAL_SESSION_DAYS = 14;
const SOCIAL_PLATFORMS = { instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok", youtube: "YouTube", gbp: "Google Business" };
const SOCIAL_STATUSES = ["idea", "drafting", "pending_approval", "changes_requested", "approved", "publishing", "published", "partly_published", "failed", "posted_manually", "skipped"];
const SOCIAL_MANUAL_PLATFORMS = ["tiktok"];
const SOCIAL_HEADERS = { "content-type": "text/html; charset=utf-8", "cache-control": "private, no-store", "x-robots-tag": "noindex, nofollow" };

async function ensureSocialTables(env) {
  if (!env.OIH_DB) return;
  await env.OIH_DB.prepare("CREATE TABLE IF NOT EXISTS social_posts (id TEXT PRIMARY KEY, date TEXT NOT NULL, time TEXT, platforms_json TEXT, pillar TEXT, category TEXT, title TEXT, format TEXT, hook TEXT, caption TEXT, caption_fa TEXT, hashtags TEXT, cta TEXT, link TEXT, kpi TEXT, why TEXT, how TEXT, lang TEXT, stories TEXT, status TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1, media_json TEXT, script_json TEXT, boost_json TEXT, approval_json TEXT, publish_json TEXT, error TEXT, publish_at INTEGER, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, updated_by TEXT)").run();
  await env.OIH_DB.prepare("CREATE TABLE IF NOT EXISTS social_events (id INTEGER PRIMARY KEY AUTOINCREMENT, post_id TEXT, at INTEGER NOT NULL, actor TEXT, event TEXT NOT NULL, detail TEXT)").run();
}

function socialId() { return vsId("sp"); }
function socialParse(s, fb) { try { const v = JSON.parse(s); return v == null ? fb : v; } catch (err) { return fb; } }
function socialJson(data, status, extra) { return jsonResponse(data, status || 200, { "cache-control": "no-store", ...(extra || {}) }); }

// Ottawa wall-clock date + time → epoch ms (DST-safe: guess, then correct by the Ottawa parts of the guess).
function socialPublishAt(date, time) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date || ""));
  if (!m) return null;
  const t = /^(\d{1,2}):(\d{2})$/.exec(String(time || "12:00")) || [null, "12", "00"];
  const want = Date.UTC(+m[1], +m[2] - 1, +m[3], +t[1], +t[2]);
  let guess = want + 5 * 3600000;
  for (let i = 0; i < 2; i++) {
    const p = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date(guess));
    const g = (k) => parseInt(p.find((x) => x.type === k).value, 10);
    const local = Date.UTC(g("year"), g("month") - 1, g("day"), g("hour") % 24, g("minute"));
    guess += want - local;
  }
  return guess;
}

async function socialHmac(env, text) {
  const secret = env.UNSUBSCRIBE_SECRET || env.RESEND_API_KEY || "oih-social";
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode("social|" + secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64url(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(text)));
}
function socialSafeEqual(a, b) {
  a = String(a || ""); b = String(b || "");
  if (a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
async function socialPasswordRecord(env) { return socialParse(await appStateGet(env, "social:password"), null); }
async function socialSessionCookie(env, rec) {
  const exp = Date.now() + SOCIAL_SESSION_DAYS * 86400000;
  const sig = await socialHmac(env, `session|${exp}|${rec.setAt}`);
  return `social_session=${exp}.${sig}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SOCIAL_SESSION_DAYS * 86400}`;
}
// Who is using the calendar: a signed-in admin (Narges, Roozbeh) or the executive with the shared password.
async function socialActor(request, env) {
  const admin = await getAdminSessionUser(request, env);
  if (admin) return { kind: "admin", name: admin.name, email: admin.email };
  const raw = getCookie(request, "social_session");
  if (!raw) return null;
  const [exp, sig] = String(raw).split(".");
  if (!(+exp > Date.now())) return null;
  const rec = await socialPasswordRecord(env);
  if (!rec) return null;
  if (!socialSafeEqual(sig, await socialHmac(env, `session|${exp}|${rec.setAt}`))) return null;
  return { kind: "executive", name: "Social media executive", email: null };
}
async function socialGuard(request, env) {
  const actor = await socialActor(request, env);
  if (!actor) return { res: socialJson({ error: "unauthorized" }, 401) };
  if (!env.OIH_DB) return { res: socialJson({ error: "not_configured", detail: "D1 is not bound" }, 500) };
  await ensureSocialTables(env);
  return { actor };
}
function socialActorLabel(actor) { return actor.kind === "admin" ? `${actor.name} (${actor.email})` : "Social media executive"; }

async function socialApprovalToken(env, kind, id, version) {
  const payload = b64url(new TextEncoder().encode(JSON.stringify({ k: kind, id, v: version, e: Date.now() + 21 * 86400000 })));
  return `${payload}.${await socialHmac(env, "approve|" + payload)}`;
}
async function socialReadApprovalToken(env, token) {
  const [payload, sig] = String(token || "").split(".");
  if (!payload || !sig || !socialSafeEqual(sig, await socialHmac(env, "approve|" + payload))) return null;
  try {
    const d = JSON.parse(new TextDecoder().decode(base64ToBytes(payload.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((payload.length + 3) % 4))));
    if (!(d.e > Date.now())) return null;
    return d;
  } catch (err) { return null; }
}

// --- posts ---
function socialRowToPost(r) {
  if (!r) return null;
  return { id: r.id, date: r.date, time: r.time || "12:00", platforms: socialParse(r.platforms_json, []), pillar: r.pillar || "", category: r.category || "", title: r.title || "", format: r.format || "",
    hook: r.hook || "", caption: r.caption || "", captionFa: r.caption_fa || "", hashtags: r.hashtags || "", cta: r.cta || "", link: r.link || "", kpi: r.kpi || "", why: r.why || "", how: r.how || "", lang: r.lang || "en", stories: r.stories || "",
    status: r.status, version: r.version || 1, media: socialParse(r.media_json, []), script: socialParse(r.script_json, null), boost: socialParse(r.boost_json, { suggested: false }), approval: socialParse(r.approval_json, null), publish: socialParse(r.publish_json, null),
    error: r.error || null, publishAt: r.publish_at || null, createdAt: r.created_at, updatedAt: r.updated_at, updatedBy: r.updated_by || null };
}
const SOCIAL_TEXT_FIELDS = ["pillar", "category", "title", "format", "hook", "caption", "captionFa", "hashtags", "cta", "link", "kpi", "why", "how", "lang", "stories"];
const SOCIAL_COL = { captionFa: "caption_fa" };
async function socialGetPost(env, id) {
  const r = await env.OIH_DB.prepare("SELECT * FROM social_posts WHERE id = ?").bind(String(id || "")).first();
  return socialRowToPost(r);
}
async function socialListPosts(env, month) {
  const m = /^\d{4}-\d{2}$/.test(String(month || "")) ? month : ottawaDayKey(new Date()).slice(0, 7);
  const r = await env.OIH_DB.prepare("SELECT * FROM social_posts WHERE date >= ? AND date < ? ORDER BY date, time").bind(m + "-01", m + "-32").all();
  return (r.results || []).map(socialRowToPost);
}
async function socialLog(env, postId, actor, event, detail) {
  try { await env.OIH_DB.prepare("INSERT INTO social_events (post_id, at, actor, event, detail) VALUES (?, ?, ?, ?, ?)").bind(postId || null, Date.now(), actor ? socialActorLabel(actor) : "system", event, detail ? JSON.stringify(detail).slice(0, 4000) : null).run(); } catch (err) { /* log only */ }
}
async function socialEvents(env, postId) {
  const r = await env.OIH_DB.prepare("SELECT at, actor, event, detail FROM social_events WHERE post_id = ? ORDER BY at DESC LIMIT 40").bind(postId).all();
  return (r.results || []).map((e) => ({ at: e.at, actor: e.actor, event: e.event, detail: socialParse(e.detail, e.detail) }));
}
async function socialInsertPost(env, p, actor) {
  const now = Date.now();
  const id = p.id || socialId();
  await env.OIH_DB.prepare("INSERT INTO social_posts (id, date, time, platforms_json, pillar, category, title, format, hook, caption, caption_fa, hashtags, cta, link, kpi, why, how, lang, stories, status, version, media_json, script_json, boost_json, approval_json, publish_json, error, publish_at, created_at, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(id, p.date, p.time || "12:00", JSON.stringify(p.platforms || []), p.pillar || "", p.category || "", p.title || "", p.format || "", p.hook || "", p.caption || "", p.captionFa || "", p.hashtags || "", p.cta || "", p.link || "", p.kpi || "", p.why || "", p.how || "", p.lang || "en", p.stories || "",
      p.status || "idea", 1, JSON.stringify(p.media || []), p.script ? JSON.stringify(p.script) : null, JSON.stringify(p.boost || { suggested: false }), null, null, null, socialPublishAt(p.date, p.time), now, now, actor ? socialActorLabel(actor) : "seed").run();
  return id;
}
// Any content edit bumps the version: a pending approval link for the older version stops working.
async function socialUpdatePost(env, post, patch, actor, { bump = true } = {}) {
  const next = { ...post, ...patch };
  const sets = ["date = ?", "time = ?", "platforms_json = ?", "status = ?", "version = ?", "media_json = ?", "script_json = ?", "boost_json = ?", "approval_json = ?", "publish_json = ?", "error = ?", "publish_at = ?", "updated_at = ?", "updated_by = ?"];
  const binds = [next.date, next.time || "12:00", JSON.stringify(next.platforms || []), next.status, bump ? (post.version || 1) + 1 : post.version, JSON.stringify(next.media || []), next.script ? JSON.stringify(next.script) : null, JSON.stringify(next.boost || { suggested: false }), next.approval ? JSON.stringify(next.approval) : null, next.publish ? JSON.stringify(next.publish) : null, next.error || null, socialPublishAt(next.date, next.time), Date.now(), actor ? socialActorLabel(actor) : "system"];
  for (const f of SOCIAL_TEXT_FIELDS) { sets.push(`${SOCIAL_COL[f] || f.replace(/[A-Z]/g, (c) => "_" + c.toLowerCase())} = ?`); binds.push(String(next[f] == null ? "" : next[f]).slice(0, f === "caption" || f === "captionFa" || f === "why" || f === "how" ? 6000 : 1500)); }
  binds.push(post.id);
  await env.OIH_DB.prepare(`UPDATE social_posts SET ${sets.join(", ")} WHERE id = ?`).bind(...binds).run();
  return socialGetPost(env, post.id);
}
async function socialSeedIfEmpty(env, month) {
  if (month !== "2026-12") return false;
  const c = await env.OIH_DB.prepare("SELECT COUNT(*) AS n FROM social_posts WHERE date >= '2026-12-01' AND date < '2026-12-32'").first();
  if (c && c.n > 0) return false;
  for (const p of SOCIAL_SEED_2026_12) await socialInsertPost(env, p, null);
  return true;
}

function socialCleanPostInput(b) {
  const out = {};
  if (b.date !== undefined) { if (!/^\d{4}-\d{2}-\d{2}$/.test(String(b.date))) throw Object.assign(new Error("Date must be YYYY-MM-DD."), { status: 400 }); out.date = b.date; }
  if (b.time !== undefined) { if (!/^\d{1,2}:\d{2}$/.test(String(b.time))) throw Object.assign(new Error("Time must be HH:MM (Ottawa time)."), { status: 400 }); out.time = String(b.time).padStart(5, "0"); }
  if (b.platforms !== undefined) out.platforms = (Array.isArray(b.platforms) ? b.platforms : []).map((x) => String(x)).filter((x) => SOCIAL_PLATFORMS[x]);
  for (const f of SOCIAL_TEXT_FIELDS) if (b[f] !== undefined) out[f] = String(b[f] == null ? "" : b[f]);
  if (b.boost !== undefined && b.boost && typeof b.boost === "object") out.boost = { suggested: !!b.boost.suggested, daily: Math.max(0, Math.min(500, Number(b.boost.daily) || 0)), days: Math.max(0, Math.min(31, parseInt(b.boost.days, 10) || 0)), objective: b.boost.objective === "traffic" ? "traffic" : "engagement", reason: String(b.boost.reason || "").slice(0, 500) };
  if (b.script !== undefined) out.script = b.script && typeof b.script === "object" ? b.script : null;
  return out;
}

async function handleSocialPostsApi(request, env) {
  const g = await socialGuard(request, env); if (g.res) return g.res;
  const url = new URL(request.url);
  if (request.method === "GET") {
    const month = url.searchParams.get("month") || ottawaDayKey(new Date()).slice(0, 7);
    const seeded = await socialSeedIfEmpty(env, month);
    const id = url.searchParams.get("id");
    if (id) { const p = await socialGetPost(env, id); return p ? socialJson({ post: p, events: await socialEvents(env, id) }) : socialJson({ error: "not_found" }, 404); }
    return socialJson({ month, seeded, posts: await socialListPosts(env, month), adPlan: await socialLoadAdPlan(env, month) });
  }
  const body = await metaReadJson(request);
  if (!body) return socialJson({ error: "bad_request" }, 400);
  try {
    if (url.pathname === "/api/social/posts/delete") {
      const p = await socialGetPost(env, body.id);
      if (!p) return socialJson({ error: "not_found" }, 404);
      if (["publishing", "published", "partly_published"].includes(p.status)) return socialJson({ error: "locked", message: "A published post stays in the calendar; mark it skipped instead." }, 400);
      await env.OIH_DB.prepare("DELETE FROM social_posts WHERE id = ?").bind(p.id).run();
      await socialLog(env, p.id, g.actor, "deleted", { title: p.title });
      return socialJson({ ok: true });
    }
    if (url.pathname === "/api/social/posts/action") return socialPostAction(env, g.actor, body);
    const patch = socialCleanPostInput(body);
    if (body.id) {
      const p = await socialGetPost(env, body.id);
      if (!p) return socialJson({ error: "not_found" }, 404);
      if (["publishing", "published"].includes(p.status)) return socialJson({ error: "locked", message: "This post is published; duplicate it to reuse the content." }, 400);
      const contentChanged = Object.keys(patch).some((k) => JSON.stringify(patch[k]) !== JSON.stringify(p[k]));
      let status = p.status;
      if (contentChanged && ["pending_approval", "approved", "changes_requested", "failed", "partly_published"].includes(p.status)) status = "drafting";
      if (contentChanged && p.status === "idea") status = "drafting";
      const updated = await socialUpdatePost(env, p, { ...patch, status, approval: status === "drafting" && p.status !== "drafting" ? null : p.approval }, g.actor, { bump: contentChanged });
      if (contentChanged) await socialLog(env, p.id, g.actor, "edited", { fields: Object.keys(patch) });
      return socialJson({ post: updated });
    }
    if (!patch.date) return socialJson({ error: "bad_request", message: "A date is required." }, 400);
    const id = await socialInsertPost(env, { ...patch, status: "idea", platforms: patch.platforms || ["instagram"] }, g.actor);
    await socialLog(env, id, g.actor, "created", { title: patch.title || "" });
    return socialJson({ post: await socialGetPost(env, id) });
  } catch (err) {
    return socialJson({ error: "failed", message: String(err.message || err).slice(0, 300) }, err.status || 500);
  }
}

// submit → email to Narges; withdraw; mark_posted (manual platforms); skip; reopen; duplicate.
async function socialPostAction(env, actor, body) {
  const p = await socialGetPost(env, body.id);
  if (!p) return socialJson({ error: "not_found" }, 404);
  const action = String(body.action || "");
  if (action === "submit") {
    if (!p.caption.trim()) return socialJson({ error: "incomplete", message: "Write the caption before sending it for approval." }, 400);
    if (!p.platforms.length) return socialJson({ error: "incomplete", message: "Pick at least one platform." }, 400);
    const needsMedia = p.platforms.some((x) => x !== "gbp");
    if (needsMedia && !p.media.length) return socialJson({ error: "incomplete", message: "Attach the image, carousel or video first; Instagram and Facebook cannot post text alone." }, 400);
    const token = await socialApprovalToken(env, "post", p.id, p.version);
    const link = `${SITE_URL}${SOCIAL_PATH}/approve?t=${encodeURIComponent(token)}`;
    const when = socialWhenLabel(p);
    const preview = p.media.find((m) => m.kind === "image");
    const bodyHtml = `<p style="margin:0 0 12px 0;">${escapeHtml(socialActorLabel(actor))} is asking you to approve a post for <strong>${escapeHtml(p.platforms.map((x) => SOCIAL_PLATFORMS[x]).join(", "))}</strong>, scheduled for <strong>${escapeHtml(when)}</strong>.</p>` +
      `<p style="margin:0 0 8px 0;font-weight:600;">${escapeHtml(p.title)}</p>` + (preview ? `<p style="margin:0 0 12px 0;"><img src="${SITE_URL}${escapeHtml(preview.url)}" alt="" style="max-width:100%;border-radius:12px;" /></p>` : "") +
      `<p style="margin:0 0 12px 0;white-space:pre-wrap;">${escapeHtml(p.caption)}${p.hashtags ? "\n\n" + escapeHtml(p.hashtags) : ""}</p>` + (p.media.length > 1 ? `<p style="margin:0 0 12px 0;color:#6e6e73;">${p.media.length} media files attached; open the review page to see all of them.</p>` : "") +
      `<p style="margin:0;color:#6e6e73;font-size:13px;">Approve on the review page and it posts itself at the scheduled time. Request changes and it goes back to the executive with your note. Nothing is published without your approval.</p>`;
    const sent = await sendBrandedEmail(env, { to: SOCIAL_APPROVER_EMAIL, subject: `Approve: ${p.title.slice(0, 70)} (${when})`, heading: "A social post is waiting for your approval", bodyHtml, ctaText: "Review and approve", ctaUrl: link, preheader: p.hook || p.title });
    const approval = { submittedAt: Date.now(), submittedBy: socialActorLabel(actor), version: p.version, emailed: sent.ok, emailError: sent.ok ? null : sent.error, link };
    const updated = await socialUpdatePost(env, p, { status: "pending_approval", approval, error: null }, actor, { bump: false });
    await socialLog(env, p.id, actor, "submitted", { emailed: sent.ok, error: sent.error || null });
    return socialJson({ post: updated, emailed: sent.ok, emailError: sent.error || null });
  }
  if (action === "withdraw" && p.status === "pending_approval") {
    const updated = await socialUpdatePost(env, p, { status: "drafting", approval: null }, actor, { bump: true });
    await socialLog(env, p.id, actor, "withdrawn"); return socialJson({ post: updated });
  }
  if (action === "mark_posted") {
    const updated = await socialUpdatePost(env, p, { status: "posted_manually", publish: { ...(p.publish || {}), manual: { at: Date.now(), by: socialActorLabel(actor), note: String(body.note || "").slice(0, 500) } } }, actor, { bump: false });
    await socialLog(env, p.id, actor, "posted_manually", { note: body.note || "" }); return socialJson({ post: updated });
  }
  if (action === "skip") { const updated = await socialUpdatePost(env, p, { status: "skipped" }, actor, { bump: false }); await socialLog(env, p.id, actor, "skipped"); return socialJson({ post: updated }); }
  if (action === "reopen") { const updated = await socialUpdatePost(env, p, { status: "drafting", approval: null, error: null }, actor, { bump: true }); await socialLog(env, p.id, actor, "reopened"); return socialJson({ post: updated }); }
  if (action === "duplicate") {
    const id = await socialInsertPost(env, { ...p, id: null, date: body.date || p.date, status: "drafting", approval: null, publish: null, error: null }, actor);
    await socialLog(env, id, actor, "duplicated", { from: p.id }); return socialJson({ post: await socialGetPost(env, id) });
  }
  if (action === "publish_now") {
    if (actor.kind !== "admin") return socialJson({ error: "forbidden", message: "Only an admin can publish ahead of schedule." }, 403);
    if (p.status !== "approved") return socialJson({ error: "not_approved", message: "Only an approved post can be published." }, 400);
    const r = await socialPublishPost(env, p, actor);
    return socialJson({ post: r.post, errors: r.errors });
  }
  return socialJson({ error: "bad_action" }, 400);
}
function socialWhenLabel(p) {
  const d = new Date(socialPublishAt(p.date, p.time) || Date.now());
  return d.toLocaleString("en-CA", { timeZone: "America/Toronto", weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

// --- approval (email link; the token is the credential) ---
async function handleSocialApprove(request, env) {
  const url = new URL(request.url);
  if (!env.OIH_DB) return new Response("Not configured", { status: 500 });
  await ensureSocialTables(env);
  const token = request.method === "POST" ? ((await metaReadJson(request)) || {}) : { t: url.searchParams.get("t") };
  const d = await socialReadApprovalToken(env, token.t);
  if (!d) return request.method === "POST" ? socialJson({ error: "expired" }, 410) : new Response(renderSocialApprovalPage({ state: "expired" }), { status: 410, headers: SOCIAL_HEADERS });
  if (d.k === "adplan") return handleSocialAdPlanApprove(request, env, d, token);
  if (d.k === "boost") return handleSocialBoostApprove(request, env, d, token);
  const p = await socialGetPost(env, d.id);
  if (!p) return new Response(renderSocialApprovalPage({ state: "missing" }), { status: 404, headers: SOCIAL_HEADERS });
  const stale = p.version !== d.v || p.status !== "pending_approval";
  if (request.method === "GET") return new Response(renderSocialApprovalPage({ state: stale ? "stale" : "review", post: p, token: token.t }), { headers: SOCIAL_HEADERS });
  if (stale) return socialJson({ error: "stale", message: p.status === "approved" ? "Already approved." : "This version was changed after it was sent; ask for a fresh link." }, 409);
  const approver = { kind: "admin", name: "Narges", email: SOCIAL_APPROVER_EMAIL };
  if (token.decision === "approve") {
    const updated = await socialUpdatePost(env, p, { status: "approved", approval: { ...(p.approval || {}), approvedAt: Date.now(), approvedBy: SOCIAL_APPROVER_EMAIL, note: String(token.note || "").slice(0, 1000) }, error: null }, approver, { bump: false });
    await socialLog(env, p.id, approver, "approved", { note: token.note || "" });
    return socialJson({ ok: true, post: updated, when: socialWhenLabel(updated) });
  }
  if (token.decision === "changes") {
    const updated = await socialUpdatePost(env, p, { status: "changes_requested", approval: { ...(p.approval || {}), changesAt: Date.now(), note: String(token.note || "").slice(0, 1000) } }, approver, { bump: false });
    await socialLog(env, p.id, approver, "changes_requested", { note: token.note || "" });
    return socialJson({ ok: true, post: updated });
  }
  return socialJson({ error: "bad_request" }, 400);
}

// --- password (admin sets or rotates it; sessions die with a rotation) ---
async function handleSocialLogin(request, env) {
  const body = (await metaReadJson(request)) || {};
  const rec = await socialPasswordRecord(env);
  if (!rec) return socialJson({ error: "no_password", message: "No calendar password is set yet. Ask Narges or Roozbeh to set one from the admin side of this page." }, 400);
  const ip = request.headers.get("cf-connecting-ip") || "";
  const rlKey = `social:login:${ip}`;
  const tries = parseInt(await appStateGet(env, rlKey), 10) || 0;
  if (tries >= 8) return socialJson({ error: "rate_limited", message: "Too many attempts. Try again in an hour." }, 429);
  const ok = await verifyPassword(String(body.password || ""), rec.salt, rec.hash);
  if (!ok) { await appStateSet(env, rlKey, String(tries + 1), { expirationTtl: 3600 }); return socialJson({ error: "wrong_password", message: "That password is not right." }, 401); }
  return socialJson({ ok: true }, 200, { "set-cookie": await socialSessionCookie(env, rec) });
}
async function handleSocialPassword(request, env) {
  const admin = await getAdminSessionUser(request, env);
  if (!admin) return socialJson({ error: "unauthorized" }, 401);
  const body = (await metaReadJson(request)) || {};
  const pw = String(body.password || "");
  if (pw.length < 10) return socialJson({ error: "weak", message: "Use at least 10 characters." }, 400);
  const { hash, salt } = await hashPassword(pw);
  await appStateSet(env, "social:password", JSON.stringify({ hash, salt, setAt: Date.now(), setBy: admin.email }));
  await ensureSocialTables(env);
  await socialLog(env, null, { kind: "admin", name: admin.name, email: admin.email }, "password_set");
  return socialJson({ ok: true });
}
function socialLogoutResponse() { return socialJson({ ok: true }, 200, { "set-cookie": `social_session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0` }); }

async function handleSocialMe(request, env) {
  const actor = await socialActor(request, env);
  if (!actor) return socialJson({ error: "unauthorized", passwordSet: !!(await socialPasswordRecord(env)) }, 401);
  const conn = { instagram: vsIgConfigured(env), facebook: !!(env.META_SYSTEM_USER_TOKEN && env.META_PAGE_ID && env.META_APP_SECRET), youtube: !!(env.YOUTUBE_CLIENT_ID || env.GOOGLE_BUSINESS_CLIENT_ID), gbp: gbpConfigured(env), ads: metaConfigured(env), studio: !!env.ANTHROPIC_API_KEY, graphics: !!(env.CF_BROWSER_RENDERING_TOKEN && env.CF_ACCOUNT_ID), email: !!env.RESEND_API_KEY, tiktok: false };
  return socialJson({ actor, connections: conn, approver: SOCIAL_APPROVER_EMAIL, passwordSet: !!(await socialPasswordRecord(env)), platforms: SOCIAL_PLATFORMS, statuses: SOCIAL_STATUSES, manualPlatforms: SOCIAL_MANUAL_PLATFORMS });
}

// --- media: uploads land in KV like Video Studio renders and are served from /media/<file> (public URL, which Meta needs) ---
async function socialStoreMedia(env, bytes, ext) {
  const rnd = Array.from(crypto.getRandomValues(new Uint8Array(10))).map((b) => b.toString(16).padStart(2, "0")).join("");
  const file = `social-${rnd}.${ext}`;
  if (bytes.byteLength <= VS_KV_PART) await env.BLOG_KV.put(`asset:${file}`, bytes);
  else {
    const parts = Math.ceil(bytes.byteLength / VS_KV_PART);
    for (let i = 0; i < parts; i++) await env.BLOG_KV.put(`asset:${file}.p${i}`, bytes.slice(i * VS_KV_PART, Math.min(bytes.byteLength, (i + 1) * VS_KV_PART)));
    await env.BLOG_KV.put(`assetmeta:${file}`, JSON.stringify({ size: bytes.byteLength, parts, partSize: VS_KV_PART }));
  }
  return { file, url: `/media/${file}`, bytes: bytes.byteLength };
}
async function handleSocialUpload(request, env) {
  const g = await socialGuard(request, env); if (g.res) return g.res;
  if (!env.BLOG_KV) return socialJson({ error: "not_configured" }, 500);
  let form; try { form = await request.formData(); } catch (err) { return socialJson({ error: "bad_request" }, 400); }
  const file = form.get("file"); const postId = String(form.get("postId") || "");
  if (!file || typeof file.arrayBuffer !== "function") return socialJson({ error: "bad_request", message: "No file." }, 400);
  const name = String(file.name || "upload"); const ext = (name.split(".").pop() || "").toLowerCase();
  if (!ASSET_CONTENT_TYPES[ext] || ext === "svg") return socialJson({ error: "bad_type", message: "Use JPG, PNG, WEBP or MP4." }, 400);
  const bytes = await file.arrayBuffer();
  if (bytes.byteLength > 95 * 1024 * 1024) return socialJson({ error: "too_big", message: "Keep files under 95 MB." }, 400);
  const stored = await socialStoreMedia(env, bytes, ext);
  const item = { id: vsId("sm"), kind: ext === "mp4" || ext === "webm" ? "video" : "image", file: stored.file, url: stored.url, bytes: stored.bytes, name: name.slice(0, 120), source: "upload", at: Date.now() };
  if (postId) {
    const p = await socialGetPost(env, postId);
    if (p) { const status = p.status === "idea" ? "drafting" : (["pending_approval", "approved", "changes_requested"].includes(p.status) ? "drafting" : p.status); const updated = await socialUpdatePost(env, p, { media: p.media.concat([item]), status }, g.actor); await socialLog(env, p.id, g.actor, "media_added", { file: item.file, kind: item.kind }); return socialJson({ media: item, post: updated }); }
  }
  return socialJson({ media: item });
}
async function handleSocialMediaRemove(request, env) {
  const g = await socialGuard(request, env); if (g.res) return g.res;
  const body = (await metaReadJson(request)) || {};
  const p = await socialGetPost(env, body.id);
  if (!p) return socialJson({ error: "not_found" }, 404);
  const media = p.media.filter((m) => m.id !== body.mediaId);
  const updated = await socialUpdatePost(env, p, { media, status: ["pending_approval", "approved"].includes(p.status) ? "drafting" : p.status }, g.actor);
  await socialLog(env, p.id, g.actor, "media_removed", { mediaId: body.mediaId });
  return socialJson({ post: updated });
}

async function handleSocialExport(request, env) {
  const g = await socialGuard(request, env); if (g.res) return g.res;
  const month = new URL(request.url).searchParams.get("month") || ottawaDayKey(new Date()).slice(0, 7);
  const posts = await socialListPosts(env, month);
  const cols = ["date", "time", "platforms", "status", "pillar", "category", "title", "format", "hook", "caption", "captionFa", "hashtags", "cta", "link", "kpi", "why", "how", "lang", "stories", "boostDaily", "boostDays", "media"];
  const esc = (v) => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`;
  const lines = [cols.join(",")].concat(posts.map((p) => cols.map((c) => esc(c === "platforms" ? p.platforms.join(" ") : c === "boostDaily" ? (p.boost.suggested ? p.boost.daily : "") : c === "boostDays" ? (p.boost.suggested ? p.boost.days : "") : c === "media" ? p.media.map((m) => SITE_URL + m.url).join(" ") : p[c])).join(",")));
  return new Response("﻿" + lines.join("\r\n"), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="oih-social-${month}.csv"`, "cache-control": "no-store" } });
}
