import type { MetadataRoute } from 'next';

/**
 * The web app manifest (#53), so phones and computers can install Kickoff Club and open it in its
 * own window. `/` sends a signed-in player to their last pool and everyone else to the landing
 * page. The colours match the dark header and the icon background (`--color-gray-925`).
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Kickoff Club',
    short_name: 'Kickoff Club',
    description: 'Weekly sports picks with friends, sealed until kickoff.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#17171c',
    theme_color: '#17171c',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
