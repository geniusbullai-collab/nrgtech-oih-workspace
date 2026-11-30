-- CRM built into Sonya's admin (decision D1, 2026-10-20: no GoHighLevel, no monthly fee).
-- One row per person. Website forms create/update contacts automatically (matched by email);
-- Sonya can also add people by hand (phone calls, referrals, open houses).
CREATE TABLE IF NOT EXISTS contacts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT,                          -- lower-case; the match key for website leads
  phone TEXT,
  stage TEXT NOT NULL DEFAULT 'new',   -- new | contacted | appointment | offer | closed | lost
  interest TEXT,                       -- buy | sell | buy-sell | rent | abroad | other
  area TEXT,
  budget TEXT,
  source TEXT,                         -- e.g. "Website: Home evaluation request", "Referral"
  next_follow_up TEXT,                 -- YYYY-MM-DD (Ottawa time)
  last_activity_at TEXT,
  -- CASL: express consent to marketing email, with how/when it was given. Never inferred.
  marketing_consent INTEGER NOT NULL DEFAULT 0,
  consent_text TEXT,
  consent_at TEXT,
  consent_method TEXT,                 -- website form | verbal | written
  consent_withdrawn_at TEXT
);
CREATE INDEX IF NOT EXISTS contacts_email ON contacts(email);
CREATE INDEX IF NOT EXISTS contacts_stage ON contacts(stage, updated_at);
CREATE INDEX IF NOT EXISTS contacts_follow ON contacts(next_follow_up);

-- Timeline: Sonya's notes (calls, meetings, showings) plus automatic entries (new lead, stage change).
CREATE TABLE IF NOT EXISTS contact_notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  contact_id INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'note',   -- note | call | email | meeting | showing | lead | stage | consent
  body TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS contact_notes_contact ON contact_notes(contact_id, created_at);

ALTER TABLE leads ADD COLUMN contact_id INTEGER;

-- Bring any leads that arrived before the CRM existed into it (one contact per email address).
INSERT INTO contacts (created_at, updated_at, name, email, phone, stage, source, last_activity_at, marketing_consent, consent_text, consent_at, consent_method)
SELECT MIN(created_at), MAX(created_at), name, email, phone, 'new', 'Website', MAX(created_at),
       MAX(marketing_consent), MAX(consent_text), MAX(consent_at), CASE WHEN MAX(marketing_consent) = 1 THEN 'website form' END
FROM leads WHERE email IS NOT NULL AND email <> '' GROUP BY email;
UPDATE leads SET contact_id = (SELECT c.id FROM contacts c WHERE c.email = leads.email) WHERE contact_id IS NULL;
INSERT INTO contact_notes (contact_id, created_at, kind, body)
SELECT contact_id, created_at, 'lead', 'Website inquiry (' || kind || ')' || CASE WHEN message <> '' THEN ': ' || message ELSE '' END FROM leads WHERE contact_id IS NOT NULL;
