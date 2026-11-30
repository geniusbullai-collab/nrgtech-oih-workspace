// Live Google reviews via the Places API (New). Read at request time and cached briefly, never
// stored: Google's terms don't allow keeping review content, and this way new reviews appear on
// their own. Google returns at most 5 reviews per place.
// Without GOOGLE_PLACES_API_KEY the site still works: it shows the rating from config and links out.
import { SITE } from "./config.js";
import { getSecretSetting } from "./store.js";

const TTL = 6 * 3600; // ~4 calls a day, far inside the free monthly allowance
const FIELDS = ["id", "rating", "userRatingCount", "googleMapsUri", "reviews"];

const PID = SITE.agent.googlePlaceId;
function fallback() {
  const g = SITE.agent.googleRating;
  return {
    live: false, rating: g ? g.rating : null, count: g ? g.count : null, reviews: [],
    mapsUrl: PID ? `https://www.google.com/maps/place/?q=place_id:${PID}` : SITE.agent.googleBusinessUrl,
    writeUrl: PID ? `https://search.google.com/local/writereview?placeid=${PID}` : SITE.agent.googleBusinessUrl,
  };
}

const CACHE_KEY = "https://reviews-cache.internal/v1";
export const clearReviewsCache = () => caches.default.delete(new Request(CACHE_KEY));

// The key comes from a Worker secret, or from /admin → Settings where the owner pastes it himself.
// `fresh` skips the cache and reports the error text (used by the Settings page's connection check).
export async function googleReviews(env, ctx, { fresh = false } = {}) {
  const apiKey = env.GOOGLE_PLACES_API_KEY || (await getSecretSetting(env, "google_places_api_key"));
  if (!apiKey) return fallback();
  const placeId = env.GOOGLE_PLACE_ID || (await getSecretSetting(env, "google_place_id")) || PID;
  const cache = caches.default;
  const key = new Request(CACHE_KEY);
  const hit = fresh ? null : await cache.match(key);
  if (hit) return hit.json();
  try {
    let place;
    const fail = async (r) => { let m = ""; try { m = (await r.json()).error?.message || ""; } catch {} return new Error(`Google answered ${r.status}${m ? ": " + m : ""}`); };
    if (placeId) {
      const r = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`, {
        headers: { "X-Goog-Api-Key": apiKey, "X-Goog-FieldMask": FIELDS.join(",") },
      });
      if (!r.ok) throw await fail(r);
      place = await r.json();
    } else {
      const r = await fetch("https://places.googleapis.com/v1/places:searchText", {
        method: "POST",
        headers: { "content-type": "application/json", "X-Goog-Api-Key": apiKey, "X-Goog-FieldMask": FIELDS.map((f) => "places." + f).join(",") },
        body: JSON.stringify({ textQuery: SITE.agent.googlePlaceQuery, maxResultCount: 1 }),
      });
      if (!r.ok) throw await fail(r);
      place = ((await r.json()).places || [])[0];
    }
    if (!place) throw new Error("Google could not find the business profile. Add the Place ID in Settings.");
    const out = {
      live: true,
      rating: place.rating != null ? Number(place.rating).toFixed(1) : null,
      count: place.userRatingCount ?? null,
      mapsUrl: place.googleMapsUri || SITE.agent.googleBusinessUrl,
      writeUrl: place.id ? `https://search.google.com/local/writereview?placeid=${encodeURIComponent(place.id)}` : SITE.agent.googleBusinessUrl,
      reviews: (place.reviews || []).map((v) => ({
        author: v.authorAttribution?.displayName || "Google user",
        authorUrl: v.authorAttribution?.uri || null,
        photo: v.authorAttribution?.photoUri || null,
        rating: v.rating || null,
        text: v.text?.text || v.originalText?.text || "",
        when: v.relativePublishTimeDescription || "",
      })).filter((v) => v.text),
    };
    ctx.waitUntil(cache.put(key, new Response(JSON.stringify(out), { headers: { "content-type": "application/json", "cache-control": `max-age=${TTL}` } })));
    return out;
  } catch (e) {
    console.error("google_reviews_error", e.message);
    return { ...fallback(), error: e.message }; // a Google outage must never break the page
  }
}
