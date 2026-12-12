import { Notice } from '../components/Notice';
import { TopBar } from '../components/TopBar';

export default function NotFound() {
  return (
    <>
      <TopBar />
      <Notice title="There's nothing here" text="That page doesn't exist. The cases do." />
    </>
  );
}
