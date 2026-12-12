import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { installDismissedKey } from '../../lib/pwa/dismissal.ts';
import { listenForInstallPrompt, resetInstallPrompt } from '../../lib/pwa/install-prompt.ts';
import { InstallBanner, resetInstallBanner } from './InstallBanner.tsx';

const SAFARI_26 =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1';
const ANDROID_CHROME =
  'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const WINDOWS_CHROME =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

let standalone = false;
let stopListening: () => void = () => undefined;

beforeEach(() => {
  standalone = false;
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: standalone, media: query }));
  stopListening = listenForInstallPrompt(window);
});

afterEach(() => {
  cleanup();
  stopListening();
  resetInstallPrompt();
  resetInstallBanner();
  window.localStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const chromeOffers = (
  outcome: 'accepted' | 'dismissed' = 'accepted',
  userAgent: string = ANDROID_CHROME,
) => {
  vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(userAgent);
  const event = new Event('beforeinstallprompt', { cancelable: true });
  const prompt = vi.fn(() => Promise.resolve());
  Object.assign(event, { prompt, userChoice: Promise.resolve({ outcome }) });
  act(() => {
    window.dispatchEvent(event);
  });
  return prompt;
};

const banner = () => screen.queryByRole('region', { name: 'Add Kickoff Club to your home screen' });

describe('InstallBanner', () => {
  it('shows nothing in a browser that can’t install', () => {
    render(<InstallBanner />);
    expect(banner()).toBeNull();
  });

  it('offers Chrome’s install dialog', async () => {
    render(<InstallBanner />);
    const prompt = chromeOffers('accepted');

    fireEvent.click(screen.getByRole('button', { name: 'Install the app' }));

    await vi.waitFor(() => {
      expect(prompt).toHaveBeenCalledOnce();
    });
    act(() => {
      window.dispatchEvent(new Event('appinstalled'));
    });
    expect(banner()).toBeNull();
  });

  it('shows nothing in desktop Chrome, whose address bar offers to install', () => {
    render(<InstallBanner />);
    chromeOffers('accepted', WINDOWS_CHROME);
    expect(banner()).toBeNull();
  });

  it('counts a cancel in Chrome’s dialog as a close', async () => {
    render(<InstallBanner />);
    chromeOffers('dismissed');

    fireEvent.click(screen.getByRole('button', { name: 'Install the app' }));

    await vi.waitFor(() => {
      expect(window.localStorage.getItem(installDismissedKey)).not.toBeNull();
    });
    expect(banner()).toBeNull();
  });

  it('gives Safari on iPhone the steps instead of a button', () => {
    vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(SAFARI_26);
    render(<InstallBanner />);

    expect(banner()?.textContent).toContain('tap •••, then Share, then Add to Home Screen');
    expect(screen.queryByRole('button', { name: 'Install the app' })).toBeNull();
    expect(screen.getByText('Show me how')).toBeTruthy();
  });

  it('hides for 30 days after a close', () => {
    render(<InstallBanner />);
    chromeOffers();

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(banner()).toBeNull();
    expect(Number(window.localStorage.getItem(installDismissedKey))).toBeGreaterThan(0);
  });

  it('stays hidden after a recent close', () => {
    window.localStorage.setItem(installDismissedKey, String(Date.now()));
    render(<InstallBanner />);
    chromeOffers();
    expect(banner()).toBeNull();
  });

  it('never shows in the installed app', () => {
    standalone = true;
    vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(SAFARI_26);
    render(<InstallBanner />);
    expect(banner()).toBeNull();
  });
});
