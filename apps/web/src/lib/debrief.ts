import type { IDebrief, IPathStep, QuestionMark } from './api.types';

interface IDebriefReqObj {
  debrief: IDebrief;
}

export interface IStatCard {
  label: string;
  value: string;
  note: string;
}

const SQUARES: Record<QuestionMark, string> = { key: '🟨', lead: '🟦', noLead: '⬜' };

export const plural = ({ count, one, many }: { count: number; one: string; many: string }): string =>
  `${count} ${count === 1 ? one : many}`;

export const isSolved = ({ debrief }: IDebriefReqObj): boolean => debrief.status === 'solved';

/** Spoiler free: the shape of the questions, never their words. */
export const shareText = ({ debrief }: IDebriefReqObj): string => {
  const { questions, par, hintsUsed } = debrief.stats;
  const result = `${isSolved({ debrief }) ? 'Solved in' : 'Gave up after'} ${questions}`;
  const hints = hintsUsed ? ` · ${plural({ count: hintsUsed, one: 'hint', many: 'hints' })}` : '';
  return [`Askhole · ${debrief.title}`, debrief.shareSquares.map((mark) => SQUARES[mark]).join(''), `${result} · par ${par}${hints}`]
    .filter(Boolean)
    .join('\n');
};

export const statCards = ({ debrief }: IDebriefReqObj): IStatCard[] => {
  const { stats } = debrief;
  const misses = [
    stats.wrongAnswers ? `${stats.wrongAnswers} wrong` : '',
    stats.closeAnswers ? `${stats.closeAnswers} close` : '',
  ].filter(Boolean);
  const tries = misses.length ? `${misses.join(', ')} before` : 'first try';
  return [
    { label: 'Questions', value: String(stats.questions), note: `par ${stats.par}` },
    { label: 'Dead ends', value: String(stats.deadEnds), note: `of ${stats.questions}` },
    { label: 'Not counted', value: String(stats.notCounted), note: plural({ count: stats.guesses, one: 'guess', many: 'guesses' }) },
    {
      label: 'Hunches checked',
      value: `${stats.hunchesChecked} / ${stats.hunches}`,
      note: stats.hunches ? '' : 'no guesses made',
    },
    {
      label: 'Hints used',
      value: `${stats.hintsUsed} / ${stats.hintsTotal}`,
      note: stats.hintsUsed ? `${stats.hintsUsed * 5} points off` : 'none',
    },
    { label: 'Score', value: String(stats.score), note: isSolved({ debrief }) ? tries : 'gave up' },
  ];
};

export const pathLabel = ({ step }: { step: IPathStep }): string => {
  if (step.mark === 'key') return 'cracked it';
  const labels: Record<IPathStep['state'], string> = {
    useful: 'lead', noLead: 'no lead', tooBroad: 'too broad', guess: 'guess', cantCheck: "can't be checked", repeat: 'repeat',
  };
  return labels[step.state];
};

/** One line under the debrief title about how the run went against par. */
export const verdictLine = ({ debrief }: IDebriefReqObj): string => {
  if (!isSolved({ debrief })) return 'Giving up is how you learn the shape of a case. The strong path below shows a quick route.';
  const { questions, par } = debrief.stats;
  if (questions < par) return 'Under par. That was sharp questioning.';
  if (questions === par) return 'Right on par.';
  const over = questions - par;
  return `${over} over par. The strong path below shows a shorter route.`;
};
