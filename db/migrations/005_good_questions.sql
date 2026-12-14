-- Statement cases are defined by a set of good questions: each lead fact names the
-- question a sharp person would ask, and why it matters. Shown in the debrief.
ALTER TABLE case_facts ADD COLUMN good_question TEXT;
ALTER TABLE case_facts ADD COLUMN why TEXT;
