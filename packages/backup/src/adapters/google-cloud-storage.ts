import { run as runProgram } from '../run.ts';

import type { Run } from '../run.ts';
import type { CopyStore } from '../store.ts';

/**
 * Keeps copies in a Google Cloud Storage bucket, through the `gcloud` command that GitHub's
 * runners already have. It uses whatever `gcloud` is signed in as.
 */
export const createGoogleCloudStore = (bucket: string, run: Run = runProgram): CopyStore => ({
  save: async (file, name) => {
    // Generation 0 means "only if there is no such file yet".
    await run('gcloud', [
      'storage',
      'cp',
      '--quiet',
      '--if-generation-match=0',
      file,
      `gs://${bucket}/${name}`,
    ]);
  },
  names: async () => {
    const listing = await run('gcloud', ['storage', 'ls', `gs://${bucket}`]);
    return listing
      .split('\n')
      .filter((line) => line !== '')
      .map((line) => line.replace(`gs://${bucket}/`, ''));
  },
});
