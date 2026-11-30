// B6 on the frozen live build (:8792): the draft card through chat (mock model passes attach ids), then Send exactly as the card does for
// (a) a link-in-body draft with no attach ids, (b) the chat draft card, (c) a reply to an inbox email with the CMA attached.
import { execFileSync } from "child_process"; import path from "path"; import fs from "fs";
const APP = "http://127.0.0.1:8792", H = path.dirname(decodeURIComponent(new URL(import.meta.url).pathname)), OUT = process.argv[2];
const j = async (p, body, cookie) => { const r = await fetch(APP + p, { method: body ? "POST" : "GET", headers: Object.assign({ "content-type": "application/json", origin: APP }, cookie ? { cookie } : {}), body: body ? JSON.stringify(body) : undefined, redirect: "manual" }); const t = await r.text(); let d; try { d = JSON.parse(t); } catch (e) { d = { raw: t.slice(0, 200) }; } return { status: r.status, d, headers: r.headers }; };
const em = "journey-test@nrgtech.ca";
execFileSync(process.execPath, [path.join(H, "scripts/local_db.mjs"), "code", em, "445566"]);
const v = await j("/api/auth/verify", { email: em, code: "445566" }); const C = (v.headers.get("set-cookie") || "").split(";")[0];
const docs = (await j("/api/documents", null, C)).d.documents; const cma = docs.find(d => d.kind === "cma" && d.id === 4) || docs.find(d => d.kind === "cma");
console.log("CMA:", cma.id, cma.name, cma.size, "bytes");
const before = (await (await fetch(APP + "/__local/sent")).json()).length;
// (b) chat draft through the mock model (passes attach_document_ids)
let r = await j("/api/chat", { message: "Email the document \"" + cma.title + "\" (id " + cma.id + ") to QA Client" }, C);
const card = (r.d.cards || []).find(c => c.type === "draft"); console.log("(b) chat draft card:", JSON.stringify(card));
// (b) send as the card does
let s = await j("/api/mail/send", { to: card.to, subject: card.subject, body: card.body, reply_to: card.reply_to || "", attach: card.attach || [] }, C); console.log("(b) send:", s.status, JSON.stringify(s.d));
// (a) link in body, no attach ids → the card's attach is [] (draft_message only fills attach from attach_document_ids / attach_file_ids)
s = await j("/api/mail/send", { to: "qa-client@nrgtech.ca", subject: "Your CMA for 251 Tofino Private", body: "Hi QA,\n\nHere is the CMA: https://app.nrgtech.ca" + cma.url + "\n\nNarges", reply_to: "", attach: [] }, C); console.log("(a) send:", s.status, JSON.stringify(s.d));
// (c) reply to inbox email AAMkLOCAL1 with the CMA attached (what the card sends when draft_message had reply_to_mail_id + attach_document_ids)
s = await j("/api/mail/send", { to: "priya.shah@example.com", subject: "Re: Can we see 18 Elm Street on Saturday?", body: "Hi Priya,\n\nThe CMA is attached.\n\nNarges", reply_to: "AAMkLOCAL1", attach: [{ doc: cma.id, name: cma.name }] }, C); console.log("(c) send:", s.status, JSON.stringify(s.d));
// (d) reply with NO attach (the model forgot the ids on a reply)
s = await j("/api/mail/send", { to: "priya.shah@example.com", subject: "Re: Can we see 18 Elm Street on Saturday?", body: "Hi Priya,\n\nThe CMA is attached.\n\nNarges", reply_to: "AAMkLOCAL1", attach: [] }, C); console.log("(d) send:", s.status, JSON.stringify(s.d));
const sent = (await (await fetch(APP + "/__local/sent")).json()).slice(before);
const red = sent.map(x => { let b = null; try { b = JSON.parse(x.body); } catch (e) { b = x.body; } const m = (b && b.message) || b || {}; return { path: x.path, to: (m.toRecipients || []).map(t => t.emailAddress.address), subject: m.subject, attachments: (m.attachments || []).map(a => ({ name: a.name, contentType: a.contentType, b64chars: (a.contentBytes || "").length })), body_has_app_link: /\/api\/documents\/\d+\/file/.test(JSON.stringify(m)), body_text: String((m.body && m.body.content) || b.comment || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 200) }; });
console.log(JSON.stringify(red, null, 1)); fs.writeFileSync(path.join(OUT, "b6_local_sent.json"), JSON.stringify(red, null, 1));
