import { Debrief } from '../../../components/Debrief';

export default async function DebriefPage({ params }: PageProps<'/debrief/[sessionId]'>) {
  const { sessionId } = await params;
  return <Debrief key={sessionId} sessionId={sessionId} />;
}
