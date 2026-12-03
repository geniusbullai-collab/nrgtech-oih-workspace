/* ---------- Brand kit + email signature (2026-11-10) ----------
   Tenant-level brand (name, tagline, colours, fonts, logo, mark, app icon, any uploaded brand file) lives in ag_tenants.settings_json.brand;
   the binary files sit in the FILES bucket under brand/<tenantId>/<name> and are served publicly at https://app.nrgtech.ca/brand/<tenantId>/<name>
   (logos in emails need a public URL). The email signature is per USER (each teammate has their own name, title and phone) in
   ag_users.sig_json, either generated from a table-based template in the tenant's brand colours, uploaded (image or .html), or pasted.
   Every email NRG Agent sends from the agent's mailbox (agMailSend: new, reply, reply with files, autopilot first replies) gets the
   signature appended. "Create my brand kit" asks Sonnet 5.5 for a palette, type pairing, a vector mark, wordmark spec and voice; the
   browser composes the PNGs (logo, profile picture, covers, app icon) from the mark + the real Google font, so email and social get
   rasters that every client renders. Ottawa Ideal Homes (tenant 1) is seeded with its existing kit and Narges's existing signature. */
const AG_BRAND_MAX = 8 * 1024 * 1024;
const AG_BRAND_TYPES = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", svg: "image/svg+xml", gif: "image/gif", ico: "image/x-icon", pdf: "application/pdf", ttf: "font/ttf", otf: "font/otf", woff: "font/woff", woff2: "font/woff2", zip: "application/zip", ai: "application/postscript", eps: "application/postscript" };
const AG_BRAND_IMAGE_EXT = ["png", "jpg", "jpeg", "webp", "svg", "gif"];
const AG_BRAND_RASTER_EXT = ["png", "jpg", "jpeg", "gif"];
const AG_BRAND_ICONS = ["icon-512.png", "icon-192.png", "icon-180.png"];
const AG_BRAND_KINDS = ["logo", "mark", "siglogo", "icon", "font", "file"];
const AG_BRAND_MODEL = "claude-sonnet-5-5";
const AG_BRAND_RUNS_PER_DAY = 5;
const AG_SIG_LAYOUTS = ["classic", "stacked", "minimal"];
const AG_SIG_MAX_HTML = 30000;
const AG_SIG_IMAGE_MAX = 2 * 1024 * 1024;
const AG_BRAND_DEFAULT_COLORS = { primary: "#1f7d90", accent: "#6b79d6", ink: "#13131a", muted: "#6b6e7a", surface: "#ffffff" };

function agBrandName(name) { return /^[a-z0-9][a-z0-9._-]{0,80}$/i.test(String(name || "")) ? String(name) : null; }
function agBrandExt(name) { return String(name || "").split(".").pop().toLowerCase(); }
function agBrandUrl(tenantId, name) { return "https://" + AG_HOST + "/brand/" + tenantId + "/" + name; }
function agBrandKey(tenantId, name) { return "brand/" + tenantId + "/" + name; }
function agHexOk(v) { return /^#[0-9a-f]{6}$/i.test(String(v || "")); }
function agHex(v, fallback) { return agHexOk(v) ? String(v).toLowerCase() : fallback; }
function agFontName(v) { const s = agClip(v, 60).replace(/[^A-Za-z0-9 +\-]/g, ""); return s; }
function agGoogleCss(fonts) {
  const fams = [];
  if (fonts.heading) fams.push("family=" + encodeURIComponent(fonts.heading).replace(/%20/g, "+") + ":wght@400;500;600;700;800");
  if (fonts.body && fonts.body !== fonts.heading) fams.push("family=" + encodeURIComponent(fonts.body).replace(/%20/g, "+") + ":wght@400;500;600;700");
  return fams.length ? "https://fonts.googleapis.com/css2?" + fams.join("&") + "&display=swap" : "";
}
/* The tenant's brand with every field present (defaults where nothing is set yet). */
function agBrand(tenant) {
  const ts = agTenantSettings(tenant);
  const b = ts.brand && typeof ts.brand === "object" ? ts.brand : {};
  const colors = {};
  Object.keys(AG_BRAND_DEFAULT_COLORS).forEach(function(k) { colors[k] = agHex(b.colors && b.colors[k], ""); });
  const fonts = { heading: agFontName(b.fonts && b.fonts.heading), body: agFontName(b.fonts && b.fonts.body) };
  fonts.google_css = agGoogleCss(fonts);
  return { name: agClip(b.name, 120) || tenant.name, tagline: agClip(b.tagline, 200), colors: colors, fonts: fonts, voice: agClip(b.voice, 600),
    logo: b.logo || null, mark: b.mark || null, siglogo: b.siglogo || null, icon: b.icon || null, files: Array.isArray(b.files) ? b.files : [], kit: b.kit || null, runs: Array.isArray(b.runs) ? b.runs : [], updated_at: b.updated_at || null, seeded: b.seeded || null };
}
async function agBrandSave(env, tenant, brand) {
  const ts = agTenantSettings(tenant);
  brand.updated_at = agNow();
  delete brand.fonts.google_css; /* derived */
  ts.brand = brand;
  await agTenantSettingsSave(env, tenant, ts);
  brand.fonts.google_css = agGoogleCss(brand.fonts);
  return brand;
}
/* What the app needs on every load (top bar mark, manifest + icon links). */
function agBrandPublic(tenant) {
  if (!tenant) return null;
  const b = agBrand(tenant);
  const col = {}; Object.keys(b.colors).forEach(function(k) { col[k] = b.colors[k] || AG_BRAND_DEFAULT_COLORS[k]; });
  return { name: b.name, mark_url: b.mark ? b.mark.url : b.logo ? b.logo.url : null, icon: !!(b.icon && b.icon.on), primary: col.primary, has_kit: !!b.kit, fonts: b.fonts };
}
/* SVG that may come from a user upload or from the model: no scripts, handlers, embedded images, foreign objects or external references.
   Adds width/height from the viewBox when missing so <img> and canvas know its size. Returns null when it isn't acceptable. */
function agSvgSafe(svgIn) {
  let svg = String(svgIn || "").replace(/^﻿/, "").replace(/<\?xml[^>]*>/gi, "").replace(/<!DOCTYPE[^>]*>/gi, "").trim();
  if (!/^<svg[\s>]/i.test(svg) || !/<\/svg>\s*$/i.test(svg) || svg.length > 60000) return null;
  if (/<script|<foreignObject|<image|<iframe|<object|<embed|<link|<meta|javascript:|data:text\/html|\bon[a-z]+\s*=|<!ENTITY|<use[^>]+href\s*=\s*["']?\s*(https?:|\/\/)/i.test(svg)) return null;
  if (/\bhref\s*=\s*["']?\s*(https?:|\/\/|data:)/i.test(svg) || /url\(\s*["']?\s*(https?:|\/\/)/i.test(svg)) return null;
  if (!/\sxmlns\s*=/.test(svg.slice(0, 300))) svg = svg.replace(/^<svg/i, "<svg xmlns=\"http://www.w3.org/2000/svg\"");
  const open = /^<svg[^>]*>/i.exec(svg); if (!open) return null;
  const vb = /viewBox\s*=\s*["']\s*([-\d.]+)[\s,]+([-\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)\s*["']/i.exec(open[0]);
  if (!vb) return null;
  let head = open[0];
  if (!/\sheight\s*=/.test(head)) head = head.replace(/^<svg/i, "<svg height=\"" + vb[4] + "\"");
  if (!/\swidth\s*=/.test(head)) head = head.replace(/^<svg/i, "<svg width=\"" + vb[3] + "\"");
  return head + svg.slice(open[0].length);
}
/* Signature HTML the user uploaded or pasted: table/inline-style email markup only. */
function agSigHtmlSafe(htmlIn) {
  let s = String(htmlIn || "").slice(0, 200000);
  const body = /<body[^>]*>([\s\S]*?)<\/body>/i.exec(s); if (body) s = body[1];
  s = s.replace(/<!--[\s\S]*?-->/g, "").replace(/<\/?(script|iframe|object|embed|link|meta|form|input|button|textarea|select|video|audio|svg|math|base|frame|frameset|applet|style|title|head|html|body)[^>]*>/gi, "");
  s = s.replace(/\s(on[a-z]+)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "").replace(/(href|src)\s*=\s*("|')?\s*javascript:[^"'>\s]*("|')?/gi, "$1=\"#\"");
  s = s.replace(/url\(\s*["']?\s*javascript:[^)]*\)/gi, "none").replace(/expression\s*\(/gi, "(");
  s = s.trim();
  if (!s || s.length > AG_SIG_MAX_HTML) return null;
  return s;
}
function agSigTelHref(phone) { const d = String(phone || "").replace(/[^\d+]/g, ""); return d ? "tel:" + (d[0] === "+" ? d : d.length === 10 ? "+1" + d : d) : ""; }
function agSigSiteHref(site) { const s = agClip(site, 200); if (!s) return ""; return /^https?:\/\//i.test(s) ? s : "https://" + s; }
function agSigSiteText(site) { return agSigSiteHref(site).replace(/^https?:\/\//i, "").replace(/\/$/, ""); }
/* The signature's facts: the agent's row plus their saved fields. */
function agSigGet(user) {
  let s = {}; try { s = user.sig_json ? JSON.parse(user.sig_json) : {}; } catch (e) { s = {}; }
  const f = s.fields && typeof s.fields === "object" ? s.fields : {};
  return { mode: ["generated", "upload", "html", "none"].indexOf(s.mode) >= 0 ? s.mode : "unset", layout: AG_SIG_LAYOUTS.indexOf(s.layout) >= 0 ? s.layout : "classic",
    fields: { title: agClip(f.title, 80), phone: agClip(f.phone, 40), website: agClip(f.website, 200), address: agClip(f.address, 160), extra: agClip(f.extra, 160) },
    html: typeof s.html === "string" ? s.html.slice(0, AG_SIG_MAX_HTML) : "", image: s.image && s.image.url ? s.image : null, updated_at: s.updated_at || null };
}
async function agSigSave(env, user, sig) {
  sig.updated_at = agNow();
  user.sig_json = JSON.stringify(sig);
  await env.DB.prepare("UPDATE ag_users SET sig_json = ? WHERE id = ?").bind(user.sig_json, user.id).run();
  return sig;
}
/* Email-client-safe signature from the template: tables, inline styles, a hosted raster logo (never SVG), web font with Arial fallback.
   The classic layout is the one Ottawa Ideal Homes already sends (logo left of a vertical rule). */
function agSigRender(layout, fields, user, brand) {
  const name = agClip(user.name, 120) || agClip(user.email, 120);
  const primary = brand.colors.primary || AG_BRAND_DEFAULT_COLORS.primary, muted = brand.colors.muted || "#6e6e73", ink = brand.colors.ink || "#3a3a3c", line = brand.colors.accent && layout === "stacked" ? brand.colors.accent : primary, hair = "#d2d2d7";
  const font = (brand.fonts.body ? "'" + brand.fonts.body + "'," : brand.fonts.heading ? "'" + brand.fonts.heading + "'," : "Inter,") + "Arial,Helvetica,sans-serif";
  const logo = (brand.siglogo && brand.siglogo.url) || (brand.mark && AG_BRAND_RASTER_EXT.indexOf(agBrandExt(brand.mark.name)) >= 0 ? brand.mark.url : null) || (brand.logo && AG_BRAND_RASTER_EXT.indexOf(agBrandExt(brand.logo.name)) >= 0 ? brand.logo.url : null);
  const title = fields.title || "REALTOR&reg;";
  const titleLine = agEsc(title).replace(/&amp;reg;/g, "&reg;").replace(/®/g, "&reg;") + (brand.name && brand.name !== (user.brokerage || "") ? " &middot; " + agEsc(brand.name) : "");
  const brokerage = agClip(user.brokerage, 160);
  const tel = agSigTelHref(fields.phone), site = agSigSiteHref(fields.website);
  const bits = [];
  if (fields.phone) bits.push("<a href=\"" + agEsc(tel) + "\" style=\"color:" + primary + ";text-decoration:none;\">" + agEsc(fields.phone) + "</a>");
  bits.push("<a href=\"mailto:" + agEsc(user.email) + "\" style=\"color:" + primary + ";text-decoration:none;\">" + agEsc(user.email) + "</a>");
  const bits2 = [];
  if (site) bits2.push("<a href=\"" + agEsc(site) + "\" style=\"color:" + primary + ";text-decoration:none;\">" + agEsc(agSigSiteText(fields.website)) + "</a>");
  if (fields.address) bits2.push(agEsc(fields.address));
  const dot = "<span style=\"color:" + hair + ";\">&nbsp;&middot;&nbsp;</span>";
  const contact = "<p style=\"margin:0;font-size:12.5px;line-height:1.7;color:" + ink + ";\">" + bits.join(dot) + (bits2.length ? "<br />" + bits2.join(dot) : "") + (fields.extra ? "<br />" + agEsc(fields.extra) : "") + "</p>";
  const nameP = "<p style=\"margin:0;font-size:15px;font-weight:700;color:" + primary + ";letter-spacing:-0.01em;line-height:1.3;\">" + agEsc(name) + "</p>";
  const titleP = "<p style=\"margin:2px 0 0 0;font-size:12.5px;color:" + muted + ";line-height:1.5;\">" + titleLine + "</p>";
  const brokP = brokerage ? "<p style=\"margin:0 0 8px 0;font-size:12.5px;color:" + muted + ";line-height:1.5;\">" + agEsc(brokerage) + "</p>" : "<p style=\"margin:0 0 8px 0;font-size:1px;line-height:1px;\">&nbsp;</p>";
  const img = function(size) { return logo ? "<img src=\"" + agEsc(logo) + "\" width=\"" + size + "\" height=\"" + size + "\" alt=\"" + agEsc(brand.name) + "\" style=\"display:block;width:" + size + "px;height:" + size + "px;border:0;\" />" : ""; };
  if (layout === "minimal") {
    return "<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"margin:24px 0 0 0;border-collapse:collapse;\"><tr><td valign=\"top\" style=\"padding:0;font-family:" + font + ";\">" + nameP + titleP + brokP + contact + "</td></tr></table>";
  }
  if (layout === "stacked") {
    return "<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"margin:24px 0 0 0;border-collapse:collapse;\">" + (logo ? "<tr><td style=\"padding:0 0 10px 0;\">" + img(56) + "</td></tr>" : "") +
      "<tr><td valign=\"top\" style=\"padding:8px 0 0 0;border-top:2px solid " + line + ";font-family:" + font + ";\">" + nameP + titleP + brokP + contact + "</td></tr></table>";
  }
  return "<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"margin:24px 0 0 0;border-collapse:collapse;\"><tr>" +
    (logo ? "<td valign=\"top\" style=\"padding:2px 16px 0 0;border-right:2px solid " + line + ";\">" + img(42) + "</td>" : "") +
    "<td valign=\"top\" style=\"padding:0 0 0 " + (logo ? 16 : 0) + "px;font-family:" + font + ";\">" + nameP + titleP + brokP + contact + "</td></tr></table>";
}
/* The signature block to append to an email from this user, or "" when they have none. */
function agSignatureHtml(tenant, user) {
  const sig = agSigGet(user);
  if (sig.mode === "generated") return agSigRender(sig.layout, sig.fields, user, agBrand(tenant));
  if (sig.mode === "upload" || sig.mode === "html") return sig.html || "";
  return "";
}
function agSignaturePreview(tenant, user, sig) {
  const html = sig.mode === "generated" ? agSigRender(sig.layout, sig.fields, user, agBrand(tenant)) : (sig.mode === "upload" || sig.mode === "html") ? sig.html : "";
  return html;
}
/* The full HTML body of an outgoing email: the agent's text, then their signature. */
function agMailHtml(tenant, user, text) {
  const sig = agSignatureHtml(tenant, user);
  return agHtmlBody(text) + (sig ? "\n" + sig : "");
}
/* ---------- files in the bucket ---------- */
async function agBrandFileStore(env, tenant, name, type, bytes) {
  if (!env.FILES) throw new Error("File storage isn't available right now.");
  await env.FILES.put(agBrandKey(tenant.id, name), bytes, { httpMetadata: { contentType: type } });
  return { name: name, url: agBrandUrl(tenant.id, name), type: type, size: bytes.byteLength || bytes.length || 0, at: agNow() };
}
async function agBrandFileRemove(env, tenant, name) { if (env.FILES) { try { await env.FILES.delete(agBrandKey(tenant.id, name)); } catch (e) { /* already gone */ } } }
function agBrandFilesAdd(brand, kind, rec) {
  brand.files = brand.files.filter(function(f) { return f.name !== rec.name; });
  brand.files.push(Object.assign({ kind: kind }, rec));
  if (brand.files.length > 60) brand.files = brand.files.slice(-60);
  if (kind === "logo" || kind === "mark" || kind === "siglogo") brand[kind] = { name: rec.name, url: rec.url, type: rec.type };
  if (kind === "icon" && AG_BRAND_ICONS.every(function(n) { return brand.files.some(function(f) { return f.name === n; }); })) brand.icon = Object.assign({}, brand.icon || {}, { ready: true, at: agNow() });
}
function agBrandFilesDrop(brand, name) {
  brand.files = brand.files.filter(function(f) { return f.name !== name; });
  ["logo", "mark", "siglogo"].forEach(function(k) { if (brand[k] && brand[k].name === name) brand[k] = null; });
  if (AG_BRAND_ICONS.indexOf(name) >= 0) brand.icon = null;
}
/* GET /brand/<tenantId>/<name>: public, cacheable, never HTML. SVG and PDF are sandboxed so nothing in them can run on this origin. */
async function agBrandServe(env, path) {
  const m = /^\/brand\/(\d{1,9})\/([a-z0-9][a-z0-9._-]{0,80})$/i.exec(path);
  if (!m) return null;
  if (!env.FILES) return new Response("Not found", { status: 404 });
  const obj = await env.FILES.get(agBrandKey(m[1], m[2]));
  if (!obj) return new Response("Not found", { status: 404 });
  const ext = agBrandExt(m[2]);
  const type = AG_BRAND_TYPES[ext] || "application/octet-stream";
  const headers = { "content-type": type, "cache-control": "public, max-age=3600, stale-while-revalidate=86400", "X-Content-Type-Options": "nosniff", "etag": obj.httpEtag || "", "Access-Control-Allow-Origin": "*" };
  if (ext === "svg" || ext === "pdf") headers["Content-Security-Policy"] = "default-src 'none'; style-src 'unsafe-inline'; sandbox";
  if (ext === "ai" || ext === "eps" || ext === "zip" || ext === "ttf" || ext === "otf" || ext === "woff" || ext === "woff2") headers["content-disposition"] = "attachment; filename=\"" + m[2] + "\"";
  return new Response(obj.body, { headers: headers });
}
async function agBrandFilesPurge(env, tenantId) {
  if (!env.FILES || !env.FILES.list) return 0;
  let n = 0, cursor;
  do {
    const page = await env.FILES.list({ prefix: "brand/" + tenantId + "/", cursor: cursor });
    for (let i = 0; i < (page.objects || []).length; i++) { await env.FILES.delete(page.objects[i].key); n++; }
    cursor = page.truncated ? page.cursor : null;
  } while (cursor);
  return n;
}
/* The PWA manifest for one tenant: their icon set when they switched it on, NRG Agent's otherwise. */
async function agManifestFor(env, tenantId) {
  const m = JSON.parse(JSON.stringify(AG_MANIFEST));
  if (tenantId && env.DB) {
    try {
      const t = await env.DB.prepare("SELECT * FROM ag_tenants WHERE id = ?").bind(tenantId).first();
      const b = t ? agBrand(t) : null;
      if (b && b.icon && b.icon.on && b.icon.ready) {
        m.icons = [{ src: agBrandUrl(t.id, "icon-192.png"), sizes: "192x192", type: "image/png" }, { src: agBrandUrl(t.id, "icon-512.png"), sizes: "512x512", type: "image/png" }, { src: agBrandUrl(t.id, "icon-512.png"), sizes: "512x512", type: "image/png", purpose: "maskable" }];
        m.id = "/?t=" + t.id; m.start_url = "/?t=" + t.id;
        if (b.colors.primary) m.theme_color = "#f6f7f9";
      }
    } catch (e) { /* default manifest */ }
  }
  return m;
}
/* Push notification icon for a user: their tenant's app icon when it is on. */
async function agPushIconFor(env, userId) {
  try {
    const t = await env.DB.prepare("SELECT t.* FROM ag_tenants t JOIN ag_users u ON u.tenant_id = t.id WHERE u.id = ?").bind(userId).first();
    const b = t ? agBrand(t) : null;
    return b && b.icon && b.icon.on && b.icon.ready ? agBrandUrl(t.id, "icon-192.png") : null;
  } catch (e) { return null; }
}

/* ---------- brand kit generation (Sonnet 5.5) ---------- */
const AG_BRAND_SYSTEM = "You are a senior brand designer at NRGTech making a complete, tasteful brand identity for a Canadian real estate professional. Reply with ONE JSON object and nothing else, no markdown fences.\n" +
  "Keys: name (the business name as it should be written), tagline (final, under 60 characters, no exclamation marks), rationale (two plain sentences on the idea behind the identity), " +
  "palette {primary, accent, ink, muted, surface} each {hex (#rrggbb lowercase), name (two words), use (one short line)}: primary carries the brand and must read well on white, ink is near-black for text, muted is a mid grey for secondary text, surface is white or a very light tint; the five must give AA contrast between ink/primary and surface. " +
  "fonts {heading, body, heading_weight}: two Google Fonts families that exist (e.g. Fraunces, Playfair Display, DM Serif Display, Cormorant Garamond, Sora, Manrope, Inter, DM Sans, Work Sans, Outfit, Plus Jakarta Sans, Libre Baskerville, Lora, Space Grotesk); body must be a highly legible sans. " +
  "wordmark {text, case (upper|title), letter_spacing (em, 0 to 0.12), weight}: how the name is set next to the mark. " +
  "mark_svg: a vector brand mark as an SVG string with viewBox=\"0 0 256 256\", filled shapes only (rect, circle, path, polygon, line with stroke), no text elements, no gradients needed, no external references, under 2500 characters; it must be legible at 32 pixels: a simple geometric monogram or an abstract roofline/door/key/skyline idea that fits the brand, using palette colours; design it on a transparent background (the app adds backgrounds). " +
  "voice: three short lines describing how the brand writes (tone, words to favour, words to avoid). social {bio (under 150 characters), post_style (one line)}. do: three short rules. dont: three short rules. " +
  "Rules: never use the NRGTech teal #1f7d90 or indigo #6b79d6 as the brand's colours; respect the client's colour wishes and avoid list; Canadian spelling; if they already have colours, build on them.";
function agBrandKitParse(text) {
  const m = /\{[\s\S]*\}/.exec(String(text || "")); if (!m) return null;
  let j; try { j = JSON.parse(m[0]); } catch (e) { return null; }
  if (!j || typeof j !== "object") return null;
  const pal = {}; let okPal = true;
  Object.keys(AG_BRAND_DEFAULT_COLORS).forEach(function(k) { const p = j.palette && j.palette[k]; if (!p || !agHexOk(p.hex)) okPal = false; else pal[k] = { hex: String(p.hex).toLowerCase(), name: agClip(p.name, 40), use: agClip(p.use, 120) }; });
  if (!okPal) return null;
  const mark = agSvgSafe(j.mark_svg);
  if (!mark || /<text/i.test(mark)) return null;
  const fonts = { heading: agFontName(j.fonts && j.fonts.heading) || "Sora", body: agFontName(j.fonts && j.fonts.body) || "Inter", heading_weight: Math.min(800, Math.max(400, parseInt(j.fonts && j.fonts.heading_weight, 10) || 600)) };
  const wm = j.wordmark || {};
  return { name: agClip(j.name, 120), tagline: agClip(j.tagline, 200), rationale: agClip(j.rationale, 600), palette: pal, fonts: fonts,
    wordmark: { text: agClip(wm.text, 80), case: wm.case === "title" ? "title" : "upper", letter_spacing: Math.min(0.12, Math.max(0, Number(wm.letter_spacing) || 0.06)), weight: Math.min(800, Math.max(400, parseInt(wm.weight, 10) || fonts.heading_weight)) },
    mark_svg: mark, voice: (Array.isArray(j.voice) ? j.voice : [j.voice]).filter(Boolean).slice(0, 4).map(function(v) { return agClip(v, 160); }),
    social: { bio: agClip(j.social && j.social.bio, 160), post_style: agClip(j.social && j.social.post_style, 160) },
    do: (Array.isArray(j.do) ? j.do : []).slice(0, 4).map(function(v) { return agClip(v, 120); }), dont: (Array.isArray(j.dont) ? j.dont : []).slice(0, 4).map(function(v) { return agClip(v, 120); }) };
}
/* logo.svg: mark + wordmark in the heading font (loaded through @import, so it renders in browsers and design tools; the PNG the
   app composes with the real font is what emails and social media use). */
function agLogoSvg(kit) {
  const text = kit.wordmark.case === "upper" ? kit.wordmark.text.toUpperCase() : kit.wordmark.text;
  const inner = kit.mark_svg.replace(/^<svg[^>]*>/i, "").replace(/<\/svg>\s*$/i, "");
  const fontSize = Math.max(28, Math.min(72, Math.round(900 / Math.max(8, text.length))));
  return "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"1200\" height=\"300\" viewBox=\"0 0 1200 300\"><style>@import url('" + agGoogleCss({ heading: kit.fonts.heading }) + "');</style>" +
    "<g transform=\"translate(40 40) scale(0.859375)\">" + inner + "</g>" +
    "<text x=\"300\" y=\"150\" dominant-baseline=\"middle\" font-family=\"'" + agEsc(kit.fonts.heading) + "', Georgia, serif\" font-weight=\"" + kit.wordmark.weight + "\" font-size=\"" + fontSize + "\" letter-spacing=\"" + (kit.wordmark.letter_spacing * fontSize).toFixed(1) + "\" fill=\"" + kit.palette.ink.hex + "\">" + agEsc(text) + "</text></svg>";
}
async function agBrandGenerate(env, tenant, user, input) {
  const brand = agBrand(tenant);
  const today = agNow().slice(0, 10);
  brand.runs = brand.runs.filter(function(r) { return String(r).slice(0, 10) === today; });
  if (brand.runs.length >= AG_BRAND_RUNS_PER_DAY) return { error: "That's " + AG_BRAND_RUNS_PER_DAY + " brand kits today; tomorrow brings " + AG_BRAND_RUNS_PER_DAY + " more. Refine the current one with uploads and colours meanwhile." };
  if (!env.ANTHROPIC_API_KEY) return { error: "The designer isn't available right now." };
  const brief = { business_name: agClip(input.business_name, 120) || brand.name, tagline_idea: agClip(input.tagline, 200), about: agClip(input.about, 1200), style: agClip(input.style, 300), colour_wishes: agClip(input.colours, 300), avoid: agClip(input.avoid, 300),
    agent: { name: user.name || "", brokerage: user.brokerage || "" }, existing_colours: Object.keys(brand.colors).filter(function(k) { return brand.colors[k]; }).map(function(k) { return k + " " + brand.colors[k]; }).join(", ") || "none", market: "Canada" };
  let res, kit = null, tries = 0;
  while (tries < 2 && !kit) {
    tries++;
    res = await callClaudeModel(env, AG_BRAND_MODEL, AG_BRAND_SYSTEM, [{ role: "user", content: "Brief: " + JSON.stringify(brief) + (tries > 1 ? "\nYour previous answer was not valid JSON with a safe mark_svg; answer again, JSON only." : "") }], 6000, { thinking: { type: "between_tools" }, effort: "medium" } /* Sonnet 5.5 refuses thinking "disabled"; between_tools is its off switch (same as AG_CHAT_CONFIGS.sonnet55) */);
    await agJobUsage(env, user.id, "brand_kit", res);
    kit = agBrandKitParse(res.text);
  }
  if (!kit) { await agLog(env, user.id, "brand_kit_error", agClip(res && res.text, 300)); return { error: "The designer's answer couldn't be used this time. Try once more, with a line or two more about the business." }; }
  kit.generated_at = agNow(); kit.brief = brief;
  brand.runs.push(kit.generated_at);
  brand.kit = kit;
  brand.name = kit.name || brand.name; brand.tagline = kit.tagline || brand.tagline;
  Object.keys(kit.palette).forEach(function(k) { brand.colors[k] = kit.palette[k].hex; });
  brand.fonts = { heading: kit.fonts.heading, body: kit.fonts.body };
  brand.voice = kit.voice.join(" ");
  try {
    agBrandFilesAdd(brand, "mark", await agBrandFileStore(env, tenant, "mark.svg", "image/svg+xml", new TextEncoder().encode(kit.mark_svg)));
    agBrandFilesAdd(brand, "file", await agBrandFileStore(env, tenant, "logo.svg", "image/svg+xml", new TextEncoder().encode(agLogoSvg(kit))));
  } catch (e) { await agLog(env, user.id, "brand_kit_error", "store: " + agClip(String(e && e.message || e), 200)); }
  await agBrandSave(env, tenant, brand);
  await agLog(env, user.id, "brand_kit", kit.name + " · " + kit.fonts.heading + "/" + kit.fonts.body);
  return { ok: true, brand: brand };
}

/* ---------- the brand kit page (signed in): a one-page, printable kit ---------- */
function agBrandKitPage(tenant, user, brand, sigHtml) {
  const col = {}; Object.keys(AG_BRAND_DEFAULT_COLORS).forEach(function(k) { col[k] = brand.colors[k] || AG_BRAND_DEFAULT_COLORS[k]; });
  const k = brand.kit, e = agEsc;
  const heading = brand.fonts.heading || "Inter", body = brand.fonts.body || "Inter";
  const sw = Object.keys(col).map(function(key) { const p = k && k.palette[key]; return "<div class=\"sw\"><i style=\"background:" + col[key] + "\"></i><b>" + e(key) + (p && p.name ? " · " + e(p.name) : "") + "</b><code>" + col[key] + "</code>" + (p && p.use ? "<span>" + e(p.use) + "</span>" : "") + "</div>"; }).join("");
  const files = brand.files.map(function(f) { return "<li><a href=\"" + e(f.url) + "\" target=\"_blank\" rel=\"noopener\">" + e(f.name) + "</a> <span>" + e(f.kind) + (f.size ? " · " + Math.round(f.size / 1024) + " KB" : "") + "</span></li>"; }).join("");
  const wm = k ? (k.wordmark.case === "upper" ? k.wordmark.text.toUpperCase() : k.wordmark.text) : brand.name;
  return "<!DOCTYPE html><html lang=\"en\"><head><meta charset=\"UTF-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><meta name=\"robots\" content=\"noindex\"><title>" + e(brand.name) + " · Brand kit</title>" +
    (brand.fonts.google_css ? "<link rel=\"preconnect\" href=\"https://fonts.gstatic.com\" crossorigin><link href=\"" + e(brand.fonts.google_css) + "\" rel=\"stylesheet\">" : "") +
    "<style>body{margin:0;background:#fff;color:" + col.ink + ";font:16px/1.5 '" + e(body) + "',Inter,Arial,sans-serif}main{max-width:900px;margin:0 auto;padding:40px 24px 80px}h1,h2{font-family:'" + e(heading) + "',Georgia,serif;letter-spacing:-.01em}h1{font-size:40px;margin:0 0 4px}h2{font-size:22px;margin:40px 0 12px;padding-top:16px;border-top:1px solid #e5e5ea}.lead{color:" + col.muted + ";margin:0 0 24px}.row{display:flex;gap:16px;flex-wrap:wrap}.sw{flex:1 1 150px;border:1px solid #e5e5ea;border-radius:12px;overflow:hidden;font-size:13px}.sw i{display:block;height:72px}.sw b,.sw code,.sw span{display:block;padding:0 12px}.sw b{padding-top:8px;text-transform:capitalize}.sw code{color:" + col.muted + "}.sw span{color:" + col.muted + ";padding-bottom:10px}.tile{border:1px solid #e5e5ea;border-radius:14px;padding:24px;display:flex;align-items:center;justify-content:center;min-height:160px}.tile.dark{background:" + col.ink + "}.tile.pri{background:" + col.primary + "}.tile svg,.tile img{max-width:100%;max-height:200px}.wordmark{font-family:'" + e(heading) + "',Georgia,serif;font-weight:" + (k ? k.wordmark.weight : 700) + ";font-size:40px;letter-spacing:" + (k ? k.wordmark.letter_spacing : 0.04) + "em;color:" + col.ink + ";display:flex;align-items:center;gap:20px}.wordmark svg{width:80px;height:80px}.type p{margin:6px 0}.type .h{font-family:'" + e(heading) + "',Georgia,serif;font-size:32px;font-weight:600}ul{padding-left:20px}li span{color:" + col.muted + ";font-size:13px}.sig{border:1px solid #e5e5ea;border-radius:12px;padding:20px}.note{color:" + col.muted + ";font-size:13px}@media print{h2{break-after:avoid}.tile{break-inside:avoid}}</style></head><body><main>" +
    "<p class=\"note\">Brand kit · " + e(brand.name) + " · prepared by NRG Agent for " + e(user.name || user.email) + " · " + e(agNow().slice(0, 10)) + "</p>" +
    "<h1>" + e(brand.name) + "</h1><p class=\"lead\">" + e(brand.tagline || "") + "</p>" + (k && k.rationale ? "<p>" + e(k.rationale) + "</p>" : "") +
    "<h2>Logo and mark</h2><div class=\"row\">" + (brand.logo ? "<div class=\"tile\" style=\"flex:2 1 320px\"><img src=\"" + e(brand.logo.url) + "\" alt=\"logo\"></div>" : k ? "<div class=\"tile\" style=\"flex:2 1 320px\"><div class=\"wordmark\">" + k.mark_svg + "<span>" + e(wm) + "</span></div></div>" : "<div class=\"tile\" style=\"flex:2 1 320px\"><span class=\"note\">No logo yet. Upload one in the app, or create a kit.</span></div>") +
    (brand.mark ? "<div class=\"tile\" style=\"flex:1 1 150px\"><img src=\"" + e(brand.mark.url) + "\" alt=\"mark\" style=\"max-height:120px\"></div><div class=\"tile dark\" style=\"flex:1 1 150px\"><img src=\"" + e(brand.mark.url) + "\" alt=\"mark on dark\" style=\"max-height:120px\"></div>" : "") + "</div>" +
    "<p class=\"note\">Clear space: keep at least the height of the mark's inner shape free around the logo. Minimum size: mark 24 px, logo 120 px wide. Never stretch, recolour outside the palette, or set the name in another typeface.</p>" +
    "<h2>Colours</h2><div class=\"row\">" + sw + "</div>" +
    "<h2>Typography</h2><div class=\"type\"><p class=\"h\">" + e(heading) + " for headlines</p><p>" + e(body) + " for everything else: body copy, captions, buttons, emails.</p><p class=\"note\">Google Fonts, free for web and print: " + (brand.fonts.google_css ? "<a href=\"" + e(brand.fonts.google_css) + "\">stylesheet</a>" : "") + ". Email signature falls back to Arial.</p></div>" +
    (k ? "<h2>Voice</h2><ul>" + k.voice.map(function(v) { return "<li>" + e(v) + "</li>"; }).join("") + "</ul>" + (k.do.length ? "<h2>Do</h2><ul>" + k.do.map(function(v) { return "<li>" + e(v) + "</li>"; }).join("") + "</ul>" : "") + (k.dont.length ? "<h2>Don't</h2><ul>" + k.dont.map(function(v) { return "<li>" + e(v) + "</li>"; }).join("") + "</ul>" : "") +
      "<h2>Social media</h2><p><b>Bio:</b> " + e(k.social.bio) + "</p><p>" + e(k.social.post_style) + "</p><p class=\"note\">Profile picture 1080×1080 (mark on primary), LinkedIn cover 1584×396, Facebook cover 820×312, Instagram story 1080×1920: download them from Brand in the app.</p>" : "") +
    "<h2>Email signature</h2>" + (sigHtml ? "<div class=\"sig\">" + sigHtml + "</div><p class=\"note\">Added to every email NRG Agent sends from your mailbox. Copy this block into Outlook or Gmail for the emails you write yourself.</p>" : "<p class=\"note\">No signature yet: set one under Brand in the app.</p>") +
    "<h2>Files</h2>" + (files ? "<ul>" + files + "</ul>" : "<p class=\"note\">No files uploaded yet.</p>") +
    "<p class=\"note\" style=\"margin-top:40px\">NRG Agent · nrgtech.ca</p></main></body></html>";
}

/* ---------- API: /api/brand*, /api/signature* ---------- */
async function agBrandState(env, tenant, user) {
  const brand = agBrand(tenant), sig = agSigGet(user);
  return { ok: true, owner: agIsOwner(tenant, user), brand: brand, signature: sig, preview: agSignaturePreview(tenant, user, sig), me: { name: user.name || "", email: user.email, brokerage: user.brokerage || "" }, layouts: AG_SIG_LAYOUTS, icons: AG_BRAND_ICONS, limits: { file_mb: 8, kits_per_day: AG_BRAND_RUNS_PER_DAY }, base: agBrandUrl(tenant.id, "") };
}
async function agBrandApi(request, env, user, path, url) {
  const tenant = await agTenantFor(env, user);
  const owner = agIsOwner(tenant, user);
  if (path === "/api/brand" && request.method === "GET") return agJson(await agBrandState(env, tenant, user));
  if (path === "/api/brand/kit" && request.method === "GET") return new Response(agBrandKitPage(tenant, user, agBrand(tenant), agSignatureHtml(tenant, user)), { headers: { "content-type": "text/html; charset=UTF-8", "cache-control": "no-store", "X-Robots-Tag": "noindex", "Content-Security-Policy": "default-src 'none'; img-src https: data:; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com" } });
  /* signature: every user, their own */
  if (path === "/api/signature/preview" && request.method === "POST") {
    let b = {}; try { b = await request.json(); } catch (e) { b = {}; }
    const sig = agSigGet(user); sig.mode = "generated"; sig.layout = AG_SIG_LAYOUTS.indexOf(b.layout) >= 0 ? b.layout : sig.layout;
    const f = b.fields || {}; ["title", "phone", "website", "address", "extra"].forEach(function(k) { if (typeof f[k] === "string") sig.fields[k] = agClip(f[k], k === "website" ? 200 : k === "address" || k === "extra" ? 160 : 80); });
    return agJson({ ok: true, html: agSigRender(sig.layout, sig.fields, user, agBrand(tenant)) });
  }
  if (path === "/api/signature" && request.method === "POST") {
    let b = {}; try { b = await request.json(); } catch (e) { b = {}; }
    const sig = agSigGet(user);
    if (b.mode === "none") { sig.mode = "none"; sig.html = ""; sig.image = null; }
    else if (b.mode === "html") { const html = agSigHtmlSafe(b.html); if (!html) return agJson({ ok: false, error: "Paste the signature's HTML (up to 30 KB)." }, 400); sig.mode = "html"; sig.html = html; sig.image = null; }
    else {
      if (!user.name) return agJson({ ok: false, error: "Add your name under More → Your profile first; it goes on the signature." }, 400);
      sig.mode = "generated"; sig.layout = AG_SIG_LAYOUTS.indexOf(b.layout) >= 0 ? b.layout : sig.layout;
      const f = b.fields || {}; ["title", "phone", "website", "address", "extra"].forEach(function(k) { if (typeof f[k] === "string") sig.fields[k] = agClip(f[k], k === "website" ? 200 : k === "address" || k === "extra" ? 160 : 80); });
      sig.html = ""; sig.image = null;
    }
    await agSigSave(env, user, sig);
    await agLog(env, user.id, "signature_set", sig.mode + (sig.mode === "generated" ? "/" + sig.layout : ""));
    return agJson({ ok: true, signature: sig, preview: agSignaturePreview(tenant, user, sig), text: sig.mode === "none" ? "No signature will be added." : "Saved. It's added to every email NRG Agent sends from your mailbox." });
  }
  if (path === "/api/signature/file" && request.method === "PUT") {
    const name = agBrandName(url.searchParams.get("name")), ext = agBrandExt(name);
    if (!name) return agJson({ ok: false, error: "Bad file name." }, 400);
    const buf = await request.arrayBuffer();
    if (!buf.byteLength) return agJson({ ok: false, error: "The file is empty." }, 400);
    const sig = agSigGet(user);
    if (ext === "html" || ext === "htm" || ext === "txt") {
      const html = agSigHtmlSafe(new TextDecoder().decode(buf));
      if (!html) return agJson({ ok: false, error: "That file has no usable signature markup (up to 30 KB of HTML)." }, 400);
      sig.mode = "html"; sig.html = html; sig.image = null;
    } else if (AG_BRAND_RASTER_EXT.indexOf(ext) >= 0) {
      if (buf.byteLength > AG_SIG_IMAGE_MAX) return agJson({ ok: false, error: "Keep the signature image under 2 MB." }, 400);
      const stored = await agBrandFileStore(env, tenant, "sig-" + user.id + "." + ext, AG_BRAND_TYPES[ext], buf);
      sig.mode = "upload"; sig.image = { name: stored.name, url: stored.url }; sig.html = "<img src=\"" + agEsc(stored.url) + "\" alt=\"" + agEsc(user.name || "signature") + "\" style=\"display:block;max-width:420px;height:auto;border:0;margin-top:24px\" />";
    } else return agJson({ ok: false, error: "Upload a PNG, JPG or GIF of your signature, or the .html file exported from your email program." }, 400);
    await agSigSave(env, user, sig);
    await agLog(env, user.id, "signature_set", sig.mode + " " + name);
    return agJson({ ok: true, signature: sig, preview: agSignaturePreview(tenant, user, sig), text: "Saved. It's added to every email NRG Agent sends from your mailbox." });
  }
  /* brand: the tenant's, owner edits */
  if (!owner) return agJson({ ok: false, error: "Only the account owner can change the brand." }, 403);
  if (path === "/api/brand" && request.method === "POST") {
    let b = {}; try { b = await request.json(); } catch (e) { b = {}; }
    const brand = agBrand(tenant);
    if (typeof b.name === "string") brand.name = agClip(b.name, 120) || tenant.name;
    if (typeof b.tagline === "string") brand.tagline = agClip(b.tagline, 200);
    if (typeof b.voice === "string") brand.voice = agClip(b.voice, 600);
    if (b.colors && typeof b.colors === "object") Object.keys(AG_BRAND_DEFAULT_COLORS).forEach(function(k) { if (typeof b.colors[k] === "string") { if (b.colors[k] === "") brand.colors[k] = ""; else if (agHexOk(b.colors[k])) brand.colors[k] = b.colors[k].toLowerCase(); } });
    if (b.fonts && typeof b.fonts === "object") { if (typeof b.fonts.heading === "string") brand.fonts.heading = agFontName(b.fonts.heading); if (typeof b.fonts.body === "string") brand.fonts.body = agFontName(b.fonts.body); }
    await agBrandSave(env, tenant, brand);
    return agJson({ ok: true, brand: brand, preview: agSignaturePreview(tenant, user, agSigGet(user)), text: "Brand saved." });
  }
  if (path === "/api/brand/file" && request.method === "PUT") {
    const kind = url.searchParams.get("kind"), name = agBrandName(url.searchParams.get("name")), ext = agBrandExt(name);
    if (AG_BRAND_KINDS.indexOf(kind) < 0 || !name) return agJson({ ok: false, error: "Bad upload." }, 400);
    if (!AG_BRAND_TYPES[ext]) return agJson({ ok: false, error: "That file type isn't accepted: images (PNG, JPG, SVG, WebP, GIF), fonts (TTF, OTF, WOFF, WOFF2), PDF, ZIP, AI or EPS." }, 400);
    if ((kind === "logo" || kind === "mark") && AG_BRAND_IMAGE_EXT.indexOf(ext) < 0) return agJson({ ok: false, error: "The logo and mark must be an image (PNG with a transparent background, or SVG)." }, 400);
    if (kind === "siglogo" && AG_BRAND_RASTER_EXT.indexOf(ext) < 0) return agJson({ ok: false, error: "The signature logo must be a PNG, JPG or GIF (email programs don't show SVG)." }, 400);
    if (kind === "icon" && AG_BRAND_ICONS.indexOf(name) < 0) return agJson({ ok: false, error: "App icons are icon-512.png, icon-192.png and icon-180.png." }, 400);
    let buf = await request.arrayBuffer();
    if (!buf.byteLength || buf.byteLength > AG_BRAND_MAX) return agJson({ ok: false, error: "Empty, or over 8 MB." }, 400);
    if (ext === "svg") { const safe = agSvgSafe(new TextDecoder().decode(buf)); if (!safe) return agJson({ ok: false, error: "That SVG can't be used (it needs a viewBox and must not contain scripts, images or external links). Export it again as plain SVG, or upload a PNG." }, 400); buf = new TextEncoder().encode(safe); }
    const brand = agBrand(tenant);
    const rec = await agBrandFileStore(env, tenant, name, AG_BRAND_TYPES[ext], buf);
    agBrandFilesAdd(brand, kind, rec);
    await agBrandSave(env, tenant, brand);
    await agLog(env, user.id, "brand_file", kind + " " + name + " " + rec.size);
    return agJson({ ok: true, file: rec, brand: brand, preview: agSignaturePreview(tenant, user, agSigGet(user)) });
  }
  if (path === "/api/brand/file/delete" && request.method === "POST") {
    let b = {}; try { b = await request.json(); } catch (e) { b = {}; }
    const name = agBrandName(b.name); if (!name) return agJson({ ok: false, error: "Which file?" }, 400);
    const brand = agBrand(tenant);
    agBrandFilesDrop(brand, name);
    await agBrandFileRemove(env, tenant, name);
    await agBrandSave(env, tenant, brand);
    return agJson({ ok: true, brand: brand, preview: agSignaturePreview(tenant, user, agSigGet(user)) });
  }
  if (path === "/api/brand/icon" && request.method === "POST") {
    let b = {}; try { b = await request.json(); } catch (e) { b = {}; }
    const brand = agBrand(tenant);
    if (b.on) { if (!(brand.icon && brand.icon.ready)) return agJson({ ok: false, error: "Upload the three icon sizes first (the app does this from your mark)." }, 400); brand.icon.on = true; }
    else if (brand.icon) brand.icon.on = false;
    await agBrandSave(env, tenant, brand);
    await agLog(env, user.id, "brand_icon", b.on ? "on" : "off");
    return agJson({ ok: true, brand: brand, text: b.on ? "Your mark is the app icon now. On a phone that already has NRG Agent installed, remove it and add it to the home screen again to see it." : "Back to the NRG Agent icon." });
  }
  if (path === "/api/brand/generate" && request.method === "POST") {
    let b = {}; try { b = await request.json(); } catch (e) { b = {}; }
    try { const r = await agBrandGenerate(env, tenant, user, b); return agJson(r.error ? { ok: false, error: r.error } : { ok: true, brand: r.brand, text: "Your brand kit is ready." }, r.error ? 400 : 200); }
    catch (e) { return agJson({ ok: false, error: "The designer couldn't finish: " + agClip(String(e && e.message || e), 160) }, 502); }
  }
  return agJson({ ok: false, error: "Not found." }, 404);
}

/* ---------- Ottawa Ideal Homes seed: the kit the OIH site already uses, and Narges's existing signature ----------
   Text parts seed themselves once (idempotent); the image files are uploaded by scripts/seed_brand_oih.py after the deploy. */
const AG_OIH_BRAND = { name: "Ottawa Ideal Homes", tagline: "Real estate, done right.", colors: { primary: "#1d1d1f", accent: "#1d1d1f", ink: "#3a3a3c", muted: "#6e6e73", surface: "#ffffff" }, fonts: { heading: "Inter", body: "Inter" },
  voice: "Calm, precise, Apple-plain. Short sentences, no hype, no exclamation marks. Canadian spelling.",
  logo: { name: "logo.png", url: agBrandUrl(1, "logo.png"), type: "image/png" }, mark: { name: "mark.png", url: agBrandUrl(1, "mark.png"), type: "image/png" }, siglogo: { name: "siglogo.png", url: agBrandUrl(1, "siglogo.png"), type: "image/png" },
  icon: { ready: true, on: true, at: "2026-11-10T00:00:00.000Z" },
  files: [{ kind: "logo", name: "logo.png", url: agBrandUrl(1, "logo.png"), type: "image/png" }, { kind: "mark", name: "mark.png", url: agBrandUrl(1, "mark.png"), type: "image/png" }, { kind: "mark", name: "mark.svg", url: agBrandUrl(1, "mark.svg"), type: "image/svg+xml" }, { kind: "mark", name: "mark-white.svg", url: agBrandUrl(1, "mark-white.svg"), type: "image/svg+xml" },
    { kind: "siglogo", name: "siglogo.png", url: agBrandUrl(1, "siglogo.png"), type: "image/png" }, { kind: "icon", name: "icon-512.png", url: agBrandUrl(1, "icon-512.png"), type: "image/png" }, { kind: "icon", name: "icon-192.png", url: agBrandUrl(1, "icon-192.png"), type: "image/png" }, { kind: "icon", name: "icon-180.png", url: agBrandUrl(1, "icon-180.png"), type: "image/png" }] };
const AG_OIH_SIGNATURE = { mode: "generated", layout: "classic", fields: { title: "REALTOR®", phone: "(613) 263 4943", website: "https://ottawaidealhomes.ca", address: "1723 Carling Avenue, Ottawa", extra: "" } };
async function agBrandSeed(env) {
  const t = await env.DB.prepare("SELECT * FROM ag_tenants WHERE id = 1").bind().first();
  if (!t) return;
  const ts = agTenantSettings(t);
  if (!ts.brand || !ts.brand.seeded) {
    ts.brand = Object.assign({}, AG_OIH_BRAND, ts.brand || {}, { seeded: agNow(), updated_at: agNow() });
    await agTenantSettingsSave(env, t, ts);
  }
  const u = await env.DB.prepare("SELECT * FROM ag_users WHERE email = 'narges@ottawaidealhomes.ca'").bind().first();
  if (u && !u.sig_json) {
    if (!u.brokerage) await env.DB.prepare("UPDATE ag_users SET brokerage = ? WHERE id = ?").bind("Royal LePage Team Realty, Brokerage", u.id).run();
    if (!u.name) await env.DB.prepare("UPDATE ag_users SET name = ? WHERE id = ?").bind("Narges Shahsavarani", u.id).run();
    await agSigSave(env, u, Object.assign({}, AG_OIH_SIGNATURE));
  }
}

/* Staff route (admin session): PUT /api/admin/brand/<tenantId>/<name>?kind=logo|mark|siglogo|icon|font|file[&on=1]: stores one brand file
   for a tenant and records it like the owner's own upload; on=1 with the last icon switches the tenant's app icon on. */
async function agAdminBrandUpload(request, env, tenantId, name, url) {
  const j = function(o, status) { return new Response(JSON.stringify(o), { status: status || 200, headers: { "content-type": "application/json" } }); };
  await agEnsureTables(env);
  const tenant = await env.DB.prepare("SELECT * FROM ag_tenants WHERE id = ?").bind(parseInt(tenantId, 10)).first();
  if (!tenant) return j({ ok: false, error: "No such tenant." }, 404);
  const kind = url.searchParams.get("kind") || "file", ext = agBrandExt(name);
  if (AG_BRAND_KINDS.indexOf(kind) < 0 || !agBrandName(name) || !AG_BRAND_TYPES[ext]) return j({ ok: false, error: "Bad kind, name or type." }, 400);
  let buf = await request.arrayBuffer();
  if (!buf.byteLength || buf.byteLength > AG_BRAND_MAX) return j({ ok: false, error: "Empty or over 8 MB." }, 400);
  if (ext === "svg") { const safe = agSvgSafe(new TextDecoder().decode(buf)); if (!safe) return j({ ok: false, error: "Unsafe SVG." }, 400); buf = new TextEncoder().encode(safe); }
  const brand = agBrand(tenant);
  const rec = await agBrandFileStore(env, tenant, name, AG_BRAND_TYPES[ext], buf);
  agBrandFilesAdd(brand, kind, rec);
  if (url.searchParams.get("on") === "1" && brand.icon && brand.icon.ready) brand.icon.on = true;
  await agBrandSave(env, tenant, brand);
  return j({ ok: true, tenant: tenant.id, file: rec, icon: brand.icon });
}
