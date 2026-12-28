import { describe, expect, it } from 'vitest';

import { createGoogleCloudStore } from './google-cloud-storage.ts';

import type { Run } from '../run.ts';

const setup = (output = '') => {
  const commands: string[] = [];
  const run: Run = (program, args) => {
    commands.push([program, ...args].join(' '));
    return Promise.resolve(output);
  };
  return { commands, store: createGoogleCloudStore('copies', run) };
};

describe('Google Cloud store', () => {
  it('uploads under a new name only', async () => {
    const { commands, store } = setup();
    await store.save('/tmp/copy.dump.age', 'new.dump.age');
    expect(commands).toEqual([
      'gcloud storage cp --quiet --if-generation-match=0 /tmp/copy.dump.age gs://copies/new.dump.age',
    ]);
  });

  it('lists names without the bucket', async () => {
    await expect(setup('gs://copies/a\ngs://copies/b\n').store.names()).resolves.toEqual([
      'a',
      'b',
    ]);
    await expect(setup().store.names()).resolves.toEqual([]);
  });
});
