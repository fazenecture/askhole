import type { ICase } from './api.types';

const CATEGORIES: Record<ICase['category'], string> = {
  dailyLife: 'Daily life', product: 'Product', trading: 'Trading', business: 'Business', work: 'Work', money: 'Money',
  shopping: 'Shopping',
};
const DIFFICULTIES: Record<ICase['difficulty'], string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };

export const categoryLabel = ({ category }: Pick<ICase, 'category'>): string => CATEGORIES[category];
export const difficultyLabel = ({ difficulty }: Pick<ICase, 'difficulty'>): string => DIFFICULTIES[difficulty];

const KINDS: Record<ICase['kind'], { short: string; label: string; prompt: string; placeholder: string; reveal: string; tagline: string }> = {
  mystery: {
    short: 'Mystery',
    label: 'OBSERVATION',
    prompt: 'What is causing it?',
    placeholder: 'Write the cause in a sentence or two',
    reveal: "Here's what was going on.",
    tagline: 'Find the cause by asking, not guessing.',
  },
  statement: {
    short: 'Statement',
    label: 'WHAT THEY SAID',
    prompt: "What's the real picture?",
    placeholder: "Say what's really behind it, in a sentence or two",
    reveal: "Here's the real picture.",
    tagline: "Don't take it at face value. Ask.",
  },
};

export const kindCopy = ({ kind }: Pick<ICase, 'kind'>) => KINDS[kind];
