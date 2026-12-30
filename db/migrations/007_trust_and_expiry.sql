-- trusted: made by whoever made the first khatma for this person. Only they decide about the name.
-- It used to be worked out as "the oldest one left", so deleting the first handed the name to a stranger.
ALTER TABLE khatmas ADD COLUMN trusted boolean NOT NULL DEFAULT false;
UPDATE khatmas k SET trusted = true
WHERE NOT EXISTS (SELECT 1 FROM khatmas e WHERE e.memorial_id = k.memorial_id AND (e.created_at, e.id) < (k.created_at, k.id));

-- was_public: strangers have had this link, even if it is private again now.
ALTER TABLE khatmas ADD COLUMN was_public boolean NOT NULL DEFAULT false;
UPDATE khatmas SET was_public = true WHERE listing = 'public';

-- Finds claims that ran out long ago, whose names are erased.
CREATE INDEX parts_claim_end_idx ON parts (expires_at) WHERE status = 'claimed';
