import { knownFacts, type IHunch, type IPlay } from '../lib/play';

export const HunchItem = ({ hunch }: { hunch: IHunch }) => (
  <div className={`a pop ${hunch.checkedByNo ? 'done' : ''}`}>
    <i />
    <span>
      {hunch.checkedByNo ? <s>{hunch.text}</s> : hunch.text}
      {hunch.checkedByNo && <small>checked by Q{hunch.checkedByNo}</small>}
    </span>
  </div>
);

/** The left column: what the player knows and what they suspect. */
export const Notebook = ({ play }: { play: IPlay }) => {
  const facts = knownFacts({ play });
  const checked = play.hunches.filter((h) => h.checkedByNo).length;
  return (
    <section className="col notebook">
      <h2 className="label">What you know · <span key={facts.length} className="bump">{facts.length}</span></h2>
      {facts.length ? (
        <div className="facts">
          {facts.map((fact, i) => (
            <div key={fact.id} className={`fact ${i === facts.length - 1 ? 'new' : ''}`}>
              <span>{fact.shortFact}</span>
              <span className="mono">Q{fact.questionNo}</span>
            </div>
          ))}
        </div>
      ) : (
        <div className="empty"><b>No facts yet</b>Every answer you get is turned into a short fact here.</div>
      )}
      <div className="hunch">
        <h2 className="label">Your hunches{play.hunches.length > 0 && ` · ${checked} of ${play.hunches.length} checked`}</h2>
        {play.hunches.map((hunch) => <HunchItem key={hunch.id} hunch={hunch} />)}
        {!play.hunches.length && (
          <div className="a"><span>When you guess an answer, it&apos;s saved here. It gets struck out once a question checks it.</span></div>
        )}
      </div>
    </section>
  );
};

export const HintList = ({ hints, total }: { hints: string[]; total: number }) =>
  hints.map((hint, i) => (
    <div key={hint} className="resp r-warn">
      <b>Hint {i + 1} of {total}</b> · 5 points off
      <br />
      {hint}
    </div>
  ));
