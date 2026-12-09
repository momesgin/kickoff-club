import {
  Buffer,
  timelockDecrypt,
  timelockEncrypt,
  type ChainClient,
  type ChainInfo,
} from 'tlock-js';

import { QUICKNET, roundTime, type DrandChain } from '../chain.ts';
import { readSealedHeader, TooEarlyError, type BeaconSource, type Timelock } from '../timelock.ts';

export interface TlockOptions {
  /** The network to seal to. Quicknet unless a test passes its own. */
  readonly chain?: DrandChain;
  /** Published rounds, for opening. Sealing doesn't need it. */
  readonly beacons?: BeaconSource;
  readonly now?: () => Date;
}

/** Timelock encryption with drand's `tlock-js`, the reference implementation of tlock. */
export const createTlockTimelock = ({
  chain = QUICKNET,
  beacons,
  now = () => new Date(),
}: TlockOptions = {}): Timelock => {
  const info: ChainInfo = {
    hash: chain.hash,
    public_key: chain.publicKey,
    genesis_time: chain.genesisTime,
    period: chain.period,
    schemeID: chain.schemeId,
    // tlock-js only reads the fields above.
    groupHash: '',
    metadata: { beaconID: '' },
  };

  // tlock-js talks to drand through this client shape. Ours never fetches the chain info (it's
  // pinned) and gets beacons from the source we were given. tlock-js still checks every beacon's
  // signature against the pinned public key before using it.
  const client: ChainClient = {
    options: { disableBeaconVerification: false, noCache: true },
    chain: () => ({ baseUrl: '', info: () => Promise.resolve(info) }),
    latest: () => Promise.reject(new Error('Not used by timelock decryption.')),
    get: (round) => {
      if (beacons === undefined) {
        return Promise.reject(new Error('Opening sealed picks needs a beacon source.'));
      }
      return beacons.get(round);
    },
  };

  return {
    seal: (round, plaintext) => timelockEncrypt(round, Buffer.from(plaintext), client),

    async open(ciphertext) {
      const { round, chainHash } = readSealedHeader(ciphertext);
      if (chainHash !== chain.hash) throw new Error('Sealed to a different drand network.');
      const opensAt = roundTime(chain, round);
      if (opensAt.getTime() > now().getTime()) throw new TooEarlyError(round, opensAt);
      return new Uint8Array(await timelockDecrypt(ciphertext, client));
    },
  };
};
