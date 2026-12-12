'use client';

import { useCallback } from 'react';
import { api, ApiErrorTypes } from '../lib/api';
import { useLoad } from '../lib/hooks';
import { CaseScreen } from './CaseScreen';
import { Loading, Notice } from './Notice';
import { TopBar } from './TopBar';

export const CaseLoader = ({ caseId }: { caseId: string }) => {
  const load = useCallback(() => api.fetchCase({ caseId }), [caseId]);
  const { data, error, retry } = useLoad({ load });
  // Only mounted in the browser, so it can read the saved case straight away.
  if (data) return <CaseScreen theCase={data} />;
  return (
    <>
      <TopBar />
      {!error && <Loading text="Opening the case" />}
      {error && (error.type === ApiErrorTypes.NotFound || error.type === ApiErrorTypes.BadInput) && (
        <Notice title="We couldn't find that case" text="It may have been removed. Pick another one." />
      )}
      {error && error.type !== ApiErrorTypes.NotFound && error.type !== ApiErrorTypes.BadInput && (
        <Notice title="The case didn't load" text={error.message} onRetry={retry} />
      )}
    </>
  );
};
