import type { IAnswer } from '../lib/api.types';
import { countedAnswers, uncountedAnswers, uncountedLabel, uncountedTip, type IPlay } from '../lib/play';

interface IFlagProps {
  isFlagged: boolean;
  onFlag: () => void;
}

const FlagButton = ({ isFlagged, onFlag }: IFlagProps) => {
  const label = isFlagged ? 'Flagged for review' : "That's not fair";
  return (
    <button type="button" className="flag" disabled={isFlagged} onClick={onFlag} title={label} aria-label={label}>
      <svg width="15" height="15" viewBox="0 0 24 24" fill={isFlagged ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
        <path d="M5 22V3h13l-3 5 3 5H5" />
      </svg>
    </button>
  );
};

/** Counted question tags: [lead, other]. In statement cases a fair question is not a dead end. */
const TAGS = { mystery: ['lead', 'no lead'], statement: ['good question', 'fair'] } as const;

interface IQuestionListProps {
  play: IPlay;
  observation: string;
  /** Desktop shows a tree you can branch from. Phones show a plain list. */
  canBranch: boolean;
  kind: 'mystery' | 'statement';
  onBranch: (req: { questionNo: number }) => void;
  onFlag: (req: { seq: number }) => void;
}

export const QuestionList = ({ play, canBranch, kind, onBranch, onFlag }: IQuestionListProps) => {
  const counted = countedAnswers({ play });
  if (!counted.length) {
    return (
      <div className="emptyQ">
        <b>No questions yet</b>
        Your questions and what you find out will build up here.
      </div>
    );
  }

  const numbers = new Set(counted.map((a) => a.questionNo));
  const childrenOf = ({ no }: { no: number | null }): IAnswer[] =>
    counted.filter((a) => (a.parentNo !== null && numbers.has(a.parentNo) ? a.parentNo : null) === no);

  const renderQuestion = ({ answer }: { answer: IAnswer }) => {
    const no = answer.questionNo!;
    const isLead = answer.state === 'useful';
    const isSelected = canBranch && play.parentNo === no;
    const children = canBranch ? childrenOf({ no }) : [];
    const content = (
      <>
        <span className="mono">Q{no}</span>
        <span>
          <b>{answer.question}</b>
          <span className={`tag ${isLead ? 't-lead' : 't-no'}`}>{TAGS[kind][isLead ? 0 : 1]}</span>
          <small>{answer.fact?.answer}</small>
        </span>
      </>
    );
    return (
      <div key={answer.seq}>
        <div className="nodeRow rise">
          {canBranch ? (
            <button type="button" className={`node ${isSelected ? 'sel' : ''}`} aria-pressed={isSelected} onClick={() => onBranch({ questionNo: no })}>
              {content}
            </button>
          ) : (
            <div className="node">{content}</div>
          )}
          <FlagButton isFlagged={play.flaggedSeqs.includes(answer.seq)} onFlag={() => onFlag({ seq: answer.seq })} />
        </div>
        {children.length > 0 && <div className="kids">{children.map((child) => renderQuestion({ answer: child }))}</div>}
      </div>
    );
  };

  return <div>{(canBranch ? childrenOf({ no: null }) : counted).map((answer) => renderQuestion({ answer }))}</div>;
};

export const NotCountedLog = ({ play, kind, onFlag }: Pick<IQuestionListProps, 'play' | 'kind' | 'onFlag'>) => {
  const answers = uncountedAnswers({ play });
  if (!answers.length) return null;
  return (
    <details className="nc" open>
      <summary>Not counted · {answers.length}</summary>
      {answers.map((answer) => (
        <div key={answer.seq} className="nodeRow">
          <div className="ncI">
            <span className="tag t-x">{uncountedLabel({ state: answer.state, kind })}</span>
            {answer.question}
            <small>{uncountedTip({ answer, kind })}</small>
          </div>
          <FlagButton isFlagged={play.flaggedSeqs.includes(answer.seq)} onFlag={() => onFlag({ seq: answer.seq })} />
        </div>
      ))}
    </details>
  );
};
