---
name: project_seo_sitemap_canonical
description: 2026-09-18 SEO fix — robots.txt + generated sitemap.xml (79 URLs) added, and the site-wide wrong canonical (every page pointed at the homepage) fixed
metadata:
  type: project
---

**DEPLOYED + verified live 2026-09-18** (found while checking the site icon, see [[project_admin_mobile]]).

**What was wrong:**
1. `/sitemap.xml` AND `/robots.txt` (and every other unknown path) returned the HAI chat page with HTTP 200: `handleRequest` ends with a catch-all `renderChatPage(chrome)`. So Google had no sitemap and no robots file.
2. **Worse: every page declared `<link rel="canonical" href="https://ottawaidealhomes.ca/">`.** It came from the scraped WordPress homepage `<head>` (`getSharedChrome()` → `stripPageSpecificHead()` removed title/og/twitter/description but not the canonical). That told Google every page (About, Search, all guides) was a duplicate of the homepage.

**Fix:**
- `stripPageSpecificHead()` now also strips `rel=canonical`.
- `ogTags()` (used by ~25 page renderers, takes a clean `path` with no query string) now emits `<link rel="canonical" href="${SITE_URL}${path}">`. Pages that don't call ogTags simply have no canonical (Google self-canonicalises). `/about/` → canonical `/about`; `/search?mlsId=…` → canonical `/search` (listing detail views are not separately indexable; accepted).
- HAI's ogTags path changed from `"/"` to `"/hai"` (the nav links `/hai`; `/` is the real homepage). Side effect by design: the catch-all HAI page on random unknown URLs now canonicalises to `/hai`.
- `robotsResponse()`: allow all, disallow `/admin`, `/api/`, `/search/api/`, `/blog/api/`, `/client-portal`, plus the Sitemap line.
- `sitemapResponse()`: built from `SITEMAP_STATIC_PATHS` (17 main pages) + `RESOURCE_TOPICS` + `RESOURCE_DETAIL_PAGES` + `COMMUNITY_DETAIL_PAGES`, deduped, so new guide/neighbourhood pages appear automatically. Excludes sign-in/account/confirm pages. No `lastmod` (no trustworthy dates). `/sitemap_index.xml`, `/wp-sitemap.xml` and `/sitemap.xml/` redirect 301 to `/sitemap.xml` (old WordPress/Jetpack addresses).
- Blog posts have no individual URLs on the Worker site (only `/blog`), so none are listed.

**Verified live:** all 79 sitemap URLs return 200 with their own title (not the HAI fallback) and exactly one canonical equal to their own URL.

**Still open (reported to the user, not done):** (a) submit the sitemap in Google Search Console, which only the user can do while signed in; (b) unknown URLs still return 200 + the HAI page (soft 404s) rather than a real 404; (c) `/blog` links to `https://oih-ai-search.roab81.workers.dev/consultation` (the workers.dev hostname leaking into the page, 4 times).

---
_Moved from Claude-HQ (`~/.claude/projects/-Users-roozbeh-NRGTech-Website-Code-Claude/memory/`) into this repo on 2026-12-03; paths that pointed into HQ now read `.claude/memory/`. Project: OIH._
