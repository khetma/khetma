-- A reader who took their own name off may put it back. A name the organizer took off stays off.
ALTER TABLE parts ADD COLUMN name_barred boolean NOT NULL DEFAULT false;
