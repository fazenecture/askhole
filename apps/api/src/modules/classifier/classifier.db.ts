import { Db } from '../../lib/db.js';
import {
  PhrasingSourceTypes,
  type ICacheReqObj,
  type ICacheRow,
  type IClassifierCaseReqObj,
  type IClassifierCaseRow,
  type IClassifierFactRow,
  type IFactMatchReqObj,
  type IFactMatchRow,
  type IInsertCacheReqObj,
  type IInsertLearnedPhrasingReqObj,
  type IPhrasingRow,
  type IRevealedPhrasingsReqObj,
} from '../../types/classifier.types.js';

export class ClassifierDb extends Db {
  /** Selects only what the classifier may see. The hidden cause must never be added here. */
  protected async fetchClassifierCaseDbById({ caseId }: IClassifierCaseReqObj): Promise<IClassifierCaseRow | null> {
    const sql = this.format({
      sql: 'SELECT id, kind, observation FROM cases WHERE id = %L AND is_published = TRUE',
      values: [caseId],
    });
    const rows = await this.query<IClassifierCaseRow>({ sql });
    return rows[0] ?? null;
  }

  protected async fetchFactsDbByCaseId({ caseId }: IClassifierCaseReqObj): Promise<IClassifierFactRow[]> {
    const sql = this.format({
      sql: `SELECT fact_id, description, is_lead, is_key
            FROM case_facts WHERE case_id = %L ORDER BY sort_order ASC`,
      values: [caseId],
    });
    return this.query<IClassifierFactRow>({ sql });
  }

  protected async fetchPhrasingsDbByFactIds({ caseId, factIds }: IRevealedPhrasingsReqObj): Promise<IPhrasingRow[]> {
    const sql = this.format({
      sql: 'SELECT fact_id, phrasing FROM fact_phrasings WHERE case_id = %L AND fact_id IN (%L)',
      values: [caseId, factIds],
    });
    return this.query<IPhrasingRow>({ sql });
  }

  /** Reads a cached verdict and counts the hit in one statement. */
  protected async fetchCacheDbByNormText({ caseId, normText }: ICacheReqObj): Promise<ICacheRow | null> {
    const sql = this.format({
      sql: `UPDATE classifier_cache SET hits = hits + 1
            WHERE case_id = %L AND norm_text = %L RETURNING state, fact_id`,
      values: [caseId, normText],
    });
    const rows = await this.query<ICacheRow>({ sql });
    return rows[0] ?? null;
  }

  protected async insertCacheDb({ caseId, normText, verdict }: IInsertCacheReqObj): Promise<void> {
    const sql = this.format({
      sql: `INSERT INTO classifier_cache (case_id, norm_text, state, fact_id) VALUES (%L, %L, %L, %L)
            ON CONFLICT (case_id, norm_text) DO NOTHING`,
      values: [caseId, normText, verdict.state, verdict.factId],
    });
    await this.query({ sql });
  }

  /** Best phrasing per fact, two closest facts first. Vectors are unit length, so this is cosine similarity. */
  protected async fetchFactMatchesDbByEmbedding({ caseId, embedding }: IFactMatchReqObj): Promise<IFactMatchRow[]> {
    const sql = this.format({
      sql: `SELECT fact_id, MAX(1 - (embedding OPERATOR(extensions.<=>) %L::extensions.vector)) AS similarity
            FROM fact_phrasings WHERE case_id = %L AND embedding IS NOT NULL
            GROUP BY fact_id ORDER BY similarity DESC LIMIT 2`,
      values: [JSON.stringify(embedding), caseId],
    });
    return this.query<IFactMatchRow>({ sql });
  }

  protected async insertLearnedPhrasingDb({
    caseId, factId, phrasing, embedding,
  }: IInsertLearnedPhrasingReqObj): Promise<void> {
    const sql = this.format({
      sql: `INSERT INTO fact_phrasings (case_id, fact_id, phrasing, source, embedding)
            SELECT %L, %L, %L, %L, %L::extensions.vector
            WHERE NOT EXISTS (SELECT 1 FROM fact_phrasings WHERE case_id = %L AND phrasing = %L)`,
      values: [caseId, factId, phrasing, PhrasingSourceTypes.Model, JSON.stringify(embedding), caseId, phrasing],
    });
    await this.query({ sql });
  }
}
