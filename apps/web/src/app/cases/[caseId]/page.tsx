import { Suspense } from 'react';
import { CaseLoader } from '../../../components/CaseLoader';

export default async function CasePage({ params }: PageProps<'/cases/[caseId]'>) {
  const { caseId } = await params;
  return (
    <Suspense>
      <CaseLoader key={caseId} caseId={caseId} />
    </Suspense>
  );
}
