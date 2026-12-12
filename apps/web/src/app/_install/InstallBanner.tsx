'use client';

import { Button, Icon, Logo } from '@kickoff/ui';
import { useId, useSyncExternalStore } from 'react';

import { isPhoneOrTablet } from '../../lib/pwa/device.ts';
import { isInstallDismissed, saveInstallDismissal } from '../../lib/pwa/dismissal.ts';
import {
  canPromptInstall,
  promptInstall,
  subscribeInstallPrompt,
  wasInstalledNow,
} from '../../lib/pwa/install-prompt.ts';
import { isInstalled } from '../../lib/pwa/installed.ts';
import { iosInstallSteps } from '../../lib/pwa/ios-steps.ts';
import styles from './InstallBanner.module.css';

/** What the banner offers on this device. */
type Offer = 'none' | 'button' | 'ios-share' | 'ios-more-then-share';

const closed = new Set<() => void>();
// Remembers a close for this page load too, in case storage is blocked.
let closedNow = false;

const subscribe = (onChange: () => void) => {
  const stop = subscribeInstallPrompt(onChange);
  closed.add(onChange);
  window.addEventListener('storage', onChange);
  return () => {
    stop();
    closed.delete(onChange);
    window.removeEventListener('storage', onChange);
  };
};

const readOffer = (): Offer => {
  if (closedNow || wasInstalledNow()) return 'none';
  let offer: Offer = 'none';
  const { userAgent } = window.navigator;
  const { mobile } =
    (window.navigator as { userAgentData?: { mobile?: boolean } }).userAgentData ?? {};
  if (canPromptInstall() && isPhoneOrTablet(userAgent, mobile)) offer = 'button';
  else {
    const steps = iosInstallSteps(userAgent, window.navigator.maxTouchPoints);
    if (steps) offer = `ios-${steps}`;
  }
  // Most browsers stop here; only the ones that can install ask the rest.
  if (offer === 'none' || isInstalled()) return 'none';
  return isInstallDismissed(window.localStorage, Date.now()) ? 'none' : offer;
};

const close = () => {
  closedNow = true;
  saveInstallDismissal(window.localStorage, Date.now());
  for (const listener of closed) listener();
};

/** Clears the close for this page load. Tests only. */
export const resetInstallBanner = (): void => {
  closedNow = false;
};

export interface InstallBannerProps {
  readonly className?: string;
}

/**
 * Asks the player to add Kickoff Club to their home screen (#145, option A). Chrome on Android
 * gets an Install button; Safari on iOS gets the steps, as it has no button. Desktop browsers
 * get nothing: their address bar already offers to install. It shows nothing in the
 * installed app, in other browsers, or for 30 days after the player closes it. The server renders
 * nothing: only the browser knows these things.
 */
export function InstallBanner({ className }: InstallBannerProps) {
  const titleId = useId();
  const offer = useSyncExternalStore(subscribe, readOffer, () => 'none' as const);
  if (offer === 'none') return null;

  const install = async () => {
    // A "Cancel" in Chrome's dialog counts as closing the banner; "Install" hides it for good.
    if ((await promptInstall()) === 'dismissed') close();
  };

  return (
    <section
      className={[styles.banner, className].filter(Boolean).join(' ')}
      aria-labelledby={titleId}
    >
      <div className={styles.row}>
        <span className={styles.tile}>
          <Logo />
        </span>
        <div className={styles.text}>
          <h2 id={titleId} className={styles.title}>
            Add Kickoff Club to your home screen
          </h2>
          {offer === 'button' ? (
            <p className={styles.body}>
              Open it in one tap, in its own window, next to your other apps.
            </p>
          ) : (
            <>
              <p className={styles.body}>
                {offer === 'ios-more-then-share' ? (
                  <>
                    In Safari, tap <b>•••</b>, then <b>Share</b>, then <b>Add to Home Screen</b>.
                  </>
                ) : (
                  <>
                    In Safari, tap <b>Share</b>, then <b>Add to Home Screen</b>.
                  </>
                )}{' '}
                It opens like an app.
              </p>
              <details className={styles.help}>
                <summary>Show me how</summary>
                <ul className={styles.body}>
                  <li>
                    If you see the <b>Share</b> button at the bottom or top of Safari, tap it.
                  </li>
                  <li>
                    If you don’t, tap <b>•••</b> first, then <b>Share</b>.
                  </li>
                  <li>
                    Scroll down, tap <b>Add to Home Screen</b>, then <b>Add</b>.
                  </li>
                </ul>
              </details>
            </>
          )}
        </div>
        <button type="button" className={styles.close} onClick={close} aria-label="Close">
          <Icon name="close" />
        </button>
      </div>
      {offer === 'button' && (
        <Button
          type="button"
          fullWidth
          iconStart="download"
          onClick={() => {
            void install();
          }}
        >
          Install the app
        </Button>
      )}
    </section>
  );
}
