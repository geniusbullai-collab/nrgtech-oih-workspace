-- Blog posts written in /admin, with likes and public comments (same feature set as the OIH blog,
-- but stored here instead of WordPress).
CREATE TABLE IF NOT EXISTS posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  excerpt TEXT,                    -- shown on cards and as the search-engine description
  body TEXT NOT NULL,              -- sanitised HTML from the editor
  category TEXT,
  cover TEXT,                      -- image URL (uploaded in /admin)
  status TEXT NOT NULL DEFAULT 'draft',     -- draft | published
  published_at TEXT,
  likes INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS posts_status ON posts(status, published_at);

CREATE TABLE IF NOT EXISTS comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  email TEXT,                      -- never shown publicly; used only to send the reply
  body TEXT NOT NULL,
  created_at TEXT NOT NULL,
  ip TEXT,
  reply_body TEXT,                 -- the agent's public reply
  replied_at TEXT
);
CREATE INDEX IF NOT EXISTS comments_post ON comments(post_id, created_at);
