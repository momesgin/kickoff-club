import {
  Buffer,
  timelockDecrypt,
  timelockEncrypt,
  type ChainClient,
  type ChainInfo,
} from 'tlock-js';

import { QUICKNET, roundTime, type DrandChain } from '../chain.ts';
import {
  readSealedHeader,
  TooEarlyError,
  type Beacon,
  type BeaconSource,
  type Timelock,
} from '../timelock.ts';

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
  // pinned) and gets beacons from the source we were given. With `verify`, tlock-js checks the
  // beacon's signature against the pinned public key before using it.
  const client = (verify: boolean, get: (round: number) => Promise<Beacon>): ChainClient => ({
    options: { disableBeaconVerification: !verify, noCache: true },
    chain: () => ({ baseUrl: '', info: () => Promise.resolve(info) }),
    latest: () => Promise.reject(new Error('Not used by timelock decryption.')),
    get,
  });

  // Beacons whose signature tlock-js has already checked, by round. Every pick of a round opens
  // with the same beacon, and checking it costs about two thirds of opening a pick, so each round
  // is checked once and its later picks reuse the checked beacon.
  const checked = new Map<number, Beacon>();

  const decrypt = async (ciphertext: string): Promise<Buffer> => {
    const { round } = readSealedHeader(ciphertext);
    const known = checked.get(round);
    if (known !== undefined) {
      return timelockDecrypt(
        ciphertext,
        client(false, () => Promise.resolve(known)),
      );
    }
    if (beacons === undefined) throw new Error('Opening sealed picks needs a beacon source.');
    let fetched: Beacon | undefined;
    const plaintext = await timelockDecrypt(
      ciphertext,
      client(true, async (r) => (fetched = await beacons.get(r))),
    );
    // Only reached once the signature check passed and the pick opened with this beacon.
    if (fetched !== undefined) checked.set(fetched.round, fetched);
    return plaintext;
  };

  return {
    seal: (round, plaintext) =>
      timelockEncrypt(
        round,
        Buffer.from(plaintext),
        client(true, () => Promise.reject(new Error('Sealing needs no beacon.'))),
      ),

    async open(ciphertext) {
      const { round, chainHash } = readSealedHeader(ciphertext);
      if (chainHash !== chain.hash) throw new Error('Sealed to a different drand network.');
      const opensAt = roundTime(chain, round);
      if (opensAt.getTime() > now().getTime()) throw new TooEarlyError(round, opensAt);
      return new Uint8Array(await decrypt(ciphertext));
    },
  };
};
