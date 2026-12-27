-- Optional sign-in with Google. An account only keeps what a browser would otherwise lose.
CREATE TABLE accounts (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  google_id   text NOT NULL UNIQUE,
  email       text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- token_hash is the SHA-256 of a secret that is only in the signed-in browser.
CREATE TABLE sessions (
  token_hash  bytea PRIMARY KEY,
  account_id  uuid NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
  expires_at  timestamptz NOT NULL
);
CREATE INDEX sessions_account_idx ON sessions (account_id);
CREATE INDEX sessions_expiry_idx ON sessions (expires_at);

-- The keys that prove what somebody may do in a khatma, encrypted with AUTH_SECRET, which is
-- not in the database. A copy of the database alone opens nothing.
CREATE TABLE saved_khatmas (
  account_id     uuid NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
  khatma_id      uuid NOT NULL REFERENCES khatmas (id) ON DELETE CASCADE,
  reader_key     bytea,
  organizer_key  bytea,
  saved_at       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, khatma_id)
);
CREATE INDEX saved_khatmas_khatma_idx ON saved_khatmas (khatma_id);

-- The public page. Its creator asks (waiting) and whoever runs the site answers. listing_rev goes
-- up with every change of what is shown, so an answer only counts for the text that was read.
ALTER TABLE khatmas
  ADD COLUMN listing text NOT NULL DEFAULT 'private' CHECK (listing IN ('private', 'waiting', 'public', 'refused')),
  ADD COLUMN listing_rev integer NOT NULL DEFAULT 0;
CREATE INDEX khatmas_listing_idx ON khatmas (listing, created_at DESC) WHERE status = 'active' AND listing <> 'private';
