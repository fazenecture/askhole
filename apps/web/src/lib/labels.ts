import type { ICase } from './api.types';

const CATEGORIES: Record<ICase['category'], string> = {
  dailyLife: 'Daily life', product: 'Product', trading: 'Trading', business: 'Business',
};
const DIFFICULTIES: Record<ICase['difficulty'], string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };

export const categoryLabel = ({ category }: Pick<ICase, 'category'>): string => CATEGORIES[category];
export const difficultyLabel = ({ difficulty }: Pick<ICase, 'difficulty'>): string => DIFFICULTIES[difficulty];
