// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

const settings = vi.hoisted(() => ({ ANTHROPIC_API_KEY: 'key', AI_DISABLED: false }));
vi.mock('server-only', () => ({}));
vi.mock('../../env.ts', () => ({ env: () => settings }));

import { csvSheetReader, importEnabled, logoSheetReader, screenshotReader } from './server.ts';

describe('the AI kill switch (#50)', () => {
  it('offers the Claude readers while a key is set', () => {
    expect(importEnabled()).toBe(true);
    expect(screenshotReader()).not.toBeNull();
  });

  it('turns every Claude reader off, key or not', () => {
    settings.AI_DISABLED = true;
    expect(importEnabled()).toBe(false);
    expect(screenshotReader()).toBeNull();
    expect(csvSheetReader()).toBeNull();
    expect(logoSheetReader()).toBeNull();
    settings.AI_DISABLED = false;
  });
});
