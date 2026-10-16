-- Leads from every form on the site. CASL: marketing consent is stored separately from the
-- inquiry itself, with the exact wording shown and when it was given.
CREATE TABLE IF NOT EXISTS leads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL,
  kind TEXT NOT NULL,              -- contact | listing | buyer-guide | seller-guide
  name TEXT,
  email TEXT,
  phone TEXT,
  message TEXT,
  listing_id TEXT,                 -- MLS® number shown to the visitor (listingId)
  listing_address TEXT,
  page TEXT,
  marketing_consent INTEGER NOT NULL DEFAULT 0,
  consent_text TEXT,
  consent_at TEXT,
  ip TEXT,
  user_agent TEXT,
  email_status TEXT                -- sent | skipped | error:<msg>
);
CREATE INDEX IF NOT EXISTS leads_created ON leads(created_at);
