import { describe, expect, it } from 'vitest';
import type { ILlmAdapter } from '../../lib/llm/llm.types.js';
import { AnswerStateTypes, CaseKindTypes } from '../../types/case.types.js';
import {
  ClassifierTierTypes, type ICacheRow, type IClassifierCaseRow, type IClassifierFactRow, type IFactMatchRow,
} from '../../types/classifier.types.js';
import { ClassifierService } from './classifier.service.js';

/** Runs the real tier logic over fixed data, with the model either loaded or still loading. */
class FakeClassifierService extends ClassifierService {
  llmCalls = 0;
  learned: string[] = [];
  cached: string[] = [];

  constructor(private vector: number[] | null, private matches: IFactMatchRow[]) {
    super();
  }

  protected llm: ILlmAdapter = {
    choose: async () => {
      this.llmCalls += 1;
      return { choice: 'route', usage: { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 } };
    },
  } as unknown as ILlmAdapter;

  protected embedQuestion(): Promise<number[] | null> {
    return Promise.resolve(this.vector);
  }

  protected async fetchClassifierCaseDbById(): Promise<IClassifierCaseRow> {
    return { id: 'bus', kind: CaseKindTypes.Mystery, observation: 'The school bus is late only on Mondays.' };
  }

  protected async fetchFactsDbByCaseId(): Promise<IClassifierFactRow[]> {
    return [{ fact_id: 'route', description: 'Whether the bus route changed on Mondays', is_lead: true, is_key: false }];
  }

  protected async fetchCacheDbByNormText(): Promise<ICacheRow | null> {
    return null;
  }

  protected async insertCacheDb({ normText }: { normText: string }): Promise<void> {
    this.cached.push(normText);
  }

  protected async fetchFactMatchesDbByEmbedding(): Promise<IFactMatchRow[]> {
    return this.matches;
  }

  protected async insertLearnedPhrasingDb({ phrasing }: { phrasing: string }): Promise<void> {
    this.learned.push(phrasing);
  }
}

const ask = (service: FakeClassifierService) =>
  service.classifyQuestionService({ caseId: 'bus', question: 'Does the bus go a different way on Mondays?', revealedFactIds: [] });

describe('classifier with a cold model', () => {
  it('skips the embedding tier instead of waiting, and learns no phrasing without a vector', async () => {
    const service = new FakeClassifierService(null, [{ fact_id: 'route', similarity: 0.99 }]);
    const result = await ask(service);
    expect(result).toMatchObject({ state: AnswerStateTypes.Useful, factId: 'route', tier: ClassifierTierTypes.Llm });
    expect(service.llmCalls).toBe(1);
    expect(service.cached).toHaveLength(1);
    expect(service.learned).toHaveLength(0);
  });

  it('uses the embedding tier once the model is ready', async () => {
    const service = new FakeClassifierService([0.1, 0.2], [{ fact_id: 'route', similarity: 0.95 }]);
    const result = await ask(service);
    expect(result.tier).toBe(ClassifierTierTypes.Embedding);
    expect(service.llmCalls).toBe(0);
  });
});
