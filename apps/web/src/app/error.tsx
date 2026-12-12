'use client';

import { Notice } from '../components/Notice';
import { TopBar } from '../components/TopBar';

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <>
      <TopBar />
      <Notice title="Something broke" text="That one's on us. Your case is saved in this browser." onRetry={reset} />
    </>
  );
}
