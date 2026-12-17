// Local harness: B6 branded checklists and intake forms (ONBOARD-B6, 2026-12-17). Needs the onboard build copy's servers (app :8793, same AG_LOCAL_DB).
// Uses journey-test@nrgtech.ca's own clients ("* Forms" names, onboard-fm-*@nrgtech.ca) and deletes every row it made. Nothing is sent: drafts only.
//   AG_LOCAL_DB=<sqlite> node scripts/test_forms_local.mjs
import { execFileSync } from "child_process"; import path from "path";
const APP = process.env.AG_APP || "http://127.0.0.1:8793", S = path.dirname(decodeURIComponent(new URL(import.meta.url).pathname));
let fails = 0, passes = 0; const ok = (c, m, extra) => { console.log((c ? "PASS " : "FAIL ") + m + (c ? "" : "  " + (extra === undefined ? "" : JSON.stringify(extra).slice(0, 700)))); if (!c) fails++; else passes++; };
const sql = (q, params) => JSON.parse(execFileSync(process.execPath, [path.join(S, "local_db.mjs"), "sql", q].concat(params ? [JSON.stringify(params)] : []), { encoding: "utf8" }).replace(/^RUN:/, ""));
const one = (q, p) => sql(q, p)[0];
const signin = async (em, code) => { execFileSync(process.execPath, [path.join(S, "local_db.mjs"), "code", em, code]); const r = await fetch(APP + "/api/auth/verify", { method: "POST", headers: { "content-type": "application/json", origin: APP }, body: JSON.stringify({ email: em, code }) }); return (r.headers.get("set-cookie") || "").split(";")[0]; };
const JT = "journey-test@nrgtech.ca";
const C = await signin(JT, "774412");
const me = one("SELECT id, tenant_id FROM ag_users WHERE email = ?", [JT]);
const other = one("SELECT id FROM ag_users WHERE id <> ? AND email LIKE 'journey-%' ORDER BY id LIMIT 1", [me.id]);
await fetch(APP + "/forms", { headers: { cookie: C } }); /* creates the table */
const ids = () => sql("SELECT id FROM ag_clients WHERE name LIKE '% Forms'").map((r) => r.id);
const clean = () => { const c = ids(); if (c.length) { const l = c.join(","); sql("DELETE FROM ag_form_links WHERE client_id IN (" + l + ")"); sql("DELETE FROM ag_approvals WHERE client_id IN (" + l + ")"); sql("DELETE FROM ag_tasks WHERE client_id IN (" + l + ")"); sql("DELETE FROM ag_documents WHERE client_id IN (" + l + ")"); } sql("DELETE FROM ag_form_links WHERE token = 'aaaaaaaaaaaaaaaaaaaaaaaa'"); sql("DELETE FROM ag_clients WHERE name LIKE '% Forms'"); };
clean();
const ins = (name, email, phone, extra) => sql("INSERT INTO ag_clients (user_id, name, email, phone, kind, stage, created_at, updated_at" + (extra ? ", " + Object.keys(extra).join(", ") : "") + ") VALUES (?,?,?,?, 'buyer', 'active', '2026-12-01T00:00:00Z', '2026-12-01T00:00:00Z'" + (extra ? ", " + Object.keys(extra).map(() => "?").join(", ") : "") + ")", [me.id, name, email, phone].concat(extra ? Object.values(extra) : []));
const get = async (p, cookie) => { const r = await fetch(APP + p, { headers: cookie ? { cookie } : {}, redirect: "manual" }); return { status: r.status, loc: r.headers.get("location") || "", ref: r.headers.get("referrer-policy") || "", body: await r.text() }; };
const post = async (p, form, cookie, origin) => { const r = await fetch(APP + p, { method: "POST", headers: Object.assign({ "content-type": "application/x-www-form-urlencoded", origin: origin || APP }, cookie ? { cookie } : {}), body: new URLSearchParams(form).toString(), redirect: "manual" }); return { status: r.status, body: await r.text() }; };
const tool = async (name, input) => (await (await fetch(APP + "/api/tools/run", { method: "POST", headers: { "content-type": "application/json", origin: APP, cookie: C }, body: JSON.stringify({ name, input }) })).json()).result;
const status = (b) => (b.match(/role="status">([^<]*)/) || [])[1] || "";

// ---------- pages + access ----------
let p = await get("/forms"); ok(p.status === 302, "signed out: /forms goes to sign-in", p.status);
p = await get("/forms", C); ok(p.status === 200 && p.body.indexOf("Checklists and forms") > 0 && p.body.indexOf("<script") < 0, "signed in: agent page, no inline script");
const appJs = await (await fetch(APP + "/app.js")).text();
ok(appJs.indexOf('location.href = "/forms"') > 0 && appJs.indexOf('location.href = "/import-dates"') > 0, "More: Checklists and forms button next to Import birthdays");
p = await get("/f/preview/buyer_checklist"); ok(p.status === 302, "preview needs sign-in");
p = await get("/f/preview/dream_home", C); ok(p.status === 200 && /Preview: this is what your client sees/.test(p.body) && p.body.indexOf("<form") < 0 && p.body.indexOf("Price range") > 0, "preview: dream home questions, read-only");
p = await get("/f/0123456789abcdef01234567"); ok(p.status === 404 && /isn't active/.test(p.body), "unknown token: 404");
p = await get("/f/nope"); ok(p.status === 404, "malformed link: 404");

// ---------- send_form ----------
ins("Fara Forms", "onboard-fm-1@nrgtech.ca", null); ins("Dora Forms", "onboard-fm-2@nrgtech.ca", null, { areas: "Orleans" }); ins("Nomail Forms", null, null);
const fara = one("SELECT id FROM ag_clients WHERE name = 'Fara Forms'").id, dora = one("SELECT id FROM ag_clients WHERE name = 'Dora Forms'").id;
let r = await tool("send_form", { client_name: "Fara Forms", form: "buyer_checklist" });
let link = one("SELECT * FROM ag_form_links WHERE client_id = ?", [fara]);
let ap = one("SELECT * FROM ag_approvals WHERE client_id = ? ORDER BY id DESC LIMIT 1", [fara]);
ok(r.ok && r.drafted === "email" && link && link.status === "sent" && link.total === 18 && /^[a-f0-9]{24}$/.test(link.token) && r.link.endsWith("/f/" + link.token), "send_form: link made for the client", r);
ok(ap && ap.status === "waiting" && ap.kind === "email" && ap.to_addr === "onboard-fm-1@nrgtech.ca" && ap.body.indexOf("/f/" + link.token) > 0 && ap.subject === "Buyer checklist" && ap.lead_source === "form", "draft on Today with the link, waiting (nothing sent)", ap);
r = await tool("send_form", { client_name: "Fara Forms", form: "buyer checklist", channel: "link" });
ok(r.ok && r.reused && r.link.endsWith(link.token) && one("SELECT COUNT(*) AS c FROM ag_approvals WHERE client_id = ?", [fara]).c === 1, "channel link: same open link, no new draft", r);
r = await tool("send_form", { client_name: "Nomail Forms", form: "seller" });
ok(r.ok === false && /No email or mobile/.test(r.error) && /\/f\/[a-f0-9]{24}/.test(r.error), "no email or phone: says so and gives the link to share", r);
r = await tool("send_form", { client_name: "Nobody Atall", form: "dream_home" }); ok(r.error && /No client called/.test(r.error), "unknown client refused");
r = await tool("send_form", { client_name: "Fara Forms", form: "lease" }); ok(r.error && /Which form/.test(r.error), "unknown form refused");

// ---------- the client's page ----------
p = await get("/f/" + link.token);
ok(p.status === 200 && /<h1>Buyer checklist<\/h1>/.test(p.body) && p.body.indexOf("For Fara Forms") > 0 && /Send to /.test(p.body) && /0 of 18 done/.test(p.body) && p.body.indexOf("<script") < 0 && /noindex/.test(p.body), "client page: branded checklist, 0 of 18, no script");
ok(one("SELECT status FROM ag_form_links WHERE id = ?", [link.id]).status === "opened", "opening marks it opened");
ok(p.ref === "same-origin", "referrer policy same-origin (no-referrer makes browsers post Origin: null and the save is refused)", p.ref);
p = await post("/f/" + link.token, { action: "save", q_pre: "1", q_budget: "1", q_bogus: "1" }, null, "https://evil.example");
ok(p.status === 403, "post from another site refused");
p = await post("/f/" + link.token, { action: "save", q_pre: "1", q_budget: "1", q_bogus: "1", comment: "Can we talk about deposits?" });
link = one("SELECT * FROM ag_form_links WHERE id = ?", [link.id]);
ok(/Saved/.test(status(p.body)) && link.status === "started" && link.done_count === 2 && JSON.parse(link.answers_json).bogus === undefined && /2 of 18 done/.test(p.body) && /checked/.test(p.body), "save: 2 of 18 kept, unknown fields dropped", link);
r = await tool("form_status", { client_name: "Fara Forms" });
ok(r.count === 1 && r.forms[0].status === "2 of 18 so far", "form_status shows progress", r);
p = await post("/f/" + link.token, { action: "submit", q_pre: "1", q_budget: "1", q_funds: "1", comment: "Can we talk about deposits?" });
link = one("SELECT * FROM ag_form_links WHERE id = ?", [link.id]);
ok(/it's sent/.test(status(p.body)) && link.status === "done" && link.done_count === 3 && link.completed_at && p.body.indexOf("<form") < 0, "submit: done, read-only thank-you", status(p.body));
const doc = link.doc_id ? one("SELECT * FROM ag_documents WHERE id = ?", [link.doc_id]) : null;
ok(doc && doc.kind === "checklist" && doc.format === "pdf" && doc.client_id === fara && doc.size > 1000 && doc.title === "Buyer checklist - Fara Forms", "PDF of the answers on the client's record", doc && { kind: doc.kind, size: doc.size, title: doc.title });
const task = one("SELECT * FROM ag_tasks WHERE client_id = ? AND source = 'form'", [fara]);
ok(task && task.title === "Review Fara Forms's buyer checklist" && task.status === "open" && /3 of 18 done/.test(task.notes) && /deposits/.test(task.notes), "to-do to review it, with the summary", task);
ok(/Buyer checklist sent back .*3 of 18 done; still open: Choose a real estate lawyer/.test(one("SELECT details FROM ag_clients WHERE id = ?", [fara]).details), "summary added to the client's details");
p = await post("/f/" + link.token, { action: "submit", q_pre: "" }); ok(/already sent/.test(status(p.body)) && one("SELECT done_count FROM ag_form_links WHERE id = ?", [link.id]).done_count === 3, "after it's sent: no more changes");
p = await get("/f/" + link.token); ok(p.status === 200 && /has your answers/.test(p.body) && p.body.indexOf("<form") < 0 && /✓/.test(p.body), "re-opening shows the answers read-only");
r = await tool("form_status", {}); ok(r.forms.some((f) => f.client === "Fara Forms" && /^finished/.test(f.status) && f.pdf_document_id === link.doc_id), "form_status: finished with the PDF id");

// ---------- dream home ----------
r = await tool("send_form", { client_name: "Dora Forms", form: "dream_home", channel: "link" });
const dl = one("SELECT * FROM ag_form_links WHERE client_id = ? AND template = 'dream_home'", [dora]);
p = await post("/f/" + dl.token, { action: "submit", q_price: "$600k to $700k", q_areas: "Kanata", q_type: "Townhouse", q_beds: "3", q_timeline: "Tomorrow", q_must: "A yard for the dog" });
const dc = one("SELECT budget, areas, details FROM ag_clients WHERE id = ?", [dora]);
ok(dc.budget === "$600k to $700k" && dc.areas === "Orleans" && /Type of home: Townhouse/.test(dc.details) && /Must-haves: A yard for the dog/.test(dc.details) && !/Tomorrow/.test(dc.details), "dream home: budget filled, existing areas kept, answers in details, unlisted choice ignored", dc);

// ---------- agent page actions ----------
p = await post("/forms", { action: "create_link", client: String(dora), form: "seller_checklist" }, C);
const sl = one("SELECT * FROM ag_form_links WHERE client_id = ? AND template = 'seller_checklist'", [dora]);
ok(p.status === 200 && sl && p.body.indexOf("/f/" + sl.token) > 0 && /Nothing was sent/.test(status(p.body)), "page: Just the link");
p = await post("/forms", { action: "draft_text", link: String(sl.id) }, C);
ok(/is a draft on Today/.test(status(p.body)) && one("SELECT kind FROM ag_approvals WHERE client_id = ? ORDER BY id DESC LIMIT 1", [dora]).kind === "email", "page: Draft text without texting falls back to an email draft", status(p.body));
p = await post("/forms", { action: "withdraw", link: String(sl.id) }, C);
ok(/Withdrawn/.test(status(p.body)) && (await get("/f/" + sl.token)).status === 404, "withdraw: the link stops opening");
p = await post("/forms", { action: "create_email", client: "999999", form: "buyer_checklist" }, C); ok(p.status === 400, "page: someone else's or no client refused");
if (other) {
  sql("INSERT INTO ag_form_links (user_id, client_id, template, token, status, total, created_at, expires_at) VALUES (?, NULL, 'buyer_checklist', 'aaaaaaaaaaaaaaaaaaaaaaaa', 'sent', 18, '2026-12-17', '2099-01-01')", [other.id]);
  const oid = one("SELECT id FROM ag_form_links WHERE token = 'aaaaaaaaaaaaaaaaaaaaaaaa'").id;
  p = await post("/forms", { action: "withdraw", link: String(oid) }, C);
  ok(p.status === 404 && one("SELECT status FROM ag_form_links WHERE id = ?", [oid]).status === "sent", "a teammate's link can't be withdrawn from my page");
}
r = await tool("send_form", { client_name: "Fara Forms", form: "seller_checklist", channel: "link" });
sql("UPDATE ag_form_links SET expires_at = '2020-01-01T00:00:00Z' WHERE client_id = ? AND template = 'seller_checklist'", [fara]);
p = await get("/f/" + r.link.split("/f/")[1]); ok(p.status === 410 && /expired/.test(p.body), "expired link: 410");
r = await tool("send_form", { client_name: "Fara Forms", form: "seller_checklist", channel: "link" }); ok(r.ok && !r.reused, "after expiry a new link is made");

clean();
ok(!one("SELECT id FROM ag_clients WHERE name LIKE '% Forms'") && !one("SELECT id FROM ag_form_links WHERE token = 'aaaaaaaaaaaaaaaaaaaaaaaa'"), "cleanup: no test clients or links left");
console.log("\n" + passes + " passed, " + fails + " failed");
process.exit(fails ? 1 : 0);
