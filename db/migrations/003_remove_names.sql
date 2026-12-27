-- A reader's name can be removed on request while the part still counts as read, so only the
-- hash has to stay. (This was one check for both.)
ALTER TABLE parts DROP CONSTRAINT parts_check;
ALTER TABLE parts ADD CONSTRAINT parts_held_check CHECK (status = 'open' OR reader_hash IS NOT NULL);
