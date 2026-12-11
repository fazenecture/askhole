import { Db } from '../../lib/db.js';
import type {
  ICaseFileReqObj,
  ICaseReqObj,
  ICaseRow,
  IInsertFactReqObj,
  IInsertPhrasingReqObj,
} from '../../types/case.types.js';

export class CaseDb extends Db {
  protected async fetchCasesDbPublished(): Promise<ICaseRow[]> {
    const sql = this.format({
      sql: 'SELECT * FROM cases WHERE is_published = TRUE ORDER BY created_at ASC',
    });
    return this.query<ICaseRow>({ sql });
  }

  protected async fetchCaseDbById({ caseId }: ICaseReqObj): Promise<ICaseRow | null> {
    const sql = this.format({ sql: 'SELECT * FROM cases WHERE id = %L', values: [caseId] });
    const rows = await this.query<ICaseRow>({ sql });
    return rows[0] ?? null;
  }

  protected async upsertCaseDb({ caseFile }: ICaseFileReqObj): Promise<void> {
    const c = caseFile;
    const sql = this.format({
      sql: `INSERT INTO cases (id, title, category, difficulty, par, observation, role_line, short_label,
              hidden_cause, rubric, hints, ideal_path, is_published)
            VALUES (%L, %L, %L, %L, %L, %L, %L, %L, %L, %L::jsonb, %L::jsonb, %L::jsonb, %L)
            ON CONFLICT (id) DO UPDATE SET
              title = EXCLUDED.title, category = EXCLUDED.category, difficulty = EXCLUDED.difficulty,
              par = EXCLUDED.par, observation = EXCLUDED.observation, role_line = EXCLUDED.role_line,
              short_label = EXCLUDED.short_label, hidden_cause = EXCLUDED.hidden_cause,
              rubric = EXCLUDED.rubric, hints = EXCLUDED.hints, ideal_path = EXCLUDED.ideal_path,
              is_published = EXCLUDED.is_published, updated_at = now()`,
      values: [
        c.id, c.title, c.category, c.difficulty, c.par, c.observation, c.roleLine, c.shortLabel,
        c.hiddenCause, JSON.stringify(c.rubric), JSON.stringify(c.hints), JSON.stringify(c.idealPath),
        c.published,
      ],
    });
    await this.query({ sql });
  }

  protected async deleteFactsDbByCaseId({ caseId }: ICaseReqObj): Promise<void> {
    const sql = this.format({ sql: 'DELETE FROM case_facts WHERE case_id = %L', values: [caseId] });
    await this.query({ sql });
  }

  protected async insertFactDb({ caseId, fact, sortOrder }: IInsertFactReqObj): Promise<void> {
    const sql = this.format({
      sql: `INSERT INTO case_facts (case_id, fact_id, description, answer_text, short_fact, is_lead, is_key,
              tests_words, sort_order)
            VALUES (%L, %L, %L, %L, %L, %L, %L, %L::jsonb, %L)`,
      values: [
        caseId, fact.id, fact.description, fact.answer, fact.shortFact, fact.isLead, fact.isKey,
        JSON.stringify(fact.tests), sortOrder,
      ],
    });
    await this.query({ sql });
  }

  protected async insertPhrasingDb({ caseId, factId, phrasing }: IInsertPhrasingReqObj): Promise<void> {
    const sql = this.format({
      sql: 'INSERT INTO fact_phrasings (case_id, fact_id, phrasing) VALUES (%L, %L, %L)',
      values: [caseId, factId, phrasing],
    });
    await this.query({ sql });
  }
}
