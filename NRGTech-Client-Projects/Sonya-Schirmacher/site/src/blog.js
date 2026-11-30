// Blog: posts (written in /admin), likes, and public comments with the agent's replies.
// Modelled on the OIH blog; posts live in D1 here instead of WordPress.
import { SITE } from "./config.js";
import { send, verifyTurnstile } from "./leads.js";

const now = () => new Date().toISOString();
const clip = (v, n) => (v == null ? "" : String(v).trim().slice(0, n));
const slugify = (s) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "post";
const plain = (html) => html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

// ---------- HTML clean-up ----------
// Whatever comes out of the editor (or is pasted into it) is reduced to a small set of tags, so a
// post can't carry scripts, tracking pixels, inline styles or layout-breaking markup.
const ALLOWED = new Set(["p", "h2", "h3", "ul", "ol", "li", "strong", "b", "em", "i", "u", "a", "blockquote", "br", "img", "div"]);
const DROPPED = new Set(["script", "style", "iframe", "object", "embed", "form", "input", "button", "textarea", "select", "svg", "link", "meta", "noscript", "template", "video", "audio"]);
export async function sanitizeHtml(html) {
  const rw = new HTMLRewriter().on("*", {
    element(el) {
      const t = el.tagName.toLowerCase();
      if (DROPPED.has(t)) { el.remove(); return; }
      if (!ALLOWED.has(t)) { el.removeAndKeepContent(); return; }
      const keep = {};
      if (t === "a") { const h = el.getAttribute("href") || ""; if (/^(https?:\/\/|mailto:|tel:|\/)/i.test(h)) { keep.href = h; if (/^https?:/i.test(h)) keep.rel = "noopener"; } }
      if (t === "img") {
        const s = el.getAttribute("src") || "";
        if (!/^(https:\/\/|\/media\/)/.test(s)) { el.remove(); return; }
        keep.src = s; keep.alt = el.getAttribute("alt") || ""; keep.loading = "lazy";
      }
      if (t === "div" && el.getAttribute("class") === "callout") keep.class = "callout";
      for (const [name] of [...el.attributes]) el.removeAttribute(name);
      for (const [k, v] of Object.entries(keep)) el.setAttribute(k, v);
    },
    comments(c) { c.remove(); },
  });
  return (await rw.transform(new Response(html)).text()).trim();
}

// ---------- Posts ----------
export async function publishedPosts(env, { category = "", limit = 60 } = {}) {
  const r = category
    ? await env.DB.prepare("SELECT id, slug, title, excerpt, category, cover, published_at, likes FROM posts WHERE status='published' AND category=? ORDER BY published_at DESC LIMIT ?").bind(category, limit).all()
    : await env.DB.prepare("SELECT id, slug, title, excerpt, category, cover, published_at, likes FROM posts WHERE status='published' ORDER BY published_at DESC LIMIT ?").bind(limit).all();
  return r.results || [];
}
export async function categories(env) {
  const r = await env.DB.prepare("SELECT category, COUNT(*) n FROM posts WHERE status='published' AND category IS NOT NULL AND category<>'' GROUP BY category ORDER BY category").all();
  return (r.results || []).map((x) => x.category);
}
export const publishedPostBySlug = (env, slug) => env.DB.prepare("SELECT * FROM posts WHERE slug=? AND status='published'").bind(slug).first();
export const postById = (env, id) => env.DB.prepare("SELECT * FROM posts WHERE id=?").bind(id).first();
export async function allPosts(env) {
  const r = await env.DB.prepare(`SELECT p.id, p.slug, p.title, p.category, p.status, p.published_at, p.updated_at, p.likes,
    (SELECT COUNT(*) FROM comments c WHERE c.post_id=p.id) comments,
    (SELECT COUNT(*) FROM comments c WHERE c.post_id=p.id AND c.reply_body IS NULL) unreplied
    FROM posts p ORDER BY CASE p.status WHEN 'draft' THEN 0 ELSE 1 END, COALESCE(p.published_at, p.updated_at) DESC LIMIT 300`).all();
  return r.results || [];
}

export async function savePost(env, f, id) {
  const title = clip(f.get("title"), 160);
  if (!title) throw new Error("A title is required.");
  const body = await sanitizeHtml(String(f.get("body") || "").slice(0, 200000));
  if (plain(body).length < 20) throw new Error("The post needs some content before it can be saved.");
  const status = f.get("status") === "published" ? "published" : "draft";
  const cover = /^(https:\/\/|\/media\/)/.test(clip(f.get("cover"), 500)) ? clip(f.get("cover"), 500) : "";
  const excerpt = clip(f.get("excerpt"), 300) || plain(body).slice(0, 180).replace(/\s+\S*$/, "") + "…";
  const category = clip(f.get("category"), 40);
  const t = now();
  if (id) {
    const cur = await postById(env, id);
    if (!cur) throw new Error("That post no longer exists.");
    const publishedAt = status === "published" ? cur.published_at || t : cur.published_at;
    await env.DB.prepare("UPDATE posts SET title=?, excerpt=?, body=?, category=?, cover=?, status=?, published_at=?, updated_at=? WHERE id=?")
      .bind(title, excerpt, body, category, cover, status, publishedAt, t, id).run();
    return Number(id);
  }
  let slug = slugify(title);
  if (await env.DB.prepare("SELECT 1 FROM posts WHERE slug=?").bind(slug).first()) slug += "-" + Date.now().toString(36);
  const r = await env.DB.prepare("INSERT INTO posts (slug, title, excerpt, body, category, cover, status, published_at, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)")
    .bind(slug, title, excerpt, body, category, cover, status, status === "published" ? t : null, t, t).run();
  return r.meta.last_row_id;
}
export async function deletePost(env, id) {
  await env.DB.batch([env.DB.prepare("DELETE FROM comments WHERE post_id=?").bind(id), env.DB.prepare("DELETE FROM posts WHERE id=?").bind(id)]);
}

// ---------- Comments ----------
export async function publicComments(env, postId) {
  const r = await env.DB.prepare("SELECT id, name, body, created_at, reply_body, replied_at FROM comments WHERE post_id=? ORDER BY created_at ASC LIMIT 300").bind(postId).all();
  return r.results || [];
}
export async function adminComments(env, postId) {
  const r = await env.DB.prepare("SELECT * FROM comments WHERE post_id=? ORDER BY created_at DESC LIMIT 300").bind(postId).all();
  return r.results || [];
}
export const commentById = (env, id) => env.DB.prepare("SELECT c.*, p.slug, p.title FROM comments c JOIN posts p ON p.id=c.post_id WHERE c.id=?").bind(id).first();
export async function deleteComment(env, id) { await env.DB.prepare("DELETE FROM comments WHERE id=?").bind(id).run(); }
export async function unrepliedCount(env) {
  const r = await env.DB.prepare("SELECT COUNT(*) n FROM comments WHERE reply_body IS NULL").first();
  return (r && r.n) || 0;
}

// Saves the agent's reply (shown publicly under the comment) and emails the commenter when email is set up.
export async function replyToComment(env, ctx, id, text) {
  const c = await commentById(env, id);
  if (!c) throw new Error("That comment no longer exists.");
  const reply = clip(text, 2000);
  await env.DB.prepare("UPDATE comments SET reply_body=?, replied_at=? WHERE id=?").bind(reply || null, reply ? now() : null, id).run();
  if (reply && c.email && env.RESEND_API_KEY && env.MAIL_FROM) {
    const e = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
    ctx.waitUntil(send(env, {
      to: c.email, reply_to: SITE.agent.email, subject: `${SITE.agent.name} replied to your comment`,
      html: `<p style="font-family:Arial,sans-serif;font-size:15px">Hi ${e(c.name.split(" ")[0])},</p><p style="font-family:Arial,sans-serif;font-size:15px">${e(SITE.agent.name)} replied to your comment on "${e(c.title)}":</p><blockquote style="font-family:Arial,sans-serif;font-size:15px;border-left:3px solid #002446;margin:0;padding:4px 14px;color:#33475B">${e(reply).replace(/\n/g, "<br>")}</blockquote><p style="font-family:Arial,sans-serif;font-size:15px"><a href="${globalThis.__SITE_URL}/blog/${c.slug}#comments">Read it on the blog</a></p><p style="font-family:Arial,sans-serif;font-size:15px">${e(SITE.agent.registeredName || SITE.agent.name)}<br>${e(SITE.agent.title)}, ${e(SITE.brokerage.name)}, Brokerage</p>`,
    }).catch((err) => console.error("reply_email_error", id, err.message)));
  }
  return c;
}

// ---------- Public endpoints ----------
const json = (obj, status = 200) => Response.json(obj, { status, headers: { "cache-control": "no-store" } });

export async function handleLike(request, env) {
  let b; try { b = await request.json(); } catch { return json({ error: "bad request" }, 400); }
  const delta = b.delta === -1 ? -1 : 1;
  const post = await publishedPostBySlug(env, clip(b.slug, 120));
  if (!post) return json({ error: "not found" }, 404);
  const r = await env.DB.prepare("UPDATE posts SET likes = MAX(0, likes + ?) WHERE id=? RETURNING likes").bind(delta, post.id).first();
  return json({ likes: r ? r.likes : post.likes });
}

export async function handleComment(request, env, ctx) {
  let b; try { b = await request.json(); } catch { return json({ error: "Could not post your comment." }, 400); }
  if (clip(b.hp, 20)) return json({ error: "Could not post your comment." }, 400); // bot trap
  const name = clip(b.name, 60), text = clip(b.text, 1000), email = clip(b.email, 200).toLowerCase();
  if (!name || text.length < 2) return json({ error: "Please enter your name and a comment." }, 400);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json({ error: "That email address doesn't look right." }, 400);
  const post = await publishedPostBySlug(env, clip(b.slug, 120));
  if (!post) return json({ error: "This post is no longer available." }, 404);
  const ip = request.headers.get("cf-connecting-ip") || "";
  if (env.TURNSTILE_SECRET && !(await verifyTurnstile(env, b.ts, ip))) return json({ error: "The spam check didn't pass. Please reload the page and try again." }, 400);
  if (ip) { // one comment a minute per visitor
    const recent = await env.DB.prepare("SELECT 1 FROM comments WHERE ip=? AND created_at > ? LIMIT 1").bind(ip, new Date(Date.now() - 60000).toISOString()).first();
    if (recent) return json({ error: "You're commenting too quickly. Please wait a minute and try again." }, 429);
  }
  const t = now();
  const r = await env.DB.prepare("INSERT INTO comments (post_id, name, email, body, created_at, ip) VALUES (?,?,?,?,?,?)").bind(post.id, name, email || null, text, t, ip).run();
  if (env.RESEND_API_KEY && env.MAIL_FROM) {
    const e = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
    ctx.waitUntil(send(env, {
      to: env.LEAD_TO || SITE.agent.email, ...(email ? { reply_to: email } : {}), subject: `New blog comment from ${name}`,
      html: `<p style="font-family:Arial,sans-serif;font-size:15px"><strong>${e(name)}</strong> commented on "${e(post.title)}":</p><blockquote style="font-family:Arial,sans-serif;font-size:15px;border-left:3px solid #002446;margin:0;padding:4px 14px">${e(text).replace(/\n/g, "<br>")}</blockquote><p style="font-family:Arial,sans-serif;font-size:15px"><a href="${globalThis.__SITE_URL}/admin/blog/${post.id}/comments">Reply or remove it in your admin page</a></p>`,
    }).catch((err) => console.error("comment_email_error", err.message)));
  }
  return json({ comment: { id: r.meta.last_row_id, name, body: text, created_at: t } }); // email is never echoed back
}
