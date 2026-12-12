// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  canPromptInstall,
  listenForInstallPrompt,
  promptInstall,
  resetInstallPrompt,
  subscribeInstallPrompt,
  wasInstalledNow,
} from './install-prompt.ts';

const installEvent = (outcome: 'accepted' | 'dismissed') => {
  const event = new Event('beforeinstallprompt', { cancelable: true });
  const prompt = vi.fn(() => Promise.resolve());
  Object.assign(event, { prompt, userChoice: Promise.resolve({ outcome }) });
  return { event, prompt };
};

afterEach(resetInstallPrompt);

describe('install prompt', () => {
  it('keeps Chrome’s event and stops its own mini-infobar', () => {
    const target = new EventTarget();
    const stop = listenForInstallPrompt(target);
    const onChange = vi.fn();
    const unsubscribe = subscribeInstallPrompt(onChange);
    const { event } = installEvent('accepted');

    target.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
    expect(canPromptInstall()).toBe(true);
    expect(onChange).toHaveBeenCalled();
    unsubscribe();
    stop();
  });

  it('opens the dialog once and reports the choice', async () => {
    const target = new EventTarget();
    const stop = listenForInstallPrompt(target);
    const { event, prompt } = installEvent('dismissed');
    target.dispatchEvent(event);

    await expect(promptInstall()).resolves.toBe('dismissed');
    expect(prompt).toHaveBeenCalledOnce();
    // The event can't be used twice.
    expect(canPromptInstall()).toBe(false);
    await expect(promptInstall()).resolves.toBe('unavailable');
    stop();
  });

  it('notes an install and drops the event', () => {
    const target = new EventTarget();
    const stop = listenForInstallPrompt(target);
    target.dispatchEvent(installEvent('accepted').event);

    target.dispatchEvent(new Event('appinstalled'));

    expect(wasInstalledNow()).toBe(true);
    expect(canPromptInstall()).toBe(false);
    stop();
  });

  it('stops listening after cleanup', () => {
    const target = new EventTarget();
    listenForInstallPrompt(target)();

    target.dispatchEvent(installEvent('accepted').event);

    expect(canPromptInstall()).toBe(false);
  });
});
