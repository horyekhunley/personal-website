CREATE TABLE IF NOT EXISTS cms_drafts (
    post_id TEXT PRIMARY KEY,
    slug TEXT NOT NULL,
    post_json TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS cms_drafts_updated_at_idx ON cms_drafts(updated_at DESC);

CREATE TABLE IF NOT EXISTS cms_login_attempts (
    client_key TEXT PRIMARY KEY,
    failures INTEGER NOT NULL,
    window_started_at INTEGER NOT NULL,
    blocked_until INTEGER NOT NULL DEFAULT 0
);
