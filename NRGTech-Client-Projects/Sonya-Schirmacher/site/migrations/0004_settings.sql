-- Owner-entered settings (e.g. API keys pasted in /admin → Settings). Secret values are stored
-- AES-GCM encrypted with the SETTINGS_KEY Worker secret, so a database export never exposes them.
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
