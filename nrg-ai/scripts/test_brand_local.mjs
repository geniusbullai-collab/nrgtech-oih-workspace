// Local Brand + signature harness (2026-11-10): needs nrg-agent-local :8791 (shares $TMPDIR/nrg-agent-local.sqlite + nrg-agent-local-files). Run: node scripts/test_brand_local.mjs
import { execFileSync } from "child_process"; import path from "path";
const APP = "http://127.0.0.1:8791", S = path.dirname(decodeURIComponent(new URL(import.meta.url).pathname));
let fails = 0; const ok = (c, m, extra) => { console.log((c ? "PASS " : "FAIL ") + m + (c ? "" : "  " + (extra === undefined ? "" : JSON.stringify(extra).slice(0, 500)))); if (!c) fails++; };
const sql = (q) => JSON.parse(execFileSync(process.execPath, [path.join(S, "local_db.mjs"), "sql", q], { encoding: "utf8" }).replace(/^RUN:/, ""));
const j = async (p, body, cookie, method) => { const r = await fetch(APP + p, { method: method || (body ? "POST" : "GET"), headers: Object.assign({ "content-type": "application/json", origin: APP }, cookie ? { cookie } : {}), body: body ? JSON.stringify(body) : undefined, redirect: "manual" }); let d = null; try { d = await r.clone().json(); } catch (e) { d = null; } return { status: r.status, d, headers: r.headers, text: d ? null : await r.text() }; };
const put = async (p, bytes, type, cookie) => { const r = await fetch(APP + p, { method: "PUT", headers: Object.assign({ "content-type": type, origin: APP }, cookie ? { cookie } : {}), body: bytes }); let d = null; try { d = await r.json(); } catch (e) { d = null; } return { status: r.status, d }; };
const signin = async (em, code) => { execFileSync(process.execPath, [path.join(S, "local_db.mjs"), "code", em, code]); const r = await j("/api/auth/verify", { email: em, code }); return { cookie: (r.headers.get("set-cookie") || "").split(";")[0], d: r.d }; };
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64"); /* 1×1 */
const SVG_OK = '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><circle cx="50" cy="50" r="40" fill="#1d1d1f"/></svg>';
const SVG_BAD = '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(1)</script><circle cx="50" cy="50" r="40"/></svg>';

const em = "brand.owner@example.com", mem = "brand.member@example.com";
sql("DELETE FROM ag_sessions WHERE user_id IN (SELECT id FROM ag_users WHERE email IN ('" + em + "','" + mem + "'))");
sql("DELETE FROM ag_connections WHERE tenant_id IN (SELECT tenant_id FROM ag_users WHERE email = '" + em + "')");
sql("DELETE FROM ag_tenants WHERE owner_user_id IN (SELECT id FROM ag_users WHERE email = '" + em + "')");
sql("DELETE FROM ag_users WHERE email IN ('" + em + "','" + mem + "')"); sql("DELETE FROM nrg_agent_waitlist WHERE email IN ('" + em + "','" + mem + "')"); sql("DELETE FROM nrg_customers WHERE email = '" + em + "'");
sql("INSERT INTO nrg_customers (created_at, updated_at, email, name, segment, billing, package_id, service_ids, stripe_session_id, status, agent_tier) VALUES ('2026-11-10T00:00:00Z','2026-11-10T00:00:00Z','" + em + "','Brand Owner','team','monthly',NULL,'','cs_test_local_brand','active','team')");
sql("INSERT INTO nrg_agent_waitlist (created_at, updated_at, email, name, segment, status, consent_text, consent_at) VALUES ('2026-11-10T00:00:00Z','2026-11-10T00:00:00Z','" + em + "','Brand Owner','team','converted','c','2026-11-10T00:00:00Z')");

// OIH seed (tenant 1) exists locally too
{ const t1 = sql("SELECT settings_json FROM ag_tenants WHERE id = 1"); const b = t1.length ? JSON.parse(t1[0].settings_json || "{}").brand : null; ok(b && b.name === "Ottawa Ideal Homes" && b.seeded && b.colors.primary === "#1d1d1f" && b.icon && b.icon.on, "OIH tenant 1 brand seeded (kit colours, icon on)", b); }

let s = await signin(em, "556677"); const C = s.cookie; const tid = s.d.user.tenant.id;
ok(s.d.ok && s.d.user.brand && s.d.user.brand.mark_url === null && s.d.user.brand.icon === false && s.d.user.signature === "unset", "/api/me carries brand + signature state (empty)", s.d.user);
let r = await j("/api/brand", null, C);
ok(r.d.ok && r.d.owner && r.d.signature.mode === "unset" && r.d.brand.name === s.d.user.tenant.name && r.d.preview === "" && r.d.layouts.length === 3, "GET /api/brand: owner, no signature, defaults", r.d);
r = await j("/api/setup", null, C); ok(r.d.items.some((i) => i.key === "signature" && !i.done && i.go === "brand"), "checklist has the signature step (not done)", r.d.items.map((i) => i.key));
// signature needs a name
sql("UPDATE ag_users SET name = NULL WHERE email = '" + em + "'");
r = await j("/api/signature", { mode: "generated", layout: "classic", fields: { phone: "(613) 555 0100" } }, C); ok(r.status === 400 && /name/.test(r.d.error), "signature: refused without a name", r.d);
r = await j("/api/profile", { name: "Brand Owner", brokerage: "Test Realty Inc., Brokerage" }, C); ok(r.d.ok, "profile saved");
r = await j("/api/signature/preview", { layout: "classic", fields: { title: "Broker", phone: "(613) 555 0100", website: "brandowner.ca", address: "1 Main St, Ottawa" } }, C);
ok(r.d.ok && /Brand Owner/.test(r.d.html) && /Broker/.test(r.d.html) && /tel:\+16135550100/.test(r.d.html) && /https:\/\/brandowner\.ca/.test(r.d.html) && /Test Realty Inc\./.test(r.d.html) && !/<img/.test(r.d.html) && /border-right:2px solid #1f7d90/.test(r.d.html) === false, "preview: classic layout, no logo yet, default colours", r.d.html);
r = await j("/api/signature", { mode: "generated", layout: "stacked", fields: { title: "REALTOR®", phone: "613-555-0100", website: "brandowner.ca", address: "1 Main St, Ottawa", extra: "Se habla español" } }, C);
ok(r.d.ok && r.d.signature.mode === "generated" && r.d.signature.layout === "stacked" && /REALTOR&reg;/.test(r.d.preview) && /Se habla/.test(r.d.preview) && /border-top:2px solid/.test(r.d.preview), "signature saved: stacked, REALTOR® escaped, extra line", r.d);
r = await j("/api/setup", null, C); ok(r.d.items.some((i) => i.key === "signature" && i.done), "checklist: signature step done");
r = await j("/api/me", null, C); ok(r.d.user.signature === "generated", "/api/me: signature generated");
// pasted HTML is sanitised
r = await j("/api/signature", { mode: "html", html: "<html><body><table><tr><td onclick=\"x()\" style=\"color:red\">Hi <b>there</b><script>alert(1)</script><a href=\"javascript:alert(1)\">x</a></td></tr></table></body></html>" }, C);
ok(r.d.ok && r.d.signature.mode === "html" && !/script|onclick|javascript:/.test(r.d.preview) && /color:red/.test(r.d.preview) && /<b>there<\/b>/.test(r.d.preview), "signature: pasted HTML kept, scripts and handlers stripped", r.d.preview);
r = await put("/api/signature/file?name=sig.html", Buffer.from("<p style='font-weight:700'>Brand Owner</p><p>613-555-0100</p>"), "text/html", C); ok(r.d.ok && r.d.signature.mode === "html" && /613-555-0100/.test(r.d.preview), "signature: .html file upload", r.d);
r = await put("/api/signature/file?name=sig.png", PNG, "image/png", C); ok(r.d.ok && r.d.signature.mode === "upload" && /sig-\d+\.png/.test(r.d.signature.image.url) && /<img src="https:\/\/app\.nrgtech\.ca\/brand\/\d+\/sig-\d+\.png"/.test(r.d.preview), "signature: image upload → hosted img", r.d);
r = await j("/api/signature", { mode: "none" }, C); ok(r.d.ok && r.d.signature.mode === "none" && r.d.preview === "", "signature: off");
r = await j("/api/signature", { mode: "generated", layout: "classic", fields: { title: "Broker", phone: "(613) 555 0100", website: "brandowner.ca" } }, C); ok(r.d.ok, "signature: back to generated classic");
// brand files
r = await put("/api/brand/file?kind=mark&name=mark.svg", Buffer.from(SVG_BAD), "image/svg+xml", C); ok(r.status === 400 && /SVG/.test(r.d.error), "mark: unsafe SVG refused", r.d);
r = await put("/api/brand/file?kind=mark&name=mark.svg", Buffer.from(SVG_OK), "image/svg+xml", C); ok(r.d.ok && r.d.brand.mark && r.d.brand.mark.name === "mark.svg" && r.d.file.size > 0, "mark: safe SVG stored", r.d);
{ const g = await fetch(APP + "/brand/" + tid + "/mark.svg"); const t = await g.text(); ok(g.status === 200 && g.headers.get("content-type") === "image/svg+xml" && /sandbox/.test(g.headers.get("content-security-policy") || "") && /width="100" height="100"/.test(t) && g.headers.get("x-content-type-options") === "nosniff", "public /brand/<t>/mark.svg: served sandboxed with width/height added", { status: g.status, ct: g.headers.get("content-type"), t }); }
{ const g = await fetch(APP + "/brand/" + tid + "/nope.svg"); ok(g.status === 404, "public: missing file 404"); }
{ const g = await fetch(APP + "/brand/" + tid + "/../x", { redirect: "manual" }); ok(g.status !== 200, "public: bad path never served"); }
r = await put("/api/brand/file?kind=siglogo&name=siglogo.svg", Buffer.from(SVG_OK), "image/svg+xml", C); ok(r.status === 400 && /PNG/.test(r.d.error), "siglogo: SVG refused (email clients)", r.d);
r = await put("/api/brand/file?kind=siglogo&name=siglogo.png", PNG, "image/png", C); ok(r.d.ok && r.d.brand.siglogo && /<img src="https:\/\/app\.nrgtech\.ca\/brand\/\d+\/siglogo\.png" width="42"/.test(r.d.preview) && /border-right:2px solid/.test(r.d.preview), "siglogo: PNG stored and the classic signature shows it", r.d.preview);
r = await put("/api/brand/file?kind=font&name=Brand.woff2", Buffer.from("wOF2fake"), "font/woff2", C); ok(r.d.ok && r.d.brand.files.some((f) => f.name === "Brand.woff2" && f.kind === "font"), "font file stored", r.d.brand && r.d.brand.files);
r = await put("/api/brand/file?kind=file&name=virus.exe", Buffer.from("x"), "application/octet-stream", C); ok(r.status === 400, "unknown type refused");
{ const g = await fetch(APP + "/brand/" + tid + "/Brand.woff2"); ok(g.status === 200 && /attachment/.test(g.headers.get("content-disposition") || ""), "fonts download as attachments"); }
// brand fields
r = await j("/api/brand", { name: "Maple Lane Realty", tagline: "Homes on the lane", colors: { primary: "#123456", accent: "not-a-colour", surface: "" }, fonts: { heading: "Playfair Display", body: "Inter<script>" } }, C);
ok(r.d.ok && r.d.brand.name === "Maple Lane Realty" && r.d.brand.colors.primary === "#123456" && r.d.brand.colors.accent === "" && r.d.brand.fonts.heading === "Playfair Display" && r.d.brand.fonts.body === "Interscript" && /Playfair\+Display/.test(r.d.brand.fonts.google_css) && /color:#123456/.test(r.d.preview) && /Maple Lane Realty/.test(r.d.preview) && /'Interscript',Arial/.test(r.d.preview), "brand saved: name, colours validated, fonts cleaned, signature follows", r.d);
r = await j("/api/me", null, C); ok(r.d.user.brand.mark_url && /mark\.svg$/.test(r.d.user.brand.mark_url) && r.d.user.brand.primary === "#123456", "/api/me: mark url + primary", r.d.user.brand);
// generate a kit (mock designer)
r = await j("/api/brand/generate", { business_name: "Maple Lane Realty", about: "FAILKIT" }, C); ok(r.status === 400 && /couldn't be used/.test(r.d.error), "generate: bad designer answer handled (two tries)", r.d);
r = await j("/api/brand/generate", { business_name: "Maple Lane Realty", about: "Ottawa west, families, calm and honest", style: "warm, modern" }, C);
const k = r.d.ok && r.d.brand.kit;
ok(r.d.ok && k && k.fonts.heading === "Fraunces" && k.palette.primary.hex === "#1f4d3a" && r.d.brand.colors.primary === "#1f4d3a" && r.d.brand.fonts.heading === "Fraunces" && r.d.brand.mark.name === "mark.svg" && r.d.brand.files.some((f) => f.name === "logo.svg") && r.d.brand.runs.length === 1 && k.wordmark.text === "Maple Lane Realty" && /^<svg width="256" height="256"/.test(k.mark_svg), "generate: kit stored, colours/fonts applied, mark.svg + logo.svg written", r.d);
{ const g = await fetch(APP + "/brand/" + tid + "/logo.svg"); const t = await g.text(); ok(g.status === 200 && /@import url\('https:\/\/fonts\.googleapis\.com\/css2\?family=Fraunces/.test(t) && /MAPLE LANE REALTY/.test(t), "logo.svg: wordmark in the heading font", t.slice(0, 300)); }
{ const g = await fetch(APP + "/brand/" + tid + "/mark.svg"); const t = await g.text(); ok(/#1f4d3a/.test(t) && !/circle/.test(t), "mark.svg replaced by the generated mark"); }
r = await j("/api/brand/kit", null, C); ok(r.status === 200 && /Maple Lane Realty/.test(r.text) && /Fraunces/.test(r.text) && /Deep Spruce/.test(r.text) && /Email signature/.test(r.text) && /fonts\.googleapis\.com/.test(r.text), "brand kit page renders", (r.text || "").slice(0, 200));
// chat tool (mock model routes "brand kit for X" to create_brand_kit)
r = await j("/api/chat", { message: "brand kit for Lane and Co: condos downtown" }, C);
ok(r.d.ok && (r.d.cards || []).some((c) => c.type === "brand" && c.name === "Lane and Co" && c.palette.length === 5 && /mark\.svg/.test(c.mark_url)) && /Brand page/.test(r.d.text || r.d.reply || JSON.stringify(r.d)), "chat: create_brand_kit tool → brand card", r.d);
r = await j("/api/brand", null, C); ok(r.d.brand.runs.length === 2 && r.d.brand.name === "Lane and Co", "two kit runs today, brand renamed by the chat kit", r.d.brand.runs);
// app icon
r = await j("/api/brand/icon", { on: true }, C); ok(r.status === 400 && /three icon sizes/.test(r.d.error), "icon: needs the three files first");
for (const n of ["icon-512.png", "icon-192.png", "icon-180.png"]) { r = await put("/api/brand/file?kind=icon&name=" + n, PNG, "image/png", C); ok(r.d.ok, "icon file " + n); }
r = await put("/api/brand/file?kind=icon&name=icon-64.png", PNG, "image/png", C); ok(r.status === 400, "icon: other names refused");
r = await j("/api/brand", null, C); ok(r.d.brand.icon && r.d.brand.icon.ready && !r.d.brand.icon.on, "icon ready, not on yet", r.d.brand.icon);
r = await j("/api/brand/icon", { on: true }, C); ok(r.d.ok && r.d.brand.icon.on, "icon switched on", r.d);
{ const g = await (await fetch(APP + "/manifest.webmanifest?t=" + tid)).json(); ok(g.icons[0].src === "https://app.nrgtech.ca/brand/" + tid + "/icon-192.png" && g.start_url === "/?t=" + tid, "manifest?t= uses the tenant icons", g); }
{ const g = await (await fetch(APP + "/manifest.webmanifest")).json(); ok(g.icons[0].src === "/icon-192.png", "plain manifest stays NRG Agent's"); }
{ const g = await (await fetch(APP + "/manifest.webmanifest?t=999999")).json(); ok(g.icons[0].src === "/icon-192.png", "manifest for an unknown tenant falls back"); }
r = await j("/api/me", null, C); ok(r.d.user.brand.icon === true, "/api/me: icon on");
r = await j("/api/brand/icon", { on: false }, C); ok(r.d.ok && !r.d.brand.icon.on, "icon switched off");
// email send carries the signature (mock Outlook)
{ const st = await j("/api/connect/microsoft", null, C); const loc = st.headers.get("location") || ""; const state = /state=([a-f0-9]+)/.exec(loc); ok(st.status === 302 && state, "outlook: connect starts", loc);
  const cb = await j("/api/connect/microsoft/callback?code=mockcode&state=" + (state ? state[1] : ""), null, C); ok(cb.status === 302 && !/connect_error/.test(cb.headers.get("location") || ""), "outlook: callback connects", cb.headers.get("location")); }
r = await j("/api/mail/send", { to: "client@example.com", subject: "Hello", body: "Hi there,\n\nSaturday works.\n\nBrand" }, C); ok(r.d.ok, "mail sent through the mock", r.d);
{ const sent = await (await fetch(APP + "/__local/sent")).json(); const last = sent.filter((x) => /sendMail/.test(x.path)).pop(); const body = last ? JSON.parse(last.body) : null; const html = body ? body.message.body.content : "";
  ok(html && /Saturday works\.<br>/.test(html) && /<table role="presentation"/.test(html) && /Brand Owner/.test(html) && /siglogo\.png/.test(html) && /color:#1f4d3a/.test(html) && /Lane and Co/.test(html), "sent email = body + signature block in brand colours with the logo", html.slice(0, 600)); }
r = await j("/api/signature", { mode: "none" }, C); r = await j("/api/mail/send", { to: "client@example.com", subject: "Hello 2", body: "Plain." }, C);
{ const sent = await (await fetch(APP + "/__local/sent")).json(); const last = sent.filter((x) => /sendMail/.test(x.path)).pop(); const html = JSON.parse(last.body).message.body.content; ok(!/<table/.test(html) && /Plain\./.test(html), "signature off → plain body"); }
r = await j("/api/signature", { mode: "generated", layout: "minimal", fields: { phone: "(613) 555 0100" } }, C); ok(r.d.ok && !/<img/.test(r.d.preview) && /Brand Owner/.test(r.d.preview), "minimal layout: no logo");
// export
r = await j("/api/account/export", null, C); ok(r.d && r.d.brand && r.d.brand.name === "Lane and Co" && r.d.signature && r.d.signature.mode === "generated", "export includes brand + signature");
// member: own signature, no brand edits
r = await j("/api/setup/team/invite", { email: mem, name: "Sam Member" }, C); ok(r.d.ok, "member invited");
let m = await signin(mem, "556678"); const M = m.cookie;
r = await j("/api/brand", null, M); ok(r.d.ok && !r.d.owner && r.d.brand.name === "Lane and Co" && r.d.signature.mode === "unset", "member sees the tenant brand, has no signature yet");
r = await j("/api/brand", { name: "Hijack" }, M); ok(r.status === 403, "member cannot edit the brand");
r = await put("/api/brand/file?kind=mark&name=mark.svg", Buffer.from(SVG_OK), "image/svg+xml", M); ok(r.status === 403, "member cannot upload brand files");
r = await j("/api/brand/generate", { business_name: "x" }, M); ok(r.status === 403, "member cannot generate a kit");
r = await j("/api/signature", { mode: "generated", layout: "classic", fields: { title: "Sales Representative", phone: "(613) 555 0199" } }, M);
ok(r.d.ok && /Sam Member/.test(r.d.preview) && /Sales Representative/.test(r.d.preview) && /siglogo\.png/.test(r.d.preview) && /Lane and Co/.test(r.d.preview), "member's own signature in the tenant's brand", r.d.preview);
r = await j("/api/chat", { message: "brand kit for Nope: x" }, M); ok(r.d.ok && !(r.d.cards || []).some((c) => c.type === "brand"), "chat: member asking for a kit gets no kit", r.d);
// account delete purges the bucket
r = await j("/api/account/delete", { confirm: em }, C); ok(r.d.ok && r.d.owner, "owner deleted the account", r.d);
{ const g = await fetch(APP + "/brand/" + tid + "/mark.svg"); ok(g.status === 404, "brand files purged with the account"); }
console.log(fails ? "\n" + fails + " FAILED" : "\nALL PASSED"); process.exit(fails ? 1 : 0);
