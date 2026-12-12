-- SJT's records in Cloudflare D1: one row per record, grouped by collection (orders,
-- customers, messages, sessions, productSettings, ...). The server reads and writes them through
-- the Store interface in server/types.ts (server/store-d1.ts).
--
-- Apply with: npx wrangler d1 migrations apply sjt --remote   (and --local for testing)

CREATE TABLE IF NOT EXISTS records (
  collection TEXT NOT NULL,
  id         TEXT NOT NULL,
  data       TEXT NOT NULL,             -- the record, as JSON
  version    INTEGER NOT NULL DEFAULT 1, -- goes up on every save; lets update() spot a clash
  updated_at TEXT NOT NULL,
  PRIMARY KEY (collection, id)
) WITHOUT ROWID;
