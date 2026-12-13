'use client';

import { useRef, useState, type ReactNode } from 'react';
import type { ICase, IConclusion } from '../lib/api.types';
import { kindCopy } from '../lib/labels';
import { knownFacts, MAX_CONCLUSION_LENGTH, type IPlay } from '../lib/play';
import { BackIcon } from './BackIcon';
import { HintList, HunchItem } from './Notebook';
import { PendingAnswer } from './Skeleton';

const CONFIDENCE = ['A hunch', 'Fairly sure', 'Certain'];

interface IConcludeScreenProps {
  play: IPlay;
  hintCount: number;
  kind: ICase['kind'];
  text: string;
  onText: (req: { text: string }) => void;
  /** The last answer that didn't solve it. */
  verdict: IConclusion | null;
  isBusy: boolean;
  /** How many answers missed so far, so each miss plays its animation again. */
  tries: number;
  problem: ReactNode;
  onLock: () => void;
  onBack: () => void;
}

export const ConcludeScreen = ({
  play, hintCount, kind, text, onText, verdict, isBusy, tries, problem, onLock, onBack,
}: IConcludeScreenProps) => {
  const inputRef = useRef<HTMLTextAreaElement>(null);
  // Confidence and facts are there to make the player pause and check. They stay on this screen.
  const [confidence, setConfidence] = useState(CONFIDENCE[1]);
  const facts = knownFacts({ play });
  const open = play.hunches.filter((h) => !h.checkedByNo);

  return (
    <main className="wrap">
      <button type="button" className="btn caseBar" onClick={onBack}><BackIcon />Back to the case</button>
      <div className="two">
        <form
          className="card col conc"
          onSubmit={(event) => {
            event.preventDefault();
            if (text.trim()) onLock();
            else inputRef.current?.focus();
          }}
        >
          <div className="mono">YOUR CONCLUSION</div>
          <label htmlFor="conclusion">{kindCopy({ kind }).prompt}</label>
          <textarea
            id="conclusion"
            ref={inputRef}
            rows={4}
            autoFocus
            maxLength={MAX_CONCLUSION_LENGTH}
            placeholder={kindCopy({ kind }).placeholder}
            value={text}
            readOnly={isBusy}
            onChange={(event) => onText({ text: event.target.value })}
          />
          <div className="title" id="sure">How sure are you?</div>
          <div className="conf" role="group" aria-labelledby="sure">
            {CONFIDENCE.map((level) => (
              <button key={level} type="button" className="btn" aria-pressed={confidence === level} onClick={() => setConfidence(level)}>
                {level}
              </button>
            ))}
          </div>
          <div aria-live="polite">
            {isBusy && <PendingAnswer label="Checking your answer against the case" />}
            {verdict && !isBusy && (
              <div key={tries} className={`resp r-warn ${verdict.result === 'close' ? 'nudge' : 'shake'}`}>
                <b>{verdict.message}</b> {verdict.result === 'close' ? 5 : 15} points off. Keep investigating or try again.
              </div>
            )}
          </div>
          {problem}
          <div className="row concActs">
            <button type="button" className="btn" onClick={onBack}>Back to investigating</button>
            <button type="submit" className="btn dark" disabled={isBusy}>{isBusy ? 'Checking' : 'Lock in answer'}</button>
          </div>
          <div className="small">A wrong answer costs 15 points and a close one costs 5. You can keep investigating after.</div>
        </form>
        <div className="side">
          {facts.length > 0 && (
            <div className="card col">
              <div className="title">Which facts support it?</div>
              {facts.map((fact) => (
                <label key={fact.id} className="chk"><input type="checkbox" />{fact.shortFact}</label>
              ))}
            </div>
          )}
          {open.length > 0 && (
            <div className="card col ass">
              <div className="mono">HUNCHES STILL UNCHECKED</div>
              {open.map((hunch) => <HunchItem key={hunch.id} hunch={hunch} />)}
              <div className="small">If your answer relies on one of these, one more question could confirm it.</div>
            </div>
          )}
          <HintList hints={play.hints} total={hintCount} />
        </div>
      </div>
    </main>
  );
};
