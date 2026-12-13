'use client';

import Link from 'next/link';
import { api } from '../lib/api';
import { useLoad } from '../lib/hooks';
import { categoryLabel, difficultyLabel, kindCopy } from '../lib/labels';
import { Notice } from './Notice';
import { LibrarySkeleton } from './Skeleton';
import { TopBar } from './TopBar';

export const Library = () => {
  const { data: cases, error, retry } = useLoad({ load: api.fetchCases });
  const featured = cases?.[0];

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
                {['Start here', kindCopy(featured).short, categoryLabel(featured), difficultyLabel(featured), `Par ${featured.par}`].join(' · ').toUpperCase()}
              </div>
              <h1>{featured.observation}</h1>
              <p>{kindCopy(featured).tagline}</p>
            </div>
            <Link href={`/cases/${featured.id}`} className="btn">Start case</Link>
          </div>
          <div className="grid3">
            {cases.map((c) => (
              <Link key={c.id} href={`/cases/${c.id}`} className="card cc">
                <span className={`pill cat-${c.category}`}>{`${kindCopy(c).short} · ${categoryLabel(c)}`.toUpperCase()}</span>
                <h2>{c.title}</h2>
                <p>{c.observation}</p>
                <span className="meta">
                  <span>{difficultyLabel(c)} · par {c.par}</span>
                  <span>Play</span>
                </span>
              </Link>
            ))}
          </div>
        </main>
      )}
    </>
  );
};
