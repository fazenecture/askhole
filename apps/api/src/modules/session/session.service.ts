import { warmEmbedder } from '../../lib/embedder.js';
import { ClaudeAdapter } from '../../lib/llm/claude.adapter.js';
import type { ILlmAdapter } from '../../lib/llm/llm.types.js';
import { AnswerStateTypes } from '../../types/case.types.js';
import {
  ErrorCodeTypes,
  GradeTypes,
  SessionStatusTypes,
  type IAnswer,
  type IAskQuestionReqObj,
  type IConcludeReqObj,
  type IConclusionResult,
  type IDebrief,
  type IEndedSession,
  type IGrade,
  type IHint,
  type IQuestionReqObj,
  type ISessionErrorReqObj,
  type ISessionQuestionRow,
  type ISessionReqObj,
  type ISessionRow,
  type IStartedSession,
  type IStartSessionReqObj,
} from '../../types/session.types.js';
import { CaseNotFoundError } from '../case/case.service.js';
import { ClassifierService } from '../classifier/classifier.service.js';
import { SessionHelper } from './session.helper.js';

/** The messages of these errors are shown to players. */
export class SessionError extends Error {
  readonly code?: ErrorCodeTypes;

  constructor({ message, code }: ISessionErrorReqObj) {
    super(message);
    this.code = code;
  }
}
export class SessionNotFoundError extends SessionError {}
/** The request makes sense but not at this point of the session. */
export class SessionConflictError extends SessionError {}
export class SessionInputError extends SessionError {}

const CASE_OVER = { message: 'This case is already over', code: ErrorCodeTypes.CaseOver };
/** From BUILD_SPEC: at most 25 counted questions per case. */
export const MAX_COUNTED_QUESTIONS = 25;
/** Everything typed, counted or not (guesses, too broad, repeats). Stops spam that never counts. */
export const MAX_ATTEMPTS = 60;

export class SessionService extends SessionHelper {
  protected llm: ILlmAdapter = new ClaudeAdapter();
  protected classifier: Pick<ClassifierService, 'classifyQuestionService'> = new ClassifierService();

  /** Without a userId this creates an anonymous player. Send the returned userId to keep their cases together. */
  protected async startSessionService({ caseId, userId, coachingOn }: IStartSessionReqObj): Promise<IStartedSession> {
    const found = await this.fetchPublishedCaseDbById({ caseId });
    if (!found) throw new CaseNotFoundError(`Case ${caseId} not found`);
    const user = userId ? await this.fetchAnonymousUserDbById({ userId }) : await this.insertAnonymousUserDb();
    if (!user) throw new SessionNotFoundError({ message: 'Player not found', code: ErrorCodeTypes.PlayerNotFound });
    const session = await this.insertSessionDb({ caseId, userId: user.id, coachingOn });
    // Players read the statement before asking, which is usually long enough to load the model.
    this.warmModel();
    return { sessionId: session.id, userId: user.id, caseId, status: SessionStatusTypes.Active };
  }

  protected warmModel(): void {
    if (process.env.NODE_ENV !== 'test') warmEmbedder();
  }

  protected async askQuestionService({ sessionId, question, parentNo }: IAskQuestionReqObj): Promise<IAnswer> {
    const session = await this.fetchActiveSession({ sessionId });
    const earlier = await this.fetchQuestionsDbBySessionId({ sessionId });
    // Checked before classifying, so a capped session never costs a model call.
    this.assertUnderQuestionLimits({ questions: earlier });
    if (parentNo !== null && !earlier.some((q) => q.question_no === parentNo)) {
      throw new SessionInputError({ message: 'That question to branch from does not exist' });
    }
    const started = Date.now();
    const { state, factId, tier } = await this.classifier.classifyQuestionService({
      caseId: session.case_id,
      question,
      revealedFactIds: earlier.filter((q) => this.isCounted(q)).flatMap((q) => q.fact_id ?? []),
    });
    console.log(`question classified tier=${tier} state=${state} in ${Date.now() - started}ms`);
    const fact = factId ? await this.fetchSessionFactDbById({ caseId: session.case_id, factId }) : null;

    return this.transaction({
      work: async () => {
        const locked = await this.lockSessionDbById({ sessionId });
        if (locked?.status !== SessionStatusTypes.Active) throw new SessionConflictError(CASE_OVER);
        // Read again under the lock: a double tap may have revealed this fact while we were classifying.
        const asked = await this.fetchQuestionsDbBySessionId({ sessionId });
        this.assertUnderQuestionLimits({ questions: asked });
        const revealedBy = asked.find((q) => this.isCounted(q) && factId !== null && q.fact_id === factId);
        const finalState = revealedBy ? AnswerStateTypes.Repeat : state;
        const isCounted = this.isCounted({ state: finalState });
        const seq = asked.length + 1;
        const questionNo = isCounted ? asked.filter((q) => this.isCounted(q)).length + 1 : null;
        await this.insertQuestionDb({ sessionId, seq, questionNo, parentNo, question, state: finalState, factId, tier });

        let hunch: IAnswer['hunch'] = null;
        if (finalState === AnswerStateTypes.Guess) {
          const text = this.toHunchText({ question });
          const { id } = await this.insertHunchDb({ sessionId, hunchText: text });
          hunch = { id, text };
        }

        let checkedHunchIds: string[] = [];
        if (questionNo !== null && fact) {
          const hunches = await this.fetchHunchesDbBySessionId({ sessionId });
          checkedHunchIds = this.findCheckedHunches({ hunches, testsWords: fact.tests_words });
          if (checkedHunchIds.length) await this.updateHunchesDbChecked({ hunchIds: checkedHunchIds, questionNo });
        }

        return {
          seq,
          questionNo,
          parentNo,
          question,
          state: finalState,
          fact: fact && { id: fact.fact_id, answer: fact.answer_text, shortFact: fact.short_fact },
          repeatOfNo: revealedBy?.question_no ?? null,
          hunch,
          checkedHunchIds,
        };
      },
    });
  }

  protected async takeHintService({ sessionId }: ISessionReqObj): Promise<IHint> {
    const session = await this.fetchActiveSession({ sessionId });
    return this.transaction({
      work: async () => {
        const locked = await this.lockSessionDbById({ sessionId });
        if (locked?.status !== SessionStatusTypes.Active) throw new SessionConflictError(CASE_OVER);
        const questions = await this.fetchQuestionsDbBySessionId({ sessionId });
        const foundFactIds = questions.filter((q) => this.isCounted(q)).flatMap((q) => q.fact_id ?? []);
        const shown = locked.hints_shown ?? [];
        const hintIndex = this.pickNextHint({ hints: session.hints, shown, foundFactIds });
        if (hintIndex === null) {
          throw shown.length >= session.hints.length
            ? new SessionConflictError({ message: 'No hints left', code: ErrorCodeTypes.NoHintsLeft })
            : new SessionConflictError({ message: 'You already found what the hints point to', code: ErrorCodeTypes.NoHintNeeded });
        }
        await this.updateHintsDbShown({ sessionId, hintIndex });
        const nowShown = [...shown, hintIndex];
        return {
          hintNo: nowShown.length,
          hint: this.hintText({ hint: session.hints[hintIndex] }),
          hintsLeft: this.countHintsLeft({ hints: session.hints, shown: nowShown, foundFactIds }),
        };
      },
    });
  }

  /** Queues the answer for review. Allowed after the case is over too. It never changes the score or uncounts the question. */
  protected async flagAnswerService({ sessionId, seq }: IQuestionReqObj): Promise<void> {
    const question = await this.fetchQuestionDbBySeq({ sessionId, seq });
    if (!question) throw new SessionNotFoundError({ message: 'Question not found' });
    await this.insertFlagDb({ questionId: question.id });
  }

  protected async concludeService({ sessionId, conclusion }: IConcludeReqObj): Promise<IConclusionResult> {
    const session = await this.fetchActiveSession({ sessionId });
    const grade = await this.gradeConclusion({ session, conclusion });
    const answers = { wrongAnswers: session.wrong_answers, closeAnswers: session.close_answers };

    if (grade.result === GradeTypes.Solved) {
      const score = await this.solveSession({ session });
      return { ...grade, ...answers, score };
    }
    if (grade.result === GradeTypes.Close) {
      const closeAnswers = await this.updateCloseAnswersDb({ sessionId });
      if (closeAnswers === null) throw new SessionConflictError(CASE_OVER);
      return { ...grade, ...answers, closeAnswers, score: null };
    }

    const wrongAnswers = await this.updateWrongAnswersDb({ sessionId });
    if (wrongAnswers === null) throw new SessionConflictError(CASE_OVER);
    return { ...grade, ...answers, wrongAnswers, score: null };
  }

  protected async giveUpService({ sessionId }: ISessionReqObj): Promise<IEndedSession> {
    await this.fetchActiveSession({ sessionId });
    const ended = { status: SessionStatusTypes.GaveUp, score: 0 };
    if (!(await this.updateSessionDbEnded({ sessionId, ...ended }))) throw new SessionConflictError(CASE_OVER);
    return ended;
  }

  protected async fetchDebriefService({ sessionId }: ISessionReqObj): Promise<IDebrief> {
    const session = await this.fetchSession({ sessionId });
    if (session.status === SessionStatusTypes.Active) {
      throw new SessionConflictError({
        message: 'Solve the case or give up to see the debrief',
        code: ErrorCodeTypes.NotOver,
      });
    }
    const [questions, hunches, others, goodQuestionRows] = await Promise.all([
      this.fetchQuestionsDbBySessionId({ sessionId }),
      this.fetchHunchesDbBySessionId({ sessionId }),
      this.fetchOthersDbByCaseId({ caseId: session.case_id }),
      this.fetchGoodQuestionsDbByCaseId({ caseId: session.case_id }),
    ]);
    return this.toDebrief({ session, questions, hunches, others, goodQuestionRows });
  }

  private assertUnderQuestionLimits({ questions }: { questions: ISessionQuestionRow[] }): void {
    if (questions.filter((q) => this.isCounted(q)).length >= MAX_COUNTED_QUESTIONS) {
      throw new SessionConflictError({
        message: `You've asked ${MAX_COUNTED_QUESTIONS} questions, the most one case allows. Write your conclusion or give up.`,
        code: ErrorCodeTypes.QuestionCap,
      });
    }
    if (questions.length >= MAX_ATTEMPTS) {
      throw new SessionConflictError({
        message: 'That is the most messages one case allows. Write your conclusion or give up.',
        code: ErrorCodeTypes.QuestionCap,
      });
    }
  }

  private async fetchSession({ sessionId }: ISessionReqObj): Promise<ISessionRow> {
    const session = await this.fetchSessionDbById({ sessionId });
    if (!session) throw new SessionNotFoundError({ message: 'Session not found' });
    return session;
  }

  private async fetchActiveSession({ sessionId }: ISessionReqObj): Promise<ISessionRow> {
    const session = await this.fetchSession({ sessionId });
    if (session.status !== SessionStatusTypes.Active) throw new SessionConflictError(CASE_OVER);
    return session;
  }

  /** Keywords decide close and wrong cheaply. Solved always needs the model to agree. */
  private async gradeConclusion({
    session, conclusion,
  }: { session: ISessionRow; conclusion: string }): Promise<IGrade> {
    const byRubric = this.gradeByRubric({ conclusion, rubric: session.rubric });
    // Keywords alone never solve a case: a list like "cash android bazaar route" would.
    // A keyword solve is only a shortcut to the model, which has the final say.
    if (byRubric && byRubric.result !== GradeTypes.Solved) return byRubric;
    const { choice } = await this.llm.choose({
      system: this.buildGraderPrompt({ kind: session.kind, observation: session.observation, hiddenCause: session.hidden_cause }),
      user: `<answer>${conclusion}</answer>`,
      options: Object.values(GradeTypes),
    });
    return this.toGrade({ choice });
  }

  /** Scores under the lock, so a question or hint taken at the same moment can't be missed. */
  private async solveSession({ session }: { session: ISessionRow }): Promise<number> {
    const sessionId = session.id;
    return this.transaction({
      work: async () => {
        const locked = await this.lockSessionDbById({ sessionId });
        if (locked?.status !== SessionStatusTypes.Active) throw new SessionConflictError(CASE_OVER);
        const questions = await this.fetchQuestionsDbBySessionId({ sessionId });
        const hunches = await this.fetchHunchesDbBySessionId({ sessionId });
        const stats = this.toStats({ session: { ...session, ...locked }, questions, hunches });
        const score = this.scoreSession({ ...stats, kind: session.kind });
        await this.updateSessionDbEnded({ sessionId, status: SessionStatusTypes.Solved, score });
        return score;
      },
    });
  }
}
