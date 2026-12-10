// Local preview of nrgtech-site: serves src/worker.js through Node on 127.0.0.1:8790, reloading it when the file changes.
// No bindings (no DB, no secrets): pages that need D1 will error; the /preview/* site pages do not.
import http from "http";
import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath, pathToFileURL } from "url";
// Minimal D1 stand-in (node:sqlite) so signed-in screens can be tested locally. Local data only, file in the OS temp dir.
import { DatabaseSync } from "node:sqlite";
// Accuracy evals 2026-11-24 (ai-model): synthetic sold / pending / subject rows in raw SimplyRETS shape, served by mockFeed below.
import { buildFixture } from "../evals/accuracy-2026-11-23/mock_feed_fixture.mjs";
const sqlite = new DatabaseSync(path.join(os.tmpdir(), "nrg-agent-local.sqlite"));
const plain = (o) => o ? Object.assign({}, o) : null;
function d1Statement(sql, args) {
  return {
    bind: (...a) => d1Statement(sql, a),
    first: async () => plain(sqlite.prepare(sql).get(...(args || []))) || null,
    all: async () => ({ results: sqlite.prepare(sql).all(...(args || [])).map(plain) }),
    run: async () => { const r = sqlite.prepare(sql).run(...(args || [])); return { meta: { last_row_id: Number(r.lastInsertRowid), changes: r.changes } }; }
  };
}
const LOCAL_DB = { prepare: (sql) => d1Statement(sql, []) };
const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(here, "..", "src", "worker.js");
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "nrgtech-local-"));
let cached = null, cachedMtime = 0;
async function app() {
  const m = fs.statSync(SRC).mtimeMs;
  if (!cached || m !== cachedMtime) {
    const f = path.join(TMP, "w-" + m + ".mjs");
    fs.copyFileSync(SRC, f);
    cached = (await import(pathToFileURL(f).href)).default;
    cachedMtime = m;
  }
  return cached;
}
// Sandbox Stripe key for local checkout tests: read from the credentials file, never printed. Only rk_test_/sk_test_ keys are accepted.
const LOCAL_STRIPE = (() => { try { const m = fs.readFileSync(path.join(os.homedir(), ".config/nrgtech/credentials.env"), "utf8").match(/^STRIPE_ADMIN_KEY=((rk|sk)_test_[A-Za-z0-9]+)$/m); return m ? m[1] : undefined; } catch (e) { return undefined; } })();
const PORT = parseInt(process.argv[2] || "8790", 10), HOST = process.argv[3] || "nrgtech.ca";
// Local mocks (AG_LOCAL_MOCK=0 to disable): Microsoft token endpoint, a tiny Graph (inbox, calendar, send) and the Anthropic API
// (triage answers built from the emails it is given; any other call gets a plain one-line reply). Nothing leaves the machine.
if (process.env.AG_LOCAL_MOCK !== "0") {
  const realFetch = globalThis.fetch;
  const jsonRes = (o, status) => new Response(JSON.stringify(o), { status: status || 200, headers: { "content-type": "application/json" } });
  const iso = (minsAgo) => new Date(Date.now() - minsAgo * 60000).toISOString().replace(/\.\d{3}Z$/, "Z");
  const INBOX = [
    { id: "AAMkLOCAL1", subject: "Can we see 18 Elm Street on Saturday?", from: { emailAddress: { name: "Priya Shah", address: "priya.shah@example.com" } }, receivedDateTime: iso(25), bodyPreview: "Hi! We'd love to see 18 Elm this Saturday afternoon if it's still available. Also, is the seller open to a quick close?", conversationId: "c1", webLink: "https://outlook.live.com/mail/0/inbox/id/AAMkLOCAL1", importance: "normal", hasAttachments: false },
    { id: "AAMkLOCAL2", subject: "Pre-approval letter for the Hendersons", from: { emailAddress: { name: "Mark Lee, RBC", address: "mark.lee@example-bank.com" } }, receivedDateTime: iso(140), bodyPreview: "Attached is the updated pre-approval for Tom and Dana Henderson at $820,000. Let me know if the lawyer needs anything else before Thursday.", conversationId: "c2", webLink: "https://outlook.live.com/mail/0/inbox/id/AAMkLOCAL2", importance: "high", hasAttachments: true },
    { id: "AAMkPORTAL", subject: "New lead from Realtor.ca: 42 Maple Crescent", from: { emailAddress: { name: "REALTOR.ca", address: "noreply@realtor.ca" } }, receivedDateTime: iso(3), bodyPreview: "You have a new lead. Name: Omar Haddad. Email: omar.h@example.com. Phone: 613-555-0150. Message: Is 42 Maple Crescent still available? Can I see it this weekend?", conversationId: "c9", webLink: "https://outlook.live.com/mail/0/inbox/id/AAMkPORTAL", importance: "normal", hasAttachments: false },
    { id: "AAMkLOCAL4", subject: "Re: Your updated home evaluation FAIL403", from: { emailAddress: { name: "Stacy B", address: "stacy.b@example.com" } }, receivedDateTime: iso(5), bodyPreview: "Thanks for the update. Can we talk tomorrow about listing in the spring?", conversationId: "c4", webLink: "https://outlook.live.com/mail/0/inbox/id/AAMkLOCAL4", importance: "normal", hasAttachments: false },
    { id: "AAMkLOCAL3", subject: "Your weekly market digest", from: { emailAddress: { name: "RealtyNews", address: "news@example-digest.com" } }, receivedDateTime: iso(300), bodyPreview: "Ottawa prices edged up 1.2% in October. Read the full report, plus five staging tips for fall listings.", conversationId: "c3", webLink: "https://outlook.live.com/mail/0/inbox/id/AAMkLOCAL3", importance: "low", hasAttachments: false }
  ];
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const EVENTS = [
    { subject: "Showing · 42 Maple Crescent", start: { dateTime: today + "T10:30:00.0000000" }, end: { dateTime: today + "T11:15:00.0000000" }, location: { displayName: "42 Maple Crescent, Kanata" }, isAllDay: false, webLink: "https://outlook.live.com/calendar/0/e1" },
    { subject: "Call with the Hendersons' lawyer", start: { dateTime: today + "T15:00:00.0000000" }, end: { dateTime: today + "T15:30:00.0000000" }, location: { displayName: "" }, isAllDay: false, webLink: "https://outlook.live.com/calendar/0/e2" }
  ];
  const sent = [];
  globalThis.__localSent = sent;
  const day = (n) => new Date(Date.now() - n * 86400e3).toISOString();
  const L = (mlsId, listingId, type, subType, subTypeText, area, city, price, beds, lat, lng, listed) => ({ mlsId, listingId, listPrice: price, listDate: day(listed), photos: ["https://picsum.photos/seed/" + mlsId + "/200/150"],
    property: { type, subType, subTypeText, bedrooms: beds, bathsFull: 2, bathsHalf: 1, area: 1800 }, address: { full: (100 + mlsId % 800) + " " + (area === "9003" ? "Maple Crescent" : area === "7705" ? "Longfields Dr" : area === "4103" ? "Bank Street" : "Main St"), city }, mls: { area: area + " - " + (city.split(" ")[0]), status: "Active", daysOnMarket: listed }, geo: { lat, lng } });
  const FEED = [
    L(101, "X1000101", "RES", "SingleFamilyResidence", "Detached", "9003", "Kanata", 849000, 3, 45.31, -75.90, 0), L(102, "X1000102", "RES", "SingleFamilyResidence", "Semi-Detached", "9005", "Kanata", 689000, 3, 45.33, -75.89, 1),
    L(103, "X1000103", "CND", "Townhouse", "Condo Townhouse", "9003", "Kanata", 479000, 2, 45.30, -75.91, 0), L(104, "X1000104", "RES", "Townhouse", "Att/Row/Townhouse", "9002", "Kanata", 599000, 3, 45.32, -75.92, 5),
    L(105, "X1000105", "CND", "Apartment", "Apartment", "9004", "Kanata", 389000, 2, 45.31, -75.88, 0), L(106, "X1000106", "RES", "SingleFamilyResidence", "Detached", "7705", "Barrhaven", 799000, 4, 45.27, -75.74, 0),
    L(107, "X1000107", "RES", "SingleFamilyResidence", "Detached", "4103", "Ottawa Centre", 1250000, 4, 45.41, -75.69, 2), L(108, "X1000108", "CND", "Apartment", "Apartment", "4103", "Ottawa Centre", 529000, 1, 45.42, -75.70, 0),
    L(109, "X1000109", "RES", "SingleFamilyResidence", "Detached", "8204", "Stittsville - Munster - Richmond", 729000, 3, 45.19, -75.84, 0), L(110, "X1000110", "RES", "SingleFamilyResidence", "Detached", "8201", "Stittsville - Munster - Richmond", 769000, 3, 45.26, -75.92, 0),
    L(111, "X1000111", "RES", "UnimprovedLand", "Vacant Land", "9010", "Kanata", 299000, 0, 45.35, -75.95, 9), L(112, "X1000112", "RES", "SingleFamilyResidence", "Detached", "9003", "Kanata", 1399000, 5, 45.30, -75.90, 0)
  ];
  const inBox = (pts, g) => { if (!pts.length) return true; const lats = pts.map(p => +p.split(",")[0]), lngs = pts.map(p => +p.split(",")[1]); return g.lat <= Math.max(...lats) && g.lat >= Math.min(...lats) && g.lng <= Math.max(...lngs) && g.lng >= Math.min(...lngs); };
  /* 2026-11-24 (accuracy): every row carries a real status; Closed / Pending rows come from the eval fixture (stable dates per sale),
     repeated status and type params are honoured, q matches address, MLS® number and district text, sort -modified / -closedate / listprice. */
  /* QA follow-ups 2026-11-24: a sold vacant lot next to the geocoded test address, and a "Closed / Leased" row priced like a sale */
  const QA_ROWS = [
    { mlsId: 889901, listingId: "X8899001", listPrice: 349000, modified: day(3), listDate: null, photos: [], address: { full: "211 Main Street", streetNumberText: "211", streetName: "Main Street", city: "Kanata" }, property: { type: "RES", subType: "UnimprovedLand", subTypeText: "Vacant Land", bedrooms: 0, bathsFull: 0, bathsHalf: 0, area: null }, mls: { status: "Closed", statusText: "Sold", area: "9004 - Kanata - Bridlewood", daysOnMarket: 30 }, geo: { lat: 45.2965, lng: -75.8655 }, sales: { closePrice: 340000, closeDate: day(3).slice(0, 10), contractDate: null } },
    { mlsId: 889902, listingId: "X8899002", listPrice: 45000, modified: day(0), listDate: null, photos: [], address: { full: "5 Lease Lane", streetNumberText: "5", streetName: "Lease Lane", city: "Kanata" }, property: { type: "RES", subType: "SingleFamilyResidence", subTypeText: "Detached", bedrooms: 4, bathsFull: 3, bathsHalf: 0, area: null }, mls: { status: "Closed", statusText: "Leased", area: "9004 - Kanata - Bridlewood", daysOnMarket: 9 }, geo: { lat: 45.2955, lng: -75.8645 }, sales: { closePrice: 45000, closeDate: day(0).slice(0, 10), contractDate: null } }
  ];
  /* the fixture is dated from "today" (UTC): rebuild it when the UTC day changes, or a server started before 00:00 UTC serves yesterday's
     sales after midnight and every "last 24 h" check fails in the Toronto evening (chat 2 saw it at 00:36 UTC, 2026-11-25) */
  let fixtureDay = null, ALLROWS = [];
  const allRows = () => { const d = new Date().toISOString().slice(0, 10); if (d !== fixtureDay) { fixtureDay = d; ALLROWS = FEED.map(l => Object.assign({}, l, { modified: l.listDate })).concat(buildFixture(d).ALL, QA_ROWS); } return ALLROWS; };
  function mockFeed(url, init) {
    const auth = (init && init.headers && init.headers.Authorization) || "";
    if (auth !== "Basic " + Buffer.from("mock-key:mock-secret").toString("base64")) return jsonRes({ error: "unauthorized" }, 401);
    const u = new URL(url), q = u.searchParams;
    const types = q.getAll("type").map(t => t.split(",")[0]); /* the real trap: RES,CND answers RES only */
    const statuses = q.getAll("status").length ? q.getAll("status") : ["Active"];
    let rows = allRows().filter(l => statuses.indexOf(l.mls.status) >= 0);
    if (types.length) rows = rows.filter(l => types.indexOf(l.property.type) >= 0);
    if (q.get("subtype")) rows = rows.filter(l => l.property.subType === q.get("subtype"));
    if (q.get("minprice")) rows = rows.filter(l => l.listPrice >= +q.get("minprice"));
    if (q.get("maxprice")) rows = rows.filter(l => l.listPrice <= +q.get("maxprice"));
    if (q.get("minbeds")) rows = rows.filter(l => l.property.bedrooms >= +q.get("minbeds"));
    rows = rows.filter(l => inBox(q.getAll("points"), l.geo || {}));
    if (q.get("q")) { const w = q.get("q").toLowerCase(); rows = rows.filter(l => (l.address.full + " " + l.address.city + " " + l.listingId + " " + (l.mls.area || "")).toLowerCase().includes(w)); }
    const sort = q.get("sort") || "";
    if (sort === "-modified") rows = rows.slice().sort((a, b) => String(b.modified || "").localeCompare(String(a.modified || "")) || String(a.listingId).localeCompare(String(b.listingId)));
    else if (sort === "-closedate") rows = rows.slice().sort((a, b) => String((b.sales || {}).closeDate || "").localeCompare(String((a.sales || {}).closeDate || "")));
    else if (sort === "listprice") rows = rows.slice().sort((a, b) => a.listPrice - b.listPrice);
    else if (sort === "-listprice") rows = rows.slice().sort((a, b) => b.listPrice - a.listPrice);
    const off = +(q.get("offset") || 0), lim = Math.min(500, +(q.get("limit") || 100));
    /* 2026-11-29 (market summary): count=true answers X-Total-Count like the real API (verified on SimplyRETS's public demo account); NO_COUNT=1 drops it to test the fallback */
    const hdr = { "content-type": "application/json", "X-SimplyRETS-LastUpdate": new Date(Date.now() - 7 * 60000).toISOString() };
    if (q.get("count") === "true" && !process.env.MOCK_FEED_NO_COUNT) hdr["X-Total-Count"] = String(rows.length);
    return new Response(JSON.stringify(rows.slice(off, off + lim)), { status: 200, headers: hdr });
  }
  const FUB_PEOPLE = [
    { id: 501, created: "2026-09-02T14:00:00Z", updated: "2026-11-04T13:10:00Z", lastActivity: "2026-11-03T18:20:00Z", name: "Priya Shah", firstName: "Priya", lastName: "Shah", stage: "Active Client", source: "Zillow", price: 850000, assignedTo: "Narges Shahsavarani", tags: ["Buyer", "Kanata", "Pre-approved"], emails: [{ value: "priya.shah@example.com", type: "home", isPrimary: 1, status: "Valid" }], phones: [{ value: "613-555-0101", type: "mobile", status: "Valid" }], addresses: [], customBirthday: "1988-04-12" },
    { id: 502, created: "2025-03-11T09:00:00Z", updated: "2026-10-28T09:30:00Z", lastActivity: "2026-10-28T09:30:00Z", name: "Tom Henderson", firstName: "Tom", lastName: "Henderson", stage: "Past Client", source: "Referral", price: null, assignedTo: "Narges Shahsavarani", tags: ["Seller", "Barrhaven", "CASL express consent"], emails: [{ value: "tom.h@example.com", type: "work", isPrimary: 1, status: "Valid" }], phones: [{ value: "(613) 555-0199", type: "home", status: "Valid" }], addresses: [{ type: "home", street: "12 Longfields Dr", city: "Ottawa", state: "ON", code: "K2J 0A1", country: "Canada" }], customClosingDate: "2025-06-30" },
    { id: 503, created: "2026-10-30T16:00:00Z", updated: "2026-10-30T16:00:00Z", lastActivity: null, name: "Lena Ortiz", firstName: "Lena", lastName: "Ortiz", stage: "Lead", source: "OIH Website — Contact Form", price: 600000, assignedTo: "Narges Shahsavarani", tags: ["Orleans"], emails: [{ value: "lena.o@example.com", type: "home", isPrimary: 1, status: "Unsubscribed" }], phones: [], addresses: [] },
    { id: 504, created: "2024-05-02T10:00:00Z", updated: "2026-11-05T09:00:00Z", lastActivity: "2026-11-05T09:00:00Z", name: "Sima Viewer", firstName: "Sima", lastName: "Viewer", stage: "Sphere", source: "KV Core", price: 1199000, assignedTo: "Narges Shahsavarani", tags: ["Ottawa"], emails: [{ value: "sima.viewer@example.com", type: "home", isPrimary: 1, status: "Subscribed" }], phones: [], addresses: [] },
  ];
  globalThis.fetch = async function(input, init) {
    const url = typeof input === "string" ? input : input.url;
    const method = (init && init.method) || "GET";
    if (url.startsWith("https://mock-site.example.com/api/nrg-agent/library")) {
      const auth = (init && init.headers && init.headers.Authorization) || "";
      if (!/^Bearer nrgl_[a-f0-9]{32}$/.test(auth)) return jsonRes({ error: "unauthorized" }, 401);
      const m = /\/library\/([^/?]+)$/.exec(url);
      if (!m) return jsonRes({ documents: [{ id: "guide-buyer", title: "Ottawa First-Time Buyer Guide", category: "Buying", filename: "Ottawa First-Time Buyer Guide - Mock Site.pdf", bytes: 20, pages: 12 }, { id: "checklist-seller", title: "Seller Checklist", category: "Selling", filename: "Seller Checklist - Mock Site.pdf", bytes: 20, pages: 1 }] });
      if (m[1] === "guide-buyer" || m[1] === "checklist-seller") return new Response("%PDF-1.4 mock " + m[1], { status: 200, headers: { "content-type": "application/pdf", "content-disposition": "inline; filename=\"" + m[1] + ".pdf\"" } });
      return jsonRes({ error: "not found" }, 404);
    }
    if (url.startsWith("https://api.followupboss.com/v1/")) {
      const auth = (init && init.headers && init.headers.Authorization) || "";
      /* write-back mocks (2026-11-24): mock-fub-ro reads but may not add people (403), mock-fub-500 fails every add */
      const fubKey = ["mock-fub-key", "mock-fub-ro", "mock-fub-500"].filter(k => auth === "Basic " + Buffer.from(k + ":").toString("base64"))[0];
      if (!fubKey) return jsonRes({ errorMessage: "Invalid API key" }, 401);
      if (method === "POST" && /\/v1\/people(\?|$)/.test(url)) {
        const b = JSON.parse(init.body || "{}"); sent.push({ path: "fub-people", url, key: fubKey, body: b });
        if (fubKey === "mock-fub-ro") return jsonRes({ errorMessage: "Access denied: this user can't create people" }, 403);
        if (fubKey === "mock-fub-500") return jsonRes({ errorMessage: "Temporary failure" }, 500);
        const em = ((b.emails || [])[0] || {}).value;
        const hit = /deduplicate=true/.test(url) && em ? FUB_PEOPLE.filter(p => (p.emails || []).some(e => String(e.value).toLowerCase() === String(em).toLowerCase()))[0] : null;
        if (hit) return jsonRes(hit);
        globalThis.__fubNext = (globalThis.__fubNext || 9000) + 1;
        return jsonRes(Object.assign({ id: globalThis.__fubNext, created: new Date().toISOString() }, b));
      }
      if (url.includes("/v1/identity")) return jsonRes({ name: "Narges Shahsavarani", account: { id: 7, name: "Ottawa Ideal Homes", domain: "royallepage436" } });
      if (url.includes("/v1/people")) { const u = new URL(url); const sort = u.searchParams.get("sort") || ""; const rows = FUB_PEOPLE.slice().sort((a, b) => sort === "-updated" ? b.updated.localeCompare(a.updated) : b.created.localeCompare(a.created)); return jsonRes({ _metadata: { collection: "people", offset: 0, limit: 100, total: rows.length }, people: rows }); }
      return jsonRes({ errorMessage: "mock fub: no route" }, 404);
    }
    if (url.startsWith("https://routes.googleapis.com/directions/v2:computeRoutes")) { const b = JSON.parse(init.body); const n = (b.intermediates || []).length; const legs = []; for (let i = 0; i <= n; i++) legs.push({ duration: (600 + i * 240) + "s", distanceMeters: 5000 + i * 2100 }); return jsonRes({ routes: [{ duration: legs.reduce((s, l) => s + parseInt(l.duration), 0) + "s", staticDuration: "1500s", distanceMeters: legs.reduce((s, l) => s + l.distanceMeters, 0), optimizedIntermediateWaypointIndex: n > 1 ? Array.from({ length: n }, (_, i) => n - 1 - i) : [], legs }] }); }
    if (url.startsWith("https://api.simplyrets.com/")) return mockFeed(url, init);
    if (url.startsWith("https://maps.googleapis.com/maps/api/geocode/json")) { const a = (new URL(url).searchParams.get("address") || "").toLowerCase(); return jsonRes(/77 geo test road/.test(a) ? { status: "OK", results: [{ formatted_address: "77 Geo Test Road, Kanata, ON", geometry: { location: { lat: 45.2960, lng: -75.8660 }, location_type: "ROOFTOP" } }] } : { status: "ZERO_RESULTS", results: [] }); } /* accuracy 2026-11-24: one street-level hit, everything else unknown */
    if (/^https:\/\/[a-z]{2}\d+\.api\.mailchimp\.com\/3\.0\//.test(url)) {
      if (method === "POST" && /\/3\.0\/lists\/[^/]+$/.test(url)) { /* batch subscribe (write-back, 2026-11-24): members already on the audience come back as errors */
        const b = JSON.parse(init.body || "{}"); sent.push({ path: "mailchimp-batch", url, body: b });
        const onList = ["priya.shah@example.com", "mark.lalonde@example.com", "left.already@example.com"];
        const mem = b.members || [];
        return jsonRes({ new_members: mem.filter(m => onList.indexOf(m.email_address) < 0).map(m => ({ email_address: m.email_address, status: m.status })), updated_members: [], errors: mem.filter(m => onList.indexOf(m.email_address) >= 0).map(m => ({ email_address: m.email_address, error: m.email_address + " is already a list member", error_code: "ERROR_CONTACT_EXISTS" })), total_created: 0 });
      }
      if (url.includes("/3.0/lists?") || url.endsWith("/3.0/lists")) return jsonRes({ lists: [{ id: "list1", name: "Local Audience", stats: { member_count: 2 } }, { id: "list2", name: "Second Audience", stats: { member_count: 0 } }] });
      if (/\/3\.0\/lists\/[^/]+\/members/.test(url)) return jsonRes({ members: [
        { email_address: "priya.shah@example.com", status: "subscribed", merge_fields: { FNAME: "Priya", LNAME: "Shah" }, last_changed: "2026-11-01T00:00:00+00:00" },
        { email_address: "Mark.Lalonde@Example.com", status: "subscribed", merge_fields: { FNAME: "Mark", LNAME: "Lalonde" }, last_changed: "2026-11-02T00:00:00+00:00" },
        { email_address: " mark.lalonde@example.com ", status: "subscribed", merge_fields: { FNAME: "Mark", LNAME: "Lalonde" }, last_changed: "2026-11-02T00:00:01+00:00" },
        { email_address: "6478045602@kvleads.com", status: "subscribed", merge_fields: { FNAME: "Kv", LNAME: "Placeholder" }, last_changed: "2026-11-03T00:00:00+00:00" }
      ], total_items: 4 });
      return jsonRes({ title: "mock mailchimp: no route" }, 404);
    }
    if (url.startsWith("https://api.twilio.com/2010-04-01/")) {
      const auth = (init && init.headers && init.headers.Authorization) || "";
      if (auth !== "Basic " + Buffer.from("ACLOCAL000:local-twilio-token").toString("base64")) return jsonRes({ message: "Authenticate" }, 401);
      if (url.includes("/AvailablePhoneNumbers/CA/Local.json")) { const a = new URL(url).searchParams.get("AreaCode") || "613"; return jsonRes({ available_phone_numbers: a === "999" ? [] : [{ phone_number: "+1" + a + "5550" + String(Date.now()).slice(-3), friendly_name: "(" + a + ") 555-0100" }] }); }
      if (url.endsWith("/IncomingPhoneNumbers.json") && method === "POST") { const f = new URLSearchParams(init.body); sent.push({ path: "twilio-buy", body: init.body }); return jsonRes({ sid: "PNBOUGHT" + Date.now(), phone_number: f.get("PhoneNumber"), friendly_name: f.get("FriendlyName"), sms_url: f.get("SmsUrl") }, 201); }
      if (url.includes("/IncomingPhoneNumbers.json")) { const n = new URL(url).searchParams.get("PhoneNumber"); return jsonRes({ incoming_phone_numbers: n === "+13434594450" ? [{ sid: "PNLOCAL", phone_number: n, friendly_name: "NRG Agent - Ottawa Ideal Homes" }] : [] }); }
      if (/\/IncomingPhoneNumbers\/PN[^/]+\.json$/.test(url) && method === "POST") { sent.push({ path: "twilio-webhook", body: init.body }); return jsonRes({ sid: "PNLOCAL", sms_url: "set" }); }
      if (url.endsWith("/Messages.json") && method === "POST") { sent.push({ path: "twilio-sms", body: init.body }); return jsonRes({ sid: "SMLOCAL" + Date.now(), status: "queued" }, 201); }
      return jsonRes({ message: "mock twilio: no route" }, 404);
    }
    if (url.startsWith("https://oauth2.googleapis.com/token")) return jsonRes({ access_token: "mock-google-access-" + Date.now(), refresh_token: "mock-google-refresh", expires_in: 3599, scope: "openid email https://www.googleapis.com/auth/calendar.events", token_type: "Bearer" });
    if (url.startsWith("https://www.googleapis.com/oauth2/v3/userinfo")) return jsonRes({ sub: "mock-google-user", email: "jordan.test@gmail.com", name: "Jordan Test" });
    if (url.startsWith("https://www.googleapis.com/calendar/v3/")) return jsonRes({ items: [
      { id: "g1", status: "confirmed", summary: "Home inspection · 18 Elm Street", start: { dateTime: today + "T13:00:00-05:00" }, end: { dateTime: today + "T14:30:00-05:00" }, location: "18 Elm Street", htmlLink: "https://calendar.google.com/event?eid=g1" },
      { id: "g2", status: "confirmed", summary: "Team meeting", start: { date: today }, end: { date: today }, htmlLink: "https://calendar.google.com/event?eid=g2" },
      { id: "g3", status: "cancelled", summary: "Cancelled thing", start: { dateTime: today + "T09:00:00-05:00" }, end: { dateTime: today + "T09:30:00-05:00" } } ] });
    if (url.startsWith("https://login.microsoftonline.com/")) return jsonRes({ access_token: "mock-access-" + Date.now(), refresh_token: "mock-refresh", expires_in: 3600, scope: "Mail.ReadWrite Mail.Send Calendars.ReadWrite" });
    if (url.startsWith("https://graph.microsoft.com/v1.0")) {
      const p = url.slice("https://graph.microsoft.com/v1.0".length);
      if (p.startsWith("/me?")) return jsonRes({ displayName: "Jordan Test", mail: "jordan.test@example.com", userPrincipalName: "jordan.test@example.com", id: "mock-user" });
      if (p.startsWith("/me/mailFolders/inbox/messages")) return jsonRes({ value: INBOX });
      if (/^\/me\/messages\/AAMkPORTAL\?/.test(p)) return jsonRes({ body: { contentType: "html", content: "<html><body><p>You have a new lead.</p><p>Name: Omar Haddad<br>Email: omar.h@example.com<br>Phone: 613-555-0150</p><p>Message: Is 42 Maple Crescent still available? Can I see it this weekend?</p></body></html>" } });
      if (p.startsWith("/me/drive/root/search(")) { const q = decodeURIComponent(/q='([^']*)'/.exec(p)[1]).toLowerCase(); const FILES = [{ id: "F1", name: "OIH Buyer Guide 2027.pdf", size: 820000, webUrl: "https://onedrive.live.com/f1", lastModifiedDateTime: "2026-10-16T12:00:00Z", file: { mimeType: "application/pdf" }, parentReference: { path: "/drive/root:/Documents/Guides" } }, { id: "F2", name: "Listing sheet 42 Maple.pdf", size: 5200000, webUrl: "https://onedrive.live.com/f2", lastModifiedDateTime: "2026-11-01T09:00:00Z", file: { mimeType: "application/pdf" }, parentReference: { path: "/drive/root:/Listings" } }, { id: "D1", name: "Guides", folder: {}, size: 0, webUrl: "https://onedrive.live.com/d1" }]; return jsonRes({ value: FILES.filter(f => f.name.toLowerCase().includes(q.split(" ")[0])) }); }
      if (/^\/me\/drive\/items\/[^/?]+\?/.test(p)) { const id = /items\/([^/?]+)/.exec(p)[1]; return jsonRes(id === "F1" ? { id, name: "OIH Buyer Guide 2027.pdf", size: 820000, file: { mimeType: "application/pdf" } } : { id, name: "Listing sheet 42 Maple.pdf", size: 5200000, file: { mimeType: "application/pdf" } }); }
      if (/\/me\/drive\/items\/[^/]+\/content$/.test(p)) return new Response("%PDF-1.4 mock guide bytes", { status: 200, headers: { "content-type": "application/pdf" } });
      if (/\/me\/drive\/items\/[^/]+\/createLink$/.test(p)) return jsonRes({ link: { webUrl: "https://1drv.ms/mock-view-link" } });
      if (p.startsWith("/me/calendarView")) return jsonRes({ value: EVENTS });
      if (/^\/me\/messages\/[^/]+\/move$/.test(p) && method === "POST") { /* B10 archive mock: a NOMOVE id fails like a mailbox without the folder */
        const id = decodeURIComponent(/messages\/([^/]+)\/move/.exec(p)[1]), dest = JSON.parse(init.body || "{}").destinationId; sent.push({ path: p, body: init.body });
        if (/NOMOVE/.test(id)) return jsonRes({ error: { code: "ErrorItemNotFound", message: "The specified object was not found in the store." } }, 404);
        const nid = "MOVED-" + dest + "-" + id.replace(/^MOVED-[a-z]+-/, ""); return jsonRes({ id: nid, parentFolderId: dest, webLink: "https://outlook.office.com/mail/" + dest + "/id/" + nid });
      }
      if (p.startsWith("/me/sendMail") || /\/me\/messages\/[^/]+\/reply$/.test(p)) { sent.push({ path: p, body: init && init.body }); return new Response(null, { status: 202 }); }
      return jsonRes({ error: { message: "mock graph: no route for " + p } }, 404);
    }
    if (url.startsWith("https://api.anthropic.com/v1/messages")) {
      let body = {}; try { body = JSON.parse(init.body); } catch (e) { body = {}; }
      if (Array.isArray(body.tools) && body.tools.some((t) => t.name === "search_listings")) globalThis.__lastChatBody = body; /* market eval 2026-11-29: the exact chat request (GET /__local/chatbody) */
      const sys = typeof body.system === "string" ? body.system : "";
      let text = "Local mock reply (no AI here).";
      if (/triage new inbox email/.test(sys) && /FAIL403/.test(String(body.messages[0].content)) && !globalThis.__failedOnce) { globalThis.__failedOnce = true; return jsonRes({ type: "error", error: { type: "forbidden", message: "Request not allowed" } }, 403); }
      if (/triage new inbox email/.test(sys)) {
        const m = /Emails: (\[[\s\S]*\])$/.exec(String(body.messages[0].content));
        const emails = m ? JSON.parse(m[1]) : [];
        text = JSON.stringify(emails.map(e => /digest|newsletter/i.test(e.subject) ? { id: e.id, who: "RealtyNews, newsletter", what: "Weekly market digest", urgency: "none", next_step: "", client_matter: false }
          : /home evaluation/i.test(e.subject) ? { id: e.id, who: "Stacy B, seller lead", what: "Wants to talk tomorrow about listing in the spring", urgency: "today", next_step: "Call Stacy about a spring listing", client_matter: true }
          : /pre-approval/i.test(e.subject) ? { id: e.id, who: "Mark Lee, RBC lender", what: "Updated pre-approval for the Hendersons at $820,000; asks if the lawyer needs anything before Thursday", urgency: "today", next_step: "Forward the Hendersons' pre-approval to their lawyer", client_matter: true }
          : { id: e.id, who: "Priya Shah, buyer", what: "Wants to see 18 Elm Street Saturday afternoon; asks if the seller would do a quick close", urgency: "now", next_step: "Book Priya's Saturday showing at 18 Elm Street", client_matter: true }));
      } else if (/full content of a professional document/.test(sys)) {
        const ask = JSON.parse(String(body.messages[0].content));
        globalThis.__lastWriterInput = ask; /* accuracy harness: what the writer was given (GET /__local/writer) */
        if (/FAILDOC/.test(ask.brief || "")) text = "not json at all";
        else if (ask.facts && ask.facts.listings && ask.facts.listings.length) { const L = ask.facts.listings, cell = (v, f) => v == null || v === "" ? "[confirm]" : f ? f(v) : String(v); text = JSON.stringify({ title: ask.title || "Listing comparison", sections: [{ heading: "Side by side", blocks: [{ type: "table", columns: ["Detail"].concat(L.map(l => l.address)), rows: [["MLS® number"].concat(L.map(l => cell(l.mls))), ["List price"].concat(L.map(l => cell(l.price, v => "$" + Number(v).toLocaleString("en-CA")))), ["Bedrooms"].concat(L.map(l => cell(l.beds))), ["Bathrooms"].concat(L.map(l => cell(l.baths))), ["Type"].concat(L.map(l => cell(l.type))), ["District"].concat(L.map(l => cell(l.area)))] }] }].concat((ask.facts.unresolved || []).length ? [{ heading: "Not found", blocks: [{ type: "p", text: "Not found in the MLS feed: " + ask.facts.unresolved.join(", ") }] }] : []) }); } /* a writer that follows the FACTS rule */
        else if (ask.format === "pptx") text = JSON.stringify({ title: ask.title || "Listing presentation", subtitle: "Why list with " + (ask.agent.name || "us"), sections: [{ heading: "What we do", blocks: [{ type: "bullets", items: ["Price it right from day one", "Photos, floor plan, video", "Launch to 2,000 buyers in 48 hours"] }] }, { heading: "The numbers", blocks: [{ type: "kpis", items: [{ label: "Average days on market", value: "9" }, { label: "Sold-to-list", value: "101%" }, { label: "Homes sold", value: "140+" }] }] }, { heading: "Timeline", blocks: [{ type: "table", columns: ["Week", "What happens"], rows: [["1", "Prep and photos"], ["2", "Launch and showings"], ["3", "Offers"]] }] }] });
        else text = JSON.stringify({ title: ask.title || "Buyer guide", subtitle: "A short guide for " + ((ask.client && ask.client.name) || "buyers"), sections: [{ heading: "Before you look", blocks: [{ type: "p", text: "Get pre-approved first. It tells you what you can spend and makes your offer stronger. Your lender can explain the stress test; your lawyer handles the paperwork at closing." }, { type: "bullets", items: ["Pre-approval letter", "Down payment plan", "Closing costs of 1.5% to 4%"] }] }, { heading: "Costs at a glance", blocks: [{ type: "kpis", items: [{ label: "Minimum down payment", value: "5%" }, { label: "Land transfer tax", value: "[confirm]" }] }, { type: "table", columns: ["Item", "Typical cost"], rows: [["Home inspection", "$500"], ["Lawyer", "$1,500"], ["Moving", "$1,200"]] }, { type: "quote", text: "The best time to ask a question is before you sign." }, { type: "bar", title: "Typical closing costs", rows: [{ label: "Lawyer", value: 1500 }, { label: "Inspection", value: 500 }, { label: "Moving", value: 1200 }], money: true }, { type: "note", text: "Figures are illustrative; your lawyer and lender confirm yours." }] }] });
      } else if (/comparative market analysis \(CMA\)/.test(sys)) {
        text = JSON.stringify({ summary: "Recent sales in this pocket cluster tightly, which makes pricing straightforward.", comparables: "The three closest sales match on bedrooms; two sold within two weeks.", pricing: "A list price inside the range should draw strong interest in the first week.", next_steps: ["Walk the home together", "Agree the launch date", "Book photos"] });
      } else if (/senior brand designer/.test(sys)) {
        const brief = JSON.parse(/Brief: (\{[\s\S]*\})/.exec(String(body.messages[0].content))[1]);
        if (/FAILKIT/.test(brief.about || "")) text = "{ not json";
        else text = JSON.stringify({ name: brief.business_name, tagline: "Homes, handled with care.", rationale: "A calm roofline monogram in deep green stands for steady guidance. The serif wordmark adds warmth without fuss.", palette: { primary: { hex: "#1f4d3a", name: "Deep Spruce", use: "Logo, buttons, links" }, accent: { hex: "#c8a35a", name: "Warm Brass", use: "Small highlights only" }, ink: { hex: "#1b1b1f", name: "Soft Ink", use: "Headlines and body text" }, muted: { hex: "#6b6f76", name: "Stone Grey", use: "Captions, secondary text" }, surface: { hex: "#fbfaf7", name: "Linen White", use: "Backgrounds" } }, fonts: { heading: "Fraunces", body: "Inter", heading_weight: 600 }, wordmark: { text: brief.business_name, case: "upper", letter_spacing: 0.08, weight: 600 }, mark_svg: "<svg viewBox=\"0 0 256 256\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M128 32 L232 120 L208 120 L208 224 L48 224 L48 120 L24 120 Z\" fill=\"#1f4d3a\"/><rect x=\"104\" y=\"150\" width=\"48\" height=\"74\" fill=\"#c8a35a\"/></svg>", voice: ["Calm and precise.", "Plain words over jargon.", "No exclamation marks."], social: { bio: "Ottawa homes, handled with care. Buying, selling and everything in between.", post_style: "One photo, one honest sentence, one useful fact." }, do: ["Keep the mark on plenty of white space.", "Use Deep Spruce for every button.", "Write short sentences."], dont: ["Don't stretch the mark.", "Don't add drop shadows.", "Don't shout."] });
      } else if (/morning brief/.test(sys)) text = "MOCKBRIEF";
      else if (/announces a new lead/.test(sys)) text = JSON.stringify({ name: "Omar Haddad", email: "omar.h@example.com", phone: "613-555-0150", message: "Is 42 Maple Crescent still available? Can I see it this weekend?", property: "42 Maple Crescent", category: "buyer", is_lead: true });
      else if (/FIRST reply/.test(sys)) { const lead = JSON.parse(String(body.messages[0].content)); const first = String(lead.lead_name || "there").split(" ")[0]; text = JSON.stringify(/TEXT MESSAGE/.test(sys) ? { subject: "", body: "Hi " + first + ", thanks for reaching out about " + (lead.category || "your home") + ". When is a good time for a quick call? Jordan" } : { subject: "Thanks for reaching out", body: "Hi " + first + ",\n\nThanks for your note" + (lead.message ? " about " + String(lead.message).slice(0, 40) : "") + ". I'd be glad to help. Would a quick call tomorrow morning or afternoon suit you better?\n\nJordan" }); }
      const last = body.messages[body.messages.length - 1];
      const tap = typeof last.content === "string" && /tapped Reply on the inbox email with id (\S+) from ([^<]*)<([^>]+)>, subject "([^"]*)"/.exec(last.content);
      if (tap) return jsonRes({ id: "msg_local", type: "message", role: "assistant", model: body.model, content: [{ type: "tool_use", id: "tu_local", name: "draft_message", input: { channel: "email", to: tap[3], subject: "Re: " + tap[4], body: "Hi " + tap[2].trim().split(" ")[0] + ",\n\nThanks for your note. Saturday afternoon works; I'll confirm a time shortly.\n\nJordan", reply_to_mail_id: tap[1] } }], stop_reason: "tool_use", usage: { input_tokens: 10, output_tokens: 10 } });
      const userLine = typeof last.content === "string" ? (last.content.split("\n").filter((l) => l.trim() && !/^\(App note/.test(l)).pop() || "") : ""; /* the agent's own words, without app notes (routed turns append one) */
      /* deals (Phase 1, 2026-11-20): "new deal: {json save_deal input}", "prefill aps|bra|listing for <address>" or "(deal N)", "deals" / "deals for <client>" */
      const dl = /^new deal: (.+)$/i.exec(userLine);
      if (dl && !Array.isArray(last.content)) { let inp = {}; try { inp = JSON.parse(dl[1]); } catch (e) { inp = { property_address: dl[1] }; } return jsonRes({ id: "msg_local", type: "message", role: "assistant", model: body.model, content: [{ type: "tool_use", id: "tu_deal", name: "save_deal", input: inp }], stop_reason: "tool_use", usage: { input_tokens: 10, output_tokens: 10 } }); }
      const pf = /^prefill (aps|bra|listing|other) for (.+?)(?: \(deal (\d+)\))?$/i.exec(userLine);
      if (pf && !Array.isArray(last.content)) return jsonRes({ id: "msg_local", type: "message", role: "assistant", model: body.model, content: [{ type: "tool_use", id: "tu_pf", name: "prefill_form", input: Object.assign({ form_type: pf[1].toLowerCase() }, pf[3] ? { deal_id: +pf[3] } : { property_address: pf[2] }) }], stop_reason: "tool_use", usage: { input_tokens: 10, output_tokens: 10 } });
      const fd = /^deals(?: for (.+))?$/i.exec(userLine);
      if (fd && !Array.isArray(last.content)) return jsonRes({ id: "msg_local", type: "message", role: "assistant", model: body.model, content: [{ type: "tool_use", id: "tu_fd", name: "find_deals", input: fd[1] ? { client_name: fd[1] } : {} }], stop_reason: "tool_use", usage: { input_tokens: 10, output_tokens: 10 } });
      if (Array.isArray(last.content) && /tu_(deal|pf|fd)"/.test(JSON.stringify(last.content))) { const res = JSON.parse(last.content[0].content); return jsonRes({ id: "msg_local", type: "message", role: "assistant", model: body.model, content: [{ type: "text", text: res.error ? "Couldn't: " + res.error : res.form_id ? "The deal sheet is ready; " + res.missing.length + " items still missing." : "Done; the deal is on the card." }], stop_reason: "end_turn", usage: { input_tokens: 10, output_tokens: 10 } }); }
      const dc = /^(document|slides|letter): (.+?)(?: for ([^:]+))?(?:: (.+))?$/i.exec(userLine);
      if (dc && !Array.isArray(last.content)) return jsonRes({ id: "msg_local", type: "message", role: "assistant", model: body.model, content: [{ type: "tool_use", id: "tu_dc", name: "create_document", input: { title: dc[2], kind: dc[1] === "slides" ? "presentation" : dc[1] === "letter" ? "letter" : "report", format: dc[1] === "slides" ? "pptx" : "pdf", brief: dc[4] || dc[2], client_name: dc[3] || "" } }], stop_reason: "tool_use", usage: { input_tokens: 10, output_tokens: 10 } });
      const cm = /^cma for (.+?) in ([a-z ]+?)(?:, (\d) beds)?$/i.exec(userLine);
      if (cm && !Array.isArray(last.content)) return jsonRes({ id: "msg_local", type: "message", role: "assistant", model: body.model, content: [{ type: "tool_use", id: "tu_cma", name: "cma_report", input: Object.assign({ address: cm[1], area: cm[2] }, cm[3] ? { beds: +cm[3] } : {}) }], stop_reason: "tool_use", usage: { input_tokens: 10, output_tokens: 10 } });
      const lk = /^email the link to document (\d+) to (\S+)$/i.exec(userLine); /* accuracy B6: a model that pastes the app link instead of attaching */
      if (lk && !Array.isArray(last.content)) return jsonRes({ id: "msg_local", type: "message", role: "assistant", model: body.model, content: [{ type: "tool_use", id: "tu_lk", name: "draft_message", input: { channel: "email", to: lk[2], subject: "Your CMA", body: "Hi,\n\nHere is your CMA: https://app.nrgtech.ca/api/documents/" + lk[1] + "/file?dl=1\n\nJordan" } }], stop_reason: "tool_use", usage: { input_tokens: 10, output_tokens: 10 } });
      const ab = /^draft an email to (\S+) about (.+)$/i.exec(userLine); /* accuracy B6: no attach ids, the draft names the document's address */
      if (ab && !Array.isArray(last.content)) return jsonRes({ id: "msg_local", type: "message", role: "assistant", model: body.model, content: [{ type: "tool_use", id: "tu_ab", name: "draft_message", input: { channel: "email", to: ab[1], subject: "About " + ab[2], body: "Hi,\n\nHere is the CMA for " + ab[2] + ".\n\nJordan" } }], stop_reason: "tool_use", usage: { input_tokens: 10, output_tokens: 10 } });
      const mkt = /^market (?:stats )?today(?: in ([a-z ]+))?$/i.exec(userLine); /* market summary (2026-11-29) */
      if (mkt && !Array.isArray(last.content)) return jsonRes({ id: "msg_local", type: "message", role: "assistant", model: body.model, content: [{ type: "tool_use", id: "tu_mkt", name: "market_summary", input: mkt[1] ? { area: mkt[1] } : {} }], stop_reason: "tool_use", usage: { input_tokens: 10, output_tokens: 10 } });
      const arc = /^(archive|restore|delete) client (.+?)( permanently)?$/i.exec(userLine); /* client archive (2026-11-29) */
      if (arc && !Array.isArray(last.content)) return jsonRes({ id: "msg_local", type: "message", role: "assistant", model: body.model, content: [{ type: "tool_use", id: "tu_arc", name: "archive_client", input: { name: arc[2], action: arc[1].toLowerCase() } }], stop_reason: "tool_use", usage: { input_tokens: 10, output_tokens: 10 } });
      if (Array.isArray(last.content) && /tu_(mkt|arc)"/.test(JSON.stringify(last.content))) { const res = JSON.parse(last.content[0].content); return jsonRes({ id: "msg_local", type: "message", role: "assistant", model: body.model, content: [{ type: "text", text: res.error ? "Couldn't: " + res.error : res.window ? "Here's " + res.area + " for the " + res.window.label + "." : "Done." }], stop_reason: "end_turn", usage: { input_tokens: 10, output_tokens: 10 } }); }
      const cnt = /^(sold|pending|new) today(?: in ([a-z ]+))?$/i.exec(userLine); /* accuracy B2 */
      if (cnt && !Array.isArray(last.content)) return jsonRes({ id: "msg_local", type: "message", role: "assistant", model: body.model, content: [{ type: "tool_use", id: "tu_cnt", name: "search_listings", input: Object.assign({ status: cnt[1].toLowerCase() === "new" ? "active" : cnt[1].toLowerCase(), days: 1 }, cnt[2] ? { area: cnt[2] } : {}) }], stop_reason: "tool_use", usage: { input_tokens: 10, output_tokens: 10 } });
      const em = /^email the document "(.+)" \(id (\d+)\) to (.+)$/i.exec(userLine);
      if (em && !Array.isArray(last.content)) return jsonRes({ id: "msg_local", type: "message", role: "assistant", model: body.model, content: [{ type: "tool_use", id: "tu_em", name: "draft_message", input: { channel: "email", to: "client@example.com", subject: em[1], body: "Hi " + em[3] + ",\n\nAttached is the " + em[1] + " we talked about.\n\nJordan", attach_document_ids: [+em[2]] } }], stop_reason: "tool_use", usage: { input_tokens: 10, output_tokens: 10 } });
      if (Array.isArray(last.content) && /document_id|"documents"/.test(JSON.stringify(last.content))) return jsonRes({ id: "msg_local", type: "message", role: "assistant", model: body.model, content: [{ type: "text", text: "Done; it's on the card." }], stop_reason: "end_turn", usage: { input_tokens: 10, output_tokens: 10 } });
      const ff2 = /^send ([a-z]+) the (.+?)[.?!]?\s*$/i.exec(userLine);
      if (ff2 && !Array.isArray(last.content) && !/file|document|pdf/i.test(userLine)) return jsonRes({ id: "msg_local", type: "message", role: "assistant", model: body.model, content: [{ type: "tool_use", id: "tu_lib", name: "find_files", input: { query: ff2[2] } }], stop_reason: "tool_use", usage: { input_tokens: 10, output_tokens: 10 } });
      if (process.env.AG_MOCK_DEBUG) console.log("[mock round]", JSON.stringify(body.messages.slice(-3)).slice(0, 1500));
      const msgText = (m) => !m ? "" : typeof m.content === "string" ? m.content : Array.isArray(m.content) ? m.content.map((b) => b && b.text || "").join("\n") : ""; /* the tool loop re-wraps earlier user turns as content blocks (cache breakpoints) */
      const prevLine = msgText(body.messages[body.messages.length - 3]).split("\n").filter((l) => l.trim() && !/^\(App note/.test(l)).pop() || "";
      if (Array.isArray(last.content) && /tu_lib"/.test(JSON.stringify(last.content)) && /^send ([a-z]+) the /i.test(prevLine)) { const res = JSON.parse(last.content[0].content); const who = /^send ([a-z]+) the /i.exec(prevLine)[1]; if (!res.files || !res.files.length) return jsonRes({ id: "msg_local", type: "message", role: "assistant", model: body.model, content: [{ type: "text", text: "Nothing in the library matched; add it under More, Library." }], stop_reason: "end_turn", usage: { input_tokens: 10, output_tokens: 10 } }); return jsonRes({ id: "msg_local", type: "message", role: "assistant", model: body.model, content: [{ type: "tool_use", id: "tu_lib2", name: "draft_message", input: { channel: "email", to: who.toLowerCase() + "@example.com", subject: res.files[0].title, body: "Hi " + who + ",\n\nHere is the " + res.files[0].title + ".\n\nJordan", attach_file_ids: [res.files[0].id] } }], stop_reason: "tool_use", usage: { input_tokens: 10, output_tokens: 10 } }); }
      const bk = /^brand kit for (.+?)(?:: (.+))?$/i.exec(userLine);
      if (bk && !Array.isArray(last.content)) return jsonRes({ id: "msg_local", type: "message", role: "assistant", model: body.model, content: [{ type: "tool_use", id: "tu_bk", name: "create_brand_kit", input: { business_name: bk[1], about: bk[2] || "" } }], stop_reason: "tool_use", usage: { input_tokens: 10, output_tokens: 10 } });
      if (Array.isArray(last.content) && /create_brand_kit|Brand page/.test(JSON.stringify(last.content))) return jsonRes({ id: "msg_local", type: "message", role: "assistant", model: body.model, content: [{ type: "text", text: "Your brand kit is ready on the Brand page." }], stop_reason: "end_turn", usage: { input_tokens: 10, output_tokens: 10 } });
      const rt = /^route:\s*(.+)$/i.exec(userLine);
      if (rt && !Array.isArray(last.content)) return jsonRes({ id: "msg_local", type: "message", role: "assistant", model: body.model, content: [{ type: "tool_use", id: "tu_rt", name: "plan_route", input: { stops: rt[1].split(";").map(s => s.trim()) } }], stop_reason: "tool_use", usage: { input_tokens: 10, output_tokens: 10 } });
      const ff = /find (?:the |my )?(.+?) (?:file|document|pdf|guide)[.?!]?\s*$/i.exec(userLine);
      if (ff && !Array.isArray(last.content)) return jsonRes({ id: "msg_local", type: "message", role: "assistant", model: body.model, content: [{ type: "tool_use", id: "tu_ff", name: "find_files", input: { query: ff[1] } }], stop_reason: "tool_use", usage: { input_tokens: 10, output_tokens: 10 } });
      const sendf = /^(?:email|send) ([a-z]+)(?: ([a-z]+))? the (.+?) (?:file|guide|pdf)(?: to ([^\s]+@[^\s]+))?[.?!]?\s*$/i.exec(userLine);
      if (sendf && !Array.isArray(last.content)) return jsonRes({ id: "msg_local", type: "message", role: "assistant", model: body.model, content: [{ type: "tool_use", id: "tu_ff2", name: "find_files", input: { query: sendf[3] } }], stop_reason: "tool_use", usage: { input_tokens: 10, output_tokens: 10 } });
      if (Array.isArray(last.content) && /find_files|"files"/.test(JSON.stringify(last.content)) && /^(?:email|send) /i.test(String((body.messages[body.messages.length - 3] || {}).content || "").split("\n").pop())) { const prev = String(body.messages[body.messages.length - 3].content).split("\n").pop(); const m2 = /^(?:email|send) ([a-z]+)(?: [a-z]+)? the .+? (?:file|guide|pdf)(?: to ([^\s]+@[^\s]+))?/i.exec(prev); const ids = (JSON.parse(last.content[0].content).files || []).map(f => f.id); return jsonRes({ id: "msg_local", type: "message", role: "assistant", model: body.model, content: [{ type: "tool_use", id: "tu_df", name: "draft_message", input: { channel: "email", to: (m2 && m2[2]) || "priya.shah@example.com", subject: "The guide you asked for", body: "Hi " + ((m2 && m2[1]) || "there") + ",\n\nHere is the guide we talked about. Shout if anything is unclear.\n\nJordan", attach_file_ids: ids.slice(0, 1) } }], stop_reason: "tool_use", usage: { input_tokens: 10, output_tokens: 10 } }); }
      const srch = /listings? (?:in|around) ([a-z ]+?)(?: under \$?(\d+)k)?[.?!]?\s*$/i.exec(userLine);
      if (srch) return jsonRes({ id: "msg_local", type: "message", role: "assistant", model: body.model, content: [{ type: "tool_use", id: "tu_srch", name: "search_listings", input: Object.assign({ area: srch[1].trim(), type: /condo/i.test(userLine) ? "condo" : /^townhouse/i.test(userLine) ? "townhouse" : /^detached/i.test(userLine) ? "detached" : /^land/i.test(userLine) ? "land" : "any" }, srch[2] ? { max_price: +srch[2] * 1000 } : {}) }], stop_reason: "tool_use", usage: { input_tokens: 10, output_tokens: 10 } });
      if (Array.isArray(last.content)) text = /search_listings|listings/.test(JSON.stringify(last.content)) ? "Here's what's on the market there right now." : "The draft is ready; tap Send when you're happy with it.";
      if (text === "MOCKBRIEF") text = "Showing at 42 Maple Crescent at 10:30, then the Hendersons' lawyer at 15:00.\nPriya Shah wants 18 Elm on Saturday; the lender sent the Hendersons' pre-approval.\nFirst: reply to Priya about Saturday.";
      return jsonRes({ id: "msg_local", type: "message", role: "assistant", model: body.model, content: [{ type: "text", text }], stop_reason: "end_turn", usage: { input_tokens: 10, output_tokens: 10 } });
    }
    return realFetch(input, init);
  };
}
// Throwaway VAPID pair for local runs (new every start; real keys live only on the Worker)
const b64u = (b) => Buffer.from(b).toString("base64url");
const vapidPair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const LOCAL_VAPID = { pub: b64u(await crypto.subtle.exportKey("raw", vapidPair.publicKey)), priv: (await crypto.subtle.exportKey("jwk", vapidPair.privateKey)).d };
// R2 stand-in for the FILES bucket: objects on disk under the OS temp dir (brand files, marketing assets).
const FILES_DIR = path.join(os.tmpdir(), "nrg-agent-local-files"); fs.mkdirSync(FILES_DIR, { recursive: true });
const fkey = (k) => path.join(FILES_DIR, encodeURIComponent(k));
const LOCAL_FILES = {
  put: async (key, body, opts) => { const b = body instanceof ArrayBuffer ? Buffer.from(body) : ArrayBuffer.isView(body) ? Buffer.from(body.buffer, body.byteOffset, body.byteLength) : Buffer.from(String(body)); fs.writeFileSync(fkey(key), b); fs.writeFileSync(fkey(key) + ".meta", JSON.stringify((opts && opts.httpMetadata) || {})); },
  head: async (key) => { if (!fs.existsSync(fkey(key))) return null; const st = fs.statSync(fkey(key)); return { key, size: st.size, httpEtag: "\"" + st.size + "\"" }; }, /* 2026-12-10: the demo video route uses head + ranged get */
  get: async (key, o) => { if (!fs.existsSync(fkey(key))) return null; let b = fs.readFileSync(fkey(key)); if (o && o.range) b = b.subarray(o.range.offset, o.range.offset + o.range.length); let meta = {}; try { meta = JSON.parse(fs.readFileSync(fkey(key) + ".meta", "utf8")); } catch (e) { meta = {}; } return { body: new Uint8Array(b), httpMetadata: meta, httpEtag: "\"" + b.length + "\"", arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; },
  delete: async (key) => { try { fs.unlinkSync(fkey(key)); fs.unlinkSync(fkey(key) + ".meta"); } catch (e) { /* gone */ } },
  list: async (o) => ({ objects: fs.readdirSync(FILES_DIR).filter((f) => !f.endsWith(".meta")).map((f) => ({ key: decodeURIComponent(f) })).filter((x) => !o || !o.prefix || x.key.startsWith(o.prefix)), truncated: false })
};
const env = { DB: process.env.NO_LOCAL_DB ? undefined : LOCAL_DB, FILES: LOCAL_FILES, VAPID_PUBLIC_KEY: LOCAL_VAPID.pub, VAPID_PRIVATE_KEY: LOCAL_VAPID.priv, MS_CLIENT_ID: "local-client-id", MS_CLIENT_SECRET: "local-client-secret", GOOGLE_OAUTH_CLIENT_ID: "local-google-id", GOOGLE_OAUTH_CLIENT_SECRET: "local-google-secret", TWILIO_ACCOUNT_SID: "ACLOCAL000", TWILIO_AUTH_TOKEN: "local-twilio-token", GOOGLE_MAPS_API_KEY: "local-maps-key", STRIPE_SECRET_KEY: LOCAL_STRIPE, CALENDLY_EVENT_URL: "https://calendly.com/ottawaidealhomes/nrgtech-demo-call", ANTHROPIC_API_KEY: "local-render-only", AG_TOKEN_KEY: "local-dev-only-not-a-real-key" };
http.createServer(async (req, res) => {
  try {
    if (req.url === "/__local/chatbody") { res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify(globalThis.__lastChatBody || null)); return; } /* market eval: last chat request as the Worker built it */
    if (req.url === "/__local/writer") { res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify(globalThis.__lastWriterInput || null)); return; } /* accuracy harness: last document-writer input */
    if (req.url === "/__local/sent") { res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify(globalThis.__localSent || [])); return; } /* test harness: what the mocked Graph/Twilio received */
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = chunks.length ? Buffer.concat(chunks) : undefined;
    const r = await (await app()).fetch(new Request("https://" + HOST + req.url, { method: req.method, headers: Object.assign({}, req.headers, req.headers.origin && /^http:\/\/(localhost|127\.0\.0\.1|[a-z0-9-]+\.localhost)(:|$)/.test(req.headers.origin) /* *.localhost: a separate cookie jar per tester (2026-11-24) */ ? { origin: "https://" + HOST } : {}), body: req.method === "GET" || req.method === "HEAD" ? undefined : body }), env, { waitUntil() {} });
    const h = {};
    r.headers.forEach((v, k) => { h[k] = k === "location" ? v.replace("https://" + HOST, "") : (k === "set-cookie" ? v.replace("; Secure", "") : v); });
    res.writeHead(r.status, h);
    res.end(Buffer.from(await r.arrayBuffer()));
  } catch (e) {
    res.writeHead(500, { "content-type": "text/plain" });
    res.end(String(e && e.stack || e));
  }
}).listen(PORT, "127.0.0.1", () => console.log("nrgtech local preview for " + HOST + " on http://127.0.0.1:" + PORT + "/"));
