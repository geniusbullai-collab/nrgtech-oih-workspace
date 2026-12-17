// Local harness: B4 follow-up cadences (ONBOARD-B4, 2026-12-17). Needs the onboard build copy's servers (site :8792, app :8793, same
// AG_LOCAL_DB, Resend mocked, AG_FOLLOWUPS_ANY_HOUR=1 so steps run at any hour). Uses journey-test@nrgtech.ca's tenant (no Outlook, Gmail
// or texting number locally) and onboard-fu-*@nrgtech.ca leads; restores the tenant's settings and deletes every row it made.
//   AG_LOCAL_DB=<sqlite> node scripts/test_followups_local.mjs
import { execFileSync } from "child_process"; import path from "path";
const APP = process.env.AG_APP || "http://127.0.0.1:8793", SITE = process.env.AG_SITE || "http://127.0.0.1:8792", S = path.dirname(decodeURIComponent(new URL(import.meta.url).pathname));
let fails = 0, passes = 0; const ok = (c, m, extra) => { console.log((c ? "PASS " : "FAIL ") + m + (c ? "" : "  " + (extra === undefined ? "" : JSON.stringify(extra).slice(0, 600)))); if (!c) fails++; else passes++; };
const sql = (q, params) => JSON.parse(execFileSync(process.execPath, [path.join(S, "local_db.mjs"), "sql", q].concat(params ? [JSON.stringify(params)] : []), { encoding: "utf8" }).replace(/^RUN:/, ""));
const one = (q, p) => sql(q, p)[0];
const signin = async (em, code) => { execFileSync(process.execPath, [path.join(S, "local_db.mjs"), "code", em, code]); const r = await fetch(APP + "/api/auth/verify", { method: "POST", headers: { "content-type": "application/json", origin: APP }, body: JSON.stringify({ email: em, code }) }); return (r.headers.get("set-cookie") || "").split(";")[0]; };
const logs = async () => [await (await fetch(SITE + "/__local/sent")).json(), await (await fetch(APP + "/__local/sent")).json()];
const mark = async () => (await logs()).map((l) => l.length);
const since = async (n) => (await logs()).flatMap((l, i) => l.slice(n[i]));
const JT = "journey-test@nrgtech.ca", MEM = "journey-member@nrgtech.ca", lead = (n) => "onboard-fu-lead" + n + "@nrgtech.ca";

await fetch(APP + "/api/health");
const C = await signin(JT, "773300");
await fetch(APP + "/api/me", { headers: { cookie: C } });
const me = one("SELECT id, tenant_id FROM ag_users WHERE email = ?", [JT]), tid = me.tenant_id;
const settings0 = one("SELECT settings_json FROM ag_tenants WHERE id = ?", [tid]).settings_json;
const clientIds = () => sql("SELECT id FROM ag_clients WHERE email LIKE 'onboard-fu-%'").map((r) => r.id);
const clean = () => { for (const id of clientIds()) { for (const t of ["ag_tasks", "ag_approvals", "ag_notes", "ag_sms"]) sql("DELETE FROM " + t + " WHERE client_id = ?", [id]); try { sql("DELETE FROM ag_cadence_runs WHERE client_id = ?", [id]); } catch (e) { /* first run */ } sql("DELETE FROM ag_clients WHERE id = ?", [id]); } sql("DELETE FROM ag_mail WHERE from_email LIKE 'onboard-fu-%'"); };
clean();
sql("UPDATE ag_tenants SET settings_json = json_remove(COALESCE(settings_json, '{}'), '$.cadences', '$.lead_copy', '$.send_domain') WHERE id = ?", [tid]);
const page = async (cookie, form) => { const r = await fetch(APP + "/follow-ups", form ? { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", origin: APP, cookie }, body: new URLSearchParams(form).toString(), redirect: "manual" } : { headers: cookie ? { cookie } : {}, redirect: "manual" }); return { status: r.status, loc: r.headers.get("location") || "", body: await r.text() }; };
const cfg = () => JSON.parse(one("SELECT settings_json FROM ag_tenants WHERE id = ?", [tid]).settings_json || "{}").cadences;
const kr = await (await fetch(APP + "/api/setup/website", { method: "POST", headers: { "content-type": "application/json", origin: APP, cookie: C }, body: JSON.stringify({ label: "followups harness" }) })).json();
const KEY = kr.key;
const postLead = async (n, cat, extra) => { const r = await fetch(APP + "/api/leads/in", { method: "POST", headers: { "content-type": "application/json", Authorization: "Bearer " + KEY }, body: JSON.stringify(Object.assign({ name: "Fiona Follow" + n, email: lead(n), phone: "613-555-02" + String(10 + n), message: "Interested, please send details.", category: cat || "buyer", source: "harness site", details: { address: n + " Cadence Way", city: "Ottawa", listingId: "X00000" + (10 + n) } }, extra || {})) }); const d = await r.json();
  /* lead routing may hand a test lead to a teammate; /api/cron/run runs only the owner's jobs, so the test hands it back */
  const cid = (one("SELECT id FROM ag_clients WHERE email = ?", [lead(n)]) || {}).id; if (cid) { sql("UPDATE ag_clients SET user_id = ? WHERE id = ?", [me.id, cid]); sql("UPDATE ag_approvals SET user_id = ? WHERE client_id = ?", [me.id, cid]); sql("UPDATE ag_tasks SET user_id = ? WHERE client_id = ?", [me.id, cid]); try { sql("UPDATE ag_cadence_runs SET user_id = ? WHERE client_id = ?", [me.id, cid]); } catch (e) { /* no table yet */ } }
  return d; };
const cron = () => fetch(APP + "/api/cron/run", { method: "POST", headers: { "content-type": "application/json", origin: APP, cookie: C }, body: "{}" }).then((r) => r.json());
const runOf = (n) => one("SELECT r.* FROM ag_cadence_runs r JOIN ag_clients c ON c.id = r.client_id WHERE c.email = ? ORDER BY r.id DESC LIMIT 1", [lead(n)]);
const due = (id) => sql("UPDATE ag_cadence_runs SET next_due = '2026-01-01T00:00:00.000Z' WHERE id = ?", [id]);
const drafts = (n) => sql("SELECT a.* FROM ag_approvals a JOIN ag_clients c ON c.id = a.client_id WHERE c.email = ? AND a.context LIKE 'Follow-up %' ORDER BY a.id", [lead(n)]);
const steps = (form, seq, list) => { list.forEach((s, i) => { const p = "s_" + seq + "_" + i + "_"; form[p + "day"] = String(s.day); form[p + "channel"] = s.channel; form[p + "subject"] = s.subject || ""; form[p + "body"] = s.body; if (s.auto) form[p + "auto"] = "1"; }); return form; };

// ---------- page + access ----------
let p = await page(null); ok(p.status === 302 && /\/$/.test(p.loc), "signed out: /follow-ups goes to sign-in", p);
p = await page(C); ok(p.status === 200 && p.body.indexOf("Follow up on new leads") > 0 && p.body.indexOf("nothing is saved yet") > 0 && p.body.indexOf("{first_name}") > 0 && p.body.indexOf("<script") < 0, "owner: page with suggested steps, no inline script", p.status);
const memRow = one("SELECT id, tenant_id FROM ag_users WHERE email = ?", [MEM]);
if (memRow && memRow.tenant_id === tid) { const M = await signin(MEM, "773301"); p = await page(M); ok(p.status === 403 && /Only the account owner/.test(p.body), "member: owner-only page"); p = await page(M, { action: "save", on: "1" }); ok(p.status === 403 && !cfg(), "member cannot save"); }
else console.log("SKIP member checks (no member on the journey tenant locally)");
const appJs = await (await fetch(APP + "/app.js")).text();
ok(appJs.indexOf('location.href = "/follow-ups"') > 0 && appJs.indexOf("Follow-up steps your account owner sets") > 0, "More: Follow-ups button + autopilot note in /app.js");
p = await page(C, { action: "save", on: "1", s_buyer_0_day: "0", s_buyer_0_channel: "email", s_buyer_0_body: "x" });
ok(/needs a day from 1 to 60/.test(p.body) && !cfg(), "day 0 refused, nothing saved");
p = await page(C, steps({ action: "save", on: "1" }, "buyer", [{ day: 3, channel: "email", body: "b" }, { day: 3, channel: "text", body: "c" }]));
ok(/two steps on day 3/.test(p.body) && !cfg(), "two steps on one day refused");

// ---------- OFF: nothing starts ----------
p = await page(C, steps({ action: "save" }, "buyer", [{ day: 1, channel: "text", body: "Hi {first_name}, it's {agent_first_name} about {property}." }]));
ok(p.status === 200 && /Follow-ups are OFF/.test(p.body) && cfg() && cfg().on === false, "saved OFF", p.body.match(/role="status">([^<]*)/));
await postLead(1);
ok(!runOf(1), "OFF: a new lead starts no run");

// ---------- ON ----------
const BUY = [{ day: 1, channel: "text", body: "Hi {first_name}, it's {agent_first_name}. About {property}: a call this week?" }, { day: 3, channel: "email", subject: "Following up on {property}", body: "Hi {first_name}, following up.", auto: true }, { day: 7, channel: "email", subject: "Still looking?", body: "Hi {first_name}, checking in." }];
p = await page(C, steps(steps({ action: "save", on: "1" }, "buyer", BUY), "seller", [{ day: 2, channel: "email", subject: "Your home", body: "Hi {first_name}, about your home." }]));
ok(/Follow-ups are ON for new leads \(1 step send by itself\)/.test(p.body) && cfg().on === true && cfg().seqs.buyer.length === 3 && cfg().seqs.buyer[1].auto === true && cfg().seqs.lead.length === 0, "saved ON: buyer 3 steps (1 automatic), seller 1, other none", cfg());
let res = await postLead(2);
let run = runOf(2);
ok(res.ok && run && run.status === "active" && run.seq === "buyer" && run.step === 0 && JSON.parse(run.steps_json).length === 3 && /2 Cadence Way/.test(run.property || ""), "buyer lead: run started with 3 steps + property", run);
const hrs = (new Date(run.next_due) - new Date(run.started_at)) / 3600000;
ok(Math.abs(hrs - 24) < 0.1, "first step due 1 day after the lead", hrs);
let c = await cron();
ok(drafts(2).length === 0, "not due yet: nothing drafted", c);

// step 1 (text, no texting number here) -> drafted as email
due(run.id); let n0 = await mark(); c = await cron();
let d = drafts(2); run = runOf(2);
ok(d.length === 1 && d[0].status === "waiting" && d[0].kind === "email" && /^Follow-up 1 of 3 \(day 1\)/.test(d[0].context) && /^Hi Fiona, it's \w+\. About 2 Cadence Way/.test(d[0].body) && /2 Cadence Way/.test(d[0].body), "step 1 drafted on Today (text → email: no texting number), fill-ins done", d[0]);
ok(run.step === 1 && run.approval_id === d[0].id && (await since(n0)).filter((m) => m.kind === "resend" && m.to && m.to[0] === lead(2)).length === 0, "nothing sent to the client; run moved to step 2");
due(run.id); c = await cron();
ok(drafts(2).length === 1, "previous draft still waiting: next step waits (no pile-up)");
await fetch(APP + "/api/approvals/" + d[0].id + "/dismiss", { method: "POST", headers: { "content-type": "application/json", origin: APP, cookie: C }, body: "{}" });
// step 2 is automatic, but the agent has no Outlook/Gmail: drafted, not sent
due(run.id); n0 = await mark(); c = await cron();
d = drafts(2);
ok(d.length === 2 && d[1].status === "waiting" && d[1].subject === "Following up on 2 Cadence Way, Ottawa · MLS® X0000012" && (await since(n0)).filter((m) => m.kind === "resend" && m.to && m.to[0] === lead(2)).length === 0, "automatic email step without a visible inbox: drafted, not sent", d[1]);
ok(one("SELECT COUNT(*) AS c FROM ag_events WHERE user_id = ? AND type = 'followup_drafted' AND detail LIKE ?", [me.id, "run " + run.id + " step 2 email (drafted, not sent by itself: NRG Agent can't see replies%"]).c === 1, "logged why it was not sent by itself");

// ---------- stops ----------
sql("INSERT INTO ag_mail (id, user_id, received_at, from_name, from_email, subject, status, created_at, updated_at) VALUES ('fu-harness-1', ?, ?, 'Fiona', ?, 'Re: Following up', 'new', ?, ?)", [me.id, new Date().toISOString(), lead(2), new Date().toISOString(), new Date().toISOString()]);
due(run.id); c = await cron(); run = runOf(2);
ok(run.status === "stopped" && run.stop_reason === "replied by email" && drafts(2).length === 2, "reply by email stops the run, no new draft", run);
await postLead(3); run = runOf(3);
sql("INSERT INTO ag_sms (id, user_id, client_id, direction, from_number, to_number, body, status, created_at, updated_at) VALUES ('fu-harness-sms', ?, ?, 'in', '+16135550213', '+16135550000', 'yes call me', 'new', ?, ?)", [me.id, run.client_id, new Date().toISOString(), new Date().toISOString()]);
due(run.id); await cron(); run = runOf(3);
ok(run.status === "stopped" && run.stop_reason === "replied by text", "reply by text stops the run", run);
await postLead(4); run = runOf(4); due(run.id); await cron();
d = drafts(4);
await fetch(APP + "/api/approvals/" + d[0].id + "/handled", { method: "POST", headers: { "content-type": "application/json", origin: APP, cookie: C }, body: JSON.stringify({ how: "called them" }) });
due(run.id); await cron(); run = runOf(4);
ok(run.status === "stopped" && run.stop_reason === "marked handled by the agent", "agent marks the draft handled: run stops", run);
await postLead(5); run = runOf(5);
sql("UPDATE ag_clients SET consent_type = 'none' WHERE id = ?", [run.client_id]);
due(run.id); await cron(); run = runOf(5);
ok(run.status === "stopped" && run.stop_reason === "consent set to none", "consent none: run stops", run);
await postLead(6); const first = runOf(6);
await postLead(6, "buyer", { message: "Also, is parking included?" });
const second = runOf(6), firstNow = one("SELECT * FROM ag_cadence_runs WHERE id = ?", [first.id]);
ok(firstNow.status === "stopped" && /wrote again/.test(firstNow.stop_reason) && second.id !== first.id && second.status === "active", "a new inquiry stops the old run and starts a new one", { firstNow, second });
await postLead(7, "seller"); run = runOf(7);
ok(run && run.seq === "seller" && JSON.parse(run.steps_json).length === 1, "seller lead uses the seller steps", run);
await postLead(8, "general_question"); ok(!runOf(8), "a type with no steps starts no run");
// switched off: runs pause, not stopped
p = await page(C, steps(steps({ action: "save" }, "buyer", BUY), "seller", [{ day: 2, channel: "email", subject: "Your home", body: "x" }]));
due(run.id); await cron(); run = runOf(7);
ok(run.status === "active" && drafts(7).length === 0, "follow-ups switched OFF: runs pause where they are", run);
// owner Stop
p = await page(C, { action: "stop", run: String(run.id) });
ok(/Stopped\./.test(p.body) && runOf(7).status === "stopped" && /stopped by/.test(runOf(7).stop_reason), "owner Stop button");
p = await page(C);
ok(p.body.indexOf("replied by email") > 0 && p.body.indexOf("marked handled by the agent") > 0 && p.body.indexOf("Fiona Follow2") > 0, "page lists recent runs with reasons");
// archived client
p = await page(C, steps({ action: "save", on: "1" }, "buyer", BUY));
await postLead(9); run = runOf(9);
sql("UPDATE ag_clients SET archived_at = ? WHERE id = ?", [new Date().toISOString(), run.client_id]);
due(run.id); await cron(); run = runOf(9);
ok(run.status === "stopped" && run.stop_reason === "client archived", "archived client: run stops", run);

// ---------- cleanup ----------
clean();
sql("UPDATE ag_tenants SET settings_json = ? WHERE id = ?", [settings0, tid]);
sql("DELETE FROM ag_connections WHERE tenant_id = ? AND kind = 'website'", [tid]);
ok(!one("SELECT id FROM ag_clients WHERE email LIKE 'onboard-fu-%'") && !one("SELECT r.id FROM ag_cadence_runs r LEFT JOIN ag_clients c ON c.id = r.client_id WHERE c.id IS NULL"), "cleanup: no follow-up test rows left");
console.log("\n" + passes + " passed, " + fails + " failed");
process.exit(fails ? 1 : 0);
