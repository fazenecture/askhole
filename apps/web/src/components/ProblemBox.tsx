import { ApiErrorTypes, type ApiError } from '../lib/api';

interface IProblemBoxProps {
  problem: ApiError;
  onDebrief: () => void;
  onConclude?: () => void;
  onGiveUp: () => void;
  onRestart: () => void;
}

/** What went wrong, with the way forward when trying again won't help. */
export const ProblemBox = ({ problem, onDebrief, onConclude, onGiveUp, onRestart }: IProblemBoxProps) => (
  <div className="resp r-err" role="alert">
    {problem.message}
    {problem.type === ApiErrorTypes.CaseOver && (
      <div className="acts"><button type="button" className="chip" onClick={onDebrief}>See the debrief</button></div>
    )}
    {problem.type === ApiErrorTypes.QuestionCap && (
      <div className="acts">
        {onConclude && <button type="button" className="chip" onClick={onConclude}>Write conclusion</button>}
        <button type="button" className="chip" onClick={onGiveUp}>Give up</button>
      </div>
    )}
    {problem.type === ApiErrorTypes.NotFound && (
      <div className="acts"><button type="button" className="chip" onClick={onRestart}>Start this case again</button></div>
    )}
  </div>
);
