// /admin: the agent's private area. Leads, CRM, blog, testimonial moderation, own listings.
// One password (ADMIN_PASSWORD secret), an HMAC-signed session cookie, same-origin POSTs only.
import { SITE } from "./config.js";
import { esc, STYLE_VERSION } from "./layout.js";
import * as S from "./store.js";
import { listingPrice } from "./pages/extra.js";
import { googleReviews, clearReviewsCache } from "./reviews.js";
import * as B from "./blog.js";
import { trafficSnapshot } from "./analytics.js";
import { crmRoute, contactsTab, dueCount, CRM_CSS } from "./crm.js";

const COOKIE = "ss_admin", DAYS = 14;
const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
async function hmac(secret, msg) {
  const k = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", k, enc.encode(msg)));
}
// Compare via HMAC of both sides so timing doesn't leak how much of the value matched.
async function same(a, b, secret) { return (await hmac(secret, "cmp:" + a)) === (await hmac(secret, "cmp:" + b)); }

// The password starts as the ADMIN_PASSWORD secret set at deploy. Once the owner changes it in
// Settings, a salted PBKDF2 hash in the database takes over and the deploy-time one stops working.
const PW_ITER = 100000;
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function pbkdf2(password, salt) {
  const k = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  return b64(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: PW_ITER }, k, 256));
}
async function passwordOk(env, input) {
  const rec = await S.getSetting(env, "admin_password");
  if (rec) { const [salt, hash] = rec.split("."); return same(await pbkdf2(input, unb64(salt)), hash, env.ADMIN_PASSWORD); }
  return same(input, env.ADMIN_PASSWORD, env.ADMIN_PASSWORD);
}
async function setPassword(env, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  await S.setSetting(env, "admin_password", b64(salt) + "." + (await pbkdf2(password, salt)));
}
// Sessions are signed with a key that includes the current password record, so changing the
// password signs everyone else out.
async function sessionSig(env, exp) {
  const rec = (await S.getSetting(env, "admin_password")) || "deploy";
  return hmac((env.SETTINGS_KEY || "") + env.ADMIN_PASSWORD, "session:" + exp + ":" + rec);
}
async function signedIn(request, env) {
  const m = (request.headers.get("cookie") || "").match(new RegExp(COOKIE + "=(\\d+)\\.([0-9a-f]{64})"));
  if (!m || Number(m[1]) < Date.now()) return false;
  return same(m[2], await sessionSig(env, m[1]), env.ADMIN_PASSWORD);
}

const html = (body, status = 200, headers = {}) => new Response(body, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow", "x-frame-options": "DENY", ...headers } });
const redirect = (to, headers = {}) => new Response(null, { status: 303, headers: { location: to, ...headers } });

function shell(title, body, tab, due = 0) {
  const tabs = [["leads", "Leads"], ["contacts", due ? `Contacts <span class="a-badge">${due}</span>` : "Contacts"], ["blog", "Blog"], ["testimonials", "Testimonials"], ["listings", "Listings"], ["analytics", "Analytics"], ["settings", "Settings"]];
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow">
<title>${esc(title)} | Admin</title><link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/styles.css?v=${STYLE_VERSION}">
<style>
body{background:var(--soft)}.a-top{background:var(--ink);color:#fff;padding:14px 0}.a-top .wrap{display:flex;align-items:center;gap:20px;flex-wrap:wrap}
.a-top b{font:600 1.1rem var(--serif);margin-right:auto}.a-top a,.a-top button{color:#fff;text-decoration:none;font:500 .9rem var(--sans);background:none;border:0;cursor:pointer;padding:6px 12px;border-radius:999px}
.a-top a[aria-current]{background:rgba(255,255,255,.16)}.a-nav{display:flex;align-items:center;gap:4px;flex-wrap:wrap}
@media(max-width:820px){.a-top{padding:12px 0 8px}.a-top .wrap{flex-direction:column;align-items:stretch;gap:8px}.a-top b{margin:0}
.a-top .wrap>*{min-width:0;max-width:100%}.a-nav{flex-wrap:nowrap;overflow-x:auto;-webkit-overflow-scrolling:touch;scrollbar-width:none;width:100%;box-sizing:border-box;padding:0 0 4px}.a-nav::-webkit-scrollbar{display:none}.a-nav a,.a-nav button{white-space:nowrap;flex:none}}.a-main{padding:28px 0 60px}.a-card{background:#fff;border:1px solid var(--line);border-radius:14px;padding:20px;margin-bottom:14px}
.a-row{display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;align-items:flex-start}.a-meta{color:var(--muted);font-size:.85rem}
.pill{display:inline-block;font-size:.72rem;font-weight:600;text-transform:uppercase;letter-spacing:.06em;padding:2px 10px;border-radius:999px;background:var(--soft)}
.pill.pending,.pill.draft{background:#FFE58A;color:#5A4500}.pill.approved,.pill.active{background:#D9F0DF;color:#1D5B2E}.pill.sold,.pill.leased{background:#DDE6F5;color:#1F3B6B}
.a-actions{display:flex;gap:8px;flex-wrap:wrap}.a-actions form{display:inline}.btn-plain{background:#fff;color:var(--ink);box-shadow:inset 0 0 0 1px var(--line)}.btn-danger{background:#fff;color:#A1260D;box-shadow:inset 0 0 0 1px #E7B9AF}
.a-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:14px}@media(max-width:700px){.a-grid{grid-template-columns:1fr}}.a-grid .full{grid-column:1/-1}
.a-table{width:100%;border-collapse:collapse;font-size:.9rem}.a-table th{text-align:left;font-size:.72rem;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);padding:0 0 8px}.a-table td{padding:8px 0;border-top:1px solid var(--line);word-break:break-all}
.thumbs{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}.thumbs div{position:relative}.thumbs img{width:110px;height:82px;object-fit:cover;border-radius:8px;border:1px solid var(--line)}
.ed-bar{display:flex;gap:6px;flex-wrap:wrap;border:1px solid var(--line);border-bottom:0;border-radius:10px 10px 0 0;padding:8px;background:var(--soft)}
.ed-bar button{border:1px solid var(--line);background:#fff;border-radius:7px;padding:6px 11px;font:500 .85rem var(--sans);cursor:pointer;color:var(--ink)}.ed-bar button:hover{border-color:var(--ink)}
.ed{border:1px solid var(--line);border-radius:0 0 10px 10px;background:#fff;padding:18px 20px;min-height:340px;outline:0;line-height:1.7}.ed:focus{border-color:var(--ink)}
.ed h2{font-size:1.4rem;margin-top:1.2em}.ed h3{font-size:1.1rem;margin-top:1em}.ed img{border-radius:10px;margin:12px 0}.ed blockquote{border-left:3px solid var(--teal);margin:12px 0;padding:4px 16px;color:var(--ink-2)}
.cover-prev img{max-width:280px;border-radius:10px;border:1px solid var(--line);margin-top:8px}
.a-badge{display:inline-block;min-width:18px;padding:0 5px;border-radius:999px;background:var(--red);color:#fff;font-size:.7rem;line-height:18px;text-align:center;margin-left:2px}
${CRM_CSS}
.thumbs button{position:absolute;top:-6px;right:-6px;width:22px;height:22px;border-radius:50%;border:0;background:var(--ink);color:#fff;cursor:pointer;line-height:1}
</style></head><body>
<div class="a-top"><div class="wrap"><b>${esc(SITE.agent.name)} · Admin</b>
${tab ? `<nav class="a-nav" aria-label="Admin sections">` + tabs.map(([k, l]) => `<a href="/admin?tab=${k}"${tab === k ? ' aria-current="page"' : ""}>${l}</a>`).join("") + `<a href="/" target="_blank">View site</a><form method="post" action="/admin/logout" style="display:inline"><button>Sign out</button></form></nav>` : ""}
</div></div><div class="a-main"><div class="wrap">${body}</div></div>
<script>(function(){var n=document.querySelector('.a-nav'),c=n&&n.querySelector('[aria-current]');if(c)n.scrollLeft=Math.max(0,c.offsetLeft-n.clientWidth/2+c.offsetWidth/2);})();</script></body></html>`;
}

// Shown in Ottawa time (stored in UTC).
const fmt = (iso) => (iso ? new Date(iso).toLocaleString("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "");
const post = (action, label, cls = "btn-plain", confirmMsg = "") =>
  `<form method="post" action="${action}"${confirmMsg ? ` onsubmit="return confirm('${confirmMsg}')"` : ""}><button class="btn btn-sm ${cls}">${label}</button></form>`;

export async function handleAdmin(request, env, ctx, url, path) {
  if (!env.ADMIN_PASSWORD) return html(shell("Admin", `<div class="a-card"><h2>Admin isn't set up yet</h2><p>The admin password hasn't been configured for this site.</p></div>`), 503);
  const isPost = request.method === "POST";
  // "Secure" cookies are dropped on plain http by some browsers (Safari), which broke local sign-in.
  // Production is always https, so the flag is always set there.
  const secure = url.protocol === "https:" ? " Secure;" : "";
  if (isPost) { // same-origin only: blocks cross-site form posts
    const origin = request.headers.get("origin");
    if (origin && new URL(origin).host !== url.host) return new Response("Forbidden", { status: 403 });
  }

  if (path === "/admin/login" && isPost) {
    const f = await request.formData();
    if (!(await passwordOk(env, String(f.get("password") || "")))) {
      await new Promise((r) => setTimeout(r, 1200)); // slows password guessing
      return html(loginPage("That password isn't right."), 401);
    }
    const exp = Date.now() + DAYS * 864e5;
    return redirect("/admin", { "set-cookie": `${COOKIE}=${exp}.${await sessionSig(env, exp)}; Path=/admin; HttpOnly;${secure} SameSite=Strict; Max-Age=${DAYS * 86400}` });
  }
  if (!(await signedIn(request, env))) return isPost ? redirect("/admin") : html(loginPage());
  if (path === "/admin/logout" && isPost) return redirect("/admin", { "set-cookie": `${COOKIE}=; Path=/admin; HttpOnly;${secure} SameSite=Strict; Max-Age=0` });

  const due = await dueCount(env);
  const sh = (t, b, tb) => shell(t, b, tb, due);
  const crm = await crmRoute(request, env, url, path, { html, shell: sh, redirect, post });
  if (crm) return crm;

  let m;
  if (isPost) {
    if ((m = path.match(/^\/admin\/testimonials\/(\d+)\/(approve|hide|delete)$/))) {
      if (m[2] === "delete") await S.deleteTestimonial(env, m[1]); else await S.setTestimonialStatus(env, m[1], m[2] === "approve" ? "approved" : "hidden");
      return redirect("/admin?tab=testimonials");
    }
    if ((m = path.match(/^\/admin\/blog\/(\d+)\/delete$/))) { await B.deletePost(env, m[1]); return redirect("/admin?tab=blog"); }
    if ((m = path.match(/^\/admin\/blog(?:\/(\d+))?$/))) {
      const f = await request.formData();
      let id;
      try { id = await B.savePost(env, f, m[1]); } catch (e) { return html(sh("Blog post", `<p class="form-msg err">${esc(e.message)}</p><p><a href="javascript:history.back()">← Go back to your post</a></p>`, "blog"), 400); }
      return redirect(`/admin/blog/${id}?saved=1`);
    }
    if ((m = path.match(/^\/admin\/comments\/(\d+)\/(reply|delete)$/))) {
      const c = await B.commentById(env, m[1]);
      if (!c) return redirect("/admin?tab=blog");
      if (m[2] === "delete") await B.deleteComment(env, m[1]);
      else { const f = await request.formData(); await B.replyToComment(env, ctx, m[1], f.get("reply")); }
      return redirect(`/admin/blog/${c.post_id}/comments`);
    }
    if ((m = path.match(/^\/admin\/listings\/(\d+)\/delete$/))) { await S.deleteListing(env, m[1]); return redirect("/admin?tab=listings"); }
    if ((m = path.match(/^\/admin\/listings(?:\/(\d+))?$/))) {
      const f = await request.formData();
      try { await S.saveListing(env, f, m[1]); } catch (e) { return html(sh("Listing", `<p class="form-msg err">${esc(e.message)}</p><p><a href="javascript:history.back()">← Go back</a></p>`, "listings"), 400); }
      return redirect("/admin?tab=listings&saved=1");
    }
    if (path === "/admin/upload") return upload(request, env);
    if (path === "/admin/settings/password") {
      const f = await request.formData();
      const cur = String(f.get("current") || ""), nw = String(f.get("new") || ""), again = String(f.get("again") || "");
      let err = "";
      if (!(await passwordOk(env, cur))) { await new Promise((r) => setTimeout(r, 1200)); err = "Your current password isn't right."; }
      else if (nw.length < 10) err = "The new password needs at least 10 characters.";
      else if (nw !== again) err = "The two new passwords don't match.";
      else if (nw === cur) err = "The new password is the same as the current one.";
      if (err) return redirect("/admin?tab=settings&pwerr=" + encodeURIComponent(err));
      await setPassword(env, nw);
      const exp = Date.now() + DAYS * 864e5; // keep this browser signed in; every other session is now invalid
      return redirect("/admin?tab=settings&pwok=1", { "set-cookie": `${COOKIE}=${exp}.${await sessionSig(env, exp)}; Path=/admin; HttpOnly;${secure} SameSite=Strict; Max-Age=${DAYS * 86400}` });
    }
    if (path === "/admin/settings/google") {
      const f = await request.formData();
      try {
        if (f.get("remove") === "1") { await S.setSecretSetting(env, "google_places_api_key", ""); await S.setSecretSetting(env, "google_place_id", ""); }
        else {
          const k = String(f.get("google_places_api_key") || "").trim().slice(0, 200), pid = String(f.get("google_place_id") || "").trim().slice(0, 200);
          if (k) await S.setSecretSetting(env, "google_places_api_key", k);
          await S.setSecretSetting(env, "google_place_id", pid);
        }
        await clearReviewsCache();
      } catch (e) { return html(sh("Settings", `<p class="form-msg err">Could not save: ${esc(e.message)}</p><p><a href="/admin?tab=settings">← Back</a></p>`, "settings"), 500); }
      return redirect("/admin?tab=settings&saved=1");
    }
    return new Response("Not found", { status: 404 });
  }

  if (path === "/admin/blog/new") return html(sh("New post", postForm(null, false), "blog"));
  if ((m = path.match(/^\/admin\/blog\/(\d+)\/comments$/))) {
    const p = await B.postById(env, m[1]);
    return p ? html(sh("Comments", commentsView(p, await B.adminComments(env, p.id), !!(env.RESEND_API_KEY && env.MAIL_FROM)), "blog")) : redirect("/admin?tab=blog");
  }
  if ((m = path.match(/^\/admin\/blog\/(\d+)$/))) {
    const p = await B.postById(env, m[1]);
    return p ? html(sh("Edit post", postForm(p, url.searchParams.get("saved") === "1"), "blog")) : redirect("/admin?tab=blog");
  }
  if (path === "/admin/listings/new") return html(sh("New listing", listingForm(null), "listings"));
  if ((m = path.match(/^\/admin\/listings\/(\d+)$/))) {
    const l = await S.listingById(env, m[1]);
    return l ? html(sh("Edit listing", listingForm(l), "listings")) : redirect("/admin?tab=listings");
  }
  if (path !== "/admin") return redirect("/admin");

  const tab = ["leads", "contacts", "blog", "testimonials", "listings", "analytics", "settings"].includes(url.searchParams.get("tab")) ? url.searchParams.get("tab") : "leads";
  let body = "";
  if (tab === "leads") {
    const leads = await S.recentLeads(env);
    body = `<h1 style="font-size:1.8rem">Leads</h1><p class="a-meta">Every inquiry from the site, newest first. ${env.RESEND_API_KEY ? `Each one is also emailed to ${esc(env.LEAD_TO || SITE.agent.email)}.` : "Email alerts start once email sending is connected."} Each person is also added to <a href="/admin?tab=contacts">Contacts</a>.</p>` +
      (leads.length ? leads.map((l) => `<div class="a-card"><div class="a-row"><div><strong>${esc(l.name)}</strong> <span class="pill">${esc(l.kind)}</span><br>
        <a href="mailto:${esc(l.email)}">${esc(l.email)}</a>${l.phone ? ` · <a href="tel:${esc(l.phone)}">${esc(l.phone)}</a>` : ""}${l.listing_address ? `<br><span class="a-meta">About: ${esc(l.listing_address)}</span>` : ""}</div>
        <div class="a-meta">${fmt(l.created_at)}<br>${l.marketing_consent ? "Agreed to marketing emails" : "No marketing consent"}${l.contact_id ? `<br><a href="/admin/contacts/${l.contact_id}">Open contact →</a>` : ""}</div></div>
        ${l.message ? `<p style="margin:12px 0 0;white-space:pre-wrap">${esc(l.message)}</p>` : ""}</div>`).join("") : `<div class="a-card">No leads yet.</div>`);
  } else if (tab === "contacts") {
    body = await contactsTab(env, url);
  } else if (tab === "blog") {
    const ps = await B.allPosts(env);
    const waiting = ps.reduce((n, p) => n + p.unreplied, 0);
    body = `<div class="a-row" style="align-items:center"><h1 style="font-size:1.8rem;margin:0">Blog</h1><a class="btn" href="/admin/blog/new">New post</a></div>
      <p class="a-meta">Write and edit your articles here. Drafts are not shown on the site.${waiting ? ` <strong>${waiting} comment${waiting === 1 ? "" : "s"} waiting for a reply.</strong>` : ""}</p>` +
      (ps.length ? ps.map((p) => `<div class="a-card"><div class="a-row"><div><strong>${esc(p.title)}</strong> <span class="pill ${p.status === "published" ? "approved" : "draft"}">${esc(p.status)}</span><br>
        <span class="a-meta">${p.category ? esc(p.category) + " · " : ""}${p.published_at ? "Published " + fmt(p.published_at) : "Not published"} · ${p.likes} like${p.likes === 1 ? "" : "s"} · ${p.comments} comment${p.comments === 1 ? "" : "s"}${p.unreplied ? ` · <strong>${p.unreplied} to reply</strong>` : ""}</span></div>
        <div class="a-actions"><a class="btn btn-sm btn-plain" href="/admin/blog/${p.id}">Edit</a><a class="btn btn-sm btn-plain" href="/admin/blog/${p.id}/comments">Comments (${p.comments})</a>${p.status === "published" ? `<a class="btn btn-sm btn-plain" href="/blog/${esc(p.slug)}" target="_blank">View</a>` : ""}${post(`/admin/blog/${p.id}/delete`, "Delete", "btn-danger", "Delete this post and its comments permanently?")}</div></div></div>`).join("") : `<div class="a-card">No posts yet. Click "New post" to write your first one.</div>`);
  } else if (tab === "testimonials") {
    const ts = await S.allTestimonials(env);
    body = `<h1 style="font-size:1.8rem">Testimonials</h1><p class="a-meta">Testimonials left on your site. Nothing is public until you approve it. Google reviews are shown automatically and are managed on Google.</p>` +
      (ts.length ? ts.map((t) => `<div class="a-card"><div class="a-row"><div><strong>${esc(t.name)}</strong> <span class="pill ${esc(t.status)}">${esc(t.status)}</span> ${t.rating ? "★".repeat(t.rating) : ""}<br>
        <span class="a-meta">${esc(t.email || "")}${t.relation ? " · " + esc(t.relation) : ""} · ${fmt(t.created_at)}</span></div>
        <div class="a-actions">${t.status !== "approved" ? post(`/admin/testimonials/${t.id}/approve`, "Approve", "") : post(`/admin/testimonials/${t.id}/hide`, "Hide")}${post(`/admin/testimonials/${t.id}/delete`, "Delete", "btn-danger", "Delete this testimonial permanently?")}</div></div>
        <p style="margin:12px 0 0;white-space:pre-wrap">${esc(t.body)}</p></div>`).join("") : `<div class="a-card">No testimonials submitted yet.</div>`);
  } else if (tab === "analytics") {
    const days = url.searchParams.get("days") === "30" ? 30 : 7;
    const d = await trafficSnapshot(env, days);
    const max = Math.max(1, ...d.byDay.map((x) => x.count));
    const stat = (label, n) => `<div class="a-card" style="margin:0"><div class="a-meta">${label}</div><div style="font:600 1.9rem var(--serif);margin-top:4px">${Number(n).toLocaleString("en-CA")}</div></div>`;
    const label = (iso) => new Date(iso + "T12:00:00Z").toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "UTC" });
    const rows = (list, key) => list.length ? list.map((r) => `<tr><td>${esc(r[key] || "/")}</td><td style="text-align:right">${r.count.toLocaleString("en-CA")}</td></tr>`).join("") : `<tr><td colspan="2" class="a-meta">No data yet.</td></tr>`;
    body = `<div class="a-row" style="align-items:center"><h1 style="font-size:1.8rem;margin:0">Analytics</h1>
      <div class="a-actions"><a class="btn btn-sm ${days === 7 ? "" : "btn-plain"}" href="/admin?tab=analytics">Last 7 days</a><a class="btn btn-sm ${days === 30 ? "" : "btn-plain"}" href="/admin?tab=analytics&days=30">Last 30 days</a></div></div>
      <p class="a-meta">Visits to your website, counted by the site itself. No cookies are used and no personal information is stored.</p>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:14px;margin-bottom:24px">${stat(`Pageviews (${days} days)`, d.totalPageviews)}${stat(`Visits (${days} days)`, d.totalVisits)}${stat(`Leads (${days} days)`, d.leads)}</div>
      <h2 style="font-size:1.1rem">Pageviews by day</h2>
      <div class="a-card">${d.totalPageviews ? d.byDay.map((x) => `<div style="display:flex;align-items:center;gap:10px;margin-bottom:${days > 7 ? 4 : 8}px"><span style="width:60px;font-size:12px;color:var(--muted);flex:none">${label(x.date)}</span><div style="flex:1;background:var(--soft);border-radius:6px;overflow:hidden;height:${days > 7 ? 12 : 18}px"><div style="width:${Math.round((x.count / max) * 100)}%;background:var(--ink);height:100%"></div></div><span style="width:40px;font-size:12px;text-align:right;flex:none">${x.count}</span></div>`).join("") : `<p class="a-meta" style="margin:0">No visits recorded yet. Numbers appear here as soon as people visit your site.</p>`}</div>
      <div class="a-grid"><div><h2 style="font-size:1.1rem">Top pages</h2><div class="a-card"><table class="a-table"><thead><tr><th>Page</th><th style="text-align:right">Views</th></tr></thead><tbody>${rows(d.topPages, "path")}</tbody></table></div></div>
      <div><h2 style="font-size:1.1rem">Where visitors came from</h2><div class="a-card"><table class="a-table"><thead><tr><th>Website</th><th style="text-align:right">Visits</th></tr></thead><tbody>${rows(d.referrers, "host")}</tbody></table><p class="a-meta" style="margin:10px 0 0">Visitors who typed your address or used a bookmark aren't listed here.</p></div></div></div>`;
  } else if (tab === "settings") {
    const hasKey = !!(env.GOOGLE_PLACES_API_KEY || (await S.getSecretSetting(env, "google_places_api_key")));
    const pid = (await S.getSecretSetting(env, "google_place_id")) || "";
    const g = hasKey ? await googleReviews(env, ctx, { fresh: true }) : null;
    body = `<h1 style="font-size:1.8rem">Settings</h1>${url.searchParams.get("saved") ? `<p class="form-msg ok">Saved.</p>` : ""}
    <div class="a-card"><h2 style="font-size:1.3rem">Google reviews</h2>
      <p class="a-meta">Shows your Google reviews on your website, updated automatically. Paste the API key from your Google Cloud account here. It is stored encrypted and is never shown again.</p>
      ${!hasKey ? `<p><span class="pill pending">Not connected</span> Your site shows your rating and a link to Google until a key is added.</p>`
        : g.live ? `<p><span class="pill approved">Connected</span> Google returned a rating of <strong>${esc(g.rating)}</strong> from ${esc(g.count)} reviews, and ${g.reviews.length} review${g.reviews.length === 1 ? "" : "s"} to display.</p>`
        : `<p><span class="pill pending">Key saved, but not working</span></p><p class="form-msg err">${esc(g.error || "Unknown error")}</p>`}
      <form class="form" method="post" action="/admin/settings/google" style="margin-top:14px">
        <label>Google API key${hasKey ? " (leave empty to keep the current key)" : ""}<input type="password" name="google_places_api_key" autocomplete="off" placeholder="AIza…"${hasKey ? "" : " required"}></label>
        <label>Place ID (optional)<input name="google_place_id" value="${esc(pid)}" autocomplete="off" placeholder="ChIJ…"></label>
        <p class="a-meta" style="margin:0">Only needed if the wrong business shows up. Without it, your profile is found by name and address.</p>
        <button class="btn">Save and test</button>
      </form>
      ${hasKey && !env.GOOGLE_PLACES_API_KEY ? `<div style="margin-top:12px">${post("/admin/settings/google?remove=1", "Remove key", "btn-danger", "Remove the Google key? Your site will go back to showing only your rating and a link.").replace('<button', '<input type="hidden" name="remove" value="1"><button')}</div>` : ""}
    </div>
    <div class="a-card"><h2 style="font-size:1.3rem">Admin password</h2>
      <p class="a-meta">Changing it signs out every other device.</p>
      ${url.searchParams.get("pwok") ? `<p class="form-msg ok">Your password has been changed.</p>` : ""}${url.searchParams.get("pwerr") ? `<p class="form-msg err">${esc(url.searchParams.get("pwerr"))}</p>` : ""}
      <form class="form" method="post" action="/admin/settings/password">
        <label>Current password<input type="password" name="current" required autocomplete="current-password"></label>
        <label>New password (at least 10 characters)<input type="password" name="new" required minlength="10" autocomplete="new-password"></label>
        <label>New password again<input type="password" name="again" required minlength="10" autocomplete="new-password"></label>
        <button class="btn">Change password</button>
      </form>
    </div>`;
  } else {
    const ls = await S.allListings(env);
    body = `<div class="a-row" style="align-items:center"><h1 style="font-size:1.8rem;margin:0">Listings</h1><a class="btn" href="/admin/listings/new">Add a listing</a></div>
      <p class="a-meta">Your own listings. "Draft" and "Hidden" are not shown on the site. Mark a listing Sold or Leased to move it to the "Recently sold" section.</p>
      ${url.searchParams.get("saved") ? `<p class="form-msg ok">Saved.</p>` : ""}` +
      (ls.length ? ls.map((l) => `<div class="a-card"><div class="a-row"><div style="display:flex;gap:14px">${l.photos[0] ? `<img src="${esc(l.photos[0])}" alt="" style="width:96px;height:72px;object-fit:cover;border-radius:8px">` : ""}
        <div><strong>${esc(l.address)}</strong> <span class="pill ${esc(l.status)}">${esc(l.status)}</span><br><span class="a-meta">${listingPrice(l)}${l.city ? " · " + esc(l.city) : ""}${l.mls_number ? " · MLS® " + esc(l.mls_number) : ""} · ${l.photos.length} photo${l.photos.length === 1 ? "" : "s"} · updated ${fmt(l.updated_at)}</span></div></div>
        <div class="a-actions"><a class="btn btn-sm btn-plain" href="/admin/listings/${l.id}">Edit</a>${["active", "sold", "leased"].includes(l.status) ? `<a class="btn btn-sm btn-plain" href="/listings/${esc(l.slug)}" target="_blank">View</a>` : ""}${post(`/admin/listings/${l.id}/delete`, "Delete", "btn-danger", "Delete this listing permanently?")}</div></div></div>`).join("") : `<div class="a-card">No listings yet. Click "Add a listing" to create your first one.</div>`);
  }
  return html(sh(tab[0].toUpperCase() + tab.slice(1), body, tab));
}

function loginPage(error = "") {
  return shell("Sign in", `<div class="a-card" style="max-width:420px;margin:40px auto"><h1 style="font-size:1.6rem">Sign in</h1>
  ${error ? `<p class="form-msg err">${esc(error)}</p>` : ""}
  <form class="form" method="post" action="/admin/login"><label>Password<input type="password" name="password" required autofocus autocomplete="current-password"></label><button class="btn">Sign in</button></form></div>`, null);
}

function commentsView(p, comments, emailOn) {
  return `<p class="a-meta"><a href="/admin?tab=blog">← Blog</a></p><h1 style="font-size:1.6rem">Comments on "${esc(p.title)}"</h1>
  <p class="a-meta">Your reply appears publicly under the comment, marked "Author". ${emailOn ? "If the reader left an email address, they also get your reply by email." : "Email notifications to readers start once email sending is connected."}</p>` +
  (comments.length ? comments.map((c) => `<div class="a-card"><div class="a-row"><div><strong>${esc(c.name)}</strong> ${c.reply_body ? `<span class="pill approved">replied</span>` : `<span class="pill pending">needs reply</span>`}<br>
    <span class="a-meta">${c.email ? `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a> · ` : "No email left · "}${fmt(c.created_at)}</span></div>
    <div class="a-actions">${post(`/admin/comments/${c.id}/delete`, "Delete comment", "btn-danger", "Delete this comment permanently?")}</div></div>
    <p style="margin:12px 0;white-space:pre-wrap">${esc(c.body)}</p>
    <form class="form" method="post" action="/admin/comments/${c.id}/reply" style="max-width:none"><label>${c.reply_body ? "Your reply (edit and save to change it; clear it to remove it)" : "Your reply"}<textarea name="reply" maxlength="2000" style="min-height:90px">${esc(c.reply_body || "")}</textarea></label>
    <div><button class="btn btn-sm">${c.reply_body ? "Update reply" : "Post reply"}</button></div></form></div>`).join("") : `<div class="a-card">No comments on this post yet.</div>`);
}

function postForm(p, saved) {
  const v = (k) => esc(p && p[k] != null ? p[k] : "");
  return `<p class="a-meta"><a href="/admin?tab=blog">← Blog</a></p><h1 style="font-size:1.8rem">${p ? "Edit post" : "New post"}</h1>
${saved ? `<p class="form-msg ok">Saved.${p && p.status === "published" ? ` <a href="/blog/${esc(p.slug)}" target="_blank">View it on your site</a>` : " This post is a draft and is not on your site yet."}</p>` : ""}
<form class="a-card" method="post" action="/admin/blog${p ? "/" + p.id : ""}" id="postForm"><div class="a-grid form" style="max-width:none">
  <label class="full">Title<input name="title" required maxlength="160" value="${v("title")}"></label>
  <label>Category<input name="category" maxlength="40" list="cats" value="${v("category")}" placeholder="Buying, Selling, Neighbourhoods…"><datalist id="cats"><option>Buying<option>Selling<option>Neighbourhoods<option>Investing<option>Market updates</datalist></label>
  <label>Status<select name="status"><option value="draft"${!p || p.status !== "published" ? " selected" : ""}>Draft (not on your site)</option><option value="published"${p && p.status === "published" ? " selected" : ""}>Published</option></select></label>
  <label class="full">Short summary (shown on the blog page and in Google; optional)<input name="excerpt" maxlength="300" value="${v("excerpt")}"></label>
  <div class="full"><strong style="font-size:.9rem">Cover photo</strong> <span class="a-meta">Optional. Shown at the top of the post and on its card.</span>
    <p style="margin:8px 0 0"><input type="file" id="coverPick" accept="image/*"> <button type="button" class="btn btn-sm btn-plain" id="coverClear">Remove photo</button> <span class="a-meta" id="coverMsg"></span></p>
    <div class="cover-prev" id="coverPrev"></div><input type="hidden" name="cover" id="cover" value="${v("cover")}"></div>
  <div class="full"><strong style="font-size:.9rem">Article</strong>
    <div class="ed-bar" style="margin-top:8px"><button type="button" data-cmd="bold"><b>B</b></button><button type="button" data-cmd="italic"><i>I</i></button><button type="button" data-block="h2">Heading</button><button type="button" data-block="h3">Subheading</button><button type="button" data-block="p">Paragraph</button><button type="button" data-cmd="insertUnorderedList">• List</button><button type="button" data-cmd="insertOrderedList">1. List</button><button type="button" data-block="blockquote">Quote</button><button type="button" id="edLink">Link</button><button type="button" id="edImg">Photo</button><button type="button" data-cmd="removeFormat">Clear format</button><input type="file" id="edImgPick" accept="image/*" hidden></div>
    <div class="ed prose" id="ed" contenteditable="true" style="max-width:none">${p ? p.body : "<p></p>"}</div>
    <textarea name="body" id="body" hidden></textarea></div>
  <div class="full"><button class="btn">Save post</button> <span class="a-meta">Choose "Published" above to put it on your site.</span></div>
</div></form>
<script>
(function(){
  var ed=document.getElementById('ed'),form=document.getElementById('postForm');
  document.execCommand('defaultParagraphSeparator',false,'p');
  function cmd(c,v){ed.focus();document.execCommand(c,false,v||null);}
  [].forEach.call(document.querySelectorAll('.ed-bar [data-cmd]'),function(b){b.addEventListener('click',function(){cmd(b.getAttribute('data-cmd'));});});
  [].forEach.call(document.querySelectorAll('.ed-bar [data-block]'),function(b){b.addEventListener('click',function(){cmd('formatBlock','<'+b.getAttribute('data-block')+'>');});});
  document.getElementById('edLink').addEventListener('click',function(){var u=prompt('Paste the web address (starting with https://)');if(u&&(u.indexOf('https://')===0||u.indexOf('http://')===0||u.indexOf('/')===0||u.indexOf('mailto:')===0))cmd('createLink',u);else if(u)alert('Links must start with https://');});
  // pasted text comes in as plain text, so formatting from Word or other sites doesn't sneak in
  ed.addEventListener('paste',function(e){e.preventDefault();var t=(e.clipboardData||window.clipboardData).getData('text/plain');document.execCommand('insertText',false,t);});
  function shrink(file){return new Promise(function(res,rej){var im=new Image();im.onload=function(){var s=Math.min(1,1800/Math.max(im.width,im.height)),c=document.createElement('canvas');
    c.width=Math.round(im.width*s);c.height=Math.round(im.height*s);c.getContext('2d').drawImage(im,0,0,c.width,c.height);c.toBlob(function(b){b?res(b):rej(new Error('could not read the photo'));},'image/jpeg',0.84);};
    im.onerror=function(){rej(new Error('that file is not a photo'));};im.src=URL.createObjectURL(file);});}
  function upload(file){return shrink(file).then(function(blob){return fetch('/admin/upload',{method:'POST',headers:{'content-type':'image/jpeg'},body:blob});}).then(function(r){return r.json();}).then(function(j){if(!j.url)throw new Error(j.error||'upload failed');return j.url;});}
  var pick=document.getElementById('edImgPick');
  document.getElementById('edImg').addEventListener('click',function(){pick.click();});
  pick.addEventListener('change',function(){if(!pick.files[0])return;upload(pick.files[0]).then(function(u){cmd('insertImage',u);}).catch(function(e){alert('Could not add the photo: '+e.message);});pick.value='';});
  var cover=document.getElementById('cover'),prev=document.getElementById('coverPrev'),cmsg=document.getElementById('coverMsg');
  function showCover(){prev.innerHTML='';if(cover.value){var im=document.createElement('img');im.src=cover.value;prev.appendChild(im);}}
  document.getElementById('coverPick').addEventListener('change',function(e){if(!e.target.files[0])return;cmsg.textContent='Uploading…';upload(e.target.files[0]).then(function(u){cover.value=u;showCover();cmsg.textContent='Added. Save the post to keep it.';}).catch(function(err){cmsg.textContent='Could not upload: '+err.message;});e.target.value='';});
  document.getElementById('coverClear').addEventListener('click',function(){cover.value='';showCover();cmsg.textContent='';});
  showCover();
  form.addEventListener('submit',function(){document.getElementById('body').value=ed.innerHTML;});
})();
</script>`;
}

function listingForm(l) {
  const v = (k) => esc(l && l[k] != null ? l[k] : "");
  const sel = (name, opts, cur) => `<select name="${name}">${opts.map(([val, label]) => `<option value="${val}"${cur === val ? " selected" : ""}>${label}</option>`).join("")}</select>`;
  return `<p class="a-meta"><a href="/admin?tab=listings">← Listings</a></p><h1 style="font-size:1.8rem">${l ? "Edit listing" : "Add a listing"}</h1>
<form class="a-card" method="post" action="/admin/listings${l ? "/" + l.id : ""}"><div class="a-grid form" style="max-width:none">
  <label class="full">Address<input name="address" required maxlength="160" value="${v("address")}" placeholder="93 Beaver Ridge"></label>
  <label>City<input name="city" maxlength="80" value="${l ? v("city") : "Ottawa"}"></label>
  <label>Postal code<input name="postal" maxlength="12" value="${v("postal")}"></label>
  <label>Status${sel("status", [["active", "Active (shown on site)"], ["draft", "Draft (not shown)"], ["sold", "Sold"], ["leased", "Leased"], ["hidden", "Hidden"]], l ? l.status : "active")}</label>
  <label>For sale or for lease${sel("deal", [["sale", "For sale"], ["lease", "For lease (price per month)"]], l ? l.deal : "sale")}</label>
  <label>Price ($)<input name="price" inputmode="numeric" value="${v("price")}" placeholder="965000"></label>
  <label>Property type<input name="type" maxlength="60" value="${v("type")}" placeholder="Single Family, Condo, Commercial…"></label>
  <label>Bedrooms<input name="beds" inputmode="decimal" value="${v("beds")}"></label>
  <label>Bathrooms<input name="baths" inputmode="decimal" value="${v("baths")}"></label>
  <label>Living area (sq ft)<input name="sqft" inputmode="numeric" value="${v("sqft")}"></label>
  <label>MLS® number<input name="mls_number" maxlength="30" value="${v("mls_number")}" placeholder="X13840248"></label>
  <label class="full">Link to the full listing (your Royal LePage page or REALTOR.ca)<input name="external_url" type="url" maxlength="500" value="${v("external_url")}" placeholder="https://"></label>
  <label class="full">Description<textarea name="description" maxlength="6000" style="min-height:160px">${v("description")}</textarea></label>
  <div class="full"><strong style="font-size:.9rem">Photos</strong> <span class="a-meta">The first photo is the cover. Photos are resized automatically.</span>
    <div class="thumbs" id="thumbs"></div>
    <p style="margin:10px 0 0"><input type="file" id="pick" accept="image/*" multiple> <span class="a-meta" id="upmsg"></span></p>
    <textarea name="photos" id="photos" hidden>${esc(l ? l.photos.join("\n") : "")}</textarea></div>
  <div class="full"><button class="btn">Save listing</button></div>
</div></form>
<script>
(function(){
  var ta=document.getElementById('photos'),box=document.getElementById('thumbs'),msg=document.getElementById('upmsg');
  function list(){return ta.value.split(/\\s+/).filter(Boolean);}
  function draw(){box.innerHTML='';list().forEach(function(u,i){var d=document.createElement('div'),im=document.createElement('img'),b=document.createElement('button');
    im.src=u;b.type='button';b.textContent='×';b.title='Remove photo';b.onclick=function(){var a=list();a.splice(i,1);ta.value=a.join('\\n');draw();};d.appendChild(im);d.appendChild(b);box.appendChild(d);});}
  function shrink(file){return new Promise(function(res,rej){var im=new Image();im.onload=function(){var s=Math.min(1,1800/Math.max(im.width,im.height)),c=document.createElement('canvas');
    c.width=Math.round(im.width*s);c.height=Math.round(im.height*s);c.getContext('2d').drawImage(im,0,0,c.width,c.height);c.toBlob(function(b){b?res(b):rej(new Error('convert'));},'image/jpeg',0.84);};
    im.onerror=function(){rej(new Error('not an image'));};im.src=URL.createObjectURL(file);});}
  document.getElementById('pick').addEventListener('change',async function(e){var files=[].slice.call(e.target.files),done=0;
    for(var i=0;i<files.length;i++){msg.textContent='Uploading '+(i+1)+' of '+files.length+'…';
      try{var blob=await shrink(files[i]);var r=await fetch('/admin/upload',{method:'POST',headers:{'content-type':'image/jpeg'},body:blob});var j=await r.json();
        if(j.url){ta.value=list().concat([j.url]).join('\\n');draw();done++;}else throw new Error(j.error||'upload failed');}
      catch(err){msg.textContent='Could not upload '+files[i].name+': '+err.message;return;}}
    msg.textContent=done+' photo'+(done===1?'':'s')+' added. Click "Save listing" to keep them.';e.target.value='';});
  draw();
})();
</script>`;
}

async function upload(request, env) {
  if (!env.MEDIA) return Response.json({ error: "Photo storage isn't set up." }, { status: 503 });
  const buf = await request.arrayBuffer();
  if (buf.byteLength < 500 || buf.byteLength > 4 * 1024 * 1024) return Response.json({ error: "Photo is too large (max 4 MB after resizing)." }, { status: 400 });
  const b = new Uint8Array(buf.slice(0, 3));
  if (!(b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff)) return Response.json({ error: "Only JPEG photos are accepted." }, { status: 400 });
  const key = "l/" + Date.now().toString(36) + "-" + hex(crypto.getRandomValues(new Uint8Array(6))) + ".jpg";
  await env.MEDIA.put(key, buf, { metadata: { contentType: "image/jpeg" } });
  return Response.json({ url: "/media/u/" + key });
}

// Public: serves an uploaded photo. Keys are random and immutable, so they cache for a year.
export async function serveMedia(env, key) {
  if (!env.MEDIA || !/^l\/[a-z0-9-]+\.jpg$/.test(key)) return new Response("Not found", { status: 404 });
  const { value, metadata } = await env.MEDIA.getWithMetadata(key, { type: "arrayBuffer" });
  if (!value) return new Response("Not found", { status: 404 });
  return new Response(value, { headers: { "content-type": (metadata && metadata.contentType) || "image/jpeg", "cache-control": "public, max-age=31536000, immutable" } });
}
