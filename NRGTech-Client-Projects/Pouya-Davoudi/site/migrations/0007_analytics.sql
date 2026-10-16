-- First-party visit counts for the admin Analytics tab. No cookies and no personal data:
-- a visitor is a one-way hash that changes every day and can't be turned back into an IP address.
CREATE TABLE IF NOT EXISTS pv_daily (day TEXT NOT NULL, path TEXT NOT NULL, views INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, path));
CREATE TABLE IF NOT EXISTS pv_visitors (day TEXT NOT NULL, vid TEXT NOT NULL, PRIMARY KEY (day, vid));
CREATE TABLE IF NOT EXISTS pv_referrers (day TEXT NOT NULL, host TEXT NOT NULL, views INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, host));
