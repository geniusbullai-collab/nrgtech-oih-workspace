import { SITE } from "./config.js";
import { CSS, STYLE_VERSION } from "./layout.js";
import { parseCriteria, searchListings, getListing, featuredListings } from "./mls.js";
import { handleLead } from "./leads.js";
import * as Blog from "./blog.js";
import * as BP from "./pages/blog.js";
import * as P from "./pages/pages.js";
import * as X from "./pages/extra.js";
import * as S from "./store.js";
import { googleReviews } from "./reviews.js";
import { handleAdmin, serveMedia } from "./admin.js";
import { send, verifyTurnstile } from "./leads.js";
import { recordHit } from "./analytics.js";

// Standard protective headers on every page: https only (browsers remember for a year), no
// embedding of the site inside other sites, and no access to camera, microphone or location.
const html = (body, status = 200, extra = {}) =>
  new Response(body, { status, headers: { "content-type": "text/html; charset=utf-8", "x-content-type-options": "nosniff", "referrer-policy": "strict-origin-when-cross-origin",
    "strict-transport-security": "max-age=31536000", "x-frame-options": "SAMEORIGIN", "permissions-policy": "camera=(), microphone=(), geolocation=()", ...extra } });


export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    // One address for visitors and search engines: always https, never www. Done in a single
    // redirect. Local development (localhost / 127.0.0.1) stays on http.
    {
      const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
      const target = new URL(url);
      if (!local && target.protocol === "http:") target.protocol = "https:";
      if (target.hostname.startsWith("www.")) target.hostname = target.hostname.slice(4);
      // Once live, the workers.dev preview address forwards to the real domain (one copy for Google).
      if (env.SITE_MODE === "live" && target.hostname.endsWith(".workers.dev") && env.SITE_URL && !env.SITE_URL.includes("workers.dev")) {
        const real = new URL(env.SITE_URL); target.protocol = real.protocol; target.hostname = real.hostname; target.port = "";
      }
      // Any extra domain listed in SITE.redirectDomains (none today) forwards to the main one.
      if (SITE.redirectDomains && SITE.redirectDomains.includes(target.hostname)) { target.protocol = "https:"; target.hostname = SITE.domain; target.port = ""; }
      if (target.href !== url.href) return Response.redirect(target.toString(), 301);
    }
    globalThis.__SITE_URL = env.SITE_URL || url.origin;
    // SITE_MODE: "draft" (local: placeholders highlighted), "review" (online for the client's final
    // check: complete site, hidden from search engines), "live" (public).
    const mode = env.SITE_MODE || "draft";
    SITE.draft = mode === "draft";
    SITE.review = mode === "review";
    globalThis.__TURNSTILE_SITEKEY = env.TURNSTILE_SITEKEY || "";
    const path = url.pathname.replace(/\/+$/, "") || "/";
    // The Blog menu entry and /blog stay hidden until the first post is published.
    globalThis.__HAS_POSTS = await Blog.publishedPosts(env, { limit: 1 }).then((p) => p.length > 0).catch(() => false);

    try {
      if (path === "/admin" || path.startsWith("/admin/")) return handleAdmin(request, env, ctx, url, path);
      if (request.method === "POST" && path === "/api/hit") return recordHit(request, env);
      if (request.method === "POST" && path === "/api/lead") return handleLead(request, env, ctx);
      if (request.method === "POST" && path === "/testimonials") return submitTestimonial(request, env, ctx);
      if (request.method === "POST" && path === "/blog/api/like") return Blog.handleLike(request, env);
      if (request.method === "POST" && path === "/blog/api/comment") return Blog.handleComment(request, env, ctx);
      if (request.method !== "GET" && request.method !== "HEAD") return new Response("Method not allowed", { status: 405 });

      switch (path) {
        case "/": {
          let featured = [], err = false;
          if (SITE.features.mls) { try { featured = await featuredListings(env, ctx); } catch (e) { err = true; console.error("featured_error", e.message); } }
          return html(P.homePage(featured, err, await extras(env, ctx)));
        }
        case "/search": {
          if (!SITE.features.mls) return html(P.notFoundPage(), 404);
          const c = parseCriteria(url.searchParams);
          let result = null, err = false;
          try { result = await searchListings(env, ctx, c); } catch (e) { err = true; console.error("search_error", e.message); }
          return html(P.searchPage(c, result, err), err ? 503 : 200);
        }
        case "/about": return html(P.aboutPage(await extras(env, ctx)));
        case "/communities": return html(P.communitiesPage());
        case "/home-evaluation": return html(P.homeEvaluationPage(url.searchParams));
        case "/second-homes-abroad": return html(P.abroadPage());
        case "/find": return Response.redirect(new URL("/", url), 301); // old hero search, retired 2026-10-21
        case "/testimonials": {
          const [g, site] = await Promise.all([googleReviews(env, ctx), S.approvedTestimonials(env)]);
          return html(X.testimonialsPage(g, site, { sent: url.searchParams.get("sent") === "1", error: url.searchParams.get("error") ? "Please fill in your name, email and a testimonial of at least 20 characters, and tick the consent box." : "" }));
        }
        case "/listings": return html(X.ownListingsPage(await S.publicListings(env)));
        case "/buyers": return html(P.buyersPage());
        case "/sellers": return html(P.sellersPage());
        case "/contact": return html(P.contactPage(url.searchParams.get("sent") === "1", url.searchParams.get("error") === "1"));
        case "/blog": {
          if (!globalThis.__HAS_POSTS) return html(P.notFoundPage(), 404);
          const cats = await Blog.categories(env);
          const category = cats.includes(url.searchParams.get("category")) ? url.searchParams.get("category") : "";
          return html(BP.blogIndex(await Blog.publishedPosts(env, { category }), cats, category));
        }
        case "/privacy": return html(P.privacyPage());
        case "/terms": return html(P.termsPage());
        case "/styles.css": return new Response(CSS, { headers: { "content-type": "text/css; charset=utf-8", "cache-control": "public, max-age=31536000, immutable" } });
        case "/robots.txt": return new Response(robots(env), { headers: { "content-type": "text/plain" } });
        case "/sitemap.xml": return new Response(await sitemap(env), { headers: { "content-type": "application/xml" } });
        case "/api/health": return healthCheck(env, ctx);
      }

      let m;
      if (SITE.features.mls && (m = path.match(/^\/listing\/(\d{1,12})$/))) {
        const l = await getListing(env, ctx, m[1]).catch((e) => { console.error("listing_error", e.message); return undefined; });
        if (l === undefined) return html(P.notFoundPage(), 503);
        return l ? html(P.listingPage(l)) : html(P.notFoundPage(), 404);
      }
      if ((m = path.match(/^\/listings\/([a-z0-9-]+)$/))) {
        const l = await S.publicListingBySlug(env, m[1]);
        return l ? html(X.ownListingPage(l)) : html(P.notFoundPage(), 404);
      }
      if ((m = path.match(/^\/communities\/([a-z0-9-]+)$/))) {
        const out = P.communityPage(m[1], url.searchParams);
        return out ? html(out) : html(P.notFoundPage(), 404);
      }
      if ((m = path.match(/^\/media\/u\/(.+)$/))) return serveMedia(env, m[1]);
      if ((m = path.match(/^\/blog\/([a-z0-9-]+)$/))) {
        const p = await Blog.publishedPostBySlug(env, m[1]);
        return p ? html(BP.postPage(p, await Blog.publicComments(env, p.id))) : html(P.notFoundPage(), 404);
      }
      return html(P.notFoundPage(), 404); // real 404, never a soft-404
    } catch (e) {
      console.error("unhandled", path, e.stack || e.message);
      return html(`<p style="font-family:sans-serif;padding:40px">Something went wrong. Please call ${SITE.agent.phone}.</p>`, 500);
    }
  },
};

// Shared by Home and About: live Google reviews, approved on-site testimonials, her listings.
// Each part fails soft so one outage can't take a page down.
async function extras(env, ctx) {
  const [reviews, testimonials, listings, posts] = await Promise.all([
    googleReviews(env, ctx),
    S.approvedTestimonials(env, 6).catch(() => []),
    S.publicListings(env).catch(() => []),
    Blog.publishedPosts(env, { limit: 3 }).catch(() => []),
  ]);
  return { reviews, testimonials, listings, posts };
}

async function submitTestimonial(request, env, ctx) {
  let f; try { f = await request.formData(); } catch { return Response.redirect(new URL("/testimonials?error=1#share", request.url), 303); }
  if (String(f.get("website") || "").trim()) return Response.redirect(new URL("/testimonials?sent=1#share", request.url), 303); // honeypot
  const t = {
    name: String(f.get("name") || "").trim().slice(0, 80), email: String(f.get("email") || "").trim().toLowerCase().slice(0, 160),
    relation: String(f.get("relation") || "").trim().slice(0, 80), body: String(f.get("body") || "").trim().slice(0, 1500),
    rating: Math.min(5, Math.max(1, parseInt(f.get("rating"), 10) || 5)),
  };
  if (!t.name || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(t.email) || t.body.length < 20 || f.get("consent") !== "1")
    return Response.redirect(new URL("/testimonials?error=1#share", request.url), 303);
  if (env.TURNSTILE_SECRET && !(await verifyTurnstile(env, f.get("cf-turnstile-response"), request.headers.get("cf-connecting-ip"))))
    return Response.redirect(new URL("/testimonials?error=1#share", request.url), 303);
  const id = await S.addTestimonial(env, t, request.headers.get("cf-connecting-ip"));
  if (env.RESEND_API_KEY && env.MAIL_FROM) ctx.waitUntil(send(env, {
    to: env.LEAD_TO || SITE.agent.email, reply_to: t.email, subject: `New testimonial to review: ${t.name}`,
    html: `<p style="font-family:Arial,sans-serif;font-size:15px"><strong>${t.name.replace(/[<>&]/g, "")}</strong> left a ${t.rating}-star testimonial on your website. It is not public yet.</p><p style="font-family:Arial,sans-serif;font-size:15px"><a href="${globalThis.__SITE_URL}/admin?tab=testimonials">Review and approve it</a></p>`,
  }).catch((e) => console.error("testimonial_email_error", id, e.message)));
  return Response.redirect(new URL("/testimonials?sent=1#share", request.url), 303);
}

function robots(env) {
  if (SITE.draft || SITE.review) return "User-agent: *\nDisallow: /\n";
  return `User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /admin\n\nSitemap: ${globalThis.__SITE_URL}/sitemap.xml\n`;
}

async function sitemap(env) {
  const [posts, listings] = await Promise.all([Blog.publishedPosts(env, { limit: 300 }).catch(() => []), S.publicListings(env).catch(() => [])]);
  const base = globalThis.__SITE_URL;
  const urls = ["/", "/about", "/buyers", "/sellers", "/home-evaluation", "/communities", ...SITE.communities.map((c) => `/communities/${c.slug}`),
    "/second-homes-abroad", "/listings", "/testimonials", "/contact", ...(posts.length ? ["/blog"] : []), ...posts.map((p) => `/blog/${p.slug}`), ...listings.map((l) => `/listings/${l.slug}`),
    ...(SITE.features.mls ? ["/search", ...SITE.areas.map((a) => `/search?area=${encodeURIComponent(a)}`)] : []), "/privacy", "/terms"];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${base}${u.replace(/&/g, "&amp;")}</loc></url>`).join("\n")}\n</urlset>`;
}

// Post-deploy probe target: proves the database and the MLS feed are both reachable.
async function healthCheck(env, ctx) {
  const out = { ok: true, mlsDemo: env.MLS_DEMO !== "0", styleVersion: STYLE_VERSION };
  try { await env.DB.prepare("SELECT COUNT(*) AS n FROM leads").first(); out.db = "ok"; } catch (e) { out.ok = false; out.db = e.message; }
  if (!SITE.features.mls) out.mls = "off";
  else {
    try { const r = await searchListings(env, ctx, parseCriteria(new URLSearchParams())); out.mls = r.total > 0 ? "ok" : "empty"; if (!r.total) out.ok = false; }
    catch (e) { out.ok = false; out.mls = e.message; }
  }
  return Response.json(out, { status: out.ok ? 200 : 503, headers: { "cache-control": "no-store" } });
}
