'use client';

import { useEffect } from 'react';

/** A short message at the bottom of the screen that leaves on its own. */
export const Toast = ({ text, onDone }: { text: string; onDone: () => void }) => {
  useEffect(() => {
    const timer = setTimeout(onDone, 2800);
    return () => clearTimeout(timer);
  }, [text, onDone]);
  return (
    <div className="toast" role="status" key={text}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5L20 7" /></svg>
      {text}
    </div>
  );
};
