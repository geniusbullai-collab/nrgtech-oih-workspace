// Lead capture. Order matters (lesson from the OIH Home Evaluation lost-lead incident): the lead
// is SAVED FIRST, then emailed. An email failure never loses a lead, and the visitor still gets
// an honest answer.
import { SITE } from "./config.js";
import { CONSENT_TEXT } from "./pages/components.js";
import { contactFromLead } from "./crm.js";

const KINDS = ["contact", "listing", "buyer-guide", "seller-guide", "home-evaluation", "community", "abroad"];
const LABELS = { contact: "Website inquiry", listing: "Listing inquiry", "buyer-guide": "Buyer inquiry", "seller-guide": "Seller inquiry",
  "home-evaluation": "Home evaluation request", community: "Community inquiry", abroad: "Second home abroad inquiry" };
// Optional structured fields some forms add (home evaluation, community, abroad). They're folded
// into the message so the inbox, the email alert and the CRM all show them without a schema change.
const EXTRA_FIELDS = [["address", "Property address"], ["area", "Area"], ["property_type", "Property type"], ["beds", "Bedrooms"],
  ["baths", "Bathrooms"], ["intent", "Looking to"], ["budget", "Budget"], ["timeline", "Timeline"], ["destination", "Destination"]];
const clip = (v, n) => (v == null ? "" : String(v).trim().slice(0, n));
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function handleLead(request, env, ctx) {
  const wantsJson = (request.headers.get("accept") || "").includes("application/json");
  const reply = (status, obj) => wantsJson
    ? Response.json(obj, { status })
    : new Response(null, { status: 303, headers: { location: obj.ok ? "/contact?sent=1" : "/contact?error=1" } });

  let f;
  try { f = await request.formData(); } catch { return reply(400, { ok: false, error: "Invalid form submission." }); }
  if (clip(f.get("website"), 10)) return reply(200, { ok: true }); // honeypot: pretend success to bots

  const lead = {
    kind: KINDS.includes(f.get("kind")) ? f.get("kind") : "contact",
    name: clip(f.get("name"), 100),
    email: clip(f.get("email"), 160).toLowerCase(),
    phone: clip(f.get("phone"), 30),
    message: [EXTRA_FIELDS.map(([k, label]) => clip(f.get(k), 200) && `${label}: ${clip(f.get(k), 200)}`).filter(Boolean).join("\n"), clip(f.get("message"), 3000)].filter(Boolean).join("\n\n"),
    listing_id: clip(f.get("listing_id"), 30),
    listing_address: clip(f.get("listing_address"), 200),
    page: clip(request.headers.get("referer"), 300),
    consent: f.get("marketing_consent") === "1",
  };
  if (!lead.name || !EMAIL_RE.test(lead.email)) return reply(400, { ok: false, error: "Please enter your name and a valid email address." });

  if (env.TURNSTILE_SECRET) {
    const ok = await verifyTurnstile(env, f.get("cf-turnstile-response"), request.headers.get("cf-connecting-ip"));
    if (!ok) return reply(400, { ok: false, error: "Spam check failed. Please try again." });
  }

  const now = new Date().toISOString();
  let id;
  try {
    const r = await env.DB.prepare(
      `INSERT INTO leads (created_at, kind, name, email, phone, message, listing_id, listing_address, page,
        marketing_consent, consent_text, consent_at, ip, user_agent, email_status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
    ).bind(now, lead.kind, lead.name, lead.email, lead.phone, lead.message, lead.listing_id, lead.listing_address, lead.page,
      lead.consent ? 1 : 0, lead.consent ? CONSENT_TEXT : null, lead.consent ? now : null,
      request.headers.get("cf-connecting-ip") || "", clip(request.headers.get("user-agent"), 300), "pending").run();
    id = r.meta.last_row_id;
  } catch (e) {
    console.error("lead_insert_error", e.message);
    return reply(500, { ok: false, error: `Sorry, we couldn't save your message. Please call ${SITE.agent.phone} or email ${SITE.agent.email}.` });
  }

  // Add/update the person in the CRM. Never allowed to fail the lead: it's already saved above.
  try { await contactFromLead(env, id, lead, { area: clip(f.get("area"), 80), budget: clip(f.get("budget"), 60), intent: clip(f.get("intent"), 40) }, CONSENT_TEXT); }
  catch (e) { console.error("crm_contact_error", id, e.message); }

  // Lead is safe in D1, so email delivery runs after the response.
  ctx.waitUntil(notify(env, id, lead));
  return reply(200, { ok: true, id });
}

async function notify(env, id, lead) {
  let status;
  if (!env.RESEND_API_KEY || !env.MAIL_FROM) status = "skipped";
  else {
    try {
      const to = env.LEAD_TO || SITE.agent.email;
      const label = LABELS[lead.kind];
      const rows = [["Name", lead.name], ["Email", lead.email], ["Phone", lead.phone], ["Listing", lead.listing_address && `${lead.listing_address} (MLS® ${lead.listing_id})`],
        ["Message", lead.message], ["Marketing consent", lead.consent ? "Yes" : "No"], ["Page", lead.page]].filter(([, v]) => v);
      await send(env, {
        to, reply_to: lead.email,
        subject: `${label}: ${lead.name}${lead.listing_address ? " · " + lead.listing_address : ""}`,
        html: `<h2 style="font-family:Georgia,serif">${label}</h2><table cellpadding="6" style="font-family:Arial,sans-serif;font-size:14px">${rows.map(([k, v]) => `<tr><td style="color:#666;vertical-align:top">${k}</td><td>${escHtml(v).replace(/\n/g, "<br>")}</td></tr>`).join("")}</table><p style="color:#999;font-size:12px">Lead #${id}. Reply to this email to answer ${escHtml(lead.name)} directly.</p>`,
      });
      await send(env, {
        to: lead.email, reply_to: SITE.agent.email,
        subject: `Thanks for reaching out, ${lead.name.split(" ")[0]}`,
        html: `<p style="font-family:Arial,sans-serif;font-size:15px">Hi ${escHtml(lead.name.split(" ")[0])},</p><p style="font-family:Arial,sans-serif;font-size:15px">Thanks for your message${lead.listing_address ? ` about <strong>${escHtml(lead.listing_address)}</strong>` : ""}. I'll get back to you shortly. If it's urgent, call me at ${SITE.agent.phone}.</p><p style="font-family:Arial,sans-serif;font-size:15px">${SITE.agent.registeredName || SITE.agent.name}<br>${SITE.agent.title}, ${SITE.brokerage.name}, Brokerage<br>${SITE.agent.phone}</p>`,
      });
      status = "sent";
    } catch (e) { status = "error:" + String(e.message).slice(0, 200); console.error("lead_email_error", id, e.message); }
  }
  await env.DB.prepare("UPDATE leads SET email_status=? WHERE id=?").bind(status, id).run();
}

export async function send(env, msg) {
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({ from: env.MAIL_FROM, ...msg }),
  });
  if (!r.ok) throw new Error(`Resend ${r.status}: ${(await r.text()).slice(0, 150)}`);
}

export async function verifyTurnstile(env, token, ip) {
  if (!token) return false;
  const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST", body: new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token, remoteip: ip || "" }),
  });
  return (await r.json()).success === true;
}

const escHtml = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
