-- A person the khatmas are read for. Several khatmas can share one memorial.
CREATE TABLE memorials (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug        text NOT NULL UNIQUE,
  name        text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  gender      text NOT NULL CHECK (gender IN ('m', 'f')),
  dua         text NOT NULL DEFAULT '' CHECK (char_length(dua) <= 300),
  photo       bytea CHECK (octet_length(photo) <= 600000),
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE khatmas (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  memorial_id          uuid NOT NULL REFERENCES memorials (id) ON DELETE CASCADE,
  slug                 text NOT NULL UNIQUE,
  split                text NOT NULL CHECK (split IN ('juz', 'hizb', 'page', 'custom')),
  pages_per_part       smallint NOT NULL DEFAULT 1 CHECK (pages_per_part BETWEEN 1 AND 40),
  hold_minutes         integer NOT NULL CHECK (hold_minutes BETWEEN 60 AND 86400),
  target_date          date,
  status               text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'closed')),
  -- SHA-256 of the organizer key. The key itself is only ever in the organizer's browser.
  organizer_key_hash   bytea NOT NULL,
  created_at           timestamptz NOT NULL DEFAULT now(),
  ended_at             timestamptz
);

CREATE INDEX khatmas_memorial_idx ON khatmas (memorial_id, created_at);
-- One running khatma per person at a time.
CREATE UNIQUE INDEX khatmas_one_active_idx ON khatmas (memorial_id) WHERE status = 'active';

-- One row per part, created with the khatma. An expired claim counts as open: every query
-- compares expires_at with now(), so no background job is needed to release parts.
CREATE TABLE parts (
  khatma_id     uuid NOT NULL REFERENCES khatmas (id) ON DELETE CASCADE,
  n             smallint NOT NULL CHECK (n BETWEEN 1 AND 604),
  status        text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'claimed', 'done')),
  reader_name   text CHECK (char_length(reader_name) BETWEEN 1 AND 40),
  reader_hash   bytea,
  expires_at    timestamptz,
  extended      boolean NOT NULL DEFAULT false,
  page_offset   smallint NOT NULL DEFAULT 0,
  done_at       timestamptz,
  PRIMARY KEY (khatma_id, n),
  CHECK (status = 'open' OR (reader_name IS NOT NULL AND reader_hash IS NOT NULL)),
  CHECK (status <> 'claimed' OR expires_at IS NOT NULL)
);

-- Fixed-window counters. Keys are hashes, so no IP address is stored.
CREATE TABLE rate_limits (
  key         text PRIMARY KEY,
  hits        integer NOT NULL,
  expires_at  timestamptz NOT NULL
);
CREATE INDEX rate_limits_expiry_idx ON rate_limits (expires_at);
