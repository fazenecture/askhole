'use client';

import { useSlow } from '../lib/hooks';

/** Grey blocks that pulse, in the shape of the page that's on its way. */
const Bar = ({ w = '100%', h = 14 }: { w?: string; h?: number }) => <span className="sk" style={{ width: w, height: h }} />;

/** Shown under a skeleton once a load has taken long enough to need explaining. */
export const SlowNote = ({ isSlow }: { isSlow: boolean }) =>
  isSlow ? <p className="small slowNote">Waking the server up. The first visit after a quiet spell takes a few seconds.</p> : null;

const Frame = ({ label, children }: { label: string; children: React.ReactNode }) => {
  const isSlow = useSlow({ isWaiting: true });
  return (
    <main className="wrap" aria-busy="true">
      <span className="srOnly" role="status">{label}</span>
      <div aria-hidden="true">{children}</div>
      <SlowNote isSlow={isSlow} />
    </main>
  );
};

export const LibrarySkeleton = () => (
  <Frame label="Getting the cases">
    <div className="feat skFeat">
      <div className="stack" style={{ flex: 1 }}>
        <Bar w="220px" h={12} />
        <Bar w="90%" h={26} />
        <Bar w="60%" h={26} />
        <Bar w="240px" />
      </div>
      <Bar w="120px" h={44} />
    </div>
    <div className="grid3">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="card cc">
          <Bar w="90px" h={12} />
          <Bar w="70%" h={20} />
          <Bar />
          <Bar w="85%" />
          <span className="meta"><Bar w="100px" h={12} /><Bar w="40px" h={12} /></span>
        </div>
      ))}
    </div>
  </Frame>
);

export const CaseSkeleton = () => (
  <Frame label="Opening the case">
    <div className="row caseBar"><Bar w="130px" h={44} /><Bar w="200px" h={44} /></div>
    <div className="obs stack">
      <Bar w="110px" h={12} />
      <Bar w="80%" h={26} />
      <Bar w="55%" h={26} />
      <Bar w="45%" />
    </div>
    <div className="cols">
      <section className="card col">
        <Bar w="90px" h={12} />
        <div className="empty skEmpty"><Bar w="70%" /></div>
        <Bar w="110px" h={12} />
        <div className="empty skEmpty"><Bar w="60%" /></div>
      </section>
      <section className="card col colQ">
        <Bar w="120px" h={12} />
        <div className="troot"><Bar w="75%" /><Bar w="40%" h={12} /></div>
        <div className="askF">
          <Bar w="160px" h={13} />
          <div className="ask"><Bar h={48} /><Bar w="64px" h={48} /></div>
        </div>
      </section>
    </div>
  </Frame>
);

export const DebriefSkeleton = () => (
  <Frame label="Writing your debrief">
    <div className="debTop stack">
      <Bar w="120px" h={12} />
      <Bar w="50%" h={30} />
      <Bar w="70%" />
    </div>
    <div className="stats">
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="card stat stack"><Bar w="60px" h={28} /><Bar w="90px" h={12} /></div>
      ))}
    </div>
    <div className="two">
      <div className="card col"><Bar w="100px" h={16} /><Bar /><Bar w="90%" /><Bar w="80%" /><Bar w="85%" /></div>
      <div className="side">
        <div className="card col"><Bar w="140px" h={16} /><Bar /><Bar w="70%" /></div>
        <div className="card col"><Bar w="120px" h={16} /><Bar /><Bar w="75%" /></div>
      </div>
    </div>
  </Frame>
);

/** The answer card while a question is on its way: the question stays visible, the answer pulses. */
export const PendingAnswer = ({ question, label }: { question?: string; label: string }) => {
  const isSlow = useSlow({ isWaiting: true });
  return (
    <div className="resp r-pending" role="status">
      {question && <div className="asked">You asked: {question}</div>}
      <div className="pendingLine">
        <span className="dots" aria-hidden="true"><i /><i /><i /></span>
        {label}
      </div>
      {isSlow && <div className="small">Taking longer than usual. The first question after a quiet spell can take a few seconds.</div>}
    </div>
  );
};
