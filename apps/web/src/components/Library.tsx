'use client';

import Link from 'next/link';
import { api } from '../lib/api';
import { useLoad } from '../lib/hooks';
import { categoryLabel, difficultyLabel, kindCopy } from '../lib/labels';
import { groupCases } from '../lib/library';
import { Notice } from './Notice';
import { LibrarySkeleton } from './Skeleton';
import { TopBar } from './TopBar';

export const Library = () => {
  const { data: cases, error, retry } = useLoad({ load: api.fetchCases });
  const { featured, sections } = groupCases({ cases: cases ?? [] });

  return (
    <>
      <TopBar />
      {error && <Notice title="The cases didn't load" text={error.message} onRetry={retry} />}
      {!error && !cases && <LibrarySkeleton />}
      {cases && !featured && <Notice title="No cases yet" text="New cases are on their way. Check back soon." onRetry={retry} />}
      {cases && featured && (
        <main className="wrap">
          <div className="feat">
            <div>
              <div className="mono">
                {['Start here', categoryLabel(featured), difficultyLabel(featured)].join(' · ').toUpperCase()}
              </div>
              <h1>{featured.observation}</h1>
              <p>{kindCopy(featured).tagline}</p>
            </div>
            <Link href={`/cases/${featured.id}`} className="btn">Start case</Link>
          </div>
          {sections.map((section) => (
            <section key={section.key} className="shelf" aria-labelledby={`shelf-${section.key}`}>
              <div className="shelfHead">
                <h2 id={`shelf-${section.key}`}>{section.title}</h2>
                <span>{section.blurb}</span>
              </div>
              <div className="shelfRow">
                {section.cases.map((c) => (
                  <Link key={c.id} href={`/cases/${c.id}`} className={`card mini cat-${c.kind === 'mystery' ? 'mystery' : c.category}`}>
                    {c.kind === 'mystery' && <span className="kindTag">Mystery</span>}
                    <h3>{c.title}</h3>
                    <span className="meta">
                      {categoryLabel(c)} · {c.kind === 'statement' ? `${c.goodTotal} to find` : `par ${c.par}`}
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </main>
      )}
    </>
  );
};
