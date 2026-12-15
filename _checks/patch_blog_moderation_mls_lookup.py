#!/usr/bin/env python3
"""OIH: blog comments wait for approval, WordPress likes count on the site, sold-listing MLS lookup searches
every property type and status (Roozbeh, 2026-12-15).

1. BLOG-MODERATION
   - A new comment is stored with status "pending" and is NOT shown on the website. The visitor sees
     "Thank you! Your comment was sent to Narges and will appear here once it is approved."
   - Admin > Blog: posts with comments waiting come first, "n awaiting your approval" on the row, each waiting
     comment has "Approve and publish" (new route POST /api/admin/blog-comments/approve) next to Delete. The Blog
     item in the admin menu carries a count of comments waiting.
   - Comments stored before this patch (no status) stay public, as before.
   - Likes: the count shown = likes on the website + likes the post got on WordPress.com (the posts are
     written there; WordPress.com readers and newsletter subscribers like them there). Read from the public
     WordPress.com API, one request for all posts, cached 5 minutes.
2. MLS-LOOKUP-ALL
   - Admin > Sold listings > Add by MLS number used to search only houses, condos and rentals (type RES, CND,
     RNT). A sold multi-unit, land, farm or any other class was answered "No listing with that MLS number",
     and a search that came back empty never tried again without the type list. Now: every status SimplyRETS
     knows, no type filter, the number as typed and (for X12345678) its digits alone, each tried again without
     include=compliance on an error. When the feed itself failed the message says so (feed_error) instead of
     claiming the number is not in the feed.

Usage:
  python3 _checks/patch_blog_moderation_mls_lookup.py <path/to/worker.js>            apply (idempotent)
  python3 _checks/patch_blog_moderation_mls_lookup.py <path/to/worker.js> --remove   take it back out (original bytes)
  python3 _checks/patch_blog_moderation_mls_lookup.py <path/to/worker.js> --check    exit 0 applied, 1 absent, 2 partial
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
MARKERS = ("BLOG-MODERATION", "MLS-LOOKUP-ALL")

HUNKS = []


def hunk(old, new):
    assert any(m in new for m in MARKERS), new[:80]
    HUNKS.append((old, new))


# --- 1. comments are stored pending ---------------------------------------------------------------------------
hunk(
    r'''  const comment = { id: crypto.randomUUID(), name, text, email: email || null, ts: Date.now() };''',
    r'''  const comment = { id: crypto.randomUUID(), name, text, email: email || null, ts: Date.now(), status: "pending" /* BLOG-MODERATION */ };''',
)

hunk(
    r'''// Comments are unmoderated (no admin review queue) — a submitted comment appears immediately. A''',
    r'''// BLOG-MODERATION (2026-12-15): a new comment is stored "pending" and shows only after Narges approves it in
// the admin (Blog > the post > Approve and publish); older comments with no status stay public. A''',
)

# --- helpers: public filter, WordPress like counts ---------------------------------------------------------------
hunk(
    r'''async function isRateLimited(env, ip) {''',
    r'''// BLOG-MODERATION:BEGIN helpers
// What the public pages may show: approved comments, and comments saved before moderation existed (no status).
function blogPublicComments(list) {
  return (Array.isArray(list) ? list : []).filter((c) => c && c.status !== "pending");
}
// Likes the posts got on WordPress.com itself (Reader, newsletter emails), by post id. One public request for
// all posts, cached 5 min at the edge; {} on any failure so the page still shows the website's own count.
async function fetchWpLikeCounts() {
  const out = {};
  try {
    for (let page = 1; page <= 5; page++) {
      const res = await fetch(`https://public-api.wordpress.com/rest/v1.1/sites/${WP_SITE_ID}/posts/?number=100&page=${page}&fields=ID,like_count`, { cf: { cacheTtl: 300, cacheEverything: true } });
      if (!res.ok) break;
      const data = await res.json();
      const posts = Array.isArray(data && data.posts) ? data.posts : [];
      for (const p of posts) out[String(p.ID)] = Math.max(0, parseInt(p.like_count, 10) || 0);
      if (posts.length < 100) break;
    }
  } catch (err) { /* website likes only */ }
  return out;
}
// BLOG-MODERATION:END helpers
async function isRateLimited(env, ip) {''',
)

# --- like endpoint answers the combined count --------------------------------------------------------------------
hunk(
    r'''    const count = await incrementLikeCount(env, postId, action === "unlike" ? -1 : 1);
    return jsonResponse({ count });''',
    r'''    const count = await incrementLikeCount(env, postId, action === "unlike" ? -1 : 1);
    const wpLikes = (await fetchWpLikeCounts())[postId] || 0; // BLOG-MODERATION: same total the page shows
    return jsonResponse({ count: count + wpLikes });''',
)

# --- comment endpoint: pending answer ----------------------------------------------------------------------------
hunk(
    r'''    return jsonResponse({ comment: { id: comment.id, name: comment.name, text: comment.text, ts: comment.ts } });''',
    r'''    // BLOG-MODERATION: nothing is shown until Narges approves it in the admin.
    return jsonResponse({ pending: true, id: comment.id, message: "Thank you! Your comment was sent to Narges and will appear here once it is approved." });''',
)

# --- public pages: approved comments only, website + WordPress likes ---------------------------------------------
hunk(
    r'''async function blogAttachEngagement(env, posts) {
  return Promise.all(
    posts.map(async (p) => {
      const [likeCount, comments] = await Promise.all([getLikeCount(env, p.id).catch(() => 0), getComments(env, p.id).catch(() => [])]);
      return Object.assign({}, p, { likeCount, comments });
    })
  );
}''',
    r'''async function blogAttachEngagement(env, posts) {
  // BLOG-MODERATION: public pages show approved comments only, and likes from the website plus WordPress.com.
  const wpLikes = await fetchWpLikeCounts();
  return Promise.all(
    posts.map(async (p) => {
      const [siteLikes, comments] = await Promise.all([getLikeCount(env, p.id).catch(() => 0), getComments(env, p.id).catch(() => [])]);
      return Object.assign({}, p, { likeCount: siteLikes + (wpLikes[String(p.id)] || 0), comments: blogPublicComments(comments) });
    })
  );
}''',
)

# --- visitor's browser: thank-you note instead of adding the comment to the page ---------------------------------
CLIENT_OLD = r"""          var list = document.getElementById('comments-list-' + postId);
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
"""
hunk(
    CLIENT_OLD,
    r"""          // BLOG-MODERATION: the comment waits for Narges's approval, so it is not added to the page.
          form.reset();
          var note = form.querySelector('.comment-note');
          if (!note) {
            note = document.createElement('p');
            note.className = 'comment-note';
            note.setAttribute('role', 'status');
            note.style.cssText = 'margin:4px 0 0;font-size:14px;line-height:1.5;color:#1d1d1f;background:#f5f5f7;border-radius:12px;padding:12px 14px;';
            form.appendChild(note);
          }
          note.textContent = (result.data && result.data.message) || 'Thank you! Your comment will appear here once it is approved.';
          note.style.display = 'block';
""",
)

# --- admin API route ----------------------------------------------------------------------------------------------
hunk(
    r'''    if (url.pathname === "/api/admin/blog-comments/delete" && request.method === "POST") {
      return handleAdminBlogCommentDelete(request, env);
    }''',
    r'''    if (url.pathname === "/api/admin/blog-comments/delete" && request.method === "POST") {
      return handleAdminBlogCommentDelete(request, env);
    }
    if (url.pathname === "/api/admin/blog-comments/approve" && request.method === "POST") { // BLOG-MODERATION
      return handleAdminBlogCommentApprove(request, env);
    }''',
)

hunk(
    r'''// Removes a comment from its post's BLOG_KV list''',
    r'''// BLOG-MODERATION:BEGIN approve
// Publishes a waiting comment: status "approved" on the stored comment, so the public page starts showing it.
async function handleAdminBlogCommentApprove(request, env) {
  const admin = await getAdminSessionUser(request, env);
  if (!admin) return jsonResponse({ error: "unauthorized" }, 401);
  let body;
  try { body = await request.json(); } catch (err) { return jsonResponse({ error: "bad_request" }, 400); }
  const commentId = String((body && body.commentId) || "").trim();
  const postId = String((body && body.postId) || "").trim();
  if (!commentId || !postId || !env.BLOG_KV) return jsonResponse({ error: "bad_request" }, 400);
  const comments = await getComments(env, postId);
  let hit = false;
  const next = comments.map((c) => {
    if (!c || c.id !== commentId) return c;
    hit = true;
    return Object.assign({}, c, { status: "approved", approvedAt: Date.now() });
  });
  if (!hit) return jsonResponse({ error: "not_found" }, 404);
  await env.BLOG_KV.put(`blog:comments:${postId}`, JSON.stringify(next));
  return jsonResponse({ ok: true });
}
// BLOG-MODERATION:END approve
// Removes a comment from its post's BLOG_KV list''',
)

# --- admin UI -----------------------------------------------------------------------------------------------------
hunk(
    r"""      posts.sort(function (a, b) { return (b.date || '').localeCompare(a.date || ''); });""",
    r"""      // BLOG-MODERATION: posts with comments waiting for approval first; menu badge = how many are waiting.
      var blogPendingOf = function (x) { return x.comments.filter(function (c) { return c.status === 'pending'; }).length; };
      setBlogPendingBadge(posts.reduce(function (n, x) { return n + blogPendingOf(x); }, 0));
      posts.sort(function (a, b) { var d = (blogPendingOf(b) ? 1 : 0) - (blogPendingOf(a) ? 1 : 0); return d || (b.date || '').localeCompare(a.date || ''); });""",
)

hunk(
    r"""        var unreplied = p.comments.filter(function (c) { return !c.replyText; }).length;""",
    r"""        var unreplied = p.comments.filter(function (c) { return !c.replyText; }).length;
        var pendingN = p.comments.filter(function (c) { return c.status === 'pending'; }).length; // BLOG-MODERATION""",
)

hunk(
    r"""+ '<p class="blog-post-meta">' + p.comments.length""",
    r"""+ (pendingN ? '<p class="blog-post-meta" style="color:#b25e00;font-weight:600;">' + pendingN + (pendingN === 1 ? ' comment' : ' comments') + ' awaiting your approval</p>' : '') /* BLOG-MODERATION */ + '<p class="blog-post-meta">' + p.comments.length""",
)

hunk(
    r"""        + '<p class="text">' + escHtmlAdmin(c.text) + '</p>'""",
    r"""        + '<p class="text">' + escHtmlAdmin(c.text) + '</p>'
        + (c.status === 'pending' ? '<p style="margin:6px 0 4px;font-size:12.5px;color:#b25e00;font-weight:600;">Awaiting your approval: not on the website yet</p><button type="button" class="approve-comment-btn" style="margin:4px 8px 8px 0;border:0;background:#1d1d1f;color:#fff;border-radius:980px;padding:7px 14px;font-size:12.5px;cursor:pointer;">Approve and publish</button><br>' : '') /* BLOG-MODERATION */""",
)

hunk(
    r"""    Array.prototype.slice.call(listEl.querySelectorAll('.delete-comment-btn')).forEach(function (btn) {""",
    r"""    Array.prototype.slice.call(listEl.querySelectorAll('.approve-comment-btn')).forEach(function (btn) { // BLOG-MODERATION
      btn.addEventListener('click', function () {
        var commentId = btn.closest('.comment-card').getAttribute('data-comment-id');
        btn.disabled = true;
        btn.textContent = 'Publishing...';
        fetch('/api/admin/blog-comments/approve', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ commentId: commentId, postId: post.id }) })
          .then(function (r) { if (!r.ok) throw new Error('bad'); return r.json(); })
          .then(function () { loadedPanels.blog = false; loadBlogPosts(); document.getElementById('blog-list-view').style.display = ''; document.getElementById('comment-thread').classList.remove('active'); })
          .catch(function () { btn.disabled = false; btn.textContent = 'Approve and publish'; window.alert('Could not publish this comment. Please try again.'); });
      });
    });
    Array.prototype.slice.call(listEl.querySelectorAll('.delete-comment-btn')).forEach(function (btn) {""",
)

hunk(
    r"""  document.getElementById('blog-back').addEventListener('click', function () {""",
    r"""  // BLOG-MODERATION:BEGIN badge
  // Count of blog comments waiting for approval, on every Blog item in the admin menu (sidebar, drawer, tabs).
  function setBlogPendingBadge(n) {
    Array.prototype.slice.call(document.querySelectorAll('[data-panel="blog"]')).forEach(function (el) {
      var b = el.querySelector('.blog-pending-badge');
      if (!n) { if (b) b.remove(); return; }
      if (!b) {
        b = document.createElement('span');
        b.className = 'blog-pending-badge';
        b.style.cssText = 'display:inline-block;margin-left:6px;min-width:18px;padding:1px 6px;border-radius:980px;background:#b25e00;color:#fff;font-size:11px;font-weight:600;line-height:16px;text-align:center;';
        el.appendChild(b);
      }
      b.textContent = String(n);
      b.setAttribute('aria-label', n + ' blog comments awaiting approval');
    });
  }
  fetch('/api/admin/blog-comments').then(function (r) { return r.ok ? r.json() : { comments: [] }; }).then(function (d) {
    setBlogPendingBadge((d.comments || []).filter(function (c) { return c.status === 'pending'; }).length);
  }).catch(function () {});
  // BLOG-MODERATION:END badge
  document.getElementById('blog-back').addEventListener('click', function () {""",
)

# --- 2. MLS lookup: every status, every type ---------------------------------------------------------------------
hunk(
    r'''  // 2. The keyword search, once with the three property types spelled out and once without, in case
  //    the vendor rejects the type list.
  const base = [["q", wanted], ["limit", "25"], ["include", "compliance"], ["status", "Active"], ["status", "ActiveUnderContract"], ["status", "Pending"], ["status", "Closed"]];
  for (const params of [base.concat([["type", "RES"], ["type", "CND"], ["type", "RNT"]]), base]) {
    try {
      const r = await simplyRetsRaw(env, "/properties", params);
      if (!r.ok) continue;
      const raw = (Array.isArray(r.data) ? r.data : []).find((p) => listingMatchesMls({ id: p.listingId }, wanted));
      if (raw) return { found: shape(raw, "feed") };
      break; // the query worked and the number is simply not there
    } catch (err) { /* try the next shape */ }
  }''',
    r'''  // MLS-LOOKUP-ALL:BEGIN search
  // 2. The keyword search for every status the feed knows and NO type filter (2026-12-15: the old RES/CND/RNT list
  //    hid sold multi-units, land, farms and every other class, and an empty answer never retried without it).
  //    The number as typed, then its digits alone; each once more without include=compliance if the feed errors.
  const LOOKUP_STATUSES = ["Active", "ActiveUnderContract", "Pending", "Hold", "Withdrawn", "Closed", "Expired", "Delete", "Incomplete", "ComingSoon"];
  const digitsOnly = wanted.replace(/^[A-Z]+/, "");
  const terms = digitsOnly !== wanted && /^\d{6,}$/.test(digitsOnly) ? [wanted, digitsOnly] : [wanted];
  let feedAnswered = false;
  for (const term of terms) {
    const params = [["q", term], ["limit", "50"], ["include", "compliance"]].concat(LOOKUP_STATUSES.map((s) => ["status", s]));
    for (const shapeParams of [params, params.filter((p) => p[0] !== "include")]) {
      try {
        const r = await simplyRetsRaw(env, "/properties", shapeParams);
        if (!r.ok) continue;
        feedAnswered = true;
        const raw = (Array.isArray(r.data) ? r.data : []).find((p) => listingMatchesMls({ id: p.listingId }, wanted));
        if (raw) return { found: shape(raw, "feed") };
        break; // this term answered; try the next term
      } catch (err) { /* try the next shape */ }
    }
  }
  // MLS-LOOKUP-ALL:END search''',
)

hunk(
    r'''      if (r.ok && r.data && r.data.mlsId) return { found: shape(r.data, "feed") };
    } catch (err) { /* fall through */ }
  }
  return { found: null, reason: "not_in_feed" };''',
    r'''      if (r.ok && r.data && r.data.mlsId) return { found: shape(r.data, "feed") };
    } catch (err) { /* fall through */ }
  }
  return { found: null, reason: feedAnswered ? "not_in_feed" : "feed_error" }; // MLS-LOOKUP-ALL''',
)

hunk(
    r'''  not_in_feed: "No listing with that MLS\u00ae number in the feed. The feed covers the Ottawa-area boards from early 2025 on; an older or out-of-area sale can still be added by hand below.",''',
    r'''  not_in_feed: "No listing with that MLS\u00ae number in the feed (every property type and status was searched). Check the number; an older or out-of-area sale can still be added by hand below.",
  feed_error: "The MLS\u00ae feed did not answer just now, so the number could not be checked. Try again in a minute; if it keeps failing, add the listing by hand below.", // MLS-LOOKUP-ALL''',
)


def state(src):
    applied = sum(1 for _, new in HUNKS if src.count(new) == 1)
    return applied


def main():
    if len(sys.argv) < 2:
        print(__doc__); sys.exit(64)
    path, mode = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else "--apply")
    src = open(path, encoding="utf-8").read()
    n = state(src)
    if mode == "--check":
        label = "applied" if n == len(HUNKS) else ("absent" if n == 0 else f"partial {n}/{len(HUNKS)}")
        print(f"BLOG-MODERATION + MLS-LOOKUP-ALL: {label}")
        sys.exit(0 if n == len(HUNKS) else (1 if n == 0 else 2))
    if mode == "--remove":
        for old, new in reversed(HUNKS):
            if src.count(new) == 1:
                src = src.replace(new, old)
        for m in MARKERS:
            assert m not in src, m
    else:
        if 0 < n < len(HUNKS):
            sys.exit(f"partial ({n}/{len(HUNKS)}); remove first; nothing written")
        if n == 0:
            for old, new in HUNKS:
                if src.count(old) != 1:
                    sys.exit(f"anchor found {src.count(old)} times (need 1): {old[:90]!r}; nothing written")
                src = src.replace(old, new)
    open(path, "w", encoding="utf-8").write(src)
    print(f"BLOG-MODERATION + MLS-LOOKUP-ALL: {'removed' if mode == '--remove' else 'applied'} ({len(HUNKS)} hunks)")


if __name__ == "__main__":
    main()
