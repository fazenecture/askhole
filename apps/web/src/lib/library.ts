import type { ICase } from './api.types';

export interface ILibrarySection {
  key: ICase['difficulty'];
  title: string;
  blurb: string;
  cases: ICase[];
}

// No timing data yet, so the blurbs describe effort rather than promise minutes.
const SECTIONS: Omit<ILibrarySection, 'cases'>[] = [
  { key: 'easy', title: 'Quick ones', blurb: 'Short and sharp. A few questions should crack them.' },
  { key: 'medium', title: 'Think it through', blurb: 'More to dig into. Follow your leads.' },
  { key: 'hard', title: 'Tough ones', blurb: 'For when you want a real challenge.' },
];

/** The first case is featured on its own. The rest go into one section per difficulty, mysteries mixed in. */
export const groupCases = ({ cases }: { cases: ICase[] }): { featured: ICase | undefined; sections: ILibrarySection[] } => {
  const [featured, ...rest] = cases;
  const sections = SECTIONS.map((s) => ({ ...s, cases: rest.filter((c) => c.difficulty === s.key) }));
  return { featured, sections: sections.filter((s) => s.cases.length) };
};
