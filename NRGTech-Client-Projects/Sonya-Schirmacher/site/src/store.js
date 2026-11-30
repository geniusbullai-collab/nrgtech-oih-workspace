// D1 access for testimonials and the agent's own listings.
const now = () => new Date().toISOString();
const clip = (v, n) => (v == null ? "" : String(v).trim().slice(0, n));
const num = (v) => { const n = parseFloat(String(v ?? "").replace(/[$,\s]/g, "")); return Number.isFinite(n) ? n : null; };

// ---------- Testimonials ----------
export const TESTIMONIAL_CONSENT = "I agree that my testimonial and name may be published on this website.";

export async function approvedTestimonials(env, limit = 50) {
  const r = await env.DB.prepare("SELECT id, name, relation, rating, body, approved_at FROM testimonials WHERE status='approved' ORDER BY approved_at DESC LIMIT ?").bind(limit).all();
  return r.results || [];
}
export async function allTestimonials(env) {
  const r = await env.DB.prepare("SELECT * FROM testimonials ORDER BY CASE status WHEN 'pending' THEN 0 ELSE 1 END, created_at DESC LIMIT 300").all();
  return r.results || [];
}
export async function addTestimonial(env, t, ip) {
  const r = await env.DB.prepare(
    "INSERT INTO testimonials (created_at, name, email, relation, rating, body, consent_publish, consent_text, status, ip) VALUES (?,?,?,?,?,?,?,?,?,?)"
  ).bind(now(), t.name, t.email, t.relation, t.rating, t.body, 1, TESTIMONIAL_CONSENT, "pending", ip || "").run();
  return r.meta.last_row_id;
}
export async function setTestimonialStatus(env, id, status) {
  await env.DB.prepare("UPDATE testimonials SET status=?, approved_at=CASE WHEN ?='approved' THEN ? ELSE approved_at END WHERE id=?").bind(status, status, now(), id).run();
}
export async function deleteTestimonial(env, id) { await env.DB.prepare("DELETE FROM testimonials WHERE id=?").bind(id).run(); }

// ---------- Listings ----------
export const LISTING_STATUSES = ["active", "sold", "leased", "draft", "hidden"];
const PUBLIC = "status IN ('active','sold','leased')";
const parse = (l) => { if (!l) return null; try { l.photos = JSON.parse(l.photos || "[]"); } catch { l.photos = []; } return l; };

export async function publicListings(env) {
  const r = await env.DB.prepare(`SELECT * FROM listings WHERE ${PUBLIC} ORDER BY CASE status WHEN 'active' THEN 0 ELSE 1 END, sort DESC, created_at DESC LIMIT 100`).all();
  return (r.results || []).map(parse);
}
export async function publicListingBySlug(env, slug) {
  return parse(await env.DB.prepare(`SELECT * FROM listings WHERE slug=? AND ${PUBLIC}`).bind(slug).first());
}
export async function allListings(env) {
  const r = await env.DB.prepare("SELECT * FROM listings ORDER BY CASE status WHEN 'draft' THEN 0 WHEN 'active' THEN 1 ELSE 2 END, updated_at DESC LIMIT 300").all();
  return (r.results || []).map(parse);
}
export async function listingById(env, id) { return parse(await env.DB.prepare("SELECT * FROM listings WHERE id=?").bind(id).first()); }
export async function deleteListing(env, id) { await env.DB.prepare("DELETE FROM listings WHERE id=?").bind(id).run(); }

const slugify = (s) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 70) || "listing";

// Create or update from the admin form. Returns the listing id.
export async function saveListing(env, f, id) {
  const l = {
    status: LISTING_STATUSES.includes(f.get("status")) ? f.get("status") : "draft",
    deal: f.get("deal") === "lease" ? "lease" : "sale",
    address: clip(f.get("address"), 160), city: clip(f.get("city"), 80), postal: clip(f.get("postal"), 12),
    price: num(f.get("price")), beds: num(f.get("beds")), baths: num(f.get("baths")), sqft: num(f.get("sqft")),
    type: clip(f.get("type"), 60), mls_number: clip(f.get("mls_number"), 30),
    description: clip(f.get("description"), 6000),
    external_url: /^https:\/\//.test(clip(f.get("external_url"), 500)) ? clip(f.get("external_url"), 500) : "",
    photos: JSON.stringify(clip(f.get("photos"), 20000).split(/\s+/).filter((u) => /^(https:\/\/|\/media\/)/.test(u)).slice(0, 60)),
  };
  if (!l.address) throw new Error("Address is required.");
  const t = now();
  if (id) {
    await env.DB.prepare("UPDATE listings SET status=?, deal=?, address=?, city=?, postal=?, price=?, beds=?, baths=?, sqft=?, type=?, mls_number=?, description=?, external_url=?, photos=?, updated_at=? WHERE id=?")
      .bind(l.status, l.deal, l.address, l.city, l.postal, l.price, l.beds, l.baths, l.sqft, l.type, l.mls_number, l.description, l.external_url, l.photos, t, id).run();
    return id;
  }
  let slug = slugify(`${l.address} ${l.city}`);
  if (await env.DB.prepare("SELECT 1 FROM listings WHERE slug=?").bind(slug).first()) slug += "-" + Date.now().toString(36);
  const r = await env.DB.prepare("INSERT INTO listings (slug, source, status, deal, address, city, postal, price, beds, baths, sqft, type, mls_number, description, external_url, photos, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
    .bind(slug, "manual", l.status, l.deal, l.address, l.city, l.postal, l.price, l.beds, l.baths, l.sqft, l.type, l.mls_number, l.description, l.external_url, l.photos, t, t).run();
  return r.meta.last_row_id;
}

// ---------- Owner settings (encrypted) ----------
const te = new TextEncoder(), td = new TextDecoder();
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function aesKey(env) {
  if (!env.SETTINGS_KEY) throw new Error("SETTINGS_KEY is not configured");
  return crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", te.encode("settings:" + env.SETTINGS_KEY)), "AES-GCM", false, ["encrypt", "decrypt"]);
}
export async function setSecretSetting(env, key, value) {
  if (!value) { await env.DB.prepare("DELETE FROM settings WHERE key=?").bind(key).run(); return; }
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aesKey(env), te.encode(value));
  await env.DB.prepare("INSERT INTO settings (key, value, updated_at) VALUES (?,?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at")
    .bind(key, b64(iv) + "." + b64(ct), now()).run();
}
export async function getSecretSetting(env, key) {
  try {
    const row = await env.DB.prepare("SELECT value FROM settings WHERE key=?").bind(key).first();
    if (!row) return null;
    const [iv, ct] = row.value.split(".");
    return td.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(iv) }, await aesKey(env), unb64(ct)));
  } catch (e) { console.error("setting_read_error", key, e.message); return null; }
}

// Plain (non-secret) settings, e.g. the admin password hash.
export async function getSetting(env, key) {
  try { const r = await env.DB.prepare("SELECT value FROM settings WHERE key=?").bind(key).first(); return r ? r.value : null; } catch { return null; }
}
export async function setSetting(env, key, value) {
  await env.DB.prepare("INSERT INTO settings (key, value, updated_at) VALUES (?,?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at").bind(key, value, now()).run();
}

export async function recentLeads(env) {
  const r = await env.DB.prepare("SELECT id, created_at, kind, name, email, phone, message, listing_address, marketing_consent, email_status, contact_id FROM leads ORDER BY id DESC LIMIT 200").all();
  return r.results || [];
}
