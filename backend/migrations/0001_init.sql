-- Uplozo reports database (Cloudflare D1). No IP addresses are stored: "who" is a hash of
-- IP + day + a secret salt, so the same person can't be followed from one day to the next.

-- One row per distinct problem (same code, stage and message shape).
CREATE TABLE error_groups (
  sig TEXT PRIMARY KEY,
  type TEXT NOT NULL, code TEXT NOT NULL, class TEXT NOT NULL, stage TEXT, kind TEXT,
  msg TEXT, stack TEXT, sample TEXT,              -- one scrubbed example event (JSON)
  first_seen INTEGER NOT NULL, last_seen INTEGER NOT NULL,
  total INTEGER NOT NULL DEFAULT 0,
  versions TEXT NOT NULL DEFAULT '[]', browsers TEXT NOT NULL DEFAULT '[]', last_version TEXT,
  issue_number INTEGER, issue_state TEXT, issue_synced_at INTEGER, issue_total_at_sync INTEGER DEFAULT 0,
  closed_version TEXT                              -- latest version seen when the issue was closed (regression check)
);
CREATE TABLE error_daily (sig TEXT NOT NULL, day TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, who_count INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (sig, day));
CREATE TABLE error_who (sig TEXT NOT NULL, day TEXT NOT NULL, who TEXT NOT NULL, PRIMARY KEY (sig, day, who));

-- Limits that sites stated in their own error messages (only from users with "include site names" on).
CREATE TABLE rule_reports (host TEXT NOT NULL, field TEXT NOT NULL, rule TEXT NOT NULL, day TEXT NOT NULL, who TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (host, field, rule, day, who));
CREATE INDEX rule_reports_hf ON rule_reports (host, field);

-- What happened after a community rule was used: Undo or the site still rejecting means it may be wrong.
CREATE TABLE rule_outcomes (rule_id TEXT NOT NULL, day TEXT NOT NULL, who TEXT NOT NULL, code TEXT NOT NULL, good INTEGER NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (rule_id, day, who, code));

-- Rules served to every Uplozo install at GET /v1/rules.
CREATE TABLE community_rules (
  id TEXT PRIMARY KEY, host TEXT NOT NULL, field TEXT NOT NULL, rule TEXT NOT NULL,
  support INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL,   -- live | withdrawn | manual
  reason TEXT, created INTEGER NOT NULL, updated INTEGER NOT NULL,
  UNIQUE (host, field)
);

-- Problems per site (vague errors, couldn't fit), to spot sites that need attention.
CREATE TABLE site_errors (host TEXT NOT NULL, field TEXT NOT NULL, day TEXT NOT NULL, code TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, sample_text TEXT, PRIMARY KEY (host, field, day, code));

-- Daily totals (fixed, undo, retry, failed...) per version, to see whether a release made things better or worse.
CREATE TABLE counts_daily (day TEXT NOT NULL, key TEXT NOT NULL, version TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, key, version));

-- Reports people wrote. The email (if given) stays here and is never copied into GitHub.
CREATE TABLE feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT, created INTEGER NOT NULL, category TEXT NOT NULL, text TEXT, email TEXT,
  host TEXT, field TEXT, fix TEXT, version TEXT, browser TEXT, lang TEXT, issue_number INTEGER
);

CREATE TABLE meta (k TEXT PRIMARY KEY, v TEXT);
