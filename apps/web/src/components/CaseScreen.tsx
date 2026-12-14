'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { api, ApiError, ApiErrorTypes, asApiError } from '../lib/api';
import type { ICase, IConclusion } from '../lib/api.types';
import { useIsPhone } from '../lib/hooks';
import { kindCopy } from '../lib/labels';
import {
  addAnswer, canConclude, coachLine, countedAnswers, goodFound, isCapped, MAX_QUESTION_LENGTH, milestoneLine, newPlay, responseLine,
} from '../lib/play';
import { clearPlay, loadCoaching, loadIntroSeen, loadPlay, saveCoaching, saveIntroSeen, savePlay } from '../lib/storage';
import { BackIcon } from './BackIcon';
import { ConcludeScreen } from './ConcludeScreen';
import { Dialog } from './Dialog';
import { HintList, Notebook } from './Notebook';
import { ProblemBox } from './ProblemBox';
import { PendingAnswer } from './Skeleton';
import { Toast } from './Toast';
import { NotCountedLog, QuestionList } from './QuestionList';
import { TopBar } from './TopBar';

const ANGLES = [
  { label: 'Who exactly?', start: 'Which users ' },
  { label: 'When?', start: 'When did ' },
  { label: 'Where?', start: 'Where does it ' },
  { label: 'What changed?', start: 'What changed ' },
];

const STAMP = {
  mystery: {
    useful: 'LEAD!', noLead: 'DEAD END', tooBroad: 'TOO BROAD', guess: 'HUNCH SAVED', cantCheck: "CAN'T CHECK", repeat: 'ASKED ALREADY',
  },
  statement: {
    useful: 'GOOD ONE!', noLead: 'FAIR', tooBroad: 'TOO BROAD', guess: 'HUNCH SAVED', cantCheck: 'NOT COVERED', repeat: 'ASKED ALREADY',
  },
};

const RESPONSE_CLASS = {
  useful: 'r-useful', noLead: 'r-no', repeat: 'r-no', tooBroad: 'r-warn', guess: 'r-warn', cantCheck: 'r-warn',
};

type BusyWith = 'question' | 'hint' | 'conclusion' | 'giveUp';

/** One case, from the first question to the conclusion. Browser only: it reads what was saved when it mounts. */
export const CaseScreen = ({ theCase }: { theCase: ICase }) => {
  const router = useRouter();
  const caseId = theCase.id;
  const isConcluding = useSearchParams().get('view') === 'conclude';
  const isPhone = useIsPhone();

  const [play, setPlay] = useState(() => loadPlay({ caseId }) ?? newPlay({ caseId }));
  const [coachingOn, setCoachingOn] = useState(loadCoaching);
  const [question, setQuestion] = useState('');
  const [pendingQuestion, setPendingQuestion] = useState('');
  const [conclusion, setConclusion] = useState('');
  const [verdict, setVerdict] = useState<IConclusion | null>(null);
  const [problem, setProblem] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState<BusyWith | null>(null);
  const [toast, setToast] = useState('');
  const [tries, setTries] = useState(0);
  const [isSolved, setIsSolved] = useState(false);
  const [introOpen, setIntroOpen] = useState(() => !loadIntroSeen());
  const [introCoaching, setIntroCoaching] = useState(true);
  const [confirming, setConfirming] = useState<'leave' | 'giveUp' | null>(null);

  const busyRef = useRef(false);
  const finishedRef = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const hintsRef = useRef<HTMLDivElement>(null);
  const responseRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!finishedRef.current) savePlay({ play });
  }, [play]);

  const asked = countedAnswers({ play }).length;
  const found = goodFound({ play });
  const hintsLeft = play.hintsLeft ?? theCase.hintCount - play.hints.length;
  const last = play.answers.at(-1);
  const capped = isCapped({ play });
  const parentNo = isPhone ? null : play.parentNo;

  const reveal = ({ element }: { element: HTMLElement | null }): void => {
    requestAnimationFrame(() => element?.scrollIntoView({ block: 'nearest' }));
  };

  /** One thing at a time: a second tap while the first is on its way does nothing. */
  const run = async ({ as, work }: { as: BusyWith; work: (req: { sessionId: string }) => Promise<void> }): Promise<void> => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(as);
    setProblem(null);
    try {
      let { sessionId } = play;
      if (!sessionId) {
        ({ sessionId } = await api.startSession({ caseId, coachingOn }));
        setPlay((current) => ({ ...current, sessionId }));
      }
      await work({ sessionId });
    } catch (err) {
      setProblem(asApiError({ err }));
      reveal({ element: responseRef.current });
    } finally {
      busyRef.current = false;
      setBusy(null);
    }
  };

  const openDebrief = ({ sessionId }: { sessionId: string }): void => {
    finishedRef.current = true;
    clearPlay({ caseId });
    router.replace(`/debrief/${sessionId}`);
  };

  const showConclude = (): void => {
    setProblem(null);
    setVerdict(null);
    router.push(`/cases/${caseId}?view=conclude`);
  };
  const showCase = (): void => {
    setProblem(null);
    router.push(`/cases/${caseId}`);
  };

  const ask = (): void => {
    const text = question.trim();
    if (!text) return;
    setPendingQuestion(text);
    reveal({ element: responseRef.current });
    void run({
      as: 'question',
      work: async ({ sessionId }) => {
        const answer = await api.askQuestion({ sessionId, question: text, parentNo });
        setPlay((current) => addAnswer({ play: current, answer }));
        setQuestion('');
        reveal({ element: responseRef.current });
      },
    }).finally(() => setPendingQuestion(''));
    inputRef.current?.focus();
  };

  const takeHint = (): void => {
    void run({
      as: 'hint',
      work: async ({ sessionId }) => {
        let taken;
        try {
          taken = await api.takeHint({ sessionId });
        } catch (err) {
          const nothingLeft = [ApiErrorTypes.NoHintNeeded, ApiErrorTypes.NoHintsLeft];
          if (err instanceof ApiError && nothingLeft.includes(err.type)) setPlay((current) => ({ ...current, hintsLeft: 0 }));
          throw err;
        }
        const { hint, hintsLeft: left } = taken;
        setPlay((current) => ({ ...current, hints: [...current.hints, hint], hintsLeft: left }));
        setToast('Hint added. 5 points off.');
        reveal({ element: hintsRef.current });
      },
    });
  };

  const lockAnswer = (): void => {
    setVerdict(null);
    void run({
      as: 'conclusion',
      work: async ({ sessionId }) => {
        const result = await api.conclude({ sessionId, conclusion: conclusion.trim() });
        if (result.result === 'solved') {
          // A moment to enjoy it before the debrief.
          setIsSolved(true);
          setTimeout(() => openDebrief({ sessionId }), 1200);
        } else {
          setVerdict(result);
          setTries((n) => n + 1);
        }
      },
    });
  };

  const giveUp = (): void => {
    setConfirming(null);
    void run({
      as: 'giveUp',
      work: async ({ sessionId }) => {
        await api.giveUp({ sessionId });
        openDebrief({ sessionId });
      },
    });
  };

  /** Doesn't hold up questions. A failed flag can simply be tapped again. */
  const flag = async ({ seq }: { seq: number }): Promise<void> => {
    const { sessionId } = play;
    if (!sessionId || play.flaggedSeqs.includes(seq)) return;
    setPlay((current) => ({ ...current, flaggedSeqs: [...current.flaggedSeqs, seq] }));
    setProblem(null);
    try {
      setToast(await api.flagAnswer({ sessionId, seq }));
    } catch (err) {
      setPlay((current) => ({ ...current, flaggedSeqs: current.flaggedSeqs.filter((s) => s !== seq) }));
      setProblem(asApiError({ err }));
    }
  };

  const leave = (): void => {
    finishedRef.current = true;
    clearPlay({ caseId });
    router.push('/');
  };
  const askToLeave = (): void => {
    if (play.answers.length || play.hints.length) setConfirming('leave');
    else leave();
  };

  const restart = (): void => {
    setPlay(newPlay({ caseId }));
    setProblem(null);
    setVerdict(null);
    if (isConcluding) showCase();
  };

  const toggleCoaching = ({ on }: { on: boolean }): void => {
    setCoachingOn(on);
    saveCoaching({ on });
  };
  const closeIntro = (): void => {
    saveIntroSeen();
    toggleCoaching({ on: introCoaching });
    setIntroOpen(false);
  };

  const problemBox = problem && (
    <ProblemBox
      problem={problem}
      onDebrief={() => play.sessionId && openDebrief({ sessionId: play.sessionId })}
      onConclude={isConcluding ? undefined : showConclude}
      onGiveUp={() => setConfirming('giveUp')}
      onRestart={restart}
    />
  );

  return (
    <>
      <TopBar onHome={askToLeave}>
        <button type="button" className="btn ghost" disabled={!hintsLeft || busy !== null} onClick={takeHint}>
          <span className="wide">{hintsLeft ? `Hint · ${hintsLeft} left` : 'No hints left'}</span>
          <span className="narrow">Hint {hintsLeft}</span>
        </button>
        <button type="button" className="btn dark" disabled={!canConclude({ play }) || isConcluding} onClick={showConclude}>
          <span className="wide">Write conclusion</span>
          <span className="narrow">Conclude</span>
        </button>
      </TopBar>

      {isConcluding ? (
        <ConcludeScreen
          play={play}
          hintCount={theCase.hintCount}
          kind={theCase.kind}
          text={conclusion}
          onText={({ text }) => setConclusion(text)}
          verdict={verdict}
          isBusy={busy === 'conclusion'}
          tries={tries}
          problem={problemBox}
          onLock={lockAnswer}
          onBack={showCase}
        />
      ) : (
        <main className="wrap">
          <div className="row caseBar">
            <button type="button" className="btn ghost back" onClick={askToLeave}><BackIcon />All cases</button>
            <div className="caseTools">
              <button type="button" className="switch" aria-pressed={coachingOn} onClick={() => toggleCoaching({ on: !coachingOn })}>
                <i />Coaching
              </button>
              <button type="button" className="btn ghost danger" disabled={busy !== null} onClick={() => setConfirming('giveUp')}>
                <span className="wide">Give up and see the answer</span>
                <span className="narrow">Give up</span>
              </button>
            </div>
          </div>
          <div className="obs">
            <div className="label">{kindCopy(theCase).label}</div>
            <h1>{theCase.observation}</h1>
            <p className="soft">{theCase.roleLine}</p>
            {theCase.kind === 'statement' ? (
              <div className="progress" aria-label={`${found} of ${theCase.goodTotal} good questions found`}>
                {Array.from({ length: theCase.goodTotal }, (_, i) => <i key={i} className={i < found ? 'on' : ''} />)}
                <span>{found} of {theCase.goodTotal} questions that matter</span>
              </div>
            ) : (
            <div className="progress" aria-label={`${asked} questions asked, par ${theCase.par}`}>
              {Array.from({ length: Math.max(theCase.par, asked) }, (_, i) => (
                <i key={i} className={i < asked ? (i < theCase.par ? 'on' : 'over') : ''} />
              ))}
              <span>{asked} asked · par {theCase.par}</span>
            </div>
            )}
          </div>
          <div className="cols">
            <Notebook play={play} />
            <section className="card col colQ">
              <div className="row">
                <h2 className="label">Your questions</h2>
                {asked > 0 && !isPhone && <span className="small">Tap a question to branch from it</span>}
              </div>
              <QuestionList
                play={play}
                observation={theCase.observation}
                canBranch={!isPhone}
                kind={theCase.kind}
                onBranch={({ questionNo }) => {
                  setPlay((current) => ({ ...current, parentNo: current.parentNo === questionNo ? null : questionNo }));
                  inputRef.current?.focus();
                }}
                onFlag={flag}
              />
              <NotCountedLog play={play} kind={theCase.kind} onFlag={flag} />
              <div ref={hintsRef} className="stack"><HintList hints={play.hints} total={theCase.hintCount} /></div>
              <div ref={responseRef} className="stack" aria-live="polite">
                {busy === 'question' && <PendingAnswer question={pendingQuestion} label="Checking the case file" />}
                {busy === 'hint' && <PendingAnswer label="Getting your hint" />}
                {busy === 'giveUp' && <PendingAnswer label="Opening the answer" />}
                {last && !busy && (
                  <div key={last.seq} className={`resp rise stamped ${RESPONSE_CLASS[last.state]}`}>
                    <span className="stamp" aria-hidden="true">{STAMP[theCase.kind][last.state]}</span>
                    <div className="asked">You asked: {last.question}</div>
                    {last.fact && <div className="fAnswer">{last.fact.answer}</div>}
                    <div>{responseLine({ answer: last, kind: theCase.kind })}</div>
                    {milestoneLine({ play, answer: last, par: theCase.par, kind: theCase.kind, goodTotal: theCase.goodTotal }) && (
                      <div className="milestone">{milestoneLine({ play, answer: last, par: theCase.par, kind: theCase.kind, goodTotal: theCase.goodTotal })}</div>
                    )}
                    {!play.flaggedSeqs.includes(last.seq) && (
                      <div className="acts"><button type="button" className="chip" onClick={() => flag({ seq: last.seq })}>That&apos;s not fair</button></div>
                    )}
                  </div>
                )}
                {problemBox}
              </div>
              <form
                className="askF"
                onSubmit={(event) => {
                  event.preventDefault();
                  ask();
                }}
              >
                {parentNo !== null && (
                  <div className="branch">
                    Branching from <b>Q{parentNo}</b>
                    <button type="button" className="chip" onClick={() => setPlay((current) => ({ ...current, parentNo: null }))}>
                      Start a new branch instead
                    </button>
                  </div>
                )}
                <label htmlFor="question">{asked ? 'Ask your next question' : 'Ask your first question'}</label>
                <div className="ask">
                  <input
                    id="question"
                    ref={inputRef}
                    autoComplete="off"
                    enterKeyHint="send"
                    maxLength={MAX_QUESTION_LENGTH}
                    placeholder={asked ? 'Type a question' : "What's the first thing you'd want to know?"}
                    value={question}
                    readOnly={busy === 'question' || capped}
                    onChange={(event) => setQuestion(event.target.value)}
                  />
                  <button type="submit" className="btn pri" disabled={busy !== null || capped}>{busy === 'question' ? <><span className="dots" aria-hidden="true"><i /><i /><i /></span><span className="srOnly">Asking</span></> : 'Ask'}</button>
                </div>
                {capped && (
                  <div className="resp r-warn">
                    You&apos;ve asked everything one case allows. Write your conclusion, or give up to see the answer.
                  </div>
                )}
                {coachingOn && !capped && (
                  <>
                    <div className="coach"><b>Coach:</b> {coachLine({ play, canBranch: !isPhone, kind: theCase.kind })}</div>
                    <div className="chips">
                      {ANGLES.map(({ label, start }) => (
                        <button
                          key={label}
                          type="button"
                          className="chip"
                          onClick={() => {
                            setQuestion(start);
                            inputRef.current?.focus();
                          }}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </form>
            </section>
          </div>
        </main>
      )}

      {toast && <Toast text={toast} onDone={() => setToast('')} />}

      {isSolved && (
        <div className="solved" role="status">
          <div className="solvedCard">
            <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path className="tick" d="M5 12l5 5L20 7" /></svg>
            <b>Solved</b>
            <span>Opening your debrief</span>
          </div>
        </div>
      )}

      {introOpen && (
        <Dialog title="How it works" onClose={closeIntro}>
          <div className="mono">FIRST TIME HERE</div>
          <h2>You solve it by asking, not guessing</h2>
          <div className="steps">
            <div><b>1 · Ask</b>Each question gets a short, honest answer.</div>
            <div><b>2 · Collect facts</b>Answers become facts. Follow ups grow a tree.</div>
            <div><b>3 · Check your hunches</b>Guesses are saved as hunches and struck out once a question checks them.</div>
          </div>
          <div className="small">Fewer, sharper questions score higher. There&apos;s no timer.</div>
          <div className="row">
            <label>
              <input type="checkbox" checked={introCoaching} onChange={(event) => setIntroCoaching(event.target.checked)} />
              Turn on coaching
            </label>
            <button type="button" className="btn pri" autoFocus onClick={closeIntro}>Start the case</button>
          </div>
        </Dialog>
      )}

      {confirming && (
        <Dialog
          slim
          title={confirming === 'leave' ? 'Leave this case?' : 'Give up on this case?'}
          onClose={() => setConfirming(null)}
        >
          <h2>{confirming === 'leave' ? 'Leave this case?' : 'Give up on this case?'}</h2>
          <p className="soft">
            {confirming === 'leave'
              ? `You've asked ${asked} ${asked === 1 ? 'question' : 'questions'}. Your progress on this case will be lost.`
              : "You'll see the answer and the strong path. The case won't count as solved."}
          </p>
          <div className="ends">
            <button type="button" className="btn" autoFocus onClick={() => setConfirming(null)}>Keep investigating</button>
            <button type="button" className="btn dark" onClick={confirming === 'leave' ? leave : giveUp}>
              {confirming === 'leave' ? 'Leave case' : 'Show me the answer'}
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
};
