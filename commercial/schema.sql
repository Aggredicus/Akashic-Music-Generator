CREATE TABLE IF NOT EXISTS pending (
 token_hash TEXT PRIMARY KEY, purchase_id TEXT NOT NULL,
 license_cipher TEXT NOT NULL, expires INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
 token_hash TEXT PRIMARY KEY, purchase_id TEXT NOT NULL,
 license_cipher TEXT NOT NULL, created INTEGER NOT NULL, expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_purchase ON sessions(purchase_id,created);
CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires);
CREATE INDEX IF NOT EXISTS pending_expiry ON pending(expires);
CREATE TABLE IF NOT EXISTS limits (
 k TEXT NOT NULL, bucket INTEGER NOT NULL, n INTEGER NOT NULL, PRIMARY KEY(k,bucket)
);
