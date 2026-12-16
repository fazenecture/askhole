import { Db } from '../../lib/db.js';
import { AnswerStateTypes } from '../../types/case.types.js';
import {
  SessionStatusTypes,
  type ICaseIdReqObj,
  type IGoodQuestionRow,
  type ICheckHunchesReqObj,
  type IEndSessionReqObj,
  type IFlagReqObj,
  type IHunchRow,
  type IIdRow,
  type IInsertHunchReqObj,
  type IInsertQuestionReqObj,
  type IInsertSessionReqObj,
  type IOthersReqObj,
  type IOthersRow,
  type IQuestionReqObj,
  type ISessionFactReqObj,
  type ISessionFactRow,
  type ISessionLockRow,
  type ISessionQuestionRow,
  type ISessionReqObj,
  type ISessionRow,
  type IShowHintReqObj,
  type IUserReqObj,
} from '../../types/session.types.js';

export class SessionDb extends Db {
  protected async fetchPublishedCaseDbById({ caseId }: IOthersReqObj): Promise<IIdRow | null> {
    const sql = this.format({
      sql: 'SELECT id FROM cases WHERE id = %L AND is_published = TRUE',
      values: [caseId],
    });
    const rows = await this.query<IIdRow>({ sql });
    return rows[0] ?? null;
  }

  protected async fetchAnonymousUserDbById({ userId }: IUserReqObj): Promise<IIdRow | null> {
    const sql = this.format({
      sql: 'SELECT id FROM users WHERE id = %L AND is_anonymous = TRUE',
      values: [userId],
    });
    const rows = await this.query<IIdRow>({ sql });
    return rows[0] ?? null;
  }

  protected async insertAnonymousUserDb(): Promise<IIdRow> {
    const sql = this.format({ sql: 'INSERT INTO users (is_anonymous) VALUES (TRUE) RETURNING id' });
    const rows = await this.query<IIdRow>({ sql });
    return rows[0];
  }

  protected async insertSessionDb({ caseId, userId, coachingOn }: IInsertSessionReqObj): Promise<IIdRow> {
    const sql = this.format({
      sql: 'INSERT INTO case_sessions (case_id, user_id, coaching_on) VALUES (%L, %L, %L) RETURNING id',
      values: [caseId, userId, coachingOn],
    });
    const rows = await this.query<IIdRow>({ sql });
    return rows[0];
  }

  protected async fetchSessionDbById({ sessionId }: ISessionReqObj): Promise<ISessionRow | null> {
    const sql = this.format({
      sql: `SELECT s.id, s.user_id, s.case_id, s.status, s.hints_used, s.wrong_answers, s.close_answers, s.score,
              c.title, c.kind, c.par, c.observation, c.hidden_cause, c.rubric, c.hints, c.ideal_path, c.trap, c.rule,
              (SELECT count(*)::int FROM case_facts f WHERE f.case_id = c.id AND f.is_lead) AS good_total
            FROM case_sessions s JOIN cases c ON c.id = s.case_id WHERE s.id = %L`,
      values: [sessionId],
    });
    const rows = await this.query<ISessionRow>({ sql });
    return rows[0] ?? null;
  }

  /** Only useful inside a transaction: makes other writers to this session wait for it to finish. */
  protected async lockSessionDbById({ sessionId }: ISessionReqObj): Promise<ISessionLockRow | null> {
    const sql = this.format({
      sql: 'SELECT status, hints_used, hints_shown, wrong_answers, close_answers FROM case_sessions WHERE id = %L FOR UPDATE',
      values: [sessionId],
    });
    const rows = await this.query<ISessionLockRow>({ sql });
    return rows[0] ?? null;
  }

  /** Lead facts in case order. For statement cases these are the good questions. */
  protected async fetchGoodQuestionsDbByCaseId({ caseId }: ICaseIdReqObj): Promise<IGoodQuestionRow[]> {
    const sql = this.format({
      sql: `SELECT fact_id, good_question, why, answer_text FROM case_facts
            WHERE case_id = %L AND is_lead ORDER BY sort_order ASC`,
      values: [caseId],
    });
    return this.query<IGoodQuestionRow>({ sql });
  }

  protected async fetchQuestionsDbBySessionId({ sessionId }: ISessionReqObj): Promise<ISessionQuestionRow[]> {
    const sql = this.format({
      sql: `SELECT q.id, q.seq, q.question_no, q.parent_no, q.raw_text, q.state, q.fact_id, f.answer_text, f.is_key
            FROM session_questions q
            JOIN case_sessions s ON s.id = q.session_id
            LEFT JOIN case_facts f ON f.case_id = s.case_id AND f.fact_id = q.fact_id
            WHERE q.session_id = %L ORDER BY q.seq ASC`,
      values: [sessionId],
    });
    return this.query<ISessionQuestionRow>({ sql });
  }

  protected async fetchQuestionDbBySeq({ sessionId, seq }: IQuestionReqObj): Promise<IIdRow | null> {
    const sql = this.format({
      sql: 'SELECT id FROM session_questions WHERE session_id = %L AND seq = %L',
      values: [sessionId, seq],
    });
    const rows = await this.query<IIdRow>({ sql });
    return rows[0] ?? null;
  }

  protected async insertQuestionDb({
    sessionId, seq, questionNo, parentNo, question, state, factId, tier,
  }: IInsertQuestionReqObj): Promise<void> {
    const sql = this.format({
      sql: `INSERT INTO session_questions (session_id, seq, question_no, parent_no, raw_text, state, fact_id, tier)
            VALUES (%L, %L, %L, %L, %L, %L, %L, %L)`,
      values: [sessionId, seq, questionNo, parentNo, question, state, factId, tier],
    });
    await this.query({ sql });
  }

  protected async fetchSessionFactDbById({ caseId, factId }: ISessionFactReqObj): Promise<ISessionFactRow | null> {
    const sql = this.format({
      sql: `SELECT fact_id, answer_text, short_fact, tests_words
            FROM case_facts WHERE case_id = %L AND fact_id = %L`,
      values: [caseId, factId],
    });
    const rows = await this.query<ISessionFactRow>({ sql });
    return rows[0] ?? null;
  }

  protected async fetchHunchesDbBySessionId({ sessionId }: ISessionReqObj): Promise<IHunchRow[]> {
    const sql = this.format({
      sql: 'SELECT id, hunch_text, checked_by_no FROM session_hunches WHERE session_id = %L ORDER BY id ASC',
      values: [sessionId],
    });
    return this.query<IHunchRow>({ sql });
  }

  protected async insertHunchDb({ sessionId, hunchText }: IInsertHunchReqObj): Promise<IIdRow> {
    const sql = this.format({
      sql: 'INSERT INTO session_hunches (session_id, hunch_text) VALUES (%L, %L) RETURNING id',
      values: [sessionId, hunchText],
    });
    const rows = await this.query<IIdRow>({ sql });
    return rows[0];
  }

  protected async updateHunchesDbChecked({ hunchIds, questionNo }: ICheckHunchesReqObj): Promise<void> {
    const sql = this.format({
      sql: 'UPDATE session_hunches SET checked_by_no = %L WHERE id IN (%L)',
      values: [questionNo, hunchIds],
    });
    await this.query({ sql });
  }

  /** Records a hint as shown and charges for it. Run under lockSessionDbById. */
  protected async updateHintsDbShown({ sessionId, hintIndex }: IShowHintReqObj): Promise<void> {
    const sql = this.format({
      sql: `UPDATE case_sessions SET hints_used = hints_used + 1, hints_shown = array_append(hints_shown, %L::int)
            WHERE id = %L`,
      values: [hintIndex, sessionId],
    });
    await this.query({ sql });
  }

  /** Returns the new number of wrong answers, or null when the case is over. */
  protected async updateWrongAnswersDb({ sessionId }: ISessionReqObj): Promise<number | null> {
    const sql = this.format({
      sql: `UPDATE case_sessions SET wrong_answers = wrong_answers + 1
            WHERE id = %L AND status = %L RETURNING wrong_answers`,
      values: [sessionId, SessionStatusTypes.Active],
    });
    const rows = await this.query<{ wrong_answers: number }>({ sql });
    return rows[0]?.wrong_answers ?? null;
  }

  /** Returns the new number of close answers, or null when the case is over. */
  protected async updateCloseAnswersDb({ sessionId }: ISessionReqObj): Promise<number | null> {
    const sql = this.format({
      sql: `UPDATE case_sessions SET close_answers = close_answers + 1
            WHERE id = %L AND status = %L RETURNING close_answers`,
      values: [sessionId, SessionStatusTypes.Active],
    });
    const rows = await this.query<{ close_answers: number }>({ sql });
    return rows[0]?.close_answers ?? null;
  }

  /** Returns false when the case was already over. */
  protected async updateSessionDbEnded({ sessionId, status, score }: IEndSessionReqObj): Promise<boolean> {
    const sql = this.format({
      sql: `UPDATE case_sessions SET status = %L, score = %L, ended_at = now()
            WHERE id = %L AND status = %L RETURNING id`,
      values: [status, score, sessionId, SessionStatusTypes.Active],
    });
    const rows = await this.query<IIdRow>({ sql });
    return rows.length > 0;
  }

  /** Flagging the same answer again does nothing. */
  protected async insertFlagDb({ questionId }: IFlagReqObj): Promise<void> {
    const sql = this.format({
      sql: `INSERT INTO answer_flags (question_id)
            SELECT %L WHERE NOT EXISTS (SELECT 1 FROM answer_flags WHERE question_id = %L)`,
      values: [questionId, questionId],
    });
    await this.query({ sql });
  }

  protected async fetchOthersDbByCaseId({ caseId }: IOthersReqObj): Promise<IOthersRow> {
    const sql = this.format({
      sql: `SELECT COUNT(*)::int AS solves,
              percentile_cont(0.5) WITHIN GROUP (ORDER BY asked) AS median_questions
            FROM (
              SELECT COUNT(q.id) FILTER (WHERE q.state IN (%L)) AS asked
              FROM case_sessions s LEFT JOIN session_questions q ON q.session_id = s.id
              WHERE s.case_id = %L AND s.status = %L GROUP BY s.id
            ) solved`,
      values: [[AnswerStateTypes.Useful, AnswerStateTypes.NoLead], caseId, SessionStatusTypes.Solved],
    });
    const rows = await this.query<IOthersRow>({ sql });
    return rows[0];
  }
}
