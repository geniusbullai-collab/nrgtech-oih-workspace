#!/usr/bin/env python3
"""Intake form v2 + "always included" selection rule (2026-10-02, for Mike Assad #15, applies to all).

- Selection rule `required: true` on a recommended_solution item: always selected, can't be unticked.
- Intake form is built from the client's FINAL SELECTION (it used to use every proposal item).
- Richer sections: business & licensing (brokerage, RECO title), brand & online presence (headshot,
  socials, Google Business Profile), domain & accounts, website (bio, testimonials, main call to
  action), MLS (member ID, broker of record), CRM (lead export upload, sender identity, SMS),
  follow-up automation, booking, lead capture & CASL, SEO, content, ads, and a closing section.
- Fields can carry `help` text, rendered under the label in the portal."""
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = os.path.join(ROOT, "src", "worker.js")
src = open(W, encoding="utf-8").read()
MARK = "/* NRG_AI_INTAKE_V2 */"
if MARK in src: print("already applied"); sys.exit(0)
if "/* NRG_AI_SELECTION_RULES */" not in src: raise SystemExit("needs patch_selection_rules.py first")
def rep(old, new, count=1):
    global src
    n = src.count(old)
    if n != count: raise SystemExit("anchor count %d != %d for: %s" % (n, count, old[:100]))
    src = src.replace(old, new)

# ---- 1. `required: true` selection rule ----
rep("""    return { selectable: s.selectable !== false, requires: selRuleList(s.requires, n, i), lockedWhenOnly: selRuleList(s.locked_when_only, n, i),""",
"""    return { selectable: s.selectable !== false, required: s.required === true, requires: selRuleList(s.requires, n, i), lockedWhenOnly: selRuleList(s.locked_when_only, n, i),""")
rep("""  for (i = 0; i < selected.length; i++) { var k = selected[i]; if (rules[k] && rules[k].selectable) set[k] = true; }
  while (changed && guard++ < 50) {""",
"""  for (i = 0; i < selected.length; i++) { var k = selected[i]; if (rules[k] && rules[k].selectable) set[k] = true; }
  for (i = 0; i < rules.length; i++) { if (rules[i].selectable && rules[i].required) set[i] = true; }
  while (changed && guard++ < 50) {""")
rep("""    out[i] = by.length ? "Included because you selected: " + by.join(", ") : (rules[i].lockNote || "Required with the options you selected");""",
"""    out[i] = by.length ? "Included because you selected: " + by.join(", ") : (rules[i].lockNote || (rules[i].required ? "Included with every project" : "Required with the options you selected"));""")
rep("""["requires", "locked_when_only", "lock_note", "selectable"]""", """["requires", "locked_when_only", "lock_note", "selectable", "required"]""")
rep(r"""\"selectable\": false (an information-only row with no checkbox that is never priced).""",
r"""\"selectable\": false (an information-only row with no checkbox that is never priced), \"required\": true (always included and can never be unticked, e.g. hosting the team says is mandatory).""")

# ---- 2. intake form builder v2 ----
start = src.index("const INTAKE_SERVICE_GROUPS = {")
end = src.index("  return { sections: sections };\n}", start) + len("  return { sections: sections };\n}")
src = src[:start] + MARK + r'''
const INTAKE_SERVICE_GROUPS = {
  branding: ["logo-brand-identity-design", "brand-guidelines-document", "business-cards-print-collateral-per-set", "listing-presentation-templates", "signage-yard-sign-design"],
  website: ["custom-website-design-build", "landing-pages-microsites-each", "multi-agent-team-brokerage-site-network", "website-migrations-rebuilds"],
  idx: ["idx-mls-search-portal", "full-mls-crea-ddf-feed-build-brokerage-scale"],
  crm: ["crm-setup-configuration-gohighlevel", "crm-platform-fee-gohighlevel", "pipeline-stage-design", "lead-routing-assignment", "centralized-brokerage-crm-build-multi-pipeline-brokerage-wide", "team-inbox-call-tracking-setup", "ai-lead-qualification-bot-crm-integrated"],
  nurture: ["automated-nurture-sequences-email-sms", "email-marketing-campaigns", "unsubscribe-consent-management"],
  booking: ["booking-showing-scheduler-integration"],
  casl: ["casl-compliant-lead-forms-consent-flows", "privacy-policy-terms-drafting-support", "pipeda-aware-data-storage-handling-setup", "unsubscribe-consent-management"],
  seo: ["local-seo-google-business-profile", "geo-generative-engine-ai-answer-optimization", "technical-seo-site-speed-audit-fix", "seo-audits-ongoing-monitoring", "multi-location-local-seo-brokerage-per-office-cluster"],
  content: ["blog-content-marketing-4-6-posts-mo", "listing-market-update-content", "keyword-content-strategy-quarterly", "video-photo-coordination-editing-repurposing"],
  ads: ["google-ads-management-ad-spend-passed-through-separately", "meta-facebook-instagram-ads-management", "retargeting-campaigns", "listing-specific-ad-campaigns-per-listing", "ad-creative-copywriting-per-set", "ai-powered-ad-copy-creative-variants"],
  social: ["social-media-management"]
};

// Only what the client actually selected (final selection; all selectable items if none saved yet).
function collectCatalogServiceIds(cp, selection) {
  const ids = [];
  const services = cp && Array.isArray(cp.recommended_solution) ? cp.recommended_solution : [];
  selectedSectionIndexes(cp, selection || null).forEach(function(i) {
    const rec = services[i] || {};
    const recIds = Array.isArray(rec.catalog_service_ids) ? rec.catalog_service_ids : (rec.catalog_service_id ? [rec.catalog_service_id] : []);
    ids.push.apply(ids, recIds);
  });
  return ids;
}

function buildIntakeFormJson(cp, selection) {
  const purchasedIds = collectCatalogServiceIds(cp, selection);
  const has = function(group) { return INTAKE_SERVICE_GROUPS[group].some(function(id) { return purchasedIds.indexOf(id) !== -1; }); };
  const sections = [];
  const used = {};
  const add = function(key, title, fields) {
    const f = fields.filter(function(x) { if (used[x.key]) return false; used[x.key] = true; return true; });
    if (f.length) sections.push({ key: key, title: title, fields: f });
  };
  const yesNo = ["Yes", "No"];

  add("business_basics", "Business & Licensing", [
    { key: "business_name", label: "Your name as it should appear on your website and marketing", type: "text", required: true },
    { key: "brokerage_name", label: "Brokerage legal name", type: "text", required: true, help: "Exactly as registered with RECO, e.g. \"Royal LePage Team Realty\". Ontario advertising rules require it on your website and emails." },
    { key: "registered_title", label: "Your registered title", type: "text", required: true, help: "e.g. Sales Representative or Broker" },
    { key: "business_address", label: "Brokerage office address", type: "text", required: false },
    { key: "primary_contact_name", label: "Primary contact name", type: "text", required: true },
    { key: "primary_contact_phone", label: "Primary contact phone", type: "text", required: true },
    { key: "primary_contact_email", label: "Primary contact email", type: "text", required: true },
    { key: "office_phone", label: "Brokerage office phone", type: "text", required: false },
    { key: "languages", label: "Languages you work in", type: "text", required: false },
    { key: "current_website_url", label: "Current website or profile page URL (if any)", type: "text", required: false },
    { key: "current_hosting_registrar", label: "Current hosting / domain registrar (if any)", type: "textarea", required: false, help: "Just tell us where they are. Please don't type passwords here; we'll arrange access securely." },
    { key: "target_launch_timeline", label: "Target launch date", type: "text", required: false }
  ]);

  if (has("branding")) {
    add("branding", "Branding & Logo", [
      { key: "brand_name_variations", label: "Brand name / variations to consider", type: "textarea", required: false },
      { key: "existing_logo_files", label: "Existing logo files (if any)", type: "file", multiple: true, required: false },
      { key: "brand_colors", label: "Brand colours (hex codes or descriptions)", type: "text", required: false },
      { key: "brand_fonts", label: "Brand fonts", type: "text", required: false },
      { key: "style_references", label: "Style / tone references (e.g. \"like this agent's site, but warmer\")", type: "textarea", required: false },
      { key: "existing_brand_assets", label: "Other existing brand assets", type: "file", multiple: true, required: false }
    ]);
  }

  if (has("website") || has("branding") || has("social") || has("seo") || has("ads")) {
    add("presence", "Brand & Online Presence", [
      { key: "headshot", label: "Professional headshot", type: "file", multiple: true, required: false, help: "High resolution, ideally on a plain background." },
      { key: "existing_logo_files", label: "Logo files (if you have one)", type: "file", multiple: true, required: false },
      { key: "brand_colors", label: "Colours you'd like us to use (if any)", type: "text", required: false, help: "Also tell us about any brokerage brand rules we need to follow." },
      { key: "style_references", label: "Agents or websites whose style you like", type: "textarea", required: false, help: "Links are best. Tell us what you like about each one." },
      { key: "social_instagram", label: "Instagram profile link", type: "text", required: false },
      { key: "social_facebook", label: "Facebook page link", type: "text", required: false },
      { key: "social_other", label: "Other profiles (LinkedIn, YouTube, TikTok, etc.)", type: "textarea", required: false },
      { key: "google_business_profile", label: "Google Business Profile link (if you have one)", type: "text", required: false }
    ]);
  }

  if (has("website")) {
    add("domain_accounts", "Domain & Accounts", [
      { key: "has_domain", label: "Do you already own a domain name?", type: "select", options: ["Yes, I already own one", "No, please help me choose and register one"], required: true },
      { key: "domain_preferences", label: "Your domain, or 2–3 options you'd like, in order of preference", type: "text", required: false, help: "e.g. yourname.ca or yournamehomes.com. We'll check availability." },
      { key: "accounts_ownership", label: "How should your hosting and service accounts be set up?", type: "select", options: ["In my name, with NRGTech as administrator (recommended)", "NRGTech manages them for me"], required: true, help: "This covers hosting, your domain and third-party services such as the MLS data feed or CRM platform. You enter your own card directly with each provider; NRGTech never handles card numbers." }
    ]);
    add("website", "Website Content", [
      { key: "content_provided_or_written", label: "Will you provide the content, or should we write it?", type: "select", options: ["I'll provide the content", "Please write it for me", "A mix of both"], required: true },
      { key: "about_me", label: "About you", type: "textarea", required: false, help: "Years licensed, the areas you serve, specialties, your background, and anything personal clients should know. We'll write your bio from this." },
      { key: "primary_call_to_action", label: "What should visitors do first on your site?", type: "select", options: ["Book a consultation", "Browse listings", "Request a home evaluation", "Contact me"], required: false, help: "This is where we'll send people coming from your social media." },
      { key: "must_have_pages", label: "Must-have pages / sections", type: "textarea", required: false },
      { key: "testimonials", label: "Client testimonials", type: "textarea", required: false, help: "2–5 quotes from past clients, each with a first name and last initial, e.g. \"Sarah K., bought in Westboro\"." },
      { key: "testimonial_permission", label: "Have these clients agreed to be quoted on your website?", type: "select", options: ["Yes, they've agreed", "I'll confirm with them first", "No testimonials yet"], required: false },
      { key: "competitor_sites_liked", label: "Competitor or reference sites you like", type: "textarea", required: false },
      { key: "existing_copy_photos", label: "Photos or copy to reuse (team, office, neighbourhoods, past sales)", type: "file", multiple: true, required: false }
    ]);
  }

  if (has("idx")) {
    add("idx", "MLS® Listing Search", [
      { key: "mls_board_region", label: "Your real estate board / region", type: "text", required: true, help: "e.g. Ottawa Real Estate Board (OREB)" },
      { key: "board_member_id", label: "Your board / PropTx member ID", type: "text", required: false },
      { key: "broker_of_record_name", label: "Your broker of record's name", type: "text", required: true, help: "Your board must authorize the listing feed for your website, and your broker of record signs off. We prepare the paperwork; you and your broker sign." },
      { key: "broker_of_record_email", label: "Your broker of record's email", type: "text", required: true },
      { key: "featured_areas", label: "Neighbourhoods and areas to feature", type: "textarea", required: false, help: "These become quick links and focus areas on your search page." },
      { key: "specific_search_filters", label: "Search filters you want featured", type: "textarea", required: false },
      { key: "feature_own_listings", label: "Feature your own listings at the top of the site?", type: "select", options: yesNo, required: false },
      { key: "existing_mls_credentials", label: "Do you already have an IDX / data feed set up anywhere?", type: "text", required: false, help: "Tell us the provider, but please don't type passwords here." }
    ]);
  }

  if (has("crm")) {
    add("crm", "CRM & Leads", [
      { key: "current_crm", label: "How do you track leads today?", type: "text", required: false, help: "e.g. a spreadsheet, kvCORE, Follow Up Boss" },
      { key: "lead_data_export", label: "Upload your current lead / contact list", type: "file", multiple: true, required: false, help: "A spreadsheet or CSV export. We'll import it into your new CRM." },
      { key: "migrate_existing_data", label: "Import your existing contacts into the new CRM?", type: "select", options: yesNo, required: false },
      { key: "monthly_lead_volume", label: "Roughly how many new leads do you get per month, and how many do you want?", type: "text", required: false },
      { key: "lead_sources", label: "Where do your leads come from today?", type: "textarea", required: false, help: "e.g. referrals, open houses, social media, brokerage site" },
      { key: "lead_notification_preferences", label: "How should you be notified of new leads?", type: "textarea", required: false, help: "Email, text or both, and to which email address / phone number." },
      { key: "sender_identity", label: "Name and email address that follow-ups should come from", type: "text", required: false },
      { key: "sms_preference", label: "Should the CRM also send text messages?", type: "select", options: ["Yes, set up a local number for texting", "Email only for now"], required: false },
      { key: "business_hours", label: "Your working hours (for auto-replies and call routing)", type: "text", required: false }
    ]);
  }

  if (has("nurture")) {
    add("nurture", "Automatic Follow-Up", [
      { key: "nurture_audiences", label: "Which leads should get automatic follow-up?", type: "textarea", required: false, help: "e.g. buyers browsing listings, home evaluation requests, open house visitors, past clients" },
      { key: "follow_up_tone", label: "Tone of your follow-up messages", type: "select", options: ["Friendly and casual", "Professional", "A mix"], required: false },
      { key: "follow_up_samples", label: "Emails or texts you already send that we should match (optional)", type: "file", multiple: true, required: false }
    ]);
  }

  if (has("booking")) {
    add("booking", "Booking Calendar", [
      { key: "current_booking_tool", label: "Do you use a booking or calendar tool today?", type: "select", options: ["None", "Calendly", "Google Calendar", "Outlook / Microsoft 365", "Other"], required: false },
      { key: "calendar_to_sync", label: "Which calendar should new bookings go into?", type: "text", required: false, help: "The Google or Outlook account email for your calendar." },
      { key: "appointment_types", label: "Appointment types and length", type: "textarea", required: false, help: "e.g. 30-minute buyer consultation, 60-minute listing appointment, 15-minute phone call" },
      { key: "availability", label: "When can clients book you?", type: "textarea", required: false, help: "Days, hours and any buffer you need between appointments." },
      { key: "meeting_locations", label: "Where do appointments happen?", type: "select", options: ["In person", "Phone", "Video call", "A mix"], required: false }
    ]);
  }

  if (has("casl")) {
    add("casl", "Lead Capture & Consent (CASL)", [
      { key: "lead_forms_wanted", label: "Which lead forms do you want?", type: "textarea", required: false, help: "e.g. home evaluation request, new listing alerts, contact form, open house sign-in" },
      { key: "mailing_address", label: "Mailing address to show in your marketing emails", type: "text", required: true, help: "Canada's Anti-Spam Legislation (CASL) requires a valid mailing address in every commercial email. Your brokerage address is fine." },
      { key: "existing_consent_records", label: "Do you have records of consent for contacts you already email?", type: "select", options: ["Yes", "No", "Not sure"], required: false },
      { key: "brokerage_privacy_policy", label: "Link to your brokerage's privacy policy (if any)", type: "text", required: false }
    ]);
  }

  if (has("seo")) {
    add("seo", "Search Visibility", [
      { key: "gbp_status", label: "Google Business Profile", type: "select", options: ["I have one and can give NRGTech access", "I don't have one yet", "Not sure"], required: false },
      { key: "target_areas", label: "Areas and searches you most want to be found for", type: "textarea", required: false, help: "e.g. \"Westboro condos\", \"Kanata real estate agent\"" }
    ]);
  }

  if (has("content")) {
    add("content", "Content", [
      { key: "content_topics", label: "Topics you'd like us to write about", type: "textarea", required: false },
      { key: "content_approval_process", label: "Should you approve each post before it's published?", type: "select", options: ["Yes, send me each post first", "No, publish directly"], required: false }
    ]);
  }

  if (has("ads")) {
    add("ads", "Advertising", [
      { key: "ad_accounts", label: "Existing ad accounts (Google Ads, Meta Business Manager)", type: "textarea", required: false },
      { key: "monthly_ad_budget", label: "Monthly ad spend budget (paid directly to Google / Meta)", type: "text", required: false },
      { key: "ad_audience", label: "Who should the ads reach?", type: "textarea", required: false }
    ]);
  }

  if (has("social")) {
    add("social", "Social Media", [
      { key: "existing_social_handles", label: "Social accounts we'll manage", type: "textarea", required: false },
      { key: "posting_frequency_preference", label: "Posting frequency preference", type: "text", required: false },
      { key: "content_approval_process", label: "Content approval process preference", type: "text", required: false }
    ]);
  }

  add("wrap_up", "Anything Else", [
    { key: "best_contact_method", label: "Best way to reach you during the project", type: "select", options: ["Email", "Phone", "Text"], required: false },
    { key: "anything_else", label: "Anything else we should know?", type: "textarea", required: false }
  ]);
  return { sections: sections };
}''' + src[end:]

# ---- 3. generation uses the client's final selection ----
rep("""    const formJson = buildIntakeFormJson(cp);""",
"""    const formJson = buildIntakeFormJson(cp, await latestClientSelection(env, id, "final"));""")

# ---- 4. help text in the portal form ----
rep("""    const fieldsHtml = sec.fields.map(function(f) {
      if (f.type === "textarea") {
        return `<div class="portal-field"><label>${escapeHtml(f.label)}${f.required ? " *" : ""}</label><textarea""",
"""    const fieldsHtml = sec.fields.map(function(f) {
      const help = f.help ? `<div style="font-size:12px; color:var(--text-muted); margin:-2px 0 8px; line-height:1.5;">${escapeHtml(f.help)}</div>` : "";
      if (f.type === "textarea") {
        return `<div class="portal-field"><label>${escapeHtml(f.label)}${f.required ? " *" : ""}</label>${help}<textarea""")
rep("""        return `<div class="portal-field"><label>${escapeHtml(f.label)}${f.required ? " *" : ""}</label><select""",
"""        return `<div class="portal-field"><label>${escapeHtml(f.label)}${f.required ? " *" : ""}</label>${help}<select""")
rep("""        return `<div class="portal-field"><label>${escapeHtml(f.label)}</label><input type="file\"""",
"""        return `<div class="portal-field"><label>${escapeHtml(f.label)}</label>${help}<input type="file\"""")
rep("""      return `<div class="portal-field"><label>${escapeHtml(f.label)}${f.required ? " *" : ""}</label><input type="text\"""",
"""      return `<div class="portal-field"><label>${escapeHtml(f.label)}${f.required ? " *" : ""}</label>${help}<input type="text\"""")

open(W, "w", encoding="utf-8").write(src)
print("patched", W)
