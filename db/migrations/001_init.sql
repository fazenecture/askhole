-- Askhole initial schema. Applied to Supabase project askhole (kleefkillwxzqruruxlz) as migration "init".
CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

CREATE TABLE cases (
  id            TEXT PRIMARY KEY,
  title         TEXT NOT NULL,
  category      TEXT NOT NULL,
  difficulty    TEXT NOT NULL,
  par           INT  NOT NULL,
  observation   TEXT NOT NULL,
  role_line     TEXT NOT NULL,
  short_label   TEXT NOT NULL,
  hidden_cause  TEXT NOT NULL,
  rubric        JSONB NOT NULL,
  hints         JSONB NOT NULL,
  ideal_path    JSONB NOT NULL,
  is_published  BOOLEAN NOT NULL DEFAULT FALSE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE case_facts (
  case_id       TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  fact_id       TEXT NOT NULL,
  description   TEXT NOT NULL,
  answer_text   TEXT NOT NULL,
  short_fact    TEXT NOT NULL,
  is_lead       BOOLEAN NOT NULL,
  is_key        BOOLEAN NOT NULL DEFAULT FALSE,
  tests_words   JSONB NOT NULL DEFAULT '[]',
  sort_order    INT NOT NULL,
  PRIMARY KEY (case_id, fact_id)
);

CREATE TABLE fact_phrasings (
  id            BIGSERIAL PRIMARY KEY,
  case_id       TEXT NOT NULL,
  fact_id       TEXT NOT NULL,
  phrasing      TEXT NOT NULL,
  source        TEXT NOT NULL DEFAULT 'seed',
  embedding     extensions.vector(384),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (case_id, fact_id) REFERENCES case_facts(case_id, fact_id) ON DELETE CASCADE
);
CREATE INDEX fact_phrasings_case_idx ON fact_phrasings(case_id, fact_id);

CREATE TABLE daily_cases (
  day_number    INT PRIMARY KEY,
  case_id       TEXT NOT NULL REFERENCES cases(id),
  play_date     DATE NOT NULL UNIQUE
);
CREATE INDEX daily_cases_case_idx ON daily_cases(case_id);

CREATE TABLE users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email         TEXT UNIQUE,
  is_anonymous  BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE case_sessions (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES users(id),
  case_id       TEXT NOT NULL REFERENCES cases(id),
  status        TEXT NOT NULL DEFAULT 'active',
  coaching_on   BOOLEAN NOT NULL DEFAULT FALSE,
  hints_used    INT NOT NULL DEFAULT 0,
  wrong_answers INT NOT NULL DEFAULT 0,
  score         INT,
  started_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at      TIMESTAMPTZ
);
CREATE INDEX case_sessions_user_idx ON case_sessions(user_id);
CREATE INDEX case_sessions_case_idx ON case_sessions(case_id);

CREATE TABLE session_questions (
  id            BIGSERIAL PRIMARY KEY,
  session_id    UUID NOT NULL REFERENCES case_sessions(id) ON DELETE CASCADE,
  seq           INT NOT NULL,
  question_no   INT,
  parent_no     INT,
  raw_text      TEXT NOT NULL,
  state         TEXT NOT NULL,
  fact_id       TEXT,
  tier          INT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX session_questions_session_idx ON session_questions(session_id);

CREATE TABLE session_hunches (
  id            BIGSERIAL PRIMARY KEY,
  session_id    UUID NOT NULL REFERENCES case_sessions(id) ON DELETE CASCADE,
  hunch_text    TEXT NOT NULL,
  checked_by_no INT
);
CREATE INDEX session_hunches_session_idx ON session_hunches(session_id);

CREATE TABLE answer_flags (
  id            BIGSERIAL PRIMARY KEY,
  question_id   BIGINT NOT NULL REFERENCES session_questions(id) ON DELETE CASCADE,
  status        TEXT NOT NULL DEFAULT 'open',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX answer_flags_question_idx ON answer_flags(question_id);

CREATE TABLE classifier_cache (
  case_id       TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  norm_text     TEXT NOT NULL,
  state         TEXT NOT NULL,
  fact_id       TEXT,
  hits          INT NOT NULL DEFAULT 1,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (case_id, norm_text)
);

-- Supabase exposes the public schema through its REST API. The app talks to Postgres
-- only from our server, so lock every table: RLS on, no policies, no public access.
ALTER TABLE cases              ENABLE ROW LEVEL SECURITY;
ALTER TABLE case_facts         ENABLE ROW LEVEL SECURITY;
ALTER TABLE fact_phrasings     ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_cases        ENABLE ROW LEVEL SECURITY;
ALTER TABLE users              ENABLE ROW LEVEL SECURITY;
ALTER TABLE case_sessions      ENABLE ROW LEVEL SECURITY;
ALTER TABLE session_questions  ENABLE ROW LEVEL SECURITY;
ALTER TABLE session_hunches    ENABLE ROW LEVEL SECURITY;
ALTER TABLE answer_flags       ENABLE ROW LEVEL SECURITY;
ALTER TABLE classifier_cache   ENABLE ROW LEVEL SECURITY;
