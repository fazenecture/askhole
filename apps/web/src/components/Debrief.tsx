'use client';

import Link from 'next/link';
import { useCallback, useState } from 'react';
import { api, ApiErrorTypes } from '../lib/api';
import type { ICase, IDebrief } from '../lib/api.types';
import { isSolved, pathLabel, plural, shareText, statCards, verdictLine } from '../lib/debrief';
import { useCountUp, useLoad } from '../lib/hooks';
import { kindCopy } from '../lib/labels';
import { Notice } from './Notice';
import { DebriefSkeleton } from './Skeleton';
import { ThinkingMap } from './ThinkingMap';
import { TopBar } from './TopBar';

const ShareCard = ({ debrief }: { debrief: IDebrief }) => {
  const [copyLabel, setCopyLabel] = useState('Copy');
  const text = shareText({ debrief });
  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(text);
      setCopyLabel('Copied');
    } catch {
      // Blocked, or not on a secure page.
      setCopyLabel('Select the text to copy');
    }
  };
  return (
    <div className="card col">
      <div className="row">
        <h2 className="title">Share your result</h2>
        <button type="button" className="btn" onClick={copy}><span aria-live="polite">{copyLabel}</span></button>
      </div>
      {debrief.kind !== 'statement' && <div className="squares" aria-hidden="true">
        {debrief.shareSquares.map((mark, i) => <span key={i} className={`sq-${mark} pop`} style={{ animationDelay: `${i * 60}ms` }} />)}
      </div>}
      <pre className="shareText">{text}</pre>
      <div className="small">No spoilers: only the shape of your questions.</div>
    </div>
  );
};

/** Only when the API sends it, which is once enough people have solved the case. */
const OthersCard = ({ debrief }: { debrief: IDebrief }) => {
  const { others, stats } = debrief;
  if (!others) return null;
  let place = '';
  if (isSolved({ debrief })) {
    if (stats.questions < others.medianQuestions) place = ' (better than most)';
    if (stats.questions === others.medianQuestions) place = ' (right in the middle)';
  }
  return (
    <div className="card col">
      <h2 className="title">How others did</h2>
      <div>Median: <b>{others.medianQuestions} questions</b>. You: <b>{stats.questions}</b>{place}</div>
      <div className="small">From {others.solves} solves.</div>
    </div>
  );
};

/** Statement cases: the heart of the debrief. Missed questions are the lesson, so they come first. */
const GoodQuestions = ({ debrief }: { debrief: IDebrief }) => {
  const missed = debrief.goodQuestions.filter((g) => g.foundByNo === null);
  const found = debrief.goodQuestions.filter((g) => g.foundByNo !== null);
  return (
    <div className="card col block">
      <div className="row">
        <h2 className="title">The questions that matter</h2>
        <span className="small">{found.length} of {debrief.goodQuestions.length} asked</span>
      </div>
      <ul className="goodQs">
        {[...missed, ...found].map((g) => (
          <li key={g.question} className={g.foundByNo === null ? 'missed' : 'found'}>
            <span className={`tag ${g.foundByNo === null ? 't-x' : 't-lead'}`}>{g.foundByNo === null ? 'Missed' : `You asked · Q${g.foundByNo}`}</span>
            <b>{g.question}</b>
            {g.yourWording && g.yourWording !== g.question && <span className="soft">You asked: &ldquo;{g.yourWording}&rdquo;</span>}
            <span>{g.why}</span>
            <span className="small">Answer: {g.answer}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};

const Score = ({ value }: { value: number }) => <>{useCountUp({ to: value })}</>;

const Lines = ({ lines, sign }: { lines: string[]; sign: string }) => (
  <ul className="lines">
    {lines.map((line) => <li key={line}><span aria-hidden="true">{sign}</span>{line}</li>)}
  </ul>
);

const DebriefView = ({ debrief, cases }: { debrief: IDebrief; cases: ICase[] }) => {
  const solved = isSolved({ debrief });
  const isStatement = debrief.kind === 'statement';
  const { questions } = debrief.stats;
  const { branches, depth, note } = debrief.shape;
  const rootLabel = cases.find((c) => c.id === debrief.caseId)?.shortLabel ?? debrief.title;
  const position = cases.findIndex((c) => c.id === debrief.caseId);
  const next = cases.length > 1 ? cases[(position + 1) % cases.length] : undefined;

  return (
    <main className="wrap">
      <div className="debTop">
        <div className="label" style={{ color: solved ? 'var(--green)' : 'var(--red)' }}>
          {solved ? (isStatement ? 'DONE' : 'SOLVED') : 'GAVE UP'}
        </div>
        <h1>
          {isStatement
            ? `You asked ${debrief.stats.goodFound} of the ${debrief.stats.goodTotal} questions that matter.`
            : solved ? `You found it in ${plural({ count: questions, one: 'question', many: 'questions' })}.` : kindCopy(debrief).reveal}
        </h1>
        {debrief.lesson && (
          <div className="lesson">
            <div>
              <div className="label">THE TRAP</div>
              <p>{debrief.lesson.trap}</p>
            </div>
            <div>
              <div className="label">THE RULE TO KEEP</div>
              <p className="rule">{debrief.lesson.rule}</p>
            </div>
          </div>
        )}
        {isStatement && <div className="label">THE REAL PICTURE</div>}
        <p>{debrief.cause}</p>
        <p className="verdict">{verdictLine({ debrief })}</p>
      </div>
      <div className="stats">
        {statCards({ debrief }).map(({ label, value, note: detail }) => (
          <div key={label} className="card stat"><span>{label}</span><b>{label === 'Score' ? <Score value={Number(value)} /> : value}</b><span>{detail}</span></div>
        ))}
      </div>
      {isStatement && <GoodQuestions debrief={debrief} />}
      <div className={debrief.others ? 'two block' : 'block'}>
        <ShareCard debrief={debrief} />
        <OthersCard debrief={debrief} />
      </div>
      {!isStatement && (
      <div className="card col block">
        <div className="row">
          <h2 className="title">The shape of your thinking</h2>
          <span className="small">blue = lead · grey = no lead · yellow = cracked it</span>
        </div>
        <ThinkingMap path={debrief.path} rootLabel={rootLabel} />
        <div className="soft">
          {questions > 0 && `${plural({ count: branches, one: 'branch', many: 'branches' })}, ${depth} deep. `}{note}
        </div>
      </div>
      )}
      <div className="two">
        <div className="card col">
          <h2 className="title">Your path</h2>
          {!debrief.path.length && <div className="soft">You didn&apos;t ask anything this time.</div>}
          <ul className="path">
            {debrief.path.map((step) => (
              <li key={step.seq} className={step.questionNo ? undefined : 'un'}>
                <span className="mono">{step.questionNo ? `Q${step.questionNo}` : '·'}</span>
                <span>
                  {step.questionNo ? step.question : <s>{step.question}</s>}{' '}
                  <span className={`tag ${step.mark ? { key: 't-key', lead: 't-lead', noLead: 't-no' }[step.mark] : 't-x'}`}>{pathLabel({ step, kind: debrief.kind })}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="side">
          <div className="card col"><h2 className="title">What you did well</h2><Lines lines={debrief.didWell} sign="+" /></div>
          <div className="card col ass"><h2 className="title">Work on next</h2><Lines lines={debrief.workOnNext} sign="!" /></div>
          {!isStatement && (
            <div className="card col">
              <h2 className="title">A strong path</h2>
              <ol className="strong">{debrief.strongPath.map((step) => <li key={step}>{step}</li>)}</ol>
            </div>
          )}
        </div>
      </div>
      <div className="debActs">
        {next && <Link href={`/cases/${next.id}`} className="btn pri">Try another case</Link>}
        <Link href="/" className="btn">Back to library</Link>
      </div>
    </main>
  );
};

export const Debrief = ({ sessionId }: { sessionId: string }) => {
  const load = useCallback(async () => {
    const [debrief, cases] = await Promise.all([
      api.fetchDebrief({ sessionId }),
      // Only for the map's first box and the next case, so the debrief does without if it fails.
      api.fetchCases().catch((): ICase[] => []),
    ]);
    return { debrief, cases };
  }, [sessionId]);
  const { data, error, retry } = useLoad({ load });
  const isMissing = error?.type === ApiErrorTypes.NotFound || error?.type === ApiErrorTypes.BadInput;

  return (
    <>
      <TopBar />
      {data && <DebriefView {...data} />}
      {!data && !error && <DebriefSkeleton />}
      {error && isMissing && <Notice title="We couldn't find that debrief" text="The link may be wrong. Pick a case to start a new one." />}
      {error && error.type === ApiErrorTypes.NotOver && <Notice title="Not yet" text={error.message} />}
      {error && !isMissing && error.type !== ApiErrorTypes.NotOver && (
        <Notice title="The debrief didn't load" text={error.message} onRetry={retry} />
      )}
    </>
  );
};
