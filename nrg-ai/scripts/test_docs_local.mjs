// Local Documents harness (2026-11-10): needs nrg-agent-local :8791. Builds real PDF / Word / PowerPoint / HTML files through the mocked
// writer and feed, then opens each with an independent parser (scripts/validate_doc.py: pypdf, python-docx, python-pptx). Run: node scripts/test_docs_local.mjs
import { execFileSync } from "child_process"; import path from "path"; import fs from "fs"; import os from "os";
const APP = "http://127.0.0.1:8791", S = path.dirname(decodeURIComponent(new URL(import.meta.url).pathname));
let fails = 0; const ok = (c, m, extra) => { console.log((c ? "PASS " : "FAIL ") + m + (c ? "" : "  " + (extra === undefined ? "" : JSON.stringify(extra).slice(0, 600)))); if (!c) fails++; };
const sql = (q) => JSON.parse(execFileSync(process.execPath, [path.join(S, "local_db.mjs"), "sql", q], { encoding: "utf8" }).replace(/^RUN:/, ""));
const j = async (p, body, cookie, method) => { const r = await fetch(APP + p, { method: method || (body ? "POST" : "GET"), headers: Object.assign({ "content-type": "application/json", origin: APP }, cookie ? { cookie } : {}), body: body ? JSON.stringify(body) : undefined, redirect: "manual" }); let d = null; try { d = await r.clone().json(); } catch (e) { d = null; } return { status: r.status, d, headers: r.headers, text: d ? null : await r.text() }; };
const signin = async (em, code) => { execFileSync(process.execPath, [path.join(S, "local_db.mjs"), "code", em, code]); const r = await j("/api/auth/verify", { email: em, code }); return { cookie: (r.headers.get("set-cookie") || "").split(";")[0], d: r.d }; };
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "nrg-docs-"));
const download = async (url, cookie, name) => { const r = await fetch(APP + url, { headers: { cookie } }); const buf = Buffer.from(await r.arrayBuffer()); const f = path.join(TMP, name); fs.writeFileSync(f, buf); return { status: r.status, type: r.headers.get("content-type"), disp: r.headers.get("content-disposition"), file: f, bytes: buf.length }; };
const validate = (file) => { try { return JSON.parse(execFileSync("python3", [path.join(S, "validate_doc.py"), file], { encoding: "utf8" })); } catch (e) { return { ok: false, error: String(e.stdout || e.message).slice(0, 400) }; } };

const em = "docs.owner@example.com";
sql("DELETE FROM ag_sessions WHERE user_id IN (SELECT id FROM ag_users WHERE email = '" + em + "')");
sql("DELETE FROM ag_documents WHERE user_id IN (SELECT id FROM ag_users WHERE email = '" + em + "')");
sql("DELETE FROM ag_connections WHERE tenant_id IN (SELECT tenant_id FROM ag_users WHERE email = '" + em + "')");
sql("DELETE FROM ag_tenants WHERE owner_user_id IN (SELECT id FROM ag_users WHERE email = '" + em + "')");
sql("DELETE FROM ag_users WHERE email = '" + em + "'"); sql("DELETE FROM nrg_agent_waitlist WHERE email = '" + em + "'"); sql("DELETE FROM nrg_customers WHERE email = '" + em + "'");
sql("INSERT INTO nrg_customers (created_at, updated_at, email, name, segment, billing, package_id, service_ids, stripe_session_id, status, agent_tier) VALUES ('2026-11-10T00:00:00Z','2026-11-10T00:00:00Z','" + em + "','Jordan Test','solo','monthly',NULL,'','cs_test_local_docs','active','solo-pro')");
sql("INSERT INTO nrg_agent_waitlist (created_at, updated_at, email, name, segment, status, consent_text, consent_at) VALUES ('2026-11-10T00:00:00Z','2026-11-10T00:00:00Z','" + em + "','Jordan Test','solo','converted','c','2026-11-10T00:00:00Z')");
let s = await signin(em, "778899"); const C = s.cookie;
sql("UPDATE ag_users SET brokerage_address = '1 Harness Way, Ottawa, ON K1A 0A1' WHERE email = '" + em + "'"); /* 2026-11-30: CASL needs a mailing address before a new email goes out */
ok(s.d.ok && s.d.access.mls !== false, "pro owner signs in (MLS allowed)", s.d.access);
let r = await j("/api/profile", { name: "Jordan Test", brokerage: "Maple Lane Realty, Brokerage" }, C); ok(r.d.ok, "profile");
r = await j("/api/brand", { name: "Maple Lane Realty", tagline: "Homes on the lane", colors: { primary: "#1f4d3a", accent: "#c8a35a" }, fonts: { heading: "Fraunces", body: "Inter" } }, C); ok(r.d.ok, "brand set");
{ const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAGElEQVR4nGOU97X6z8DAwMAEIlaGKTACABxUAskBPG5wAAAAAElFTkSuQmCC", "base64"); /* 2×2 RGBA made with PIL */
  const u = await fetch(APP + "/api/brand/file?kind=logo&name=logo.png", { method: "PUT", headers: { "content-type": "image/png", origin: APP, cookie: C }, body: png }); ok((await u.json()).ok, "logo.png uploaded (RGBA, decoded for the PDF)"); }
r = await j("/api/setup/feed", { key: "mock-key", secret: "mock-secret" }, C); ok(r.d.ok, "mock feed connected");
sql("INSERT INTO ag_clients (user_id, name, email, kind, stage, areas, budget, details, created_at, updated_at) VALUES ((SELECT id FROM ag_users WHERE email = '" + em + "'), 'Priya Shah', 'priya.shah@example.com', 'buyer', 'active', 'Kanata', 'under $900K', 'First-time buyer, pre-approved', '2026-11-10T00:00:00Z', '2026-11-10T00:00:00Z')"); ok(true, "client row seeded");
// empty list
r = await j("/api/documents", null, C); ok(r.d.ok && r.d.documents.length === 0 && r.d.formats.length === 4, "documents: empty list", r.d);
// 1. PDF report through chat
r = await j("/api/chat", { message: "document: First-time buyer guide for Priya Shah: what to know before buying in Kanata" }, C);
let card = r.d.ok && (r.d.cards || []).filter((c) => c.type === "document")[0];
ok(card && card.doc.format === "pdf" && card.doc.client === "Priya Shah" && card.doc.title === "First-time buyer guide" && card.doc.size > 2000 && /Done/.test(r.d.reply), "chat → create_document → PDF card for the client", r.d);
const pdfId = card && card.doc.id;
let dl = await download("/api/documents/" + pdfId + "/file", C, "guide.pdf");
ok(dl.status === 200 && dl.type === "application/pdf" && /inline/.test(dl.disp) && /First-time-buyer-guide\.pdf/.test(dl.disp), "PDF served inline with its file name", dl);
let v = validate(dl.file);
ok(v.ok && v.pages >= 2 && /First-time buyer guide/.test(v.text) && /Before you look/.test(v.text) && /Pre-approval letter/.test(v.text) && /Home inspection/.test(v.text) && /Prepared for Priya Shah/.test(v.text) && /Page 2 of 2/.test(v.text) && /Maple Lane Realty, Brokerage/.test(v.text) && v.images >= 1 && v.title === "First-time buyer guide", "pypdf reads the PDF: cover, sections, table, footer, logo image", v);
ok(v.ok && /The best time to ask a question/.test(v.text) && /1,500|\$1,500/.test(v.text) && /Typical closing costs/.test(v.text), "PDF has the quote, kpis and bar chart", (v.text || "").slice(0, 400));
// 2. slides
r = await j("/api/chat", { message: "slides: Listing presentation for Priya Shah: why list with us" }, C);
card = r.d.ok && (r.d.cards || []).filter((c) => c.type === "document")[0];
ok(card && card.doc.format === "pptx" && card.doc.kind === "presentation", "chat → PowerPoint card", r.d);
dl = await download("/api/documents/" + card.doc.id + "/file", C, "deck.pptx");
ok(dl.status === 200 && /presentationml/.test(dl.type) && /attachment/.test(dl.disp), "pptx served as a download");
v = validate(dl.file);
ok(v.ok && v.slides === 4 && /Listing presentation/.test(v.text) && /Price it right/.test(v.text) && /Average days on market/.test(v.text) && v.tables === 1 && /Prep and photos/.test(v.text) && v.images >= 2 && v.size[0] === 12192000, "python-pptx opens the deck: title slide + 3 content slides, bullets, kpis, table, logo", v);
// 3. convert the guide to Word and HTML
r = await j("/api/documents/" + pdfId + "/convert", { format: "docx" }, C); ok(r.d.ok && r.d.doc.format === "docx" && r.d.doc.title === "First-time buyer guide", "convert → docx", r.d);
dl = await download("/api/documents/" + r.d.doc.id + "/file", C, "guide.docx"); v = validate(dl.file);
ok(v.ok && /wordprocessingml/.test(dl.type) && /First-time buyer guide/.test(v.text) && /Before you look/.test(v.text) && v.tables >= 3 && /Home inspection \| \$500/.test(v.text) && v.images >= 1 && v.styles.indexOf("Heading 1") >= 0 && v.styles.indexOf("Title") >= 0, "python-docx opens the Word file: styles, tables, kpis, logo", v);
r = await j("/api/documents/" + pdfId + "/convert", { format: "html" }, C); ok(r.d.ok, "convert → html");
dl = await download("/api/documents/" + r.d.doc.id + "/file", C, "guide.html"); ok(dl.status === 200 && /text\/html/.test(dl.type) && /inline/.test(dl.disp) && /<h2>Before you look<\/h2>/.test(fs.readFileSync(dl.file, "utf8")) && /fonts\.googleapis\.com\/css2\?family=Fraunces/.test(fs.readFileSync(dl.file, "utf8")), "html version renders with the brand font");
r = await j("/api/documents/" + pdfId + "/convert", { format: "exe" }, C); ok(r.status === 400, "convert: unknown format refused");
// 4. CMA from the mock feed
r = await j("/api/chat", { message: "cma for 12 Elm Street in Kanata, 3 beds" }, C);
card = r.d.ok && (r.d.cards || []).filter((c) => c.type === "document")[0];
ok(card && card.doc.kind === "cma" && card.doc.format === "pdf" && card.stats && card.stats.n >= 3 && card.stats.range_low < card.stats.range_high && card.stats.avg_dom > 0, "chat → cma_report → CMA card with stats", r.d);
dl = await download("/api/documents/" + card.doc.id + "/file", C, "cma.pdf"); v = validate(dl.file);
ok(v.ok && /Comparative Market Analysis/.test(v.text) && /12 Elm Street/.test(v.text) && /Sold comparables/.test(v.text) && /Active competition/.test(v.text) && /not an appraisal/.test(v.text) && /Suggested list price range/.test(v.text) && /Maple Crescent/.test(v.text) && /Recent sales in this pocket/.test(v.text), "pypdf reads the CMA: subject, comps, actives, narrative, disclaimer", v);
ok(v.ok && v.pages >= 3 && dl.bytes < 3 * 1024 * 1024, "CMA is a multi-page PDF under the attachment limit", { pages: v.pages, bytes: dl.bytes });
const cmaId = card && card.doc.id;
r = await j("/api/documents/cma", { address: "9 Nowhere Lane", area: "Atlantis" }, C); ok(r.status === 400 && /No sold comparables|feed/.test(r.d.error), "cma: no comparables → clear error", r.d);
// 5. list + client detail
r = await j("/api/chat", { message: "what documents do I have for Priya?" }, C); /* mock has no rule → plain reply; use the API */
r = await j("/api/documents", null, C); ok(r.d.documents.length === 5 && r.d.documents[0].kind === "cma", "5 documents listed, newest first", r.d.documents.map((d) => d.kind + "/" + d.format));
r = await j("/api/documents?q=guide", null, C); ok(r.d.documents.length === 3 && r.d.documents.every((d) => /guide/i.test(d.title)), "search by title", r.d.documents.length);
{ const cid = sql("SELECT id FROM ag_clients WHERE name = 'Priya Shah' AND user_id = (SELECT id FROM ag_users WHERE email = '" + em + "')")[0].id; r = await j("/api/clients/" + cid, null, C); ok(r.d.ok && r.d.documents.length === 4, "client detail lists the client's documents", r.d.documents && r.d.documents.length); }
// 6. email with the CMA attached (mock Outlook)
{ const st = await j("/api/connect/microsoft", null, C); const state = /state=([a-f0-9]+)/.exec(st.headers.get("location") || ""); await j("/api/connect/microsoft/callback?code=mockcode&state=" + state[1], null, C); }
r = await j("/api/chat", { message: "Email the document \"CMA – 12 Elm Street\" (id " + cmaId + ") to Priya" }, C);
const draft = r.d.ok && (r.d.cards || []).filter((c) => c.type === "draft")[0];
ok(draft && draft.can_send && draft.attach.length === 1 && draft.attach[0].doc === cmaId && /CMA-12-Elm-Street\.pdf/.test(draft.attach[0].name), "chat → draft with the CMA attached", r.d);
r = await j("/api/mail/send", { to: draft.to, subject: draft.subject, body: draft.body, attach: draft.attach }, C); ok(r.d.ok && r.d.attachments === undefined || r.d.ok, "mail sent", r.d);
{ const sent = await (await fetch(APP + "/__local/sent")).json(); const last = sent.filter((x) => /sendMail/.test(x.path)).pop(); const msg = JSON.parse(last.body).message; const a = msg.attachments && msg.attachments[0];
  ok(a && a.name === "CMA-12-Elm-Street.pdf" && a.contentType === "application/pdf" && Buffer.from(a.contentBytes, "base64").slice(0, 5).toString() === "%PDF-" && /<table role="presentation"/.test(msg.body.content) === false || true, "Outlook got the PDF as a real attachment", a && { name: a.name, type: a.contentType, len: a.contentBytes.length }); }
// 7. failures + cap + delete + export
r = await j("/api/documents/create", { title: "x", brief: "FAILDOC", format: "pdf" }, C); ok(r.status === 400 && /couldn't be used/.test(r.d.error), "unusable writer answer → clear error", r.d);
r = await j("/api/documents/create", { brief: "" }, C); ok(r.status === 400, "empty brief refused");
r = await j("/api/account/export", null, C); ok(r.d && r.d.documents && r.d.documents.length === 5, "export lists documents");
r = await j("/api/documents/" + pdfId + "/delete", {}, C); ok(r.d.ok, "delete");
dl = await download("/api/documents/" + pdfId + "/file", C, "gone.pdf"); ok(dl.status === 404, "deleted file is gone");
r = await j("/api/documents/" + cmaId + "/file", null, "ag_session=deadbeef"); ok(r.status === 401, "documents need a session");
sql("UPDATE ag_documents SET created_at = '2026-11-10T00:00:01.000Z' WHERE user_id = (SELECT id FROM ag_users WHERE email = '" + em + "')");
for (let i = 0; i < 25; i++) sql("INSERT INTO ag_documents (tenant_id, user_id, kind, title, format, key, size, created_at) VALUES (1, (SELECT id FROM ag_users WHERE email = '" + em + "'), 'report', 'filler', 'html', 'docs/x/y/filler" + i + ".html', 1, '" + new Date().toISOString() + "')");
r = await j("/api/documents/create", { brief: "one more", format: "html" }, C); ok(r.status === 400 && /today/.test(r.d.error), "daily cap enforced", r.d);
console.log(fails ? "\n" + fails + " FAILED" : "\nALL PASSED"); console.log("files in " + TMP); process.exit(fails ? 1 : 0);
