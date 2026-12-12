import Link from 'next/link';

/** A whole page message: something failed to load, or isn't there. */
export const Notice = ({ title, text, onRetry }: { title: string; text: string; onRetry?: () => void }) => (
  <main className="wrap">
    <div className="card notice" role="alert">
      <h1>{title}</h1>
      <p className="soft">{text}</p>
      <div className="chips">
        {onRetry && <button type="button" className="btn pri" onClick={onRetry}>Try again</button>}
        <Link href="/" className="btn">See all cases</Link>
      </div>
    </div>
  </main>
);

export const Loading = ({ text }: { text: string }) => (
  <main className="wrap">
    <p className="soft" role="status">{text}</p>
  </main>
);
