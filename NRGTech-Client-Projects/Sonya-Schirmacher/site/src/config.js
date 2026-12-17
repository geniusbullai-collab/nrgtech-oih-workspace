// Everything client-specific lives here (Sonya Schirmacher, inquiry #16, intake 2026-10-19).
// Items marked CONFIRM are still waiting on Sonya. While `draft` is true, unconfirmed values
// render with a visible highlight so nobody mistakes the preview for final copy.

export const SITE = {
  draft: true,
  domain: "sonyaschirmacher.com",          // hers (GoDaddy). sonyahomes.com stays at GoDaddy, forwarding
                                           // to her Royal LePage page (Roozbeh, 2026-10-20): not ours.
  redirectDomains: [],                     // other domains to 301 here, if ever attached to this Worker

  // Decided 2026-10-20 (Roozbeh): no MLS integration and no on-site property search. She shows her
  // own listings. Until 2026-12-17 a "Property search" tab + home-page section sent visitors to her
  // free Royal LePage search; she moved to Ottawa Property Shop and has no search page there yet, so
  // it is off (null hides the tab, hero button, home band and community buttons). Set a URL to restore.
  features: { mls: false },
  externalListingsUrl: null,

  agent: {
    name: "Sonya Schirmacher",
    registeredName: "Sonya Schirmacher",
    firstName: "Sonya",
    // Confirmed 2026-10-20 (Roozbeh, from Sonya): her title is Realtor. Written REALTOR® as CREA's
    // trademark rules require.
    title: "REALTOR®",
    phone: "613-327-4512",
    phoneHref: "+16133274512",
    email: "sonyayouragent@gmail.com",       // intake: lead inbox and reply address
    headshot: "/media/headshot.webp",
    instagram: "sonya.ottawa.real.estate",
    socials: [
      { network: "instagram", label: "Instagram", url: "https://www.instagram.com/sonya.ottawa.real.estate/" },
      { network: "facebook", label: "Facebook", url: "https://www.facebook.com/sonyahomesottawa/" },
      { network: "youtube", label: "YouTube", url: "https://www.youtube.com/@SonyaSchirmacher-EliteRealtor" },
    ],
    // Google Business Profile "Sonya Schirmacher - Ottawa Area Realtor" (link from Roozbeh 2026-10-20).
    googleBusinessUrl: "https://share.google/KR9E9NFAt6Pj0fX3U",
    googlePlaceId: "ChIJo7guiqOAh40R-56QgsogrIk",
    // Shown only until the Google key is added in admin Settings (then the live figures are used).
    googleRating: { rating: "5.0", count: 6 },
    googlePlaceQuery: "Sonya Schirmacher, Ottawa Property Shop Realty, Ottawa",
    languages: ["English", "German"],
    hours: "Monday to Sunday, 9 am to 7 pm",
  },

  brokerage: {
    // 2026-12-17 (Roozbeh): Sonya moved from Royal LePage Team Realty to Ottawa Property Shop.
    name: "Ottawa Property Shop Realty Inc.",
    address: "24 Bayswater Ave, Ottawa, ON K1Y 2E4",
    phone: "613-327-4512",                     // as given by Roozbeh 2026-12-17 (same as her own number)
    franchiseLine: "",                         // independent brokerage, not a franchise
    profileUrl: "https://www.ottawapropertyshoprealty.com",   // no agent profile there yet
    testimonialsUrl: null,
  },

  // Brand kit: Airbnb as the benchmark (Roozbeh, 2026-10-20), her colours navy/white/red
  // sampled from the banner she uploaded. See ../BRAND_KIT.md.
  brand: {
    siteName: "Sonya Schirmacher",
    tagline: "Ottawa Real Estate",
    navy: "#283048",
    red: "#E00828",
    redDark: "#B8061F",
    accent: "#E00828",
  },

  photoCredits: [],   // community graphics are our own drawings, so no third-party credits needed

  // The 8 community pages she bought (final proposal v7). Order = order on the site.
  communities: [
    { slug: "stittsville", name: "Stittsville", home: true },
    { slug: "kanata", name: "Kanata" },
    { slug: "nepean", name: "Nepean" },
    { slug: "downtown-ottawa", name: "Downtown Ottawa" },
    { slug: "arnprior", name: "Arnprior" },
    { slug: "pakenham", name: "Pakenham" },
    { slug: "constance-bay", name: "Constance Bay" },
    { slug: "white-lake", name: "White Lake" },
  ],
  // Other places she has sold in (from her bio); mentioned in copy, no dedicated page.
  alsoServes: ["Crestview", "Orléans", "Rockland"],
  areas: ["Stittsville", "Kanata", "Nepean", "Downtown Ottawa", "Arnprior", "Pakenham", "Constance Bay", "White Lake"],

  mls: { baseParams: { counties: "Ottawa" }, defaultTypes: ["RES", "CND"], pageSize: 24 },
};

export const isConfirm = (v) => v === null || v === undefined || v === "";
