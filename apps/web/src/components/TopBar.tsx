import Link from 'next/link';
import type { ReactNode } from 'react';

const Logo = () => (
  <svg width="30" height="30" viewBox="60 40 140 140" aria-hidden="true">
    <rect x="60" y="40" width="140" height="140" rx="30" fill="#1B2430" />
    <path d="M110 88 a20 20 0 1 1 30 17 q-10 6 -10 17" fill="none" stroke="#FFD84D" strokeWidth="11" strokeLinecap="round" />
    <circle cx="130" cy="142" r="8" fill="#FFD84D" />
    <polygon points="125,145 135,145 139,163 121,163" fill="#FFD84D" />
  </svg>
);

/** onHome replaces the plain link while a case is open, so leaving can be confirmed first. On phones the name then makes room for the buttons. */
export const TopBar = ({ onHome, children }: { onHome?: () => void; children?: ReactNode }) => (
  <header className="top">
    {onHome ? (
      <button type="button" className="logo" onClick={onHome} aria-label="askhole home">
        <Logo />
        <span className="wide">askhole</span>
      </button>
    ) : (
      <Link href="/" className="logo" aria-label="askhole home">
        <Logo />
        <span>askhole</span>
      </Link>
    )}
    {children && <div className="topR">{children}</div>}
  </header>
);
