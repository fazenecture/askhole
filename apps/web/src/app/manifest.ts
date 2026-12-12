import type { MetadataRoute } from 'next';

/** Makes the app installable to the home screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'askhole',
    short_name: 'askhole',
    description: 'Solve it by asking, not guessing.',
    start_url: '/',
    display: 'standalone',
    background_color: '#FDFDFB',
    theme_color: '#1B2430',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
