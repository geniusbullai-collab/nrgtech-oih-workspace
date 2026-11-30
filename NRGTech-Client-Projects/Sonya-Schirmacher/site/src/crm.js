// CRM inside Sonya's admin (decision D1, 2026-10-20): contacts, a simple pipeline, a timeline of
// notes, follow-up dates, CASL consent records and CSV export. Website forms feed it automatically.
import { esc } from "./layout.js";

export const STAGES = [
  ["new", "New"], ["contacted", "Contacted"], ["appointment", "Showing / appointment"],
  ["offer", "Offer"], ["closed", "Closed"], ["lost", "Lost"],
];
export const INTERESTS = [["", "Not sure yet"], ["buy", "Buying"], ["sell", "Selling"], ["buy-sell", "Buying and selling"], ["rent", "Renting"], ["abroad", "Second home abroad"], ["other", "Other"]];
const NOTE_KINDS = [["note", "Note"], ["call", "Call"], ["email", "Email"], ["meeting", "Meeting"], ["showing", "Showing"]];
const SOURCES = ["Phone call", "Referral", "Open house", "Social media", "Past client", "Royal LePage site", "Walk-in / event", "Other"];
const stageLabel = (s) => (STAGES.find((x) => x[0] === s) || [s, s])[1];
const interestLabel = (s) => (INTERESTS.find((x) => x[0] === s) || ["", ""])[1];
const now = () => new Date().toISOString();
const clip = (v, n) => (v == null ? "" : String(v).trim().slice(0, n));
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// Follow-up dates are Ottawa calendar dates.
export const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
const dateOk = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(d || "") ? d : null);
// Times are stored in UTC and shown in Ottawa time.
const fmt = (iso) => (iso ? new Date(iso).toLocaleString("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "");
const fmtDay = (iso) => (iso ? new Date(iso).toLocaleDateString("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "short", day: "numeric" }) : "");
const fmtDate = (d) => (d ? new Date(d + "T12:00:00Z").toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) : "");

// ---------- Website leads → contacts (called by leads.js; must never break lead capture) ----------
const KIND_LABEL = { contact: "Contact form", listing: "Listing inquiry", "buyer-guide": "Buyer inquiry", "seller-guide": "Seller inquiry",
  "home-evaluation": "Home evaluation request", community: "Community listings request", abroad: "Second home abroad inquiry" };
const KIND_INTEREST = { "buyer-guide": "buy", listing: "buy", community: "buy", "seller-guide": "sell", "home-evaluation": "sell", abroad: "abroad" };

export async function contactFromLead(env, leadId, lead, extra = {}, consentText = "") {
  const t = now();
  const label = KIND_LABEL[lead.kind] || "Website inquiry";
  let interest = KIND_INTEREST[lead.kind] || null;
  if (/buy and sell/i.test(extra.intent || "")) interest = "buy-sell";
  const existing = await env.DB.prepare("SELECT * FROM contacts WHERE email=? ORDER BY id LIMIT 1").bind(lead.email).first();
  let id;
  if (existing) {
    id = existing.id;
    await env.DB.prepare(`UPDATE contacts SET updated_at=?, last_activity_at=?, phone=COALESCE(NULLIF(phone,''), ?), interest=COALESCE(interest, ?),
      area=COALESCE(NULLIF(area,''), ?), budget=COALESCE(NULLIF(budget,''), ?),
      stage=CASE WHEN stage IN ('closed','lost') THEN 'new' ELSE stage END WHERE id=?`)
      .bind(t, t, lead.phone || null, interest, extra.area || null, extra.budget || null, id).run();
    if (existing.stage === "closed" || existing.stage === "lost")
      await addNote(env, id, "stage", `Back to New: sent a new inquiry (was ${stageLabel(existing.stage)})`);
  } else {
    const r = await env.DB.prepare(`INSERT INTO contacts (created_at, updated_at, name, email, phone, stage, interest, area, budget, source, last_activity_at)
      VALUES (?,?,?,?,?,'new',?,?,?,?,?)`).bind(t, t, lead.name, lead.email, lead.phone || null, interest, extra.area || null, extra.budget || null, "Website: " + label, t).run();
    id = r.meta.last_row_id;
  }
  // Consent is only ever ADDED from a form (the visitor ticked the box); unticking it later on another
  // form doesn't withdraw it. Withdrawal is an explicit action (unsubscribe, or Sonya records it).
  if (lead.consent && !(existing && existing.marketing_consent && !existing.consent_withdrawn_at)) {
    await env.DB.prepare("UPDATE contacts SET marketing_consent=1, consent_text=?, consent_at=?, consent_method='website form', consent_withdrawn_at=NULL WHERE id=?")
      .bind(consentText, t, id).run();
    await addNote(env, id, "consent", `Agreed to marketing emails on the website: "${consentText}"`);
  }
  await addNote(env, id, "lead", `${label}${lead.message ? ":\n" + lead.message : ""}`);
  await env.DB.prepare("UPDATE leads SET contact_id=? WHERE id=?").bind(id, leadId).run();
  return id;
}

// ---------- Data ----------
export async function addNote(env, contactId, kind, body) {
  await env.DB.prepare("INSERT INTO contact_notes (contact_id, created_at, kind, body) VALUES (?,?,?,?)").bind(contactId, now(), kind, clip(body, 5000)).run();
}
export async function dueCount(env) {
  try { const r = await env.DB.prepare("SELECT COUNT(*) AS n FROM contacts WHERE next_follow_up IS NOT NULL AND next_follow_up <= ? AND stage NOT IN ('closed','lost')").bind(today()).first(); return r ? r.n : 0; }
  catch { return 0; } // table missing on a fresh local DB: admin must still work
}
async function listContacts(env, { stage = "", q = "", due = false } = {}) {
  const where = [], args = [];
  if (stage) { where.push("stage=?"); args.push(stage); }
  if (due) { where.push("next_follow_up IS NOT NULL AND next_follow_up <= ? AND stage NOT IN ('closed','lost')"); args.push(today()); }
  if (q) { where.push("(name LIKE ? OR email LIKE ? OR phone LIKE ? OR area LIKE ?)"); const like = "%" + q.replace(/[%_]/g, "") + "%"; args.push(like, like, like, like); }
  const r = await env.DB.prepare(`SELECT * FROM contacts ${where.length ? "WHERE " + where.join(" AND ") : ""}
    ORDER BY CASE WHEN next_follow_up IS NOT NULL AND next_follow_up <= ? AND stage NOT IN ('closed','lost') THEN 0 ELSE 1 END, COALESCE(last_activity_at, updated_at) DESC LIMIT 500`).bind(...args, today()).all();
  return r.results || [];
}
async function stageCounts(env) {
  const r = await env.DB.prepare("SELECT stage, COUNT(*) AS n FROM contacts GROUP BY stage").all();
  return Object.fromEntries((r.results || []).map((x) => [x.stage, x.n]));
}
const contactById = (env, id) => env.DB.prepare("SELECT * FROM contacts WHERE id=?").bind(id).first();

function fields(f) {
  const c = {
    name: clip(f.get("name"), 100), email: clip(f.get("email"), 160).toLowerCase(), phone: clip(f.get("phone"), 30),
    stage: STAGES.some((s) => s[0] === f.get("stage")) ? f.get("stage") : "new",
    interest: INTERESTS.some((s) => s[0] === f.get("interest")) ? f.get("interest") || null : null,
    area: clip(f.get("area"), 80), budget: clip(f.get("budget"), 60), source: clip(f.get("source"), 80),
    next_follow_up: dateOk(f.get("next_follow_up")),
  };
  if (!c.name) throw new Error("Please enter a name.");
  if (c.email && !EMAIL_RE.test(c.email)) throw new Error("That email address doesn't look right.");
  if (!c.email && !c.phone) throw new Error("Please enter an email address or a phone number.");
  return c;
}

// ---------- Admin routes ----------
// Returns a Response, or null if the path isn't a CRM route. `ui` = { html, shell, redirect, post }.
export async function crmRoute(request, env, url, path, ui) {
  const { html, shell, redirect } = ui;
  const isPost = request.method === "POST";
  let m;
  if (isPost) {
    if (path === "/admin/contacts") {
      const f = await request.formData();
      let c; try { c = fields(f); } catch (e) { return html(shell("Add contact", errBack(e.message), "contacts"), 400); }
      if (c.email) {
        const dup = await env.DB.prepare("SELECT id FROM contacts WHERE email=?").bind(c.email).first();
        if (dup) return redirect(`/admin/contacts/${dup.id}?exists=1`);
      }
      const t = now();
      const r = await env.DB.prepare(`INSERT INTO contacts (created_at, updated_at, name, email, phone, stage, interest, area, budget, source, next_follow_up, last_activity_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`).bind(t, t, c.name, c.email || null, c.phone || null, c.stage, c.interest, c.area || null, c.budget || null, c.source || "Added by hand", c.next_follow_up, t).run();
      const id = r.meta.last_row_id;
      await addNote(env, id, "note", `Added by hand${c.source ? " (" + c.source + ")" : ""}.${clip(f.get("note"), 3000) ? "\n" + clip(f.get("note"), 3000) : ""}`);
      const cm = f.get("consent_method");
      if (cm === "verbal" || cm === "written") await recordConsent(env, id, cm, clip(f.get("consent_detail"), 300));
      return redirect(`/admin/contacts/${id}?saved=1`);
    }
    if ((m = path.match(/^\/admin\/contacts\/(\d+)(?:\/(note|stage|consent|withdraw|delete))?$/))) {
      const id = m[1], action = m[2] || "update", c = await contactById(env, id);
      if (!c) return redirect("/admin?tab=contacts");
      const f = await request.formData();
      if (action === "delete") {
        await env.DB.prepare("DELETE FROM contact_notes WHERE contact_id=?").bind(id).run();
        await env.DB.prepare("UPDATE leads SET contact_id=NULL WHERE contact_id=?").bind(id).run();
        await env.DB.prepare("DELETE FROM contacts WHERE id=?").bind(id).run();
        return redirect("/admin?tab=contacts&deleted=1");
      }
      if (action === "note") {
        const body = clip(f.get("body"), 5000), kind = NOTE_KINDS.some((k) => k[0] === f.get("kind")) ? f.get("kind") : "note";
        if (body) { await addNote(env, id, kind, body); await env.DB.prepare("UPDATE contacts SET last_activity_at=?, updated_at=? WHERE id=?").bind(now(), now(), id).run(); }
        const fu = dateOk(f.get("next_follow_up"));
        if (fu || f.get("clear_follow_up") === "1") await env.DB.prepare("UPDATE contacts SET next_follow_up=? WHERE id=?").bind(fu, id).run();
        return redirect(`/admin/contacts/${id}`);
      }
      if (action === "stage") {
        const s = f.get("stage");
        if (STAGES.some((x) => x[0] === s) && s !== c.stage) {
          await env.DB.prepare("UPDATE contacts SET stage=?, updated_at=?, last_activity_at=? WHERE id=?").bind(s, now(), now(), id).run();
          await addNote(env, id, "stage", `Stage: ${stageLabel(c.stage)} → ${stageLabel(s)}`);
        }
        return redirect(f.get("back") === "board" ? "/admin?tab=contacts&view=board" : `/admin/contacts/${id}`);
      }
      if (action === "consent") {
        const cm = f.get("consent_method");
        if (cm === "verbal" || cm === "written") await recordConsent(env, id, cm, clip(f.get("consent_detail"), 300));
        return redirect(`/admin/contacts/${id}`);
      }
      if (action === "withdraw") {
        await env.DB.prepare("UPDATE contacts SET marketing_consent=0, consent_withdrawn_at=?, updated_at=? WHERE id=?").bind(now(), now(), id).run();
        await addNote(env, id, "consent", "Marketing consent withdrawn. Don't send marketing emails.");
        return redirect(`/admin/contacts/${id}`);
      }
      let n; try { n = fields(f); } catch (e) { return html(shell("Contact", errBack(e.message), "contacts"), 400); }
      if (n.email && n.email !== c.email) {
        const dup = await env.DB.prepare("SELECT id FROM contacts WHERE email=? AND id<>?").bind(n.email, id).first();
        if (dup) return html(shell("Contact", errBack(`Another contact already uses ${n.email}.`) + `<p><a href="/admin/contacts/${dup.id}">Open that contact</a></p>`, "contacts"), 400);
      }
      await env.DB.prepare(`UPDATE contacts SET name=?, email=?, phone=?, stage=?, interest=?, area=?, budget=?, source=?, next_follow_up=?, updated_at=? WHERE id=?`)
        .bind(n.name, n.email || null, n.phone || null, n.stage, n.interest, n.area || null, n.budget || null, n.source || null, n.next_follow_up, now(), id).run();
      if (n.stage !== c.stage) await addNote(env, id, "stage", `Stage: ${stageLabel(c.stage)} → ${stageLabel(n.stage)}`);
      return redirect(`/admin/contacts/${id}?saved=1`);
    }
    if ((m = path.match(/^\/admin\/notes\/(\d+)\/delete$/))) {
      const n = await env.DB.prepare("SELECT contact_id FROM contact_notes WHERE id=?").bind(m[1]).first();
      if (n) await env.DB.prepare("DELETE FROM contact_notes WHERE id=?").bind(m[1]).run();
      return redirect(n ? `/admin/contacts/${n.contact_id}` : "/admin?tab=contacts");
    }
    return null;
  }

  if (path === "/admin/contacts.csv") return csv(env);
  if (path === "/admin/contacts/new") return html(shell("Add contact", contactForm(null), "contacts"));
  if ((m = path.match(/^\/admin\/contacts\/(\d+)$/))) {
    const c = await contactById(env, m[1]);
    if (!c) return redirect("/admin?tab=contacts");
    const [notes, leads] = await Promise.all([
      env.DB.prepare("SELECT * FROM contact_notes WHERE contact_id=? ORDER BY created_at DESC, id DESC LIMIT 300").bind(c.id).all(),
      env.DB.prepare("SELECT id FROM leads WHERE contact_id=?").bind(c.id).all(),
    ]);
    return html(shell(c.name, contactPage(c, notes.results || [], (leads.results || []).length, url, ui.post), "contacts"));
  }
  return null;
}

async function recordConsent(env, id, method, detail) {
  const text = method === "verbal" ? "Gave verbal consent to receive marketing emails from Sonya Schirmacher." : "Gave written consent to receive marketing emails from Sonya Schirmacher.";
  await env.DB.prepare("UPDATE contacts SET marketing_consent=1, consent_text=?, consent_at=?, consent_method=?, consent_withdrawn_at=NULL, updated_at=? WHERE id=?")
    .bind(text + (detail ? " " + detail : ""), now(), method, now(), id).run();
  await addNote(env, id, "consent", `Consent recorded (${method})${detail ? ": " + detail : ""}`);
}

const errBack = (msg) => `<p class="form-msg err">${esc(msg)}</p><p><a href="javascript:history.back()">← Go back</a></p>`;

// ---------- Contacts tab (list + pipeline board) ----------
export async function contactsTab(env, url) {
  const stage = STAGES.some((s) => s[0] === url.searchParams.get("stage")) ? url.searchParams.get("stage") : "";
  const q = clip(url.searchParams.get("q"), 80), due = url.searchParams.get("due") === "1", board = url.searchParams.get("view") === "board";
  const [counts, list, nDue] = await Promise.all([stageCounts(env), listContacts(env, board ? {} : { stage, q, due }), dueCount(env)]);
  const total = Object.values(counts).reduce((a, b) => a + b, 0), td = today();
  const qs = (o) => "/admin?" + new URLSearchParams({ tab: "contacts", ...o }).toString();
  const chip = (label, href, on, n) => `<a class="crm-chip${on ? " on" : ""}" href="${href}">${label}${n != null ? ` <span>${n}</span>` : ""}</a>`;
  const follow = (c) => c.next_follow_up ? `<span class="${c.next_follow_up <= td && !["closed", "lost"].includes(c.stage) ? "due" : "a-meta"}">Follow up ${c.next_follow_up === td ? "today" : fmtDate(c.next_follow_up)}</span>` : "";
  const head = `<div class="a-row" style="align-items:center"><h1 style="font-size:1.8rem;margin:0">Contacts</h1>
    <div class="a-actions"><a class="btn btn-sm btn-plain" href="${board ? qs({}) : qs({ view: "board" })}">${board ? "List view" : "Pipeline view"}</a><a class="btn btn-sm btn-plain" href="/admin/contacts.csv">Export CSV</a><a class="btn btn-sm" href="/admin/contacts/new">Add contact</a></div></div>
    <p class="a-meta">Everyone who contacts you through the website is added here automatically. Add people you meet by phone, referral or at an open house with "Add contact".</p>
    ${url.searchParams.get("deleted") ? `<p class="form-msg ok">Contact deleted.</p>` : ""}
    ${nDue ? `<p class="form-msg err" style="background:#FFF4D6;color:#5A4500"><strong>${nDue} follow-up${nDue === 1 ? "" : "s"} due.</strong> <a href="${qs({ due: "1" })}">Show them</a></p>` : ""}`;
  if (board) {
    return head + `<div class="crm-board">${STAGES.map(([k, l]) => {
      const cs = list.filter((c) => c.stage === k);
      return `<div class="crm-col"><div class="crm-col-h">${l} <span class="a-meta">${cs.length}</span></div>
        ${cs.length ? cs.map((c) => `<div class="crm-card"><a href="/admin/contacts/${c.id}"><strong>${esc(c.name)}</strong></a>
          <div class="a-meta">${esc([interestLabel(c.interest), c.area].filter(Boolean).join(" · "))}</div>${follow(c)}
          <form method="post" action="/admin/contacts/${c.id}/stage" class="crm-move"><input type="hidden" name="back" value="board">
          <select name="stage" onchange="this.form.submit()" aria-label="Move ${esc(c.name)} to stage">${STAGES.map(([sk, sl]) => `<option value="${sk}"${sk === k ? " selected" : ""}>${sl}</option>`).join("")}</select></form></div>`).join("")
          : `<p class="a-meta" style="margin:6px 2px">Nobody here.</p>`}</div>`;
    }).join("")}</div>`;
  }
  return head + `<div class="crm-filters">${chip("All", qs({}), !stage && !due, total)}${STAGES.map(([k, l]) => chip(l, qs({ stage: k }), stage === k, counts[k] || 0)).join("")}${chip("Follow-ups due", qs({ due: "1" }), due, nDue)}</div>
    <form method="get" action="/admin" class="crm-search"><input type="hidden" name="tab" value="contacts">${stage ? `<input type="hidden" name="stage" value="${stage}">` : ""}
      <input name="q" value="${esc(q)}" placeholder="Search name, email, phone or area" aria-label="Search contacts"><button class="btn btn-sm">Search</button>${q ? ` <a class="a-meta" href="${qs(stage ? { stage } : {})}">Clear</a>` : ""}</form>` +
    (list.length ? `<div class="a-card" style="padding:0"><table class="a-table crm-table"><thead><tr><th>Name</th><th>Stage</th><th>Looking to</th><th>Contact</th><th>Next step</th></tr></thead><tbody>
      ${list.map((c) => `<tr onclick="location.href='/admin/contacts/${c.id}'"><td><a href="/admin/contacts/${c.id}"><strong>${esc(c.name)}</strong></a><div class="a-meta">${esc(c.source || "")}</div></td>
        <td><span class="stage s-${esc(c.stage)}">${esc(stageLabel(c.stage))}</span></td>
        <td>${esc([interestLabel(c.interest), c.area].filter(Boolean).join(" · ") || "—")}${c.budget ? `<div class="a-meta">${esc(c.budget)}</div>` : ""}</td>
        <td>${c.email ? `<div>${esc(c.email)}</div>` : ""}${c.phone ? `<div class="a-meta">${esc(c.phone)}</div>` : ""}</td>
        <td>${follow(c) || `<span class="a-meta">Last activity ${fmtDay(c.last_activity_at || c.updated_at)}</span>`}</td></tr>`).join("")}
      </tbody></table></div>`
      : `<div class="a-card">${total ? "No contacts match." : "No contacts yet. They'll appear here as soon as someone fills in a form on your website, or click \"Add contact\"."}</div>`);
}

// ---------- One contact ----------
function contactPage(c, notes, leadCount, url, post) {
  const icon = { note: "📝", call: "📞", email: "✉️", meeting: "🤝", showing: "🏠", lead: "🌐", stage: "➜", consent: "✔︎" };
  const kindLabel = { lead: "Website", stage: "Stage", consent: "Consent" };
  return `<p class="a-meta"><a href="/admin?tab=contacts">← Contacts</a></p>
  ${url.searchParams.get("saved") ? `<p class="form-msg ok">Saved.</p>` : ""}${url.searchParams.get("exists") ? `<p class="form-msg ok">This person is already in your contacts, so we opened their record instead of creating a duplicate.</p>` : ""}
  <div class="a-row" style="align-items:center"><div><h1 style="font-size:1.8rem;margin:0">${esc(c.name)}</h1>
    <p class="a-meta" style="margin:4px 0 0">${esc(c.source || "")} · added ${fmtDay(c.created_at)}${leadCount ? ` · ${leadCount} website inquir${leadCount === 1 ? "y" : "ies"}` : ""}</p></div>
    <div class="a-actions">${c.phone ? `<a class="btn btn-sm" href="tel:${esc(c.phone)}">Call</a>` : ""}${c.email ? `<a class="btn btn-sm btn-plain" href="mailto:${esc(c.email)}">Email</a>` : ""}</div></div>
  <div class="crm-stagebar">${STAGES.map(([k, l]) => `<form method="post" action="/admin/contacts/${c.id}/stage"><input type="hidden" name="stage" value="${k}"><button class="crm-step${c.stage === k ? " on" : ""}"${c.stage === k ? " aria-current=\"step\"" : ""}>${l}</button></form>`).join("")}</div>
  <div class="crm-grid">
    <div>
      <div class="a-card"><h2 style="font-size:1.1rem;margin-top:0">Add to the timeline</h2>
        <form class="form" method="post" action="/admin/contacts/${c.id}/note" style="max-width:none">
          <div class="two"><label>Type<select name="kind">${NOTE_KINDS.map(([k, l]) => `<option value="${k}">${l}</option>`).join("")}</select></label>
          <label>Next follow-up (optional)<input type="date" name="next_follow_up" value="${esc(c.next_follow_up || "")}"></label></div>
          <label>What happened?<textarea name="body" maxlength="5000" placeholder="e.g. Called, wants 3-bed in Stittsville under $800K, pre-approved. Showing Saturday." style="min-height:90px"></textarea></label>
          <div class="a-actions"><button class="btn btn-sm">Save</button>${c.next_follow_up ? `<label class="check" style="font-weight:400"><input type="checkbox" name="clear_follow_up" value="1"> Follow-up done (clear the date)</label>` : ""}</div>
        </form></div>
      <h2 style="font-size:1.1rem">Timeline</h2>
      ${notes.length ? notes.map((n) => `<div class="a-card crm-note k-${esc(n.kind)}"><div class="a-row"><div class="a-meta"><span aria-hidden="true">${icon[n.kind] || "•"}</span> ${esc(kindLabel[n.kind] || NOTE_KINDS.find((k) => k[0] === n.kind)?.[1] || "Note")} · ${fmt(n.created_at)}</div>
        ${["note", "call", "email", "meeting", "showing"].includes(n.kind) ? post(`/admin/notes/${n.id}/delete`, "Delete", "btn-danger", "Delete this note?") : ""}</div>
        <p style="margin:6px 0 0;white-space:pre-wrap">${esc(n.body)}</p></div>`).join("") : `<div class="a-card a-meta">Nothing yet.</div>`}
    </div>
    <div>
      <div class="a-card"><h2 style="font-size:1.1rem;margin-top:0">Details</h2>${contactFields(c, `/admin/contacts/${c.id}`, "Save details")}</div>
      <div class="a-card"><h2 style="font-size:1.1rem;margin-top:0">Marketing emails (CASL)</h2>
        ${c.marketing_consent ? `<p><span class="pill approved">Consent on file</span></p><p class="a-meta" style="margin:0">${esc(c.consent_method || "")} · ${fmt(c.consent_at)}<br>${esc(c.consent_text || "")}</p>
          <div style="margin-top:10px">${post(`/admin/contacts/${c.id}/withdraw`, "Record withdrawal (unsubscribe)", "btn-danger", "Record that this person no longer wants marketing emails?")}</div>`
          : `<p><span class="pill pending">No consent</span>${c.consent_withdrawn_at ? ` <span class="a-meta">Withdrawn ${fmt(c.consent_withdrawn_at)}</span>` : ""}</p>
          <p class="a-meta">You can answer their questions, but don't add them to newsletters or listing alerts until they agree. If they agree by phone or in person, record it here.</p>
          <form class="form" method="post" action="/admin/contacts/${c.id}/consent" style="max-width:none"><label>How did they agree?<select name="consent_method"><option value="verbal">Verbally (phone or in person)</option><option value="written">In writing (email, text, signed form)</option></select></label>
          <label>Details (optional)<input name="consent_detail" maxlength="300" placeholder="e.g. On the phone, Oct 21"></label><button class="btn btn-sm btn-plain">Record consent</button></form>`}
      </div>
      <div class="a-card">${post(`/admin/contacts/${c.id}/delete`, "Delete contact", "btn-danger", "Delete this contact and their timeline permanently? Their website inquiries stay under Leads.")}</div>
    </div>
  </div>`;
}

function contactFields(c, action, button) {
  const v = (k) => esc(c && c[k] != null ? c[k] : "");
  return `<form class="form" method="post" action="${action}" style="max-width:none">
    <label>Name<input name="name" required maxlength="100" value="${v("name")}"></label>
    <div class="two"><label>Email<input name="email" type="email" maxlength="160" value="${v("email")}"></label><label>Phone<input name="phone" type="tel" maxlength="30" value="${v("phone")}"></label></div>
    <div class="two"><label>Stage<select name="stage">${STAGES.map(([k, l]) => `<option value="${k}"${(c ? c.stage : "new") === k ? " selected" : ""}>${l}</option>`).join("")}</select></label>
    <label>Looking to<select name="interest">${INTERESTS.map(([k, l]) => `<option value="${k}"${(c && c.interest || "") === k ? " selected" : ""}>${l}</option>`).join("")}</select></label></div>
    <div class="two"><label>Area<input name="area" maxlength="80" value="${v("area")}" placeholder="Stittsville, Kanata…"></label><label>Budget<input name="budget" maxlength="60" value="${v("budget")}" placeholder="$700K to $850K"></label></div>
    <div class="two"><label>Source<input name="source" maxlength="80" list="crm-sources" value="${v("source")}"><datalist id="crm-sources">${SOURCES.map((s) => `<option>${s}`).join("")}</datalist></label>
    <label>Next follow-up<input type="date" name="next_follow_up" value="${v("next_follow_up")}"></label></div>
    <button class="btn btn-sm">${button}</button></form>`;
}

function contactForm() {
  return `<p class="a-meta"><a href="/admin?tab=contacts">← Contacts</a></p><h1 style="font-size:1.8rem">Add contact</h1>
  <div class="a-card" style="max-width:720px">${contactFields(null, "/admin/contacts", "Add contact").replace('<button class="btn btn-sm">Add contact</button></form>', `
    <label>First note (optional)<textarea name="note" maxlength="3000" placeholder="How you met, what they're looking for…" style="min-height:80px"></textarea></label>
    <label>Marketing emails (CASL)<select name="consent_method"><option value="">No consent yet</option><option value="verbal">Agreed verbally (phone or in person)</option><option value="written">Agreed in writing (email, text, signed form)</option></select></label>
    <label>Consent details (optional)<input name="consent_detail" maxlength="300" placeholder="e.g. At the open house, Oct 19"></label>
    <button class="btn">Add contact</button></form>`)}</div>`;
}

// ---------- CSV export ----------
async function csv(env) {
  const r = await env.DB.prepare("SELECT * FROM contacts ORDER BY id").all();
  const cols = [["id", "ID"], ["name", "Name"], ["email", "Email"], ["phone", "Phone"], ["stage", "Stage"], ["interest", "Looking to"], ["area", "Area"], ["budget", "Budget"],
    ["source", "Source"], ["next_follow_up", "Next follow-up"], ["last_activity_at", "Last activity (UTC)"], ["created_at", "Added (UTC)"],
    ["marketing_consent", "Marketing consent"], ["consent_method", "Consent method"], ["consent_at", "Consent date (UTC)"], ["consent_text", "Consent wording"], ["consent_withdrawn_at", "Consent withdrawn (UTC)"]];
  // Cells that start with = + - @ are prefixed with ' so spreadsheet apps don't run them as formulas.
  const cell = (v) => { let s = v == null ? "" : String(v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const val = (c, k) => (k === "stage" ? stageLabel(c[k]) : k === "interest" ? interestLabel(c[k]) : k === "marketing_consent" ? (c[k] ? "Yes" : "No") : c[k]);
  const body = "﻿" + [cols.map((x) => x[1]).join(","), ...(r.results || []).map((c) => cols.map(([k]) => cell(val(c, k))).join(","))].join("\r\n");
  return new Response(body, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="sonya-contacts-${today()}.csv"`, "cache-control": "no-store", "x-robots-tag": "noindex" } });
}

export const CRM_CSS = `
.crm-filters{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0 12px}.crm-chip{font-size:.85rem;padding:7px 12px;border-radius:999px;border:1px solid var(--line);background:#fff;text-decoration:none;color:var(--ink)}
.crm-chip span{color:var(--muted);margin-left:2px}.crm-chip.on{background:var(--ink);color:#fff;border-color:var(--ink)}.crm-chip.on span{color:#C9CDD8}
.crm-search{display:flex;gap:8px;align-items:center;margin-bottom:14px;max-width:560px}.crm-search input[name=q]{flex:1;font:inherit;padding:9px 12px;border:1px solid #B0B0B0;border-radius:8px}
.crm-table td{word-break:normal;vertical-align:top;padding:12px 14px}.crm-table th{padding:14px 14px 8px}.crm-table tbody tr{cursor:pointer}.crm-table tbody tr:hover{background:var(--soft)}
.stage{display:inline-block;font-size:.75rem;font-weight:700;padding:3px 10px;border-radius:999px;background:var(--soft);white-space:nowrap}
.s-new{background:#FDECEE;color:#9E0619}.s-contacted{background:#ECEEF5;color:#283048}.s-appointment{background:#FFF1D6;color:#7A4A00}.s-offer{background:#E3EEFB;color:#1F4E8C}.s-closed{background:#D9F0DF;color:#1D5B2E}.s-lost{background:#EEE;color:#666}
.due{color:#A1260D;font-weight:600;font-size:.85rem}
.crm-board{display:grid;grid-template-columns:repeat(6,minmax(200px,1fr));gap:12px;overflow-x:auto;padding-bottom:8px;margin-top:14px}
.crm-col{background:#EEF0F4;border-radius:12px;padding:10px;min-height:120px}.crm-col-h{font-weight:700;font-size:.9rem;margin:2px 2px 10px}
.crm-card{background:#fff;border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin-bottom:8px;display:grid;gap:4px}.crm-card a{text-decoration:none}
.crm-move select{font:inherit;font-size:.8rem;padding:4px 6px;border:1px solid var(--line);border-radius:6px;width:100%;margin-top:4px}
.crm-stagebar{display:flex;flex-wrap:wrap;gap:6px;margin:16px 0 18px}.crm-stagebar form{display:inline}
.crm-step{font:600 .82rem var(--sans);padding:8px 14px;border-radius:999px;border:1px solid var(--line);background:#fff;color:var(--muted);cursor:pointer}.crm-step:hover{border-color:var(--ink);color:var(--ink)}.crm-step.on{background:var(--ink);color:#fff;border-color:var(--ink)}
.crm-grid{display:grid;grid-template-columns:1.3fr 1fr;gap:16px;align-items:start}@media(max-width:900px){.crm-grid{grid-template-columns:1fr}}
.crm-note.k-lead{border-left:3px solid var(--red)}.crm-note.k-stage,.crm-note.k-consent{background:#FAFAFB}
@media(max-width:700px){.crm-table thead{display:none}.crm-table tr{display:block;border-top:1px solid var(--line);padding:10px 0}.crm-table td{display:block;border:0;padding:2px 14px}}
`;
