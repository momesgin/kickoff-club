import { spawnSync } from 'node:child_process';

import { describe, expect, it } from 'vitest';

describe('the package under plain Node', () => {
  // The sync script runs as `node src/scripts/sync.ts`, on Node's own type stripping, which
  // rejects TypeScript-only syntax such as constructor parameter properties. Vitest compiles
  // TypeScript itself, so only a real Node process catches that.
  it('loads with Node’s type stripping, as the scheduled sync runs it', () => {
    const result = spawnSync(
      process.execPath,
      ['--input-type=module', '-e', "await import('./src/index.ts')"],
      { cwd: new URL('..', import.meta.url), encoding: 'utf8' },
    );

    expect(result.stderr).toBe('');
    expect(result.status).toBe(0);
  });
});
