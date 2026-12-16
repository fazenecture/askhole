import { Db } from '../../lib/db.js';
import type {
  ICaseFileReqObj,
  ICaseReqObj,
  ICaseRow,
  IDeleteFactsReqObj,
  IInsertFactReqObj,
  IInsertPhrasingReqObj,
} from '../../types/case.types.js';

export class CaseDb extends Db {
  protected async fetchCasesDbPublished(): Promise<ICaseRow[]> {
    const sql = this.format({
      sql: `SELECT c.*, (SELECT count(*)::int FROM case_facts f WHERE f.case_id = c.id AND f.is_lead) AS good_total
            FROM cases c WHERE c.is_published = TRUE ORDER BY (c.kind = 'statement') DESC, c.created_at ASC`,
    });
    return this.query<ICaseRow>({ sql });
  }

  protected async fetchCaseDbById({ caseId }: ICaseReqObj): Promise<ICaseRow | null> {
    const sql = this.format({ sql: `SELECT c.*, (SELECT count(*)::int FROM case_facts f WHERE f.case_id = c.id AND f.is_lead) AS good_total FROM cases c WHERE c.id = %L`, values: [caseId] });
    const rows = await this.query<ICaseRow>({ sql });
    return rows[0] ?? null;
  }

  protected async upsertCaseDb({ caseFile }: ICaseFileReqObj): Promise<void> {
    const c = caseFile;
    const sql = this.format({
      sql: `INSERT INTO cases (id, title, kind, category, difficulty, par, observation, role_line, short_label,
              hidden_cause, trap, rule, rubric, hints, ideal_path, is_published)
            VALUES (%L, %L, %L, %L, %L, %L, %L, %L, %L, %L, %L, %L, %L::jsonb, %L::jsonb, %L::jsonb, %L)
            ON CONFLICT (id) DO UPDATE SET
              title = EXCLUDED.title, kind = EXCLUDED.kind, category = EXCLUDED.category, difficulty = EXCLUDED.difficulty,
              par = EXCLUDED.par, observation = EXCLUDED.observation, role_line = EXCLUDED.role_line,
              short_label = EXCLUDED.short_label, hidden_cause = EXCLUDED.hidden_cause,
              trap = EXCLUDED.trap, rule = EXCLUDED.rule,
              rubric = EXCLUDED.rubric, hints = EXCLUDED.hints, ideal_path = EXCLUDED.ideal_path,
              is_published = EXCLUDED.is_published, updated_at = now()`,
      values: [
        c.id, c.title, c.kind, c.category, c.difficulty, c.par, c.observation, c.roleLine, c.shortLabel,
        c.hiddenCause, c.trap ?? null, c.rule ?? null, JSON.stringify(c.rubric), JSON.stringify(c.hints), JSON.stringify(c.idealPath),
        c.published,
      ],
    });
    await this.query({ sql });
  }

  /** Removes facts that are no longer in the case file, along with their phrasings. */
  protected async deleteFactsDbNotIn({ caseId, keepFactIds }: IDeleteFactsReqObj): Promise<void> {
    const sql = this.format({
      sql: 'DELETE FROM case_facts WHERE case_id = %L AND fact_id NOT IN (%L)',
      values: [caseId, keepFactIds],
    });
    await this.query({ sql });
  }

  /** Leaves phrasings learned from players in place. */
  protected async deleteSeedPhrasingsDbByCaseId({ caseId }: ICaseReqObj): Promise<void> {
    const sql = this.format({
      sql: "DELETE FROM fact_phrasings WHERE case_id = %L AND source = 'seed'",
      values: [caseId],
    });
    await this.query({ sql });
  }

  protected async deleteCacheDbByCaseId({ caseId }: ICaseReqObj): Promise<void> {
    const sql = this.format({ sql: 'DELETE FROM classifier_cache WHERE case_id = %L', values: [caseId] });
    await this.query({ sql });
  }

  protected async upsertFactDb({ caseId, fact, sortOrder }: IInsertFactReqObj): Promise<void> {
    const sql = this.format({
      sql: `INSERT INTO case_facts (case_id, fact_id, description, answer_text, short_fact, is_lead, is_key,
              good_question, why, tests_words, sort_order)
            VALUES (%L, %L, %L, %L, %L, %L, %L, %L, %L, %L::jsonb, %L)
            ON CONFLICT (case_id, fact_id) DO UPDATE SET
              description = EXCLUDED.description, answer_text = EXCLUDED.answer_text,
              short_fact = EXCLUDED.short_fact, is_lead = EXCLUDED.is_lead, is_key = EXCLUDED.is_key,
              good_question = EXCLUDED.good_question, why = EXCLUDED.why,
              tests_words = EXCLUDED.tests_words, sort_order = EXCLUDED.sort_order`,
      values: [
        caseId, fact.id, fact.description, fact.answer, fact.shortFact, fact.isLead, fact.isKey,
        fact.goodQuestion ?? null, fact.why ?? null, JSON.stringify(fact.tests), sortOrder,
      ],
    });
    await this.query({ sql });
  }

  protected async insertPhrasingDb({ caseId, factId, phrasing, embedding }: IInsertPhrasingReqObj): Promise<void> {
    const sql = this.format({
      sql: `INSERT INTO fact_phrasings (case_id, fact_id, phrasing, embedding)
            VALUES (%L, %L, %L, %L::extensions.vector)`,
      values: [caseId, factId, phrasing, JSON.stringify(embedding)],
    });
    await this.query({ sql });
  }
}
