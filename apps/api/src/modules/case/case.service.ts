import { embed } from '../../lib/embedder.js';
import { normaliseText } from '../../lib/text.js';
import { CaseHelper } from './case.helper.js';
import type { ICaseReqObj, IParseCaseFileReqObj, IPublicCase } from '../../types/case.types.js';

export class CaseNotFoundError extends Error {}

export class CaseService extends CaseHelper {
  protected async fetchCasesService(): Promise<IPublicCase[]> {
    const rows = await this.fetchCasesDbPublished();
    return rows.map((row) => this.toPublicCase({ row }));
  }

  protected async fetchCaseService({ caseId }: ICaseReqObj): Promise<IPublicCase> {
    const row = await this.fetchCaseDbById({ caseId });
    if (!row || !row.is_published) throw new CaseNotFoundError(`Case ${caseId} not found`);
    return this.toPublicCase({ row });
  }

  /** Validates a case file and writes it with its facts and seed phrasings. Used by the loader. */
  async loadCaseFileService({ raw }: IParseCaseFileReqObj): Promise<{ caseId: string; facts: number }> {
    const caseFile = this.parseCaseFile({ raw });
    await this.upsertCaseDb({ caseFile });
    await this.deleteFactsDbNotIn({ caseId: caseFile.id, keepFactIds: caseFile.facts.map((f) => f.id) });
    await this.deleteSeedPhrasingsDbByCaseId({ caseId: caseFile.id });
    // Facts may have changed, so old verdicts can't be trusted.
    await this.deleteCacheDbByCaseId({ caseId: caseFile.id });
    for (const [sortOrder, fact] of caseFile.facts.entries()) {
      await this.upsertFactDb({ caseId: caseFile.id, fact, sortOrder });
      for (const phrasing of fact.phrasings) {
        const embedding = await embed({ text: normaliseText({ text: phrasing }) });
        await this.insertPhrasingDb({ caseId: caseFile.id, factId: fact.id, phrasing, embedding });
      }
    }
    return { caseId: caseFile.id, facts: caseFile.facts.length };
  }
}
