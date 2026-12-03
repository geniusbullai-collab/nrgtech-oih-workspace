// Local Library harness (2026-11-11): uploads, the website-library bridge (mock site), find_files through chat, attachment to Outlook. Needs nrg-agent-local :8791. Run: node scripts/test_library_local.mjs
import { execFileSync } from "child_process"; import path from "path";
const APP = "http://127.0.0.1:8791", S = path.dirname(decodeURIComponent(new URL(import.meta.url).pathname));
let fails = 0; const ok = (c, m, extra) => { console.log((c ? "PASS " : "FAIL ") + m + (c ? "" : "  " + (extra === undefined ? "" : JSON.stringify(extra).slice(0, 600)))); if (!c) fails++; };
const sql = (q) => JSON.parse(execFileSync(process.execPath, [path.join(S, "local_db.mjs"), "sql", q], { encoding: "utf8" }).replace(/^RUN:/, ""));
const j = async (p, body, cookie, method) => { const r = await fetch(APP + p, { method: method || (body ? "POST" : "GET"), headers: Object.assign({ "content-type": "application/json", origin: APP }, cookie ? { cookie } : {}), body: body ? JSON.stringify(body) : undefined, redirect: "manual" }); let d = null; try { d = await r.clone().json(); } catch (e) { d = null; } return { status: r.status, d, headers: r.headers, text: d ? null : await r.text() }; };
const put = async (p, bytes, type, cookie) => { const r = await fetch(APP + p, { method: "PUT", headers: { "content-type": type, origin: APP, cookie }, body: bytes }); let d = null; try { d = await r.json(); } catch (e) { d = null; } return { status: r.status, d }; };
const signin = async (em, code) => { execFileSync(process.execPath, [path.join(S, "local_db.mjs"), "code", em, code]); const r = await j("/api/auth/verify", { email: em, code }); return { cookie: (r.headers.get("set-cookie") || "").split(";")[0], d: r.d }; };
const em = "lib.owner@example.com", mem = "lib.member@example.com";
sql("DELETE FROM ag_sessions WHERE user_id IN (SELECT id FROM ag_users WHERE email IN ('" + em + "','" + mem + "'))");
sql("DELETE FROM ag_library WHERE tenant_id IN (SELECT tenant_id FROM ag_users WHERE email = '" + em + "')");
sql("DELETE FROM ag_connections WHERE tenant_id IN (SELECT tenant_id FROM ag_users WHERE email = '" + em + "')");
sql("DELETE FROM ag_tenants WHERE owner_user_id IN (SELECT id FROM ag_users WHERE email = '" + em + "')");
sql("DELETE FROM ag_users WHERE email IN ('" + em + "','" + mem + "')"); sql("DELETE FROM nrg_agent_waitlist WHERE email IN ('" + em + "','" + mem + "')"); sql("DELETE FROM nrg_customers WHERE email = '" + em + "'");
sql("INSERT INTO nrg_customers (created_at, updated_at, email, name, segment, billing, package_id, service_ids, stripe_session_id, status, agent_tier) VALUES ('2026-11-11T00:00:00Z','2026-11-11T00:00:00Z','" + em + "','Lib Owner','team','monthly',NULL,'','cs_test_local_lib','active','team')");
sql("INSERT INTO nrg_agent_waitlist (created_at, updated_at, email, name, segment, status, consent_text, consent_at) VALUES ('2026-11-11T00:00:00Z','2026-11-11T00:00:00Z','" + em + "','Lib Owner','team','converted','c','2026-11-11T00:00:00Z')");
let s = await signin(em, "991122"); const C = s.cookie;
sql("UPDATE ag_users SET brokerage_address = '1 Harness Way, Ottawa, ON K1A 0A1' WHERE email = '" + em + "'"); /* 2026-11-30: CASL needs a mailing address before a new email goes out */
ok(s.d.ok, "owner signs in");
let r = await j("/api/profile", { name: "Jordan Test", brokerage: "Test Realty" }, C);
r = await j("/api/library", null, C); ok(r.d.ok && r.d.files.length === 0 && r.d.remote === null && r.d.owner, "library: empty, no website library", r.d);
r = await j("/api/setup", null, C); ok(r.d.items.some((i) => i.key === "library" && !i.done && i.optional), "checklist: library step, optional, not done");
// uploads
r = await put("/api/library/file?name=Buyer%20Guide%202027.pdf&title=Buyer%20Guide%202027&category=Buying", Buffer.from("%PDF-1.4 local buyer guide"), "application/pdf", C); ok(r.d.ok && r.d.file.id === "lib:" + r.d.file.id.split(":")[1] && r.d.file.title === "Buyer Guide 2027", "upload: PDF stored", r.d);
const guideId = r.d.file.id;
r = await put("/api/library/file?name=Seller%20Checklist.docx", Buffer.from("PK fake docx"), "application/octet-stream", C); ok(r.d.ok && r.d.file.title === "Seller Checklist" && /wordprocessingml/.test(r.d.file.type), "upload: docx, title from the file name", r.d);
r = await put("/api/library/file?name=virus.exe", Buffer.from("x"), "application/octet-stream", C); ok(r.status === 400, "upload: exe refused");
r = await j("/api/library", null, C); ok(r.d.files.length === 2 && r.d.files[0].title === "Seller Checklist" && r.d.files[0].mine, "library lists 2 uploads, newest first, mine", r.d.files);
r = await j("/api/library?q=buyer", null, C); ok(r.d.files.length === 1 && r.d.files[0].id === guideId, "search by words", r.d.files);
{ const g = await fetch(APP + "/api/library/" + guideId + "/file", { headers: { cookie: C } }); const t = await g.text(); ok(g.status === 200 && g.headers.get("content-type") === "application/pdf" && /inline; filename="Buyer Guide 2027.pdf"/.test(g.headers.get("content-disposition")) && /local buyer guide/.test(t), "file served inline with its name"); }
r = await j("/api/setup", null, C); ok(r.d.items.some((i) => i.key === "library" && i.done), "checklist: library step done after an upload");
// website library needs the lead key
r = await j("/api/setup/library", { url: "https://mock-site.example.com" }, C); ok(r.status === 400 && /lead key/.test(r.d.text), "website library: needs the website lead key first", r.d);
r = await j("/api/setup/website", { label: "Mock site" }, C); ok(r.d.ok, "website lead key made");
r = await j("/api/setup/library", { url: "mock-site.example.com" }, C); ok(r.d.ok && r.d.count === 2 && /2 documents/.test(r.d.text), "website library connected with the lead key (2 documents)", r.d);
r = await j("/api/setup/library", { url: "https://mock-site.example.com", key: "wrongkey" }, C); ok(r.status === 400 && /refused/.test(r.d.text), "website library: wrong explicit key refused", r.d);
r = await j("/api/library", null, C); ok(r.d.remote && r.d.remote.count === 2 && r.d.files.length === 4 && r.d.files.some((f) => f.id === "api:guide-buyer" && f.source === "mock-site.example.com library"), "library merges uploads + website documents", r.d.remote);
r = await j("/api/library?q=first-time buyer guide", null, C); ok(r.d.files[0].id === "api:guide-buyer", "ranking: the website's buyer guide first for 'first-time buyer guide'", r.d.files.map((f) => f.id));
{ const g = await fetch(APP + "/api/library/api:guide-buyer/file", { headers: { cookie: C } }); const t = await g.text(); ok(g.status === 200 && /mock guide-buyer/.test(t) && /Ottawa First-Time Buyer Guide - Mock Site.pdf/.test(g.headers.get("content-disposition")), "website file streamed through NRG Agent with its catalogue name"); }
r = await j("/api/connections", null, C); ok(r.d.connections.some((c) => c.kind === "library" && c.status === "connected"), "connections list shows the library");
// chat: find + attach (mock Outlook)
{ const st = await j("/api/connect/microsoft", null, C); const state = /state=([a-f0-9]+)/.exec(st.headers.get("location") || ""); await j("/api/connect/microsoft/callback?code=mockcode&state=" + state[1], null, C); }
r = await j("/api/chat", { message: "Send Priya the first-time buyer guide" }, C);
let files = r.d.ok && (r.d.cards || []).filter((c) => c.type === "files")[0], draft = r.d.ok && (r.d.cards || []).filter((c) => c.type === "draft")[0];
ok(files && files.files.length >= 2 && files.files[0].id === "api:guide-buyer" && files.sources.indexOf("library") >= 0, "chat: find_files searched library + website (website first-time guide ranks first)", r.d);
ok(draft && draft.can_send && draft.attach.length === 1 && draft.attach[0].id === "api:guide-buyer" && /Buyer Guide/.test(draft.attach[0].name), "chat: draft carries the website guide as an attachment", draft);
r = await j("/api/mail/send", { to: draft.to, subject: draft.subject, body: draft.body, attach: draft.attach }, C); ok(r.d.ok, "mail sent", r.d);
{ const sent = await (await fetch(APP + "/__local/sent")).json(); const last = sent.filter((x) => /sendMail/.test(x.path)).pop(); const a = JSON.parse(last.body).message.attachments[0];
  const web = JSON.parse(last.body).message.attachments.filter((x) => /Ottawa First-Time/.test(x.name))[0]; ok(web && web.contentType === "application/pdf" && Buffer.from(web.contentBytes, "base64").toString().indexOf("mock guide-buyer") >= 0 && a, "Outlook got the website's PDF bytes", web && { name: web.name, type: web.contentType }); }
r = await j("/api/chat", { message: "Send Priya the buyer guide 2027" }, C);
draft = r.d.ok && (r.d.cards || []).filter((c) => c.type === "draft")[0]; ok(draft && draft.attach[0].id === guideId && /Buyer Guide 2027/.test(draft.attach[0].name), "chat: an uploaded file attaches too (exact title wins)", draft && draft.attach);
r = await j("/api/mail/send", { to: draft.to, subject: draft.subject, body: draft.body, attach: draft.attach }, C); ok(r.d.ok, "mail with the upload sent");
{ const sent = await (await fetch(APP + "/__local/sent")).json(); const a = JSON.parse(sent.filter((x) => /sendMail/.test(x.path)).pop().body).message.attachments[0]; ok(a && a.name === "Buyer Guide 2027.pdf" && Buffer.from(a.contentBytes, "base64").toString().indexOf("local buyer guide") >= 0, "Outlook got the uploaded PDF bytes", a && a.name); }
r = await j("/api/chat", { message: "Send Priya the moon map" }, C); ok(r.d.ok && !(r.d.cards || []).some((c) => c.type === "draft") && /Nothing in the library matched/.test(r.d.reply), "chat: no match → honest answer, no draft", r.d);
// member: can upload and use, cannot delete the owner's file or connect
r = await j("/api/setup/team/invite", { email: mem, name: "Sam Member" }, C);
let m = await signin(mem, "991123"); const M = m.cookie;
r = await j("/api/library", null, M); ok(r.d.ok && r.d.files.length === 4 && !r.d.owner, "member sees the shared library");
r = await j("/api/library/" + guideId + "/delete", {}, M); ok(r.status === 403, "member cannot delete the owner's upload");
r = await j("/api/setup/library", { url: "https://mock-site.example.com" }, M); ok(r.status === 403, "member cannot connect a website library");
r = await put("/api/library/file?name=Open%20House%20Sheet.pdf", Buffer.from("%PDF-1.4 member"), "application/pdf", M); ok(r.d.ok, "member uploads a file");
r = await j("/api/library/" + r.d.file.id + "/delete", {}, M); ok(r.d.ok, "member deletes their own file");
// refresh + disconnect + owner delete
r = await j("/api/library/refresh", {}, C); ok(r.d.ok && r.d.count === 2, "refresh re-reads the website catalogue");
r = await j("/api/connections/library/disconnect", {}, C); ok(r.d.ok, "owner disconnects the website library");
r = await j("/api/library", null, C); ok(r.d.remote === null && r.d.files.length === 2, "after disconnect: uploads only");
r = await j("/api/library/" + guideId + "/delete", {}, C); ok(r.d.ok, "owner deletes a file");
{ const g = await fetch(APP + "/api/library/" + guideId + "/file", { headers: { cookie: C } }); ok(g.status === 404, "deleted file is gone"); }
console.log(fails ? "\n" + fails + " FAILED" : "\nALL PASSED"); process.exit(fails ? 1 : 0);
