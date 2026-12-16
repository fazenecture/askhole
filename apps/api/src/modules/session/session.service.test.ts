import { beforeEach, describe, expect, it } from 'vitest';
import type { IDbTransactionReqObj } from '../../lib/db.js';
import { LlmUnavailableError, type ILlmChooseReqObj } from '../../lib/llm/llm.types.js';
import { AnswerStateTypes, CaseKindTypes } from '../../types/case.types.js';
import {
  ErrorCodeTypes,
  GradeTypes,
  SessionStatusTypes,
  type IEndSessionReqObj,
  type IFlagReqObj,
  type IHunchRow,
  type IQuestionReqObj,
  type ISessionQuestionRow,
  type ISessionRow,
} from '../../types/session.types.js';
import {
  MAX_ATTEMPTS,
  MAX_COUNTED_QUESTIONS,
  SessionConflictError,
  SessionNotFoundError,
  SessionService,
} from './session.service.js';
import { ClassifierTierTypes } from '../../types/classifier.types.js';

const SESSION_ID = 's';

/** The real grading and scoring, with one session held in memory and a scripted model. */
class FakeSessionService extends SessionService {
  row: ISessionRow = {
    id: SESSION_ID, user_id: 'u', case_id: 'bus', status: SessionStatusTypes.Active, hints_used: 0, wrong_answers: 0,
    close_answers: 0, score: null, title: 'Bus', kind: CaseKindTypes.Mystery, par: 2, observation: 'The bus is late.', hidden_cause: 'A market on the road.',
    rubric: { solve: [['market'], ['road']], partial: [['road']], partialMessage: 'Close. Why Mondays?' },
    hints: [
      { text: 'Ask about the road.', factId: 'market' },
      { text: 'Ask about the route.', factId: 'route' },
      { text: 'Ask about Mondays.', factId: 'when' },
    ],
    ideal_path: [],
    trap: null,
    rule: null,
    good_total: 3,
  };
  questions: ISessionQuestionRow[] = [];
  hunches: IHunchRow[] = [];
  flagged: string[] = [];
  modelCalls: ILlmChooseReqObj[] = [];
  modelSays: GradeTypes | Error = GradeTypes.Wrong;

  protected llm = {
    choose: async (req: ILlmChooseReqObj) => {
      this.modelCalls.push(req);
      if (this.modelSays instanceof Error) throw this.modelSays;
      return {
        choice: this.modelSays as string,
        usage: { inputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 0 },
      };
    },
  };

  classifierCalls = 0;
  protected classifier = {
    classifyQuestionService: async () => {
      this.classifierCalls++;
      return { state: AnswerStateTypes.CantCheck, factId: null, tier: ClassifierTierTypes.Rules };
    },
  };
  askQuestion = (question: string) => this.askQuestionService({ sessionId: SESSION_ID, question, parentNo: null });
  conclude = (conclusion: string) => this.concludeService({ sessionId: SESSION_ID, conclusion });
  flag = (seq: number) => this.flagAnswerService({ sessionId: SESSION_ID, seq });
  giveUp = () => this.giveUpService({ sessionId: SESSION_ID });
  debrief = () => this.fetchDebriefService({ sessionId: SESSION_ID });

  protected async transaction<T>({ work }: IDbTransactionReqObj<T>): Promise<T> {
    return work();
  }
  protected async fetchSessionDbById() {
    return { ...this.row };
  }
  hintsShown: number[] = [];
  protected async lockSessionDbById() {
    const { status, hints_used, wrong_answers, close_answers } = this.row;
    return { status, hints_used, hints_shown: [...this.hintsShown], wrong_answers, close_answers };
  }
  protected async updateHintsDbShown({ hintIndex }: { hintIndex: number }) {
    this.row.hints_used += 1;
    this.hintsShown.push(hintIndex);
  }
  takeHint = () => this.takeHintService({ sessionId: SESSION_ID });
  protected async fetchQuestionsDbBySessionId() {
    return this.questions;
  }
  protected async fetchHunchesDbBySessionId() {
    return this.hunches;
  }
  protected async fetchGoodQuestionsDbByCaseId() {
    return [];
  }
  protected async fetchOthersDbByCaseId() {
    return { solves: 0, median_questions: null };
  }
  protected async fetchQuestionDbBySeq({ seq }: IQuestionReqObj) {
    return this.questions.find((q) => q.seq === seq) ?? null;
  }
  protected async insertFlagDb({ questionId }: IFlagReqObj) {
    this.flagged.push(questionId);
  }
  protected async updateCloseAnswersDb() {
    return ++this.row.close_answers;
  }
  protected async updateWrongAnswersDb() {
    return ++this.row.wrong_answers;
  }
  protected async updateSessionDbEnded({ status, score }: IEndSessionReqObj) {
    Object.assign(this.row, { status, score });
    return true;
  }
}

let service: FakeSessionService;
beforeEach(() => {
  service = new FakeSessionService();
});

const ask = (no: number | null, state: AnswerStateTypes): ISessionQuestionRow => ({
  id: String(no), seq: 1, question_no: no, parent_no: null, raw_text: 'q', state,
  fact_id: null, answer_text: null, is_key: false,
});

describe('conclude', () => {
  it('solves on keywords once the model agrees, and scores the whole session', async () => {
    service.modelSays = GradeTypes.Solved;
    service.row.hints_used = 1;
    service.questions = [
      ask(1, AnswerStateTypes.Useful), ask(2, AnswerStateTypes.NoLead), ask(3, AnswerStateTypes.Useful),
      ask(null, AnswerStateTypes.Guess), ask(null, AnswerStateTypes.Repeat),
    ];
    service.hunches = [{ id: '1', hunch_text: 'x', checked_by_no: 3 }];
    // 100, one over par 6, one guess 3, one hint 5, one checked hunch back 5. Repeats are free.
    expect(await service.conclude('A market on the road')).toMatchObject({ result: GradeTypes.Solved, score: 91 });
    expect(service.row).toMatchObject({ status: SessionStatusTypes.Solved, score: 91 });
    expect(service.modelCalls).toHaveLength(1);
  });

  it('close keeps the case open and costs 5', async () => {
    expect(await service.conclude('The road changed')).toEqual({
      result: GradeTypes.Close, message: 'Close. Why Mondays?', wrongAnswers: 0, closeAnswers: 1, score: null,
    });
    expect(service.row.status).toBe(SessionStatusTypes.Active);
    expect(service.modelCalls).toHaveLength(0);
    service.modelSays = GradeTypes.Solved;
    expect(await service.conclude('A market on the road')).toMatchObject({ closeAnswers: 1, score: 95 });
  });

  it('charges 5 when the model says close too', async () => {
    service.modelSays = GradeTypes.Close;
    expect(await service.conclude('Something blocks the lane')).toMatchObject({ closeAnswers: 1, wrongAnswers: 0 });
    service.modelSays = GradeTypes.Solved;
    expect(await service.conclude('A market on the road')).toMatchObject({ score: 95 });
  });

  it('asks the model when keywords do not match, and charges 15 for wrong', async () => {
    expect(await service.conclude('The driver is slow')).toMatchObject({ result: GradeTypes.Wrong, wrongAnswers: 1 });
    expect(service.modelCalls).toHaveLength(1);
    service.modelSays = GradeTypes.Solved;
    expect(await service.conclude('A market on the road')).toMatchObject({ score: 85 });
  });

  it('accepts a right answer in other words from the model', async () => {
    service.modelSays = GradeTypes.Solved;
    expect(await service.conclude('Vendors block the lane')).toMatchObject({ result: GradeTypes.Solved, score: 100 });
  });

  it('never solves on keywords alone: a keyword list the model rejects is wrong', async () => {
    service.modelSays = GradeTypes.Wrong;
    expect(await service.conclude('market road driver traffic weather')).toMatchObject({
      result: GradeTypes.Wrong, wrongAnswers: 1, score: null,
    });
    expect(service.row.status).toBe(SessionStatusTypes.Active);
  });

  it('uses the model grade when keywords say solved but the model says close', async () => {
    service.modelSays = GradeTypes.Close;
    expect(await service.conclude('A market on the road')).toMatchObject({ result: GradeTypes.Close, closeAnswers: 1 });
    expect(service.row.status).toBe(SessionStatusTypes.Active);
  });

  it('charges nothing when the model is down', async () => {
    service.modelSays = new LlmUnavailableError('down');
    await expect(service.conclude('The driver is slow')).rejects.toThrow(LlmUnavailableError);
    expect(service.row).toMatchObject({ status: SessionStatusTypes.Active, wrong_answers: 0, close_answers: 0 });
  });
});

describe('flags', () => {
  it('queue the answer but never change the score or uncount a question', async () => {
    service.questions = [1, 2, 3].map((no) => ({ ...ask(no, AnswerStateTypes.NoLead), seq: no }));
    for (const seq of [1, 2, 3]) await service.flag(seq);
    service.modelSays = GradeTypes.Solved;
    expect(service.flagged).toEqual(['1', '2', '3']);
    // Three questions on a par of 2, flagged or not.
    expect(await service.conclude('A market on the road')).toMatchObject({ score: 94 });
    expect((await service.debrief()).stats.questions).toBe(3);
  });

  it('refuse a question that does not exist', async () => {
    await expect(service.flag(9)).rejects.toThrow(SessionNotFoundError);
  });
});

describe('give up', () => {
  it('scores 0 and closes the case for good', async () => {
    expect(await service.giveUp()).toEqual({ status: SessionStatusTypes.GaveUp, score: 0 });
    await expect(service.conclude('A market on the road')).rejects.toThrow(SessionConflictError);
    await expect(service.giveUp()).rejects.toMatchObject({ code: ErrorCodeTypes.CaseOver });
  });

  it('keeps the debrief, and the cause in it, locked until the case is over', async () => {
    await expect(service.debrief()).rejects.toMatchObject({ code: ErrorCodeTypes.NotOver });
  });
});

describe('question limits', () => {
  it(`stop at ${MAX_COUNTED_QUESTIONS} counted questions before spending a model call`, async () => {
    service.questions = Array.from({ length: MAX_COUNTED_QUESTIONS }, (_, i) => ask(i + 1, AnswerStateTypes.NoLead));
    await expect(service.askQuestion('Is it the driver?')).rejects.toThrow(/25 questions/);
    expect(service.classifierCalls).toBe(0);
  });

  it(`stop at ${MAX_ATTEMPTS} messages even when none of them counted`, async () => {
    service.questions = Array.from({ length: MAX_ATTEMPTS }, () => ask(null, AnswerStateTypes.TooBroad));
    await expect(service.askQuestion('Why?')).rejects.toMatchObject({ code: ErrorCodeTypes.QuestionCap });
    expect(service.classifierCalls).toBe(0);
  });
});

describe('hints', () => {
  const found = (factId: string): ISessionQuestionRow => ({ ...ask(1, AnswerStateTypes.Useful), fact_id: factId });

  it('skips a hint whose fact the player already found', async () => {
    service.questions = [found('market')];
    const hint = await service.takeHint();
    expect(hint).toEqual({ hintNo: 1, hint: 'Ask about the route.', hintsLeft: 1 });
    expect(service.row.hints_used).toBe(1);
  });

  it('gives hints in order otherwise, without repeating one', async () => {
    expect((await service.takeHint()).hint).toBe('Ask about the road.');
    expect((await service.takeHint()).hint).toBe('Ask about the route.');
  });

  it('charges nothing when every hint left points at something found', async () => {
    service.questions = [found('market'), found('route'), found('when')];
    await expect(service.takeHint()).rejects.toMatchObject({ code: ErrorCodeTypes.NoHintNeeded });
    expect(service.row.hints_used).toBe(0);
  });

  it('says no hints left once all are shown', async () => {
    await service.takeHint();
    await service.takeHint();
    await service.takeHint();
    await expect(service.takeHint()).rejects.toMatchObject({ code: ErrorCodeTypes.NoHintsLeft });
  });
});
