-- A case is either a mystery (find why something odd happens) or a statement (question what someone told you).
ALTER TABLE cases ADD COLUMN kind TEXT NOT NULL DEFAULT 'mystery';
