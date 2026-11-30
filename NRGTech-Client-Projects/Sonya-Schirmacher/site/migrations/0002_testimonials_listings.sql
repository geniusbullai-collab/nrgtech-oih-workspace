-- Testimonials submitted on the site. Nothing is public until the agent approves it in /admin
-- (advertising rules: testimonials must be genuine and used with the person's consent).
CREATE TABLE IF NOT EXISTS testimonials (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT,                      -- never shown publicly
  relation TEXT,                   -- e.g. "Bought in Westboro"
  rating INTEGER,                  -- 1-5
  body TEXT NOT NULL,
  consent_publish INTEGER NOT NULL DEFAULT 0,
  consent_text TEXT,
  status TEXT NOT NULL DEFAULT 'pending',   -- pending | approved | hidden
  approved_at TEXT,
  ip TEXT
);
CREATE INDEX IF NOT EXISTS testimonials_status ON testimonials(status, created_at);

-- The agent's own listings. `source` is 'manual' today; an official feed (e.g. CREA DDF) can add
-- rows with its own source name later without touching manual ones.
CREATE TABLE IF NOT EXISTS listings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  source TEXT NOT NULL DEFAULT 'manual',
  source_id TEXT,
  status TEXT NOT NULL DEFAULT 'active',    -- active | sold | leased | draft | hidden
  deal TEXT NOT NULL DEFAULT 'sale',        -- sale | lease
  address TEXT NOT NULL,
  city TEXT,
  postal TEXT,
  price INTEGER,
  beds REAL,
  baths REAL,
  type TEXT,
  sqft INTEGER,
  mls_number TEXT,
  description TEXT,
  photos TEXT NOT NULL DEFAULT '[]',        -- JSON array of image URLs
  external_url TEXT,                        -- full listing on his Royal LePage page / REALTOR.ca
  sort INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS listings_status ON listings(status, sort, created_at);
