import type { ICase } from './api.types';
import { categoryLabel } from './labels';

export interface ILibrarySection {
  key: string;
  title: string;
  blurb: string;
  cases: ICase[];
}

const STATEMENT_SECTIONS: { category: ICase['category']; title: string; blurb: string }[] = [
  { category: 'work', title: 'At work', blurb: 'Offers, bosses and office talk' },
  { category: 'money', title: 'Money', blurb: 'Returns, tips and big promises' },
  { category: 'shopping', title: 'Shopping', blurb: 'Sales, prices and sales pitches' },
  { category: 'dailyLife', title: 'Everyday life', blurb: 'Ads, rent and what people tell you' },
];

/** The first case is featured on its own. The rest go into one section per category, mysteries last. */
export const groupCases = ({ cases }: { cases: ICase[] }): { featured: ICase | undefined; sections: ILibrarySection[] } => {
  const [featured, ...rest] = cases;
  const statements = rest.filter((c) => c.kind === 'statement');
  const known = new Set(STATEMENT_SECTIONS.map((s) => s.category));
  const sections: ILibrarySection[] = STATEMENT_SECTIONS.map(({ category, title, blurb }) => ({
    key: category, title, blurb, cases: statements.filter((c) => c.category === category),
  }));
  for (const c of statements.filter((s) => !known.has(s.category))) {
    let section = sections.find((s) => s.key === c.category);
    if (!section) {
      section = { key: c.category, title: categoryLabel(c), blurb: 'Things people tell you', cases: [] };
      sections.push(section);
    }
    section.cases.push(c);
  }
  sections.push({
    key: 'mystery', title: 'Mysteries', blurb: 'Something odd is happening. Find out why.',
    cases: rest.filter((c) => c.kind === 'mystery'),
  });
  return { featured, sections: sections.filter((s) => s.cases.length) };
};
