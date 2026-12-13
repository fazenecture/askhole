import type { Metadata, Viewport } from 'next';
import { IBM_Plex_Mono, Nunito } from 'next/font/google';
import type { ReactNode } from 'react';
import './globals.css';

const sans = Nunito({ subsets: ['latin'], weight: ['600', '700', '800', '900'], variable: '--sans' });
const mono = IBM_Plex_Mono({ subsets: ['latin'], weight: ['400', '600'], variable: '--mono' });

export const metadata: Metadata = {
  title: 'askhole',
  description: 'Solve it by asking, not guessing. Short cases that train you to ask better questions.',
  appleWebApp: { capable: true, title: 'askhole' },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F7F7F2' },
    { media: '(prefers-color-scheme: dark)', color: '#1A2029' },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
