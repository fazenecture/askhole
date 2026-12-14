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
  if (debrief.kind === 'statement') {
    const { goodFound, goodTotal } = debrief.stats;
    const dots = '🟦'.repeat(goodFound) + '⬜'.repeat(Math.max(0, goodTotal - goodFound));
    const end = isSolved({ debrief }) ? 'Read the real picture' : 'Gave up';
    return [`Askhole · ${debrief.title}`, dots, `${goodFound} of ${goodTotal} questions that matter · ${end}`].join('\n');
  }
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
  const hints = {
    label: 'Hints used',
    value: `${stats.hintsUsed} / ${stats.hintsTotal}`,
    note: stats.hintsUsed ? `${stats.hintsUsed * 5} points off` : 'none',
  };
  const score = { label: 'Score', value: String(stats.score), note: isSolved({ debrief }) ? tries : 'gave up' };
  if (debrief.kind === 'statement') {
    return [
      { label: 'Questions that matter', value: `${stats.goodFound} / ${stats.goodTotal}`, note: `from ${plural({ count: stats.questions, one: 'question', many: 'questions' })}` },
      { label: 'Not counted', value: String(stats.notCounted), note: 'no points lost' },
      hints,
      score,
    ];
  }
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

export const pathLabel = ({ step, kind = 'mystery' }: { step: IPathStep; kind?: IDebrief['kind'] }): string => {
  if (kind === 'statement') {
    const statementLabels: Partial<Record<IPathStep['state'], string>> = {
      useful: 'good question', noLead: 'fair', cantCheck: 'not covered',
    };
    if (statementLabels[step.state]) return statementLabels[step.state]!;
  }
  if (step.mark === 'key') return 'cracked it';
  const labels: Record<IPathStep['state'], string> = {
    useful: 'lead', noLead: 'no lead', tooBroad: 'too broad', guess: 'guess', cantCheck: "can't be checked", repeat: 'repeat',
  };
  return labels[step.state];
};

/** One line under the debrief title about how the run went against par. */
export const verdictLine = ({ debrief }: IDebriefReqObj): string => {
  if (debrief.kind === 'statement') {
    const missed = debrief.stats.goodTotal - debrief.stats.goodFound;
    if (!missed) return 'You asked every question that matters.';
    return `The ${missed === 1 ? 'question' : `${missed} questions`} you missed ${missed === 1 ? 'is' : 'are'} below, with why each one matters.`;
  }
  if (!isSolved({ debrief })) return 'Giving up is how you learn the shape of a case. The strong path below shows a quick route.';
  const { questions, par } = debrief.stats;
  if (questions < par) return 'Under par. That was sharp questioning.';
  if (questions === par) return 'Right on par.';
  const over = questions - par;
  return `${over} over par. The strong path below shows a shorter route.`;
};
