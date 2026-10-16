// Everything client-specific lives here. Items marked CONFIRM are still waiting on Pouya. While
// `draft` is true, unconfirmed values render with a visible highlight so nobody mistakes the
// preview for final copy. Updated 2026-10-07 from his reply to the kickoff email.

export const SITE = {
  draft: true,
  domain: "pouyarealtor.ca",   // confirmed 2026-10-07; NRGTech registers it, then hands the registrar account to Pouya

  // 2026-10-07: Pouya declined MLS listing data on his site (no PropTx / SimplyRETS). The search and
  // listing code stays in the repo behind this switch so it can be turned on later as an upsell.
  features: { mls: false },
  // 2026-10-09 (Roozbeh): no property search and no CREA feed in this phase. The site shows only
  // his own listings, so there is no outbound "search all listings" link.
  externalListingsUrl: null,

  agent: {
    // Naming rule (Roozbeh, 2026-10-07): the short name is the brand across the site; the full
    // registered name is used in the footer, email signatures, legal pages and structured data.
    name: "Pouya Davoudi",
    registeredName: "Pouya Davoudi Zanjani",
    firstName: "Pouya",
    title: "Sales Representative",
    phone: "613-263-2255",
    phoneHref: "+16132632255",
    email: "pouya@royallepage.ca",
    headshot: "/media/pouya-davoudi.webp",         // cropped from assets-source/headshot-original.jpg
    instagram: "pouya_realtor",
    // Shown as icons in the footer and on the About page, in this order. Add more as he supplies them
    // (supported icons: instagram, youtube, facebook, linkedin, tiktok, x; anything else gets a link icon).
    socials: [
      { network: "instagram", label: "Instagram", url: "https://www.instagram.com/pouya_realtor/" },
      { network: "youtube", label: "YouTube", url: "https://www.youtube.com/@PouyaHomes" },
    ],
    googleBusinessUrl: "https://share.google/Ebd9CPXMCA7VGJQis",
    // Seen on his Google Business Profile 2026-10-07. Static, so re-check before launch (or switch
    // to live reviews via the Places API if he sets up a Google Maps key).
    googleRating: { rating: "5.0", count: 5 },
    // Used to find his profile through the Places API when GOOGLE_PLACE_ID isn't set.
    googlePlaceQuery: "Pouya Davoudi REALTOR Royal LePage Team Realty, 1723 Carling Ave, Ottawa",
    languages: ["English", "Persian (Farsi)", "Azeri"],
  },

  brokerage: {
    name: "Royal LePage Team Realty",
    address: "1723 Carling Ave, Ottawa, ON K2A 1C8",
    phone: "613-725-1171",                          // from the brokerage's Carling office page; CONFIRM
    // Standard Royal LePage franchise line; CONFIRM against his office's brand guidelines.
    franchiseLine: "Independently owned and operated.",
    profileUrl: "https://pouyadavoudi.royallepage.ca",   // where the Royal LePage logo links to
  },

  brand: {
    siteName: "Pouya Davoudi",
    tagline: "Ottawa Real Estate",
    // Brand kit taken from his logo (assets-source/logo-original.png, 2026-10-07). See ../../BRAND_KIT.md.
    navy: "#002446",                               // logo roof and wordmark: text, buttons, dark sections
    slate: "#2A4348",                              // logo gable and tagline
    teal: "#3A6670",                               // lighter tint of the slate, for small highlights
    accent: "#002446",
  },

  // Photos that aren't Pouya's own. Each is used under its licence, with the credit shown on the
  // image and listed on /terms. Add an entry here whenever a third-party photo is added.
  photoCredits: [
    { file: "/media/ottawa-skyline.webp", title: "Ottawa skyline panorama", author: "Óðinn", licence: "CC BY-SA 2.5 CA",
      licenceUrl: "https://creativecommons.org/licenses/by-sa/2.5/ca/deed.en", source: "https://commons.wikimedia.org/wiki/File:Ottawa_skyline_panorama_(cropped).jpg", changes: "cropped and resized" },
  ],

  // Neighbourhoods used in copy, the home page area chips and the search area filter.
  areas: [
    "Westboro", "Carlingwood", "Hintonburg", "The Glebe", "Centretown", "Old Ottawa South",
    "Alta Vista", "Nepean", "Barrhaven", "Kanata", "Stittsville", "Orléans", "Riverside South",
    "Manotick",
  ],

  // Live-feed scope (ignored in demo mode). OIH found `counties=Ottawa` to be the reliable
  // whole-city filter on the PropTx feed via SimplyRETS.
  mls: {
    baseParams: { counties: "Ottawa" },
    defaultTypes: ["RES", "CND"],                   // for-sale residential + condo
    pageSize: 24,
  },

};

export const isConfirm = (v) => v === null || v === undefined || v === "";
