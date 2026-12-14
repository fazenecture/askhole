import { embedIfReady } from '../../lib/embedder.js';
import { ClaudeAdapter } from '../../lib/llm/claude.adapter.js';
import type { ILlmAdapter } from '../../lib/llm/llm.types.js';
import { ClassifierTierTypes, type IClassifyReqObj, type IClassifyResult } from '../../types/classifier.types.js';
import { CaseNotFoundError } from '../case/case.service.js';
import { ClassifierHelper } from './classifier.helper.js';

export class ClassifierService extends ClassifierHelper {
  protected llm: ILlmAdapter = new ClaudeAdapter();

  /** Null while the model is still loading on a cold server; the embedding tier is then skipped. */
  protected embedQuestion({ text }: { text: string }): Promise<number[] | null> {
    return embedIfReady({ text });
  }

  /** Runs the tiers cheapest first and stops at the first one that is sure. */
  async classifyQuestionService({ caseId, question, revealedFactIds }: IClassifyReqObj): Promise<IClassifyResult> {
    const found = await this.fetchClassifierCaseDbById({ caseId });
    if (!found) throw new CaseNotFoundError(`Case ${caseId} not found`);
    const { observation, kind } = found;
    const normText = this.normaliseQuestion({ text: question });

    const ruled = this.matchRules({ normText, observation });
    if (ruled) return { ...ruled, tier: ClassifierTierTypes.Rules };

    if (revealedFactIds.length) {
      const phrasings = await this.fetchPhrasingsDbByFactIds({ caseId, factIds: revealedFactIds });
      const repeated = this.matchRevealed({ normText, phrasings });
      if (repeated) return { ...repeated, tier: ClassifierTierTypes.Rules };
    }

    const cached = await this.fetchCacheDbByNormText({ caseId, normText });
    if (cached) {
      const verdict = { state: cached.state, factId: cached.fact_id };
      return this.applyRepeat({ verdict, tier: ClassifierTierTypes.Cache, revealedFactIds });
    }

    const [facts, embedding] = await Promise.all([this.fetchFactsDbByCaseId({ caseId }), this.embedQuestion({ text: normText })]);
    if (embedding) {
      const matches = await this.fetchFactMatchesDbByEmbedding({ caseId, embedding });
      const matched = this.pickEmbeddingMatch({ normText, matches, facts });
      if (matched) return this.applyRepeat({ verdict: matched, tier: ClassifierTierTypes.Embedding, revealedFactIds });
    }

    const { choice } = await this.llm.choose({
      system: this.buildClassifierPrompt({ kind, observation, facts }),
      user: `<question>${question}</question>`,
      options: this.buildClassifierOptions({ facts }),
    });
    const verdict = this.toVerdict({ match: choice, facts });
    await this.insertCacheDb({ caseId, normText, verdict });
    if (verdict.factId && embedding) {
      await this.insertLearnedPhrasingDb({ caseId, factId: verdict.factId, phrasing: normText, embedding });
    }
    return this.applyRepeat({ verdict, tier: ClassifierTierTypes.Llm, revealedFactIds });
  }
}
