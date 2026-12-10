import 'server-only';

import { createTlockTimelock, QUICKNET } from '@kickoff/core';

import { createDrandHttpBeacons } from './adapters/drand-http.ts';

import type { Timelock } from '@kickoff/core';

export { revealAndScore } from './run.ts';
export type { RevealRun } from './run.ts';

/** Opens picks sealed to quicknet, with beacons from drand's public HTTP relays. */
export const revealTimelock = (): Timelock =>
  createTlockTimelock({
    chain: QUICKNET,
    beacons: createDrandHttpBeacons({ chainHash: QUICKNET.hash }),
  });
