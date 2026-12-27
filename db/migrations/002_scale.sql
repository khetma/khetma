-- How many people read a finished khatma. Counted once, when it completes, so a memorial page
-- doesn't count every part of every khatma again on each visit.
ALTER TABLE khatmas ADD COLUMN readers integer;

UPDATE khatmas k
SET readers = (SELECT count(DISTINCT (p.reader_hash, p.reader_name)) FROM parts p WHERE p.khatma_id = k.id)
WHERE k.status = 'completed';
