'use client';

import dynamic from 'next/dynamic';

// The code form reads the tab's session storage and the URL fragment, which only exist in the
// browser, so it is not rendered on the server at all.
export const ClientCodeForm = dynamic(
  () => import('./CodeForm.tsx').then((module) => module.CodeForm),
  { ssr: false },
);
