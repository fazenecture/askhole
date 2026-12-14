-- Which hints (by position in the case's hint list) a session has been shown,
-- so a hint whose fact the player already found can be skipped.
ALTER TABLE case_sessions ADD COLUMN hints_shown INT[] NOT NULL DEFAULT '{}';

-- Sessions from before this were always given hints in order.
UPDATE case_sessions SET hints_shown = ARRAY(SELECT generate_series(0, hints_used - 1)) WHERE hints_used > 0;
