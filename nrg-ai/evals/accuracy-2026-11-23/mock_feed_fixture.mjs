// Synthetic feed rows for the 2026-11-23 accuracy evals (ai-model). RAW SimplyRETS shape (what /properties returns).
// Every MLS number (X88…), price and coordinate is invented; only the subject's street name matches the eval ask
// "CMA for 251 Tofino Private". Tech: import buildFixture(day) into scripts/a2_local_server.mjs mockFeed (see README.md here).
// Geometry: subject at 45.2950,-75.8650 (Bridlewood stand-in); 1 km = 0.00898 deg lat, 0.01277 deg lng at this latitude.
const LAT = 45.2950, LNG = -75.8650, KLAT = 0.00898, KLNG = 0.01277;
const at = function(kmNorth, kmEast) { return { lat: Math.round((LAT + kmNorth * KLAT) * 1e6) / 1e6, lng: Math.round((LNG + kmEast * KLNG) * 1e6) / 1e6 }; };
// day(n) -> ISO timestamp n days before "today"; the self-test pins today, the local server uses the real clock
export function buildFixture(todayIso) {
  const base = new Date((todayIso || new Date().toISOString().slice(0, 10)) + "T15:00:00Z").getTime();
  const day = function(n) { return new Date(base - n * 86400e3).toISOString().replace(/\.\d{3}Z$/, "Z"); };
  let seq = 0;
  const row = function(o) {
    seq++;
    const st = o.status || "Closed", sold = st === "Closed";
    return { mlsId: 880000 + seq, listingId: o.mls, listPrice: o.list, modified: day(o.modifiedAgo != null ? o.modifiedAgo : (o.soldAgo || 0)), listDate: null,
      photos: ["https://picsum.photos/seed/" + o.mls + "/200/150"],
      address: { full: o.no + " " + o.street, streetNumberText: String(o.no), streetName: o.street, city: o.city || "Kanata", unit: null },
      property: { type: o.cls, subType: o.subType, subTypeText: o.text, bedrooms: o.beds, bathsFull: o.bf, bathsHalf: o.bh || 0, area: null },
      mls: { status: st, statusText: o.statusText || (sold ? "Sold" : st === "Pending" ? "Sold Conditional" : "New"), area: o.district, daysOnMarket: sold ? (o.dom || 12) : null, originalEntryTimestamp: day(o.listedAgo) },
      geo: Object.assign({ county: "Ottawa", marketArea: o.district }, o.geo),
      sales: sold ? { closePrice: o.sold, closeDate: day(o.soldAgo).slice(0, 10), contractDate: null } : null,
      leaseType: o.lease ? "Lease" : null };
  };
  const BW = "9004 - Kanata - Bridlewood", KL = "9007 - Kanata - Kanata Lakes", OR = "1118 - Avalon East", CTH = { cls: "CND", subType: "Townhouse", text: "Condo Townhouse" }, RTH = { cls: "RES", subType: "Townhouse", text: "Att/Row/Townhouse" };
  const T = function(extra, kind) { return Object.assign({}, kind || CTH, extra); };
  const SUBJECT_ROWS = [
    row(T({ mls: "X8800001", no: 251, street: "Tofino Private", list: 2650, beds: 3, bf: 2, bh: 1, district: BW, geo: at(0, 0), soldAgo: 400, sold: 2650, listedAgo: 430, lease: true, cls: "RNT", text: "Condo Townhouse", statusText: "Leased" })),
    row(T({ mls: "X8800002", no: 251, street: "Tofino Private", list: 619900, beds: 3, bf: 2, bh: 1, district: BW, geo: at(0, 0), status: "Active", listedAgo: 3, modifiedAgo: 1 }))
  ];
  const SOLD_ROWS = [
    // same street (Narges: "missed a house that already sold on the same street")
    row(T({ mls: "X8800101", no: 239, street: "Tofino Private", list: 609900, sold: 612000, beds: 3, bf: 2, bh: 1, district: BW, geo: at(0.05, -0.04), soldAgo: 40, listedAgo: 52, modifiedAgo: 38 })),
    row(T({ mls: "X8800102", no: 263, street: "Tofino Private", list: 599000, sold: 590000, beds: 3, bf: 2, bh: 1, district: BW, geo: at(-0.05, 0.05), soldAgo: 150, listedAgo: 170, modifiedAgo: 140 })),
    row(T({ mls: "X8800103", no: 255, street: "Tofino Pvt", list: 575000, sold: 571000, beds: 3, bf: 2, bh: 1, district: BW, geo: at(0.01, 0.01), soldAgo: 250, listedAgo: 270, modifiedAgo: 240 })),
    // within 1 km
    row(T({ mls: "X8800104", no: 88, street: "Halyard Way", list: 629900, sold: 625000, beds: 3, bf: 2, bh: 1, district: BW, geo: at(0.6, 0.3), soldAgo: 20, listedAgo: 35 }, RTH)),
    row(T({ mls: "X8800105", no: 14, street: "Larkspur Private", list: 559900, sold: 556000, beds: 2, bf: 1, bh: 1, district: BW, geo: at(-0.4, -0.6), soldAgo: 75, listedAgo: 90 })),
    // 1 to 2 km
    row(T({ mls: "X8800106", no: 301, street: "Seyton Drive", list: 649000, sold: 655000, beds: 3, bf: 2, bh: 1, district: BW, geo: at(1.2, 0.5), soldAgo: 12, listedAgo: 20 }, RTH)),
    row(T({ mls: "X8800107", no: 9, street: "Mancini Way", list: 615000, sold: 608000, beds: 3, bf: 2, bh: 1, district: BW, geo: at(-1.1, 0.8), soldAgo: 95, listedAgo: 110 }, RTH)),
    row(T({ mls: "X8800108", no: 52, street: "Wintergreen Crescent", list: 579900, sold: 575500, beds: 4, bf: 2, bh: 1, district: BW, geo: at(0.4, -1.5), soldAgo: 160, listedAgo: 175 })),
    row(T({ mls: "X8800109", no: 77, street: "Bayrose Drive", list: 699000, sold: 701000, beds: 5, bf: 3, bh: 1, district: BW, geo: at(1.5, 0.2), soldAgo: 30, listedAgo: 44 }, RTH)),
    row(T({ mls: "X8800120", no: 10, street: "Twin Pine Court", list: 600000, sold: 600000, beds: 3, bf: 2, bh: 1, district: BW, geo: at(1.5, 0), soldAgo: 60, listedAgo: 70 }, RTH)),
    row(T({ mls: "X8800121", no: 12, street: "Twin Pine Court", list: 600000, sold: 600000, beds: 3, bf: 2, bh: 1, district: BW, geo: at(1.5, 0), soldAgo: 60, listedAgo: 70 }, RTH)),
    // 2 to 4 km (same district) and Kanata Lakes (other Kanata district, 6 km)
    row(T({ mls: "X8800110", no: 5, street: "Castlefrank Road", list: 589000, sold: 586000, beds: 3, bf: 2, bh: 1, district: BW, geo: at(2.8, 1.0), soldAgo: 25, listedAgo: 40 }, RTH)),
    row(T({ mls: "X8800111", no: 61, street: "Cope Drive", list: 640000, sold: 646000, beds: 3, bf: 2, bh: 1, district: BW, geo: at(-3.0, -1.2), soldAgo: 45, listedAgo: 60 }, RTH)),
    row(T({ mls: "X8800113", no: 140, street: "Goldridge Drive", list: 720000, sold: 731000, beds: 3, bf: 2, bh: 1, district: KL, geo: at(6.0, 0.5), soldAgo: 10, listedAgo: 18 }, RTH)),
    // Orleans decoys: 25 km east, modified most recently (the old -modified page order put these first)
    row(T({ mls: "X8800115", no: 400, street: "Trim Road", list: 819000, sold: 845000, beds: 3, bf: 2, bh: 1, district: OR, city: "Orleans", geo: at(4, 25), soldAgo: 2, listedAgo: 9, modifiedAgo: 0 }, RTH)),
    row(T({ mls: "X8800116", no: 18, street: "Tenth Line Road", list: 789000, sold: 799000, beds: 3, bf: 2, bh: 1, district: OR, city: "Orleans", geo: at(5, 26), soldAgo: 3, listedAgo: 11, modifiedAgo: 0 }, RTH)),
    row(T({ mls: "X8800117", no: 22, street: "Portobello Blvd", list: 760000, sold: 770000, beds: 3, bf: 2, bh: 1, district: OR, city: "Orleans", geo: at(3, 24), soldAgo: 4, listedAgo: 12, modifiedAgo: 0 }, RTH)),
    // wrong group / lease inside 1 km: never comparables
    row({ mls: "X8800119", no: 3, street: "Steeple Chase Drive", list: 899000, sold: 905000, beds: 4, bf: 3, bh: 0, district: BW, geo: at(0.3, 0.3), soldAgo: 15, listedAgo: 25, cls: "RES", subType: "SingleFamilyResidence", text: "Detached" }),
    row(T({ mls: "X8800122", no: 247, street: "Tofino Private", list: 2700, sold: 2700, beds: 3, bf: 2, bh: 1, district: BW, geo: at(0.02, 0.02), soldAgo: 5, listedAgo: 30, lease: true, cls: "RNT", text: "Condo Townhouse", statusText: "Leased" }))
  ];
  // B2: market today. Sold yesterday/today on OLD listings (the listing-date filter dropped all of these), pending = sold conditional.
  const MARKET_ROWS = [
    row(T({ mls: "X8800201", no: 31, street: "Elm Grove", list: 739000, sold: 745000, beds: 3, bf: 2, bh: 1, district: BW, geo: at(0.9, 0.9), soldAgo: 0, listedAgo: 34 }, RTH)),
    row(T({ mls: "X8800202", no: 7, street: "Birch Lane", list: 559000, sold: 550000, beds: 2, bf: 2, bh: 0, district: KL, geo: at(5, 1), soldAgo: 1, listedAgo: 61 })),
    row({ mls: "X8800203", no: 120, street: "Main Street", list: 1150000, sold: 1110000, beds: 4, bf: 3, bh: 1, district: "4103 - Ottawa Centre", city: "Ottawa", geo: at(13, 9), soldAgo: 0, listedAgo: 19, cls: "RES", subType: "SingleFamilyResidence", text: "Detached" }),
    row(T({ mls: "X8800204", no: 9, street: "Cedar Court", list: 615000, beds: 3, bf: 2, bh: 1, district: BW, geo: at(-0.8, 0.4), status: "Pending", listedAgo: 15, modifiedAgo: 0 }, RTH)),
    row(T({ mls: "X8800205", no: 44, street: "Oak Path", list: 489000, beds: 2, bf: 1, bh: 1, district: KL, geo: at(5.2, 0.8), status: "ActiveUnderContract", statusText: "Sold Conditional", listedAgo: 8, modifiedAgo: 1 })),
    row({ mls: "X8800206", no: 2, street: "New Street", list: 799000, beds: 4, bf: 2, bh: 1, district: BW, geo: at(0.5, -0.5), status: "Active", listedAgo: 0, cls: "RES", subType: "SingleFamilyResidence", text: "Detached" }),
    row(T({ mls: "X8800207", no: 4, street: "New Street", list: 549000, beds: 2, bf: 1, bh: 1, district: BW, geo: at(0.5, -0.4), status: "Active", listedAgo: 0 })),
    // 2026-12-01 (QA): a new listing that went conditional with an escape clause the same day, carrying sale fields that must never be shown,
    // and a leased conditional (a lease: out of the houses-and-condos table)
    Object.assign(row(T({ mls: "X8800208", no: 6, street: "New Street", list: 579000, beds: 3, bf: 2, bh: 1, district: BW, geo: at(0.5, -0.3), status: "ActiveUnderContract", statusText: "Sold Conditional Escape", listedAgo: 0, modifiedAgo: 0 }, RTH)), { sales: { closePrice: 600000, closeDate: day(0).slice(0, 10), contractDate: day(0).slice(0, 10) } }),
    row(T({ mls: "X8800209", no: 8, street: "New Street", list: 2600, beds: 2, bf: 1, bh: 0, district: BW, geo: at(0.5, -0.2), status: "ActiveUnderContract", statusText: "Leased Conditional", listedAgo: 2, modifiedAgo: 0, lease: true, cls: "RNT", text: "Condo Townhouse" }))
  ];
  // B3: the three homes the comparison is about (Active, shown by search_listings earlier in the chat)
  const COMPARE_ROWS = [
    row({ mls: "X9900101", no: 18, street: "Juniper Ridge", list: 724900, beds: 3, bf: 2, bh: 1, district: BW, geo: at(0.7, 0.2), status: "Active", listedAgo: 6, cls: "RES", subType: "SingleFamilyResidence", text: "Detached" }),
    row(T({ mls: "X9900102", no: 42, street: "Fernbrook Way", list: 649000, beds: 3, bf: 2, bh: 1, district: KL, geo: at(5.5, 0.6), status: "Active", listedAgo: 14 }, RTH)),
    row(T({ mls: "X9900103", no: 7, street: "Larkspur Private", list: 529900, beds: 2, bf: 1, bh: 1, district: BW, geo: at(-0.4, -0.5), status: "Active", listedAgo: 21 }))
  ];
  return { SUBJECT_ROWS, SOLD_ROWS, MARKET_ROWS, COMPARE_ROWS, ALL: SUBJECT_ROWS.concat(SOLD_ROWS, MARKET_ROWS, COMPARE_ROWS) };
}
export const TODAY = "2026-11-24";
const F = buildFixture(TODAY);
export const SUBJECT_ROWS = F.SUBJECT_ROWS, SOLD_ROWS = F.SOLD_ROWS, MARKET_ROWS = F.MARKET_ROWS, COMPARE_ROWS = F.COMPARE_ROWS;
