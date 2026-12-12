'use client';

import { useEffect } from 'react';

import { listenForInstallPrompt } from '../../lib/pwa/install-prompt.ts';

/**
 * Catches Chrome's install event on every page, so the install banner (#145) can use it later
 * on My picks. Renders nothing.
 */
export function InstallPromptListener() {
  useEffect(() => listenForInstallPrompt(window), []);
  return null;
}
