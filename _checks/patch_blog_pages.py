#!/usr/bin/env python3
"""Blog pages (2026-11-24): every published post on /blog, one page per post at /blog/<slug>.

NOT applied to worker.js yet (worker.js is frozen while the password-reset change waits for QA and
Roozbeh's deploy). Apply it only when Rome says so.

Usage (the path is required on purpose, so worker.js is never patched by accident):
  python3 _checks/patch_blog_pages.py <path/to/worker.js>            apply (idempotent: re-running = same file)
  python3 _checks/patch_blog_pages.py <path/to/worker.js> --remove   take it back out (restores the original bytes)
  python3 _checks/patch_blog_pages.py <path/to/worker.js> --check    exit 0 if fully applied, 1 if not, 2 if partial

Every block sits between "BLOG-PAGES:BEGIN <name>" / "BLOG-PAGES:END <name>" marker lines. A re-run replaces
what is between the markers; --remove puts the original text back.

What it changes in worker.js (blog code, the sitemap and routing lines only):
  - "core"     replaces fetchBlogPosts() + renderBlogPage() (the old modal page) with: the paged WordPress
               fetch (per_page=100, X-WP-TotalPages, max 500 posts, 300 s fetch cache), featured image from
               jetpack_featured_media_url, first content image fallback, paginated /blog (12 per page),
               the /blog/<slug> post page, a chrome 404/503 page, the shared like/share/comment widgets
               (BLOG_ENGAGE_JS) and the route handlers. fetchBlogPosts(env) stays for the admin comments list.
  - "sitemap"  sitemapResponse(blogPosts) also lists /blog/<slug> with <lastmod> (no argument = as before).
  - "route-sitemap"  /sitemap.xml passes the published posts in.
  - "route-blog"     /blog, /blog/, /blog/<slug>, /blog/<slug>/, /blog?post=<id> go to handleBlogRoute().
  - "route-legacy"   /YYYY/MM/DD/<slug>[/] 301s to /blog/<slug> when the slug is a published post, just above
               the catch-all; anything else keeps today's behaviour.
"""
import base64
import hashlib
import sys
import zlib

TAG = "BLOG-PAGES"

CORE = r'''// --- Blog pages (2026-11-24): every published post, one page per post ---------------------------
// Posts are written and published in WordPress (site 256551540) and read live through its public REST
// API, which only ever returns PUBLISHED posts (drafts and scheduled posts stay private).
//   /blog                 newest first, 12 per page (/blog?page=2 ...), each card links to its post
//   /blog/<slug>          the post in the site chrome: canonical, OG/Twitter, Article JSON-LD, likes and
//                         comments (BLOG_KV, same keys and /blog/api/* endpoints as before)
//   /blog?post=<id>       301 to /blog/<slug> (links shared while posts opened in a popup on /blog)
//   /YYYY/MM/DD/<slug>/   301 to /blog/<slug> when the slug is a published post (WordPress's own
//                         permalinks); see blogLegacyDateRedirect(), called just above the catch-all
//   /sitemap.xml          lists every /blog/<slug> with its lastmod
// Reads only: every WordPress call goes through Cloudflare's fetch cache (300 s); no KV or D1 writes,
// no cron. Likes/comments (2 KV reads per post) are read only for the posts on the page being shown.
// Fetches per view, besides the shared chrome: /blog = ceil(posts/100) list pages + categories + at most
// one content lookup (only for cards with no featured image); /blog/<slug> = the post + categories.
// Featured image = WordPress.com's jetpack_featured_media_url field (no _embed and no media lookup);
// a card without one uses the first <img> in the post content, else it looks as before (no image).
// The popup (modal) that used to show each post on /blog is gone; fetchBlogPosts(env) remains only for
// the admin comments list (all posts' comments, no likes).
const BLOG_PER_PAGE = 12;
const BLOG_MAX_POSTS = 500;
const BLOG_WP_PAGE_SIZE = 100;
const BLOG_LIST_FIELDS = "id,date,date_gmt,modified_gmt,slug,title,excerpt,categories,featured_media,jetpack_featured_media_url";
const BLOG_WP_FETCH = { cf: { cacheTtl: 300, cacheEverything: true } };
const BLOG_AUTHOR = "Narges Shahsavarani";
const BLOG_OLD_WORKERS_ORIGIN = "https://oih-ai-search.roab81.workers.dev/";
// Content review 2026-11-23 (b): on these posts WordPress lists a secondary category first. The eyebrow
// shows the schedule's category instead. Harmless (unused) once the secondary categories are dropped.
const BLOG_SCHEDULE_CATEGORY = {
  251: "Ottawa Neighbourhoods", 234: "Estates & Downsizing", 241: "Mortgage", 239: "Condos", 252: "Ottawa Neighbourhoods",
  245: "Selling", 244: "Selling", 250: "Selling", 261: "Ottawa Neighbourhoods", 269: "Your Home", 265: "Your Home",
};

function blogSlugOk(slug) {
  return typeof slug === "string" && /^[A-Za-z0-9%_-]{1,200}$/.test(slug);
}

function blogPostPath(slug) {
  return "/blog/" + slug;
}

function blogIso(gmt) {
  if (!gmt) return "";
  const s = String(gmt);
  const d = new Date(s.endsWith("Z") ? s : s + "Z");
  return Number.isNaN(d.getTime()) ? "" : d.toISOString();
}

function blogPlainText(html) {
  const text = stripHtmlTags(String(html || "")).replace(/\[…\]/g, "…").replace(/&#(\d{2,6});/g, (m, n) => {
    try { return String.fromCodePoint(parseInt(n, 10)); } catch (err) { return m; }
  });
  return decodeHtmlEntities(text).replace(/\s+/g, " ").trim();
}

// WordPress.com media resize (?w=) for its own uploads; any other image URL is left alone.
function blogImageUrl(src, width) {
  try {
    const u = new URL(src);
    if (u.protocol !== "https:") return "";
    if (/(^|\.)wordpress\.com$/.test(u.hostname) || /^i[0-9]\.wp\.com$/.test(u.hostname)) {
      u.search = "";
      u.searchParams.set("w", String(width));
    }
    return u.toString();
  } catch (err) {
    return "";
  }
}

function blogFirstImage(html) {
  const m = /<img\b[^>]*?\ssrc="(https:[^"]+)"/i.exec(String(html || ""));
  return m ? decodeHtmlEntities(m[1]) : "";
}

async function fetchBlogCategoryMap() {
  try {
    const res = await fetch(`${WP_API_BASE}/categories?per_page=100&_fields=id,name`, BLOG_WP_FETCH);
    const cats = res.ok ? await res.json() : [];
    return new Map((Array.isArray(cats) ? cats : []).map((c) => [c.id, decodeHtmlEntities(String(c.name || ""))]));
  } catch (err) {
    return new Map();
  }
}

function blogPrimaryCategory(p, catMap) {
  const names = (p.categories || []).map((id) => catMap.get(id)).filter((n) => n && n !== "Uncategorized");
  const want = BLOG_SCHEDULE_CATEGORY[p.id];
  return (want && names.indexOf(want) !== -1 ? want : names[0]) || "Blog";
}

// Every published post (raw WordPress rows, newest first), at most BLOG_MAX_POSTS. Throws if page 1 fails.
async function fetchAllBlogPosts() {
  const pageUrl = (n) => `${WP_API_BASE}/posts?per_page=${BLOG_WP_PAGE_SIZE}&page=${n}&_fields=${BLOG_LIST_FIELDS}`;
  const first = await fetch(pageUrl(1), BLOG_WP_FETCH);
  if (!first.ok) throw new Error(`posts fetch failed: ${first.status}`);
  const totalPages = parseInt(first.headers.get("x-wp-totalpages") || "1", 10) || 1;
  const pages = Math.min(Math.ceil(BLOG_MAX_POSTS / BLOG_WP_PAGE_SIZE), Math.max(1, totalPages));
  const rest = [];
  for (let n = 2; n <= pages; n++) {
    rest.push(fetch(pageUrl(n), BLOG_WP_FETCH).then((r) => (r.ok ? r.json() : [])).catch(() => []));
  }
  const lists = [await first.json()].concat(await Promise.all(rest));
  const seen = new Set();
  const out = [];
  for (const list of lists) {
    for (const p of Array.isArray(list) ? list : []) {
      if (!p || !Number.isInteger(p.id) || seen.has(p.id) || !blogSlugOk(p.slug)) continue;
      seen.add(p.id);
      out.push(p);
    }
  }
  out.sort((a, b) => String(b.date_gmt || b.date || "").localeCompare(String(a.date_gmt || a.date || "")));
  return out.slice(0, BLOG_MAX_POSTS);
}

function blogNormalizePost(p, catMap) {
  const featured = typeof p.jetpack_featured_media_url === "string" && p.jetpack_featured_media_url.startsWith("https://") ? p.jetpack_featured_media_url : "";
  const titleHtml = p.title?.rendered || "";
  const post = {
    id: p.id,
    slug: p.slug,
    title: titleHtml,
    titleText: blogPlainText(titleHtml) || "Blog post",
    excerptHtml: p.excerpt?.rendered || "",
    excerptText: blogPlainText(p.excerpt?.rendered || ""),
    category: blogPrimaryCategory(p, catMap),
    dateDisplay: formatPostDate(p.date),
    dateIso: blogIso(p.date_gmt),
    modifiedIso: blogIso(p.modified_gmt) || blogIso(p.date_gmt),
    featuredImage: featured,
    contentImage: "",
  };
  if (p.content && typeof p.content.rendered === "string") {
    post.bodyHtml = extractPostBody(p.content.rendered).split(BLOG_OLD_WORKERS_ORIGIN).join("/");
    post.contentImage = blogFirstImage(p.content.rendered);
  }
  return post;
}

async function loadBlogList() {
  const [raw, catMap] = await Promise.all([fetchAllBlogPosts(), fetchBlogCategoryMap()]);
  return raw.map((p) => blogNormalizePost(p, catMap));
}

// Cards with no featured image: one extra request for just those posts' content, to find a first image.
async function blogFillContentImages(posts) {
  const need = posts.filter((p) => !p.featuredImage);
  if (!need.length) return posts;
  try {
    const ids = need.map((p) => p.id).join(",");
    const res = await fetch(`${WP_API_BASE}/posts?include=${ids}&per_page=${need.length}&_fields=id,content`, BLOG_WP_FETCH);
    const rows = res.ok ? await res.json() : [];
    const byId = new Map((Array.isArray(rows) ? rows : []).map((r) => [r.id, blogFirstImage(r.content?.rendered || "")]));
    return posts.map((p) => (p.featuredImage ? p : Object.assign({}, p, { contentImage: byId.get(p.id) || "" })));
  } catch (err) {
    return posts;
  }
}

async function blogAttachEngagement(env, posts) {
  return Promise.all(
    posts.map(async (p) => {
      const [likeCount, comments] = await Promise.all([getLikeCount(env, p.id).catch(() => 0), getComments(env, p.id).catch(() => [])]);
      return Object.assign({}, p, { likeCount, comments });
    })
  );
}

// Kept for the admin comments list (handleAdminBlogComments): every published post with its comments.
async function fetchBlogPosts(env) {
  try {
    const posts = await loadBlogList();
    return await Promise.all(posts.map(async (p) => Object.assign({}, p, { likeCount: 0, comments: await getComments(env, p.id).catch(() => []) })));
  } catch (err) {
    return [];
  }
}

// Likes, share, comments: one script for the /blog cards and the /blog/<slug> page. It is served from a
// template literal, so it holds no backslashes, no backticks and no dollar-brace (see the smoke check).
const BLOG_ENGAGE_JS = `
(function () {
  var LIKED_KEY = 'oih_liked_posts';
  function getLikedSet() {
    try { return new Set(JSON.parse(localStorage.getItem(LIKED_KEY) || '[]')); } catch (e) { return new Set(); }
  }
  function saveLikedSet(set) {
    // Array.from, not Array.prototype.slice.call: a Set is not array-like (the old popup code always saved [])
    try { localStorage.setItem(LIKED_KEY, JSON.stringify(Array.from(set))); } catch (e) {}
  }
  var liked = getLikedSet();
  document.querySelectorAll('[data-like]').forEach(function (btn) {
    var postId = btn.getAttribute('data-post-id');
    if (liked.has(postId)) {
      btn.classList.add('liked');
      btn.setAttribute('aria-pressed', 'true');
    }
    btn.addEventListener('click', function () {
      var wasLiked = liked.has(postId);
      btn.disabled = true;
      fetch('/blog/api/like', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ postId: postId, action: wasLiked ? 'unlike' : 'like' }),
      })
        .then(function (r) { return r.json(); })
        .then(function (data) {
          if (typeof data.count === 'number') btn.querySelector('.like-count').textContent = data.count;
          if (wasLiked) { liked.delete(postId); btn.classList.remove('liked'); btn.setAttribute('aria-pressed', 'false'); }
          else { liked.add(postId); btn.classList.add('liked'); btn.setAttribute('aria-pressed', 'true'); }
          saveLikedSet(liked);
        })
        .catch(function () {})
        .finally(function () { btn.disabled = false; });
    });
  });

  document.querySelectorAll('[data-share]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var shareUrl = btn.getAttribute('data-share-url') || location.href;
      var title = btn.getAttribute('data-share-title') || document.title;
      var label = btn.querySelector('.share-label');
      if (navigator.share) {
        navigator.share({ title: title, url: shareUrl }).catch(function () {});
      } else if (navigator.clipboard) {
        navigator.clipboard.writeText(shareUrl).then(function () {
          var original = label.textContent;
          label.textContent = 'Copied!';
          setTimeout(function () { label.textContent = original; }, 1600);
        }).catch(function () {});
      }
    });
  });

  document.querySelectorAll('[data-scroll-comments]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var el = document.getElementById(btn.getAttribute('data-scroll-comments'));
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  document.querySelectorAll('.comment-form').forEach(function (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var postId = form.getAttribute('data-post-id');
      var nameInput = form.querySelector('input[name="name"]');
      var emailInput = form.querySelector('input[name="email"]');
      var textInput = form.querySelector('textarea[name="text"]');
      var hpInput = form.querySelector('input[name="hp"]');
      var errorEl = form.querySelector('.comment-error');
      var submitBtn = form.querySelector('.comment-submit');
      errorEl.style.display = 'none';
      submitBtn.disabled = true;
      fetch('/blog/api/comment', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ postId: postId, name: nameInput.value, email: emailInput.value, text: textInput.value, hp: hpInput.value }),
      })
        .then(function (r) { return r.json().then(function (data) { return { ok: r.ok, data: data }; }); })
        .then(function (result) {
          if (!result.ok) {
            errorEl.textContent = result.data.error || 'Could not post comment.';
            errorEl.style.display = 'block';
            return;
          }
          var list = document.getElementById('comments-list-' + postId);
          var noComments = list.querySelector('.no-comments');
          if (noComments) noComments.remove();
          var item = document.createElement('div');
          item.className = 'comment-item';
          var authorP = document.createElement('p');
          authorP.className = 'comment-author';
          authorP.textContent = result.data.comment.name;
          var textP = document.createElement('p');
          textP.className = 'comment-text';
          textP.textContent = result.data.comment.text;
          item.appendChild(authorP);
          item.appendChild(textP);
          list.appendChild(item);
          var countLabel = document.querySelector('[data-scroll-comments="comments-wrap-' + postId + '"] .comment-count-label');
          if (countLabel) {
            var n = list.querySelectorAll('.comment-item').length;
            countLabel.textContent = n + (n === 1 ? ' Comment' : ' Comments');
          }
          form.reset();
        })
        .catch(function () {
          errorEl.textContent = 'Could not post comment. Please try again.';
          errorEl.style.display = 'block';
        })
        .finally(function () { submitBtn.disabled = false; });
    });
  });
})();
`;

const BLOG_BASE_CSS = `
  * { box-sizing: border-box; }
  body { margin:0; background:#ffffff; font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color:#1d1d1f; }
  .cta-section { background:#1d1d1f; padding: clamp(40px, 6vw, 72px) 24px; }
  .cta-inner { max-width:620px; margin:0 auto; text-align:center; }
  .cta-eyebrow { color:#a1a1a6; font-size:13px; font-weight:600; letter-spacing:0.08em; margin:0 0 14px 0; }
  .cta-inner h2 { color:#ffffff; font-size:clamp(28px, 4vw, 36px); font-weight:600; letter-spacing:-0.01em; line-height:1.15; margin:0; }
  .cta-inner p { color:#a1a1a6; font-size:clamp(16px, 2vw, 19px); line-height:1.6; margin:18px 0 0 0; }
  .cta-inner a { display:inline-block; margin-top:32px; border-radius:980px; background:#ffffff; color:#1d1d1f; padding:14px 32px; font-size:16px; font-weight:500; text-decoration:none; }
  .blog-back {
    display:inline-flex; align-items:center; min-height:44px; margin-top:28px; border-radius:980px; border:1px solid #1d1d1f; background:#ffffff;
    color:#1d1d1f; text-decoration:none; padding:12px 26px; font-size:14px; font-weight:500; cursor:pointer; font-family:inherit;
  }
  .engage-row { display:flex; gap:10px; flex-wrap:wrap; margin-top:28px; padding-top:24px; border-top:1px solid #eee; }
  .engage-btn {
    display:inline-flex; align-items:center; gap:7px; border:1px solid #d2d2d7; background:#ffffff;
    border-radius:980px; padding:9px 16px; min-height:44px; font-size:14px; font-weight:500; color:#1d1d1f; cursor:pointer; font-family:inherit; text-decoration:none;
  }
  .engage-btn:hover { background:#f5f5f7; }
  .engage-btn:disabled { opacity:0.6; cursor:default; }
  .engage-btn.liked { background:#1d1d1f; color:#ffffff; border-color:#1d1d1f; }
  .engage-btn.liked .icon-heart path { fill:currentColor; }
  .comments-section { margin-top:8px; scroll-margin-top:84px; }
  .comments-heading { font-size:14px; font-weight:600; color:#1d1d1f; margin:24px 0 16px 0; }
  .comments-list { display:flex; flex-direction:column; gap:14px; margin-bottom:22px; }
  .no-comments { color:#8a8a8f; font-size:14px; margin:0 0 22px 0; }
  .comment-item { border-top:1px solid #eee; padding-top:14px; }
  .comment-author { font-size:14px; font-weight:600; color:#1d1d1f; margin:0 0 4px 0; }
  .comment-text { font-size:14px; line-height:1.6; color:#3a3a3c; margin:0; word-wrap:break-word; }
  .comment-form { display:flex; flex-direction:column; gap:10px; position:relative; }
  .hp-field { position:absolute; left:-9999px; width:1px; height:1px; opacity:0; }
  .comment-input, .comment-textarea {
    border:1px solid #d2d2d7; border-radius:12px; padding:12px 14px; font-size:16px; font-family:inherit; color:#1d1d1f; resize:vertical; max-width:100%; min-width:0;
  }
  .comment-input:focus, .comment-textarea:focus { outline:2px solid #1d1d1f; outline-offset:1px; }
  .comment-submit {
    display:inline-flex; align-items:center; min-height:44px; align-self:flex-start; border:none; border-radius:980px; background:#1d1d1f; color:#ffffff;
    padding:11px 24px; font-size:14px; font-weight:500; cursor:pointer; font-family:inherit;
  }
  .comment-submit:disabled { opacity:0.6; cursor:default; }
  .comment-error { color:#d0342c; font-size:13px; margin:0; }
`;

const BLOG_CTA_HTML = `<div class="cta-section">
  <div class="cta-inner">
    <p class="cta-eyebrow">LET'S TALK</p>
    <h2>Have a Question of Your Own?</h2>
    <p>Book a free, no-obligation consultation with Narges and get answers specific to your situation.</p>
    <a href="/consultation">Book a Free Consultation &rarr;</a>
  </div>
</div>`;

function blogEngageHtml(p, shareUrl) {
  const comments = Array.isArray(p.comments) ? p.comments : [];
  const commentCount = comments.length;
  const commentsListHtml = commentCount ? comments.map(commentItemHtml).join("\n") : '<p class="no-comments">Be the first to comment.</p>';
  return `<div class="engage-row">
      <button class="engage-btn" type="button" data-like data-post-id="${p.id}" aria-pressed="false" aria-label="Like this post">
        ${HEART_ICON}
        <span class="like-count">${p.likeCount || 0}</span>
      </button>
      <button class="engage-btn" type="button" data-share data-post-id="${p.id}" data-share-url="${escapeHtml(shareUrl)}" data-share-title="${escapeHtml(p.titleText || "")}">
        ${SHARE_ICON}
        <span class="share-label">Share</span>
      </button>
      <button class="engage-btn" type="button" data-scroll-comments="comments-wrap-${p.id}">
        ${COMMENT_ICON}
        <span class="comment-count-label">${commentCount} Comment${commentCount === 1 ? "" : "s"}</span>
      </button>
    </div>

    <section class="comments-section" id="comments-wrap-${p.id}">
      <p class="comments-heading">Comments</p>
      <div class="comments-list" id="comments-list-${p.id}">
        ${commentsListHtml}
      </div>
      <form class="comment-form" data-post-id="${p.id}">
        <input type="text" name="hp" class="hp-field" tabindex="-1" autocomplete="off" aria-hidden="true" />
        <input type="text" name="name" class="comment-input" placeholder="Your name" maxlength="60" required aria-label="Your name" />
        <input type="email" name="email" class="comment-input" placeholder="Your email (private, never shown)" maxlength="200" aria-label="Your email (private: never shown publicly, only so Narges can reply)" />
        <textarea name="text" class="comment-textarea" placeholder="Add a comment..." maxlength="1000" required rows="3" aria-label="Your comment"></textarea>
        <button type="submit" class="comment-submit">Post Comment</button>
        <p class="comment-error" style="display:none"></p>
      </form>
    </section>`;
}

function blogCardHtml(p) {
  const href = blogPostPath(p.slug);
  const src = blogImageUrl(p.featuredImage || p.contentImage || "", 720);
  const img = src
    ? `<div class="blog-card-img"><img src="${escapeHtml(src)}" alt="" loading="lazy" decoding="async" width="720" height="405" /></div>`
    : "";
  const comments = Array.isArray(p.comments) ? p.comments.length : 0;
  return `<article class="blog-card${src ? " has-img" : ""}">
      <a class="blog-card-link" href="${href}">
        ${img}
        <p class="blog-date">${escapeHtml(p.dateDisplay || "")}</p>
        <h2 class="blog-title" dir="auto">${p.title}</h2>
        <p class="blog-excerpt" dir="auto">${escapeHtml(p.excerptText || "")}</p>
        <span class="blog-readmore">Continue Reading &rarr;</span>
      </a>
      <div class="blog-card-meta">
        <button class="engage-btn engage-sm" type="button" data-like data-post-id="${p.id}" aria-pressed="false" aria-label="Like this post">${HEART_ICON}<span class="like-count">${p.likeCount || 0}</span></button>
        <a class="engage-btn engage-sm" href="${href}#comments-wrap-${p.id}" aria-label="${comments} comment${comments === 1 ? "" : "s"}">${COMMENT_ICON}<span>${comments}</span></a>
      </div>
    </article>`;
}

function blogPagerHtml(page, pages) {
  if (pages <= 1) return "";
  const prev = page > 1 ? `<a class="pager-btn" rel="prev" href="${page === 2 ? "/blog" : `/blog?page=${page - 1}`}">&larr; Newer posts</a>` : `<span class="pager-gap"></span>`;
  const next = page < pages ? `<a class="pager-btn" rel="next" href="/blog?page=${page + 1}">Older posts &rarr;</a>` : `<span class="pager-gap"></span>`;
  return `<nav class="blog-pager" aria-label="Blog pages">${prev}<span class="pager-info">Page ${page} of ${pages}</span>${next}</nav>`;
}

// posts = the posts for THIS page only (likeCount/comments attached); opts = { page, pages, total }.
function renderBlogPage(chrome, posts, opts) {
  const page = (opts && opts.page) || 1;
  const pages = (opts && opts.pages) || 1;
  const cards = posts.map(blogCardHtml).join("\n");
  const emptyState =
    posts.length === 0
      ? `<p style="text-align:center;color:#6e6e73;grid-column:1/-1;padding:20px 0">New posts are on the way &mdash; check back soon.</p>`
      : "";
  const path = page > 1 ? `/blog?page=${page}` : "/blog";
  const titleText = page > 1 ? `Blog — Page ${page} — ${SITE_NAME}` : `Blog — ${SITE_NAME}`;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(titleText)}</title>
${ogTags({ title: titleText, description: `Real estate tips and local insights from Narges Shahsavarani, ${SITE_NAME}.`, path })}
${chrome.headExtra}
<style>
${BLOG_BASE_CSS}
  .blog-section { background:#f5f5f7; margin-top: clamp(24px, 4vw, 40px); padding: clamp(24px, 4vw, 40px) 24px clamp(56px, 7vw, 88px) 24px; }
  .blog-grid { max-width:1100px; margin:0 auto; display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:20px; }
  .blog-card { border-top:1px solid #d2d2d7; padding-top:20px; display:flex; flex-direction:column; min-width:0; }
  .blog-card-link { display:block; color:inherit; text-decoration:none; flex:1; }
  .blog-card-link:hover .blog-title, .blog-card-link:hover .blog-readmore { text-decoration:underline; }
  .blog-card-img { aspect-ratio:16 / 9; overflow:hidden; border-radius:14px; background:#e8e8ed; margin:0 0 14px 0; }
  .blog-card-img img { display:block; width:100%; height:100%; object-fit:cover; }
  .blog-date { color:#6e6e73; font-size:13px; margin:0 0 8px 0; }
  .blog-title { font-size:17px; font-weight:600; line-height:1.3; margin:0 0 10px 0; overflow-wrap:anywhere; }
  .blog-excerpt { color:#6e6e73; font-size:15px; line-height:1.6; margin:0 0 12px 0; }
  .blog-readmore { color:#1d1d1f; font-size:14px; font-weight:600; }
  .blog-card-meta { display:flex; gap:8px; margin-top:14px; }
  .engage-sm { padding:6px 12px; min-height:44px; font-size:13px; gap:6px; }
  .blog-pager { max-width:1100px; margin:36px auto 0 auto; display:flex; align-items:center; justify-content:space-between; gap:12px; }
  .pager-btn { display:inline-flex; align-items:center; min-height:44px; border-radius:980px; border:1px solid #1d1d1f; background:#ffffff; color:#1d1d1f; text-decoration:none; padding:11px 22px; font-size:14px; font-weight:500; white-space:nowrap; }
  .pager-btn:hover { background:#1d1d1f; color:#ffffff; }
  .pager-info { color:#6e6e73; font-size:14px; text-align:center; }
  .pager-gap { min-width:1px; }
  @media (max-width: 900px) {
    .blog-grid { grid-template-columns:repeat(2, minmax(0, 1fr)); }
  }
  @media (max-width: 620px) {
    .blog-grid { grid-template-columns:minmax(0, 1fr); }
    .pager-btn { padding:10px 16px; font-size:13px; }
  }
</style>
</head>
<body>
${chrome.header}
<!-- Header band (2026-10-09): the sofa-reading clip from the brand shoot -->
<section class="oih-vband" style="padding:clamp(72px,10vw,140px) 24px">
  <style>${OIH_BGV_CSS}</style>
  ${bgVideoHtml("v-reading.mp4", "v-reading-poster.jpg", { shade: "linear-gradient(to right, rgba(0,0,0,0.22), rgba(0,0,0,0.6))" })}
  <div class="oih-vband-inner oih-vband-right">
    <div>
      <p class="oih-vband-eyebrow">BLOG</p>
      <h1 class="oih-vband-title">Insights &amp; Updates</h1>
      <p class="oih-vband-sub">Practical guidance on buying, selling, financing, and maintaining a home in Ottawa &mdash; straight from Narges.</p>
    </div>
  </div>
  <script>${OIH_BGV_JS}</script>
</section>

<div class="blog-section">
  <div class="blog-grid">
    ${cards}
    ${emptyState}
  </div>
  ${blogPagerHtml(page, pages)}
</div>

${BLOG_CTA_HTML}

<script>${BLOG_ENGAGE_JS}</script>
${chrome.footer}
</body>
</html>`;
}

// Hero = the featured image. When WordPress already shows that image inside the post, the plain
// <figure> holding it is lifted out of the body (so it is not shown twice); one with a caption stays,
// and then no separate hero is drawn.
function blogPostHero(post) {
  const body = post.bodyHtml || "";
  const src = post.featuredImage;
  if (!src) return { heroHtml: "", bodyHtml: body };
  const base = src.split("?")[0];
  let alt = "";
  let bodyHtml = body;
  const at = body.indexOf(base);
  if (at !== -1) {
    const figStart = body.lastIndexOf("<figure", at);
    const figEnd = body.indexOf("</figure>", at);
    const closedBefore = body.lastIndexOf("</figure>", at);
    const fig = figStart !== -1 && figEnd !== -1 && closedBefore < figStart ? body.slice(figStart, figEnd + 9) : "";
    if (!fig || fig.indexOf("<figcaption") !== -1) return { heroHtml: "", bodyHtml: body };
    const altMatch = / alt="([^"]*)"/.exec(fig);
    alt = altMatch ? decodeHtmlEntities(altMatch[1]) : "";
    bodyHtml = body.slice(0, figStart) + body.slice(figEnd + 9);
  }
  const heroSrc = blogImageUrl(src, 1200);
  if (!heroSrc) return { heroHtml: "", bodyHtml: body };
  return {
    heroHtml: `<figure class="post-hero"><img src="${escapeHtml(heroSrc)}" alt="${escapeHtml(alt || post.titleText)}" fetchpriority="high" decoding="async" /></figure>`,
    bodyHtml,
  };
}

function blogArticleJsonLd(post, canonical, image) {
  const data = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.titleText.slice(0, 110),
    description: post.excerptText || undefined,
    image: [image],
    datePublished: post.dateIso || undefined,
    dateModified: post.modifiedIso || post.dateIso || undefined,
    // @ids match the site-wide entity graph (Person #narges, RealEstateAgent #business; _checks/patch_vis_ab.py)
    author: { "@type": "Person", "@id": `${SITE_URL}/#narges`, name: BLOG_AUTHOR, url: `${SITE_URL}/narges` },
    publisher: { "@type": "RealEstateAgent", "@id": `${SITE_URL}/#business`, name: SITE_NAME, url: `${SITE_URL}/` },
    mainEntityOfPage: { "@type": "WebPage", "@id": canonical },
    articleSection: post.category,
  };
  return `<script type="application/ld+json">${JSON.stringify(data).split("</").join("<\\/")}</script>`;
}

// post = blogNormalizePost() of a post fetched WITH content, likeCount/comments attached.
function renderBlogPostPage(chrome, post) {
  const canonical = `${SITE_URL}${blogPostPath(post.slug)}`;
  const { heroHtml, bodyHtml } = blogPostHero(post);
  const image = blogImageUrl(post.featuredImage || post.contentImage || "", 1200) || OG_IMAGE_URL;
  const description = (post.excerptText || `${post.titleText}, by ${BLOG_AUTHOR}.`).slice(0, 300);
  const t = escapeHtml(post.titleText);
  const d = escapeHtml(description);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${t} &mdash; ${SITE_NAME}</title>
<meta name="description" content="${d}" />
<link rel="canonical" href="${canonical}" />
<meta property="og:type" content="article" />
<meta property="og:site_name" content="${escapeHtml(SITE_NAME)}" />
<meta property="og:title" content="${t}" />
<meta property="og:description" content="${d}" />
<meta property="og:url" content="${canonical}" />
<meta property="og:image" content="${escapeHtml(image)}" />
${post.dateIso ? `<meta property="article:published_time" content="${post.dateIso}" />` : ""}
${post.modifiedIso ? `<meta property="article:modified_time" content="${post.modifiedIso}" />` : ""}
<meta property="article:section" content="${escapeHtml(post.category)}" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${t}" />
<meta name="twitter:description" content="${d}" />
<meta name="twitter:image" content="${escapeHtml(image)}" />
${blogArticleJsonLd(post, canonical, image)}
${chrome.headExtra}
<style>
${BLOG_BASE_CSS}
  .post-wrap { max-width:760px; margin:0 auto; padding:clamp(28px, 5vw, 48px) 24px clamp(56px, 7vw, 88px) 24px; }
  .post-back-top { display:inline-flex; align-items:center; min-height:44px; color:#6e6e73; font-size:14px; font-weight:500; text-decoration:none; margin:-10px 0 14px 0; }
  .post-back-top:hover { color:#1d1d1f; text-decoration:underline; }
  .post-eyebrow { color:#6e6e73; font-size:13px; font-weight:600; letter-spacing:0.08em; margin:0 0 12px 0; }
  .post-title { font-size:clamp(30px, 5vw, 44px); font-weight:600; letter-spacing:-0.02em; line-height:1.12; margin:0; overflow-wrap:anywhere; }
  .post-meta { color:#6e6e73; font-size:14px; margin:16px 0 0 0; }
  .post-hero { margin:28px 0 0 0; }
  .post-hero img { display:block; width:100%; height:auto; border-radius:18px; background:#f5f5f7; }
  .post-body { margin-top:28px; color:#3a3a3c; font-size:17px; line-height:1.7; overflow-wrap:anywhere; }
  .post-body > :first-child { margin-top:0; }
  .post-body p, .post-body li { color:#3a3a3c; line-height:1.7; }
  .post-body h2 { color:#1d1d1f; font-size:clamp(22px, 3vw, 28px); font-weight:600; letter-spacing:-0.01em; line-height:1.25; margin:40px 0 12px 0; }
  .post-body h3 { color:#1d1d1f; font-size:clamp(18px, 2.4vw, 21px); font-weight:600; line-height:1.3; margin:28px 0 8px 0; }
  .post-body a { color:#1d1d1f; text-decoration:underline; text-underline-offset:2px; }
  .post-body img, .post-body video, .post-body iframe { max-width:100%; height:auto; }
  .post-body figure { margin:28px 0; max-width:100%; }
  .post-body figure img { border-radius:14px; }
  .post-body figcaption { color:#6e6e73; font-size:14px; margin-top:8px; }
  .post-body table { display:block; max-width:100%; overflow-x:auto; border-collapse:collapse; }
  .post-body td, .post-body th { border:1px solid #d2d2d7; padding:8px 10px; font-size:15px; }
  .post-body pre { max-width:100%; overflow-x:auto; }
  .post-body blockquote { margin:24px 0; padding:4px 0 4px 18px; border-left:3px solid #1d1d1f; }
  .post-body .wp-block-group { padding:0 !important; }
  .post-body .is-layout-constrained > * { max-width:none !important; margin-left:0 !important; margin-right:0 !important; }
  .post-body > .wp-block-group:first-child > :first-child { margin-top:0 !important; }
</style>
</head>
<body>
${chrome.header}
<main class="post-wrap">
  <a class="post-back-top" href="/blog">&larr; Back to the blog</a>
  <article class="post">
    <header>
      <p class="post-eyebrow">${escapeHtml(post.category.toUpperCase())}</p>
      <h1 class="post-title" dir="auto">${post.title}</h1>
      <p class="post-meta">${post.dateIso ? `<time datetime="${post.dateIso}">${escapeHtml(post.dateDisplay)}</time>` : escapeHtml(post.dateDisplay)} &middot; By ${BLOG_AUTHOR}</p>
    </header>
    ${heroHtml}
    <div class="post-body">${bodyHtml}</div>
    ${blogEngageHtml(post, canonical)}
  </article>
  <a class="blog-back" href="/blog">&larr; Back to the blog</a>
</main>

${BLOG_CTA_HTML}

<script>${BLOG_ENGAGE_JS}</script>
${chrome.footer}
</body>
</html>`;
}

// kind: "post" (unknown slug, 404), "page" (/blog?page= past the end, 404), "error" / "list-error" (WordPress
// down on a post / on /blog, 503).
function renderBlogMissingPage(chrome, kind) {
  const title = kind === "error" || kind === "list-error" ? "The blog is taking a moment" : kind === "page" ? "That page of the blog is empty" : "We couldn’t find that post";
  const sub = kind === "error" || kind === "list-error"
    ? `We could not load ${kind === "error" ? "this post" : "the blog"} just now. Please try again in a minute.`
    : "It may have moved, or the link may be mistyped. All of Narges’s posts are on the blog.";
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(title)} &mdash; ${SITE_NAME}</title>
<meta name="robots" content="noindex" />
${chrome.headExtra}
<style>
${BLOG_BASE_CSS}
  .wrap { max-width:560px; margin:0 auto; padding:clamp(48px, 8vw, 96px) 24px 120px 24px; text-align:center; }
  .eyebrow { color:#6e6e73; font-size:13px; font-weight:600; letter-spacing:0.08em; margin:0 0 14px 0; }
  h1 { font-size:clamp(28px, 4vw, 36px); font-weight:600; letter-spacing:-0.01em; line-height:1.15; margin:0; }
  .sub { color:#6e6e73; font-size:17px; line-height:1.6; margin:18px 0 0 0; }
  .cta-row { display:flex; justify-content:center; gap:12px; margin-top:32px; flex-wrap:wrap; }
  .btn { display:inline-block; border-radius:980px; padding:13px 28px; font-size:15px; font-weight:500; text-decoration:none; white-space:nowrap; }
  .btn.primary { background:#1d1d1f; color:#ffffff; }
  .btn.secondary { background:#ffffff; color:#1d1d1f; border:1px solid #1d1d1f; }
</style>
</head>
<body>
${chrome.header}
<div class="wrap">
  <p class="eyebrow">BLOG</p>
  <h1>${escapeHtml(title)}</h1>
  <p class="sub">${escapeHtml(sub)}</p>
  <div class="cta-row">
    <a class="btn primary" href="/blog">Back to the blog</a>
    <a class="btn secondary" href="/consultation">Book a Free Consultation</a>
  </div>
</div>
${chrome.footer}
</body>
</html>`;
}

function blogHtmlResponse(html, status, extraHeaders) {
  return new Response(html, { status: status || 200, headers: Object.assign({ "content-type": "text/html; charset=utf-8" }, extraHeaders || {}) });
}

// target is always a path built here from "/blog" or a validated slug, and the origin is the request's
// own, so a redirect can never leave the site.
function blogRedirect(url, target) {
  return new Response(null, { status: 301, headers: { location: url.origin + target, "cache-control": "public, max-age=300" } });
}

function blogQueryWithout(url, name) {
  const qs = new URLSearchParams(url.search);
  qs.delete(name);
  const s = qs.toString();
  return s ? "?" + s : "";
}

// Published post id -> slug (drafts answer 401 on the public API, so they never redirect).
async function blogSlugForId(id) {
  try {
    const res = await fetch(`${WP_API_BASE}/posts/${id}?_fields=id,slug,status`, BLOG_WP_FETCH);
    if (!res.ok) return null;
    const p = await res.json();
    return p && p.status === "publish" && blogSlugOk(p.slug) ? p.slug : null;
  } catch (err) {
    return null;
  }
}

// { post } (null when no published post has this slug) or { error: true } when WordPress did not answer.
async function blogFetchPostBySlug(slug, fields) {
  try {
    const res = await fetch(`${WP_API_BASE}/posts?slug=${slug}&_fields=${fields || BLOG_LIST_FIELDS + ",content"}`, BLOG_WP_FETCH);
    if (!res.ok) return { error: true };
    const list = await res.json();
    const p = Array.isArray(list) ? list.find((x) => x && Number.isInteger(x.id) && blogSlugOk(x.slug)) : null;
    return { post: p || null };
  } catch (err) {
    return { error: true };
  }
}

// /blog, /blog/, /blog/<slug>, /blog/<slug>/ and /blog?post=<id>. Returns null for anything it does not own.
async function handleBlogRoute(request, env, url, chrome) {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const path = url.pathname;
  if (path === "/blog/") return blogRedirect(url, "/blog" + url.search);
  if (path === "/blog") {
    const postParam = url.searchParams.get("post");
    if (postParam !== null && /^[0-9]{1,12}$/.test(postParam)) {
      const slug = await blogSlugForId(postParam);
      if (slug) return blogRedirect(url, blogPostPath(slug) + blogQueryWithout(url, "post"));
    }
    let posts;
    try {
      posts = await loadBlogList();
    } catch (err) {
      return blogHtmlResponse(renderBlogMissingPage(chrome, "list-error"), 503, { "retry-after": "120" });
    }
    const pages = Math.max(1, Math.ceil(posts.length / BLOG_PER_PAGE));
    const pageParam = url.searchParams.get("page");
    // any all-digit page past the last one is a 404 (very long numbers too); anything else shows page 1
    const page = pageParam && /^[0-9]+$/.test(pageParam) ? (pageParam.length > 6 ? Infinity : Math.max(1, parseInt(pageParam, 10))) : 1;
    if (posts.length && page > pages) return blogHtmlResponse(renderBlogMissingPage(chrome, "page"), 404);
    const shownPage = posts.length ? page : 1;
    const slice = posts.slice((shownPage - 1) * BLOG_PER_PAGE, shownPage * BLOG_PER_PAGE);
    const shown = await blogAttachEngagement(env, await blogFillContentImages(slice));
    return blogHtmlResponse(renderBlogPage(chrome, shown, { page: shownPage, pages, total: posts.length }));
  }
  if (!path.startsWith("/blog/") || path.startsWith("/blog/api/")) return null;
  let slug = path.slice("/blog/".length);
  if (slug.endsWith("/")) {
    slug = slug.slice(0, -1);
    if (blogSlugOk(slug)) return blogRedirect(url, blogPostPath(slug) + url.search);
  }
  if (!blogSlugOk(slug)) return blogHtmlResponse(renderBlogMissingPage(chrome, "post"), 404);
  const [found, catMap] = await Promise.all([blogFetchPostBySlug(slug), fetchBlogCategoryMap()]);
  if (found.error) return blogHtmlResponse(renderBlogMissingPage(chrome, "error"), 503, { "retry-after": "120" });
  if (!found.post) return blogHtmlResponse(renderBlogMissingPage(chrome, "post"), 404);
  if (found.post.slug !== slug) return blogRedirect(url, blogPostPath(found.post.slug) + url.search);
  const [post] = await blogAttachEngagement(env, [blogNormalizePost(found.post, catMap)]);
  return blogHtmlResponse(renderBlogPostPage(chrome, post));
}

// WordPress's own permalinks (/YYYY/MM/DD/<slug>/) -> /blog/<slug>, only for a published post's slug.
async function blogLegacyDateRedirect(request, url) {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const m = /^\/[0-9]{4}\/[0-9]{2}\/[0-9]{2}\/([^/]+)\/?$/.exec(url.pathname);
  if (!m || !blogSlugOk(m[1])) return null;
  const found = await blogFetchPostBySlug(m[1], "id,slug");
  if (!found.post) return null;
  return blogRedirect(url, blogPostPath(found.post.slug) + url.search);
}
'''

SITEMAP_OLD = '''function sitemapResponse() {
  const urls = sitemapPaths()
    .map((p) => `  <url><loc>${SITE_URL}${p === "/" ? "/" : p}</loc></url>`)
    .join("\\n");
'''

SITEMAP_NEW = r'''// blogPosts (optional): raw WordPress posts from fetchAllBlogPosts(), listed as /blog/<slug> with lastmod.
function sitemapResponse(blogPosts) {
  const blogUrls = (Array.isArray(blogPosts) ? blogPosts : [])
    .filter((p) => p && blogSlugOk(p.slug))
    .map((p) => {
      const lastmod = blogIso(p.modified_gmt || p.date_gmt);
      return `  <url><loc>${SITE_URL}${blogPostPath(p.slug)}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}</url>`;
    });
  const urls = sitemapPaths()
    .map((p) => `  <url><loc>${SITE_URL}${p === "/" ? "/" : p}</loc></url>`)
    .concat(blogUrls)
    .join("\n");
'''

ROUTE_SITEMAP_OLD = '''    if (url.pathname === "/sitemap.xml") return sitemapResponse();
'''
ROUTE_SITEMAP_NEW = '''    if (url.pathname === "/sitemap.xml") return sitemapResponse(await fetchAllBlogPosts().catch(() => []));
'''

ROUTE_BLOG_OLD = '''    if (url.pathname === "/blog") {
      const posts = await fetchBlogPosts(env);
      return new Response(renderBlogPage(chrome, posts), { headers: { "content-type": "text/html; charset=utf-8" } });
    }
'''
ROUTE_BLOG_NEW = '''    if (url.pathname === "/blog" || url.pathname.startsWith("/blog/")) {
      const blogResponse = await handleBlogRoute(request, env, url, chrome);
      if (blogResponse) return blogResponse;
    }
'''

ROUTE_LEGACY_ANCHOR = '''    return new Response(renderChatPage(chrome), { headers: { "content-type": "text/html; charset=utf-8" } });
}
'''
ROUTE_LEGACY_NEW = '''    const legacyBlogRedirect = await blogLegacyDateRedirect(request, url);
    if (legacyBlogRedirect) return legacyBlogRedirect;
'''

# The "core" block replaces this exact region of worker.js (sha256 ab4a785af93742d6...): from
# "async function fetchBlogPosts(env) {" up to the "// --- Property search wizard" line. Its original
# text is kept here (zlib + base64) so --remove can restore it byte for byte.
CORE_START = "async function fetchBlogPosts(env) {\n"
CORE_END = "// --- Property search wizard"
CORE_ORIG_SHA256 = "d44711074fdb4001"
CORE_ORIG_B64 = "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"


def core_original():
    return zlib.decompress(base64.b64decode(CORE_ORIG_B64)).decode("utf-8")


# (name, kind, original-or-anchor, content). kind "replace": original text (exactly once) is swapped for the
# marked block; kind "insert": the marked block goes directly ABOVE the anchor (exactly once).
def blocks():
    return [
        ("core", "replace", None, CORE),
        ("sitemap", "replace", SITEMAP_OLD, SITEMAP_NEW),
        ("route-sitemap", "replace", ROUTE_SITEMAP_OLD, ROUTE_SITEMAP_NEW),
        ("route-blog", "replace", ROUTE_BLOG_OLD, ROUTE_BLOG_NEW),
        ("route-legacy", "insert", ROUTE_LEGACY_ANCHOR, ROUTE_LEGACY_NEW),
    ]


def markers(name, indent):
    return f"{indent}// {TAG}:BEGIN {name}\n", f"{indent}// {TAG}:END {name}\n"


def find_block(s, name):
    b = s.find(f"// {TAG}:BEGIN {name}\n")
    if b == -1:
        return None
    e = s.find(f"// {TAG}:END {name}\n", b)
    assert e != -1, f"{name}: BEGIN without END"
    start = s.rfind("\n", 0, b) + 1
    end = s.find("\n", e) + 1
    return start, end


def leading_indent(text):
    first = text.split("\n", 1)[0]
    return first[: len(first) - len(first.lstrip())]


def apply(s):
    for name, kind, orig, content in blocks():
        content = content if content.endswith("\n") else content + "\n"
        loc = find_block(s, name)
        if loc:
            start, end = loc
            indent = leading_indent(s[start:end])
            b, e = markers(name, indent)
            s = s[:start] + b + content + e + s[end:]
            continue
        if name == "core":
            a = s.find(CORE_START)
            z = s.find(CORE_END, a if a != -1 else 0)
            assert a != -1 and z != -1 and s.count(CORE_START) == 1, "core: fetchBlogPosts/Property search anchors not found once"
            region = s[a:z]
            got = hashlib.sha256(region.encode("utf-8")).hexdigest()[:16]
            assert got == CORE_ORIG_SHA256, f"core: blog code changed since this patch was written (sha {got}); re-derive the patch"
            b, e = markers(name, "")
            s = s[:a] + b + content + e + "\n" + s[z:]
            continue
        n = s.count(orig)
        assert n == 1, f"{name}: original found {n} times (expected 1): {orig[:90]!r}"
        at = s.index(orig)
        assert s.rfind("\n", 0, at) + 1 == at, f"{name}: original does not start a line"
        indent = leading_indent(orig)
        b, e = markers(name, indent)
        if kind == "replace":
            s = s[:at] + b + content + e + s[at + len(orig):]
        else:
            s = s[:at] + b + content + e + s[at:]
    return s


def remove(s):
    for name, kind, orig, _ in blocks():
        loc = find_block(s, name)
        if not loc:
            continue
        start, end = loc
        if name == "core":
            # the apply added one blank line after the END marker
            tail = end + 1 if s[end:end + 1] == "\n" else end
            s = s[:start] + core_original() + s[tail:]
        elif kind == "replace":
            s = s[:start] + orig + s[end:]
        else:
            s = s[:start] + s[end:]
    return s


def status(s):
    found = [find_block(s, n) is not None for n, _, _, _ in blocks()]
    return "applied" if all(found) else ("absent" if not any(found) else "partial")


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    flags = [a for a in sys.argv[1:] if a.startswith("--")]
    if len(args) != 1:
        print(__doc__)
        sys.exit(64)
    path = args[0]
    s = open(path, encoding="utf-8").read()
    if "--check" in flags:
        st = status(s)
        print(f"BLOG-PAGES {st}: {path}")
        sys.exit({"applied": 0, "absent": 1, "partial": 2}[st])
    out = remove(s) if "--remove" in flags else apply(s)
    if out == s:
        print(f"BLOG-PAGES {'remove' if '--remove' in flags else 'apply'}: no change ({status(s)}): {path}")
        return
    open(path, "w", encoding="utf-8").write(out)
    print(f"BLOG-PAGES {'removed from' if '--remove' in flags else 'applied to'} {path} ({status(out)})")


if __name__ == "__main__":
    main()
