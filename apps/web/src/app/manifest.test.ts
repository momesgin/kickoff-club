import { existsSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import manifest from './manifest.ts';

describe('manifest', () => {
  const app = manifest();

  it('opens the app in its own window from the start page', () => {
    expect(app).toMatchObject({ name: 'Kickoff Club', start_url: '/', display: 'standalone' });
  });

  it('has 192px and 512px icons and a maskable one, and every file exists', () => {
    const icons = app.icons ?? [];
    expect(icons.map((icon) => `${icon.sizes ?? ''} ${icon.purpose ?? ''}`)).toEqual([
      '192x192 any',
      '512x512 any',
      '512x512 maskable',
    ]);
    for (const icon of icons) {
      // Tests run from apps/web, where Next.js serves public/ at the root.
      expect(existsSync(path.join(process.cwd(), 'public', icon.src))).toBe(true);
    }
  });
});
