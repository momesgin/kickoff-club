// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

const app = import.meta.dirname;
const read = (file: string) => readFileSync(path.join(app, file), 'utf8');

const files = readdirSync(app, { recursive: true, encoding: 'utf8' });
const styles = files.filter((file) => file.endsWith('.module.css'));

// The sign-in page has no bottom bar and sizes its picture to fit one screen (#573).
const pages = styles.filter(
  (file) => !file.endsWith('Landing.module.css') && /min-height:[^;]*--safe-top/.test(read(file)),
);

describe('page height', () => {
  it('is the whole screen in an installed iPhone app, where 100dvh can be too short', () => {
    expect(read('globals.css')).toMatch(
      /@supports \(-webkit-touch-callout: none\) \{\s*@media \(display-mode: standalone\) \{\s*:root \{\s*--screen-height: 100lvh;/,
    );
    expect(read('globals.css')).toMatch(/body \{[^}]*min-height: var\(--screen-height\);/);
  });

  it('is checked on the pages with a bottom bar', () => {
    expect(pages).toEqual(
      expect.arrayContaining([
        path.join('leagues', 'pools.module.css'),
        path.join('picks', 'picks.module.css'),
        path.join('results', 'results.module.css'),
        path.join('leagues', '[poolId]', 'table', 'table.module.css'),
        path.join('leagues', '[poolId]', 'manage', 'manage.module.css'),
      ]),
    );
  });

  it.each(pages)('%s fills the screen, however short the page', (file) => {
    expect(read(file)).toContain('min-height: calc(var(--screen-height) - var(--safe-top));');
    expect(read(file)).not.toContain('100dvh');
  });
});
