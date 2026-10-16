// SimplyRETS listing access. Lessons carried over from the OIH build:
//  - `listingId` (e.g. X13818696) is the real MLS® number to SHOW; `mlsId` is SimplyRETS-internal
//    and only used for lookups / URLs.
//  - Many fields are sparse on the Ottawa feed (sqft, year built, garage are ~0% populated):
//    always null-guard, never invent a value.
//  - Don't trust the API's own type filter blindly; re-check property.type.
//  - The listing brokerage must be attributed on every card and detail page (IDX display rules).
import { SITE } from "./config.js";

const API = "https://api.simplyrets.com/properties";
const CACHE_TTL = 900; // 15 min: keeps us well inside SimplyRETS limits and avoids KV writes entirely

function authHeader(env) {
  const demo = env.MLS_DEMO !== "0";
  const user = demo ? "simplyrets" : env.SIMPLYRETS_KEY;
  const pass = demo ? "simplyrets" : env.SIMPLYRETS_SECRET;
  if (!user || !pass) throw new Error("MLS credentials missing (set SIMPLYRETS_KEY/SECRET or MLS_DEMO=1)");
  return "Basic " + btoa(`${user}:${pass}`);
}

async function cachedJson(env, ctx, url) {
  const cache = caches.default;
  const key = new Request("https://mls-cache.internal/" + encodeURIComponent(url));
  const hit = await cache.match(key);
  if (hit) return { data: await hit.json(), total: Number(hit.headers.get("x-total") || 0) };
  const res = await fetch(url, { headers: { Authorization: authHeader(env), Accept: "application/json" } });
  if (res.status === 404) return { data: null, total: 0 };
  if (!res.ok) throw new Error(`SimplyRETS ${res.status}`);
  const data = await res.json();
  const total = Number(res.headers.get("x-total-count") || (Array.isArray(data) ? data.length : 0));
  const store = new Response(JSON.stringify(data), {
    headers: { "content-type": "application/json", "cache-control": `max-age=${CACHE_TTL}`, "x-total": String(total) },
  });
  ctx.waitUntil(cache.put(key, store));
  return { data, total };
}

// Search criteria come straight from the /search query string; sanitise everything here.
export function parseCriteria(sp) {
  const num = (k) => { const n = parseInt(sp.get(k) || "", 10); return Number.isFinite(n) && n > 0 ? n : null; };
  const type = ["RES", "CND"].includes(sp.get("type")) ? sp.get("type") : "";
  const area = SITE.areas.includes(sp.get("area")) ? sp.get("area") : "";
  const sort = ["newest", "price-asc", "price-desc"].includes(sp.get("sort")) ? sp.get("sort") : "newest";
  return {
    q: (sp.get("q") || "").trim().slice(0, 80),
    area, type, sort,
    minprice: num("minprice"), maxprice: num("maxprice"),
    minbeds: num("minbeds"), minbaths: num("minbaths"),
    page: Math.min(num("page") || 1, 50),
  };
}

export async function searchListings(env, ctx, c) {
  const demo = env.MLS_DEMO !== "0";
  const p = new URLSearchParams();
  if (!demo) for (const [k, v] of Object.entries(SITE.mls.baseParams)) p.set(k, v);
  const types = c.type ? [c.type] : SITE.mls.defaultTypes;
  for (const t of types) p.append("type", t);
  p.set("status", "Active");
  const q = [c.q, c.area].filter(Boolean).join(" ");
  if (q) p.set("q", q);
  for (const k of ["minprice", "maxprice", "minbeds", "minbaths"]) if (c[k]) p.set(k, String(c[k]));
  p.set("sort", c.sort === "price-asc" ? "listprice" : c.sort === "price-desc" ? "-listprice" : "-listdate");
  p.set("limit", String(SITE.mls.pageSize));
  p.set("offset", String((c.page - 1) * SITE.mls.pageSize));
  p.set("count", "true");
  const { data, total } = await cachedJson(env, ctx, `${API}?${p}`);
  const listings = (data || []).filter((l) => types.includes(l.property?.type)).map(simplify);
  return { listings, total, pages: Math.max(1, Math.ceil(total / SITE.mls.pageSize)) };
}

export async function getListing(env, ctx, mlsId) {
  if (!/^\d{1,12}$/.test(mlsId)) return null;
  const { data } = await cachedJson(env, ctx, `${API}/${mlsId}`);
  return data && data.mlsId ? simplify(data, true) : null;
}

export async function featuredListings(env, ctx, n = 6) {
  const { listings } = await searchListings(env, ctx, parseCriteria(new URLSearchParams()));
  return listings.filter((l) => l.photo).slice(0, n);
}

function simplify(p, full = false) {
  const prop = p.property || {};
  const baths = (prop.bathsFull || 0) + (prop.bathsHalf || 0) * 0.5;
  const l = {
    mlsId: p.mlsId,
    mlsNumber: p.listingId || null,
    price: p.listPrice ?? null,
    address: p.address?.full || "",
    unit: p.address?.unit || null,
    city: p.address?.city || "",
    state: p.address?.state || "",
    postal: p.address?.postalCode || "",
    lat: p.geo?.lat ?? null,
    lng: p.geo?.lng ?? null,
    beds: prop.bedrooms ?? null,
    baths: baths || null,
    sqft: prop.area || null,
    type: prop.type || null,
    typeLabel: prop.subTypeText || (prop.type === "CND" ? "Condo" : prop.type === "RES" ? "Residential" : null),
    photo: (p.photos && p.photos[0]) || null,
    listDate: p.listDate || null,
    office: p.office?.name || null,
    statusText: p.mls?.statusText || null,
  };
  if (full) Object.assign(l, {
    photos: p.photos || [],
    remarks: p.remarks || null,
    style: prop.style || null,
    parking: prop.parking?.spaces ?? null,
    heating: prop.heating || null,
    cooling: prop.cooling || null,
    construction: prop.construction || null,
    yearBuilt: prop.yearBuilt || null,
    lotSize: prop.lotSize || null,
    taxes: p.tax?.taxAnnualAmount ?? null,
    taxYear: p.tax?.taxYear ?? null,
    hoaFee: p.association?.fee || null,
    virtualTour: p.virtualTourUrl || null,
    mlsArea: p.mls?.area || null,
    disclaimer: p.disclaimer || null,
    modified: p.modified || null,
  });
  return l;
}

export const money = (n) => (n == null ? "Price on request" : "$" + Math.round(n).toLocaleString("en-CA"));
