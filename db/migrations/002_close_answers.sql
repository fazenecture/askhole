-- A close conclusion costs 5 points, so count them next to the wrong ones.
ALTER TABLE case_sessions ADD COLUMN close_answers INT NOT NULL DEFAULT 0;
