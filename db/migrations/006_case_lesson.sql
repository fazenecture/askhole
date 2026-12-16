-- The point of a case, stated plainly at the top of the debrief: the trap the claim
-- sets, and a rule the player can reuse elsewhere. Required for statement cases.
ALTER TABLE cases ADD COLUMN trap TEXT;
ALTER TABLE cases ADD COLUMN rule TEXT;
