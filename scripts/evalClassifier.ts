/**
 * Measures the classifier on cases/tests. Runs the real service, embedding model and Claude calls.
 * Storage is in memory, so test questions never reach the database and can't be learned as phrasings.
 *
 * Cold pass: nothing is cached or learned, so every question is judged on its own.
 * Warm pass: the same questions with different casing and punctuation, to exercise the cache tier.
 */
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { embed } from '../apps/api/src/lib/embedder.js';
import { CLAUDE_MODEL, ClaudeAdapter } from '../apps/api/src/lib/llm/claude.adapter.js';
import type { ILlmAdapter, ILlmUsage } from '../apps/api/src/lib/llm/llm.types.js';
import { normaliseText } from '../apps/api/src/lib/text.js';
import { ClassifierService } from '../apps/api/src/modules/classifier/classifier.service.js';
import { AnswerStateTypes, type ICaseFile } from '../apps/api/src/types/case.types.js';
import {
  ClassifierTierTypes,
  type ICacheReqObj,
  type ICacheRow,
  type IClassifierCaseRow,
  type IClassifierFactRow,
  type IClassifyResult,
  type IFactMatchReqObj,
  type IFactMatchRow,
  type IInsertCacheReqObj,
  type IPhrasingRow,
  type IRevealedPhrasingsReqObj,
} from '../apps/api/src/types/classifier.types.js';

interface ITestQuestion {
  question: string;
  state: AnswerStateTypes;
  factId?: string;
  revealedFactIds?: string[];
}

interface IOutcome {
  test: ITestQuestion;
  result: IClassifyResult;
  stateOk: boolean;
  ok: boolean;
}

const TARGET = 0.9;
const CONCURRENCY = 5;
/** Claude Haiku 5.5, dollars per token, prompts under 100K tokens. */
const PRICE = { input: 0.1e-6, cacheRead: 0.01e-6, cacheWrite: 0.125e-6, output: 0.5e-6 };

const casesDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../cases');

class EvalClassifierService extends ClassifierService {
  protected embedQuestion({ text }: { text: string }): Promise<number[] | null> {
    return embed({ text });
  }

  readonly usage: ILlmUsage[] = [];
  private readonly vectors: { factId: string; phrasing: string; embedding: number[] }[] = [];
  private readonly written = new Map<string, ICacheRow>();
  private cacheOn = false;

  protected llm: ILlmAdapter = {
    choose: async (req) => {
      const result = await this.claude.choose(req);
      this.usage.push(result.usage);
      return result;
    },
  };

  constructor(private readonly caseFile: ICaseFile, private readonly claude: ILlmAdapter) {
    super();
  }

  async prepare(): Promise<void> {
    for (const fact of this.caseFile.facts) {
      for (const phrasing of fact.phrasings) {
        const embedding = await embed({ text: normaliseText({ text: phrasing }) });
        this.vectors.push({ factId: fact.id, phrasing, embedding });
      }
    }
  }

  useCache(): void {
    this.cacheOn = true;
  }

  protected async fetchClassifierCaseDbById(): Promise<IClassifierCaseRow> {
    return { id: this.caseFile.id, kind: this.caseFile.kind, observation: this.caseFile.observation };
  }

  protected async fetchFactsDbByCaseId(): Promise<IClassifierFactRow[]> {
    return this.caseFile.facts.map((f) => ({
      fact_id: f.id, description: f.description, is_lead: f.isLead, is_key: f.isKey,
    }));
  }

  protected async fetchPhrasingsDbByFactIds({ factIds }: IRevealedPhrasingsReqObj): Promise<IPhrasingRow[]> {
    return this.vectors
      .filter((v) => factIds.includes(v.factId))
      .map((v) => ({ fact_id: v.factId, phrasing: v.phrasing }));
  }

  protected async fetchCacheDbByNormText({ normText }: ICacheReqObj): Promise<ICacheRow | null> {
    return this.cacheOn ? (this.written.get(normText) ?? null) : null;
  }

  protected async insertCacheDb({ normText, verdict }: IInsertCacheReqObj): Promise<void> {
    this.written.set(normText, { state: verdict.state, fact_id: verdict.factId });
  }

  protected async insertLearnedPhrasingDb(): Promise<void> {}

  protected async fetchFactMatchesDbByEmbedding({ embedding }: IFactMatchReqObj): Promise<IFactMatchRow[]> {
    const best = new Map<string, number>();
    for (const v of this.vectors) {
      const similarity = v.embedding.reduce((sum, x, i) => sum + x * embedding[i], 0);
      best.set(v.factId, Math.max(best.get(v.factId) ?? -1, similarity));
    }
    return [...best]
      .map(([fact_id, similarity]) => ({ fact_id, similarity }))
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, 2);
  }
}

const readJson = async (file: string) => JSON.parse(await readFile(file, 'utf8'));
const pct = (ok: number, all: number): string => (all ? `${((100 * ok) / all).toFixed(1)}%` : 'n/a');
const cell = (ok: number, all: number): string => `${ok}/${all}`.padStart(8) + pct(ok, all).padStart(9);

const runPass = async (
  service: EvalClassifierService, caseId: string, tests: ITestQuestion[], rewrite: (q: string) => string,
): Promise<IOutcome[]> => {
  const outcomes: IOutcome[] = [];
  let next = 0;
  const worker = async (): Promise<void> => {
    while (next < tests.length) {
      const i = next++;
      const test = tests[i];
      const result = await service.classifyQuestionService({
        caseId, question: rewrite(test.question), revealedFactIds: test.revealedFactIds ?? [],
      });
      const stateOk = result.state === test.state;
      outcomes[i] = { test, result, stateOk, ok: stateOk && result.factId === (test.factId ?? null) };
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  return outcomes;
};

const printTiers = (outcomes: IOutcome[]): void => {
  console.log(`  ${'tier'.padEnd(14)}${'right'.padStart(8)}${'accuracy'.padStart(9)}${'answered'.padStart(10)}`);
  for (const tier of [1, 2, 3, 4] as ClassifierTierTypes[]) {
    const rows = outcomes.filter((o) => o.result.tier === tier);
    const right = rows.filter((o) => o.ok).length;
    console.log(
      `  ${`${tier} ${ClassifierTierTypes[tier]}`.padEnd(14)}${cell(right, rows.length)}${pct(rows.length, outcomes.length).padStart(10)}`,
    );
  }
  const right = outcomes.filter((o) => o.ok).length;
  console.log(`  ${'all'.padEnd(14)}${cell(right, outcomes.length)}`);
};

const run = async (): Promise<void> => {
  const files = (await readdir(path.join(casesDir, 'tests'))).filter((f) => f.endsWith('.json')).sort();
  const claude = new ClaudeAdapter();
  const all: IOutcome[] = [];
  let allPassed = true;
  console.log(`Classifier accuracy. Tier 4 model: ${CLAUDE_MODEL}. Right means state and fact id both match.`);

  for (const file of files) {
    const { caseId, questions } = (await readJson(path.join(casesDir, 'tests', file))) as {
      caseId: string; questions: ITestQuestion[];
    };
    const service = new EvalClassifierService(await readJson(path.join(casesDir, `${caseId}.json`)), claude);
    await service.prepare();

    const cold = await runPass(service, caseId, questions, (q) => q);
    const usage = [...service.usage];
    service.useCache();
    const warm = await runPass(service, caseId, questions, (q) => `  ${q.toUpperCase().replace(/\?$/, '')} !! `);
    all.push(...cold);

    const right = cold.filter((o) => o.ok).length;
    const passed = right / cold.length >= TARGET;
    allPassed &&= passed;
    console.log(`\n=== ${caseId}: ${pct(right, cold.length)} (${passed ? 'PASS' : 'FAIL'}, target 90%)`);
    console.log(`\n  Cold pass, state alone right: ${pct(cold.filter((o) => o.stateOk).length, cold.length)}`);
    printTiers(cold);
    console.log('\n  Warm pass, same questions in other casing and punctuation');
    printTiers(warm);
    console.log(`  new Claude calls: ${service.usage.length - usage.length}`);

    console.log('\n  By expected state (cold)');
    for (const state of Object.values(AnswerStateTypes)) {
      const rows = cold.filter((o) => o.test.state === state);
      console.log(`  ${state.padEnd(14)}${cell(rows.filter((o) => o.ok).length, rows.length)}`);
    }

    const sum = (key: keyof ILlmUsage): number => usage.reduce((n, u) => n + u[key], 0);
    const cost =
      sum('inputTokens') * PRICE.input + sum('cacheReadTokens') * PRICE.cacheRead +
      sum('cacheWriteTokens') * PRICE.cacheWrite + sum('outputTokens') * PRICE.output;
    console.log(
      `\n  Claude (cold): ${usage.length} calls, tokens in ${sum('inputTokens')}, cache read ${sum('cacheReadTokens')}, ` +
        `cache write ${sum('cacheWriteTokens')}, out ${sum('outputTokens')}, $${cost.toFixed(5)}`,
    );

    const misses = cold.filter((o) => !o.ok);
    console.log(`\n  Misses (cold): ${misses.length}`);
    for (const { test, result } of misses) {
      console.log(
        `  - [tier ${result.tier}] "${test.question}" expected ${test.state}/${test.factId ?? '-'}, got ${result.state}/${result.factId ?? '-'}`,
      );
    }
  }

  console.log('\n=== All cases, cold pass');
  printTiers(all);
  if (!allPassed) process.exitCode = 1;
};

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
