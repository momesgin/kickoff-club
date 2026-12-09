/**
 * Timelock encryption: lock bytes until a drand round is published. The sealing code depends on
 * this interface only; `adapters/tlock.ts` implements it with `tlock-js` (ADR 0006).
 */
export interface Timelock {
  /** Encrypts to a round. Needs no network: the chain's public key is enough. */
  seal(round: number, plaintext: Uint8Array): Promise<string>;
  /**
   * Decrypts once the round is published.
   * @throws TooEarlyError before then, without asking the network.
   */
  open(ciphertext: string): Promise<Uint8Array>;
}

/** A drand round's published signature, which is the key that opens everything sealed to it. */
export interface Beacon {
  readonly round: number;
  /** Hex. */
  readonly signature: string;
  /** Hex: sha256 of the signature. */
  readonly randomness: string;
}

/** Where published rounds come from: drand's HTTP API in production, a fake chain in tests. */
export interface BeaconSource {
  get(round: number): Promise<Beacon>;
}

/** The round isn't published yet, so nobody can open what was sealed to it. */
export class TooEarlyError extends Error {
  readonly round: number;
  readonly opensAt: Date;

  constructor(round: number, opensAt: Date) {
    super(`Sealed until drand round ${String(round)} at ${opensAt.toISOString()}.`);
    this.name = 'TooEarlyError';
    this.round = round;
    this.opensAt = opensAt;
  }
}

const ARMOR =
  /^-----BEGIN AGE ENCRYPTED FILE-----\r?\n([\s\S]+?)\r?\n-----END AGE ENCRYPTED FILE-----\s*$/;
const TLOCK_STANZA = /^-> tlock (\d+) ([0-9a-f]{64})$/m;

/**
 * Reads the round and chain a ciphertext is sealed to, without decrypting it. The server uses this
 * to refuse a pick sealed to the wrong round: one that would open early, or never.
 */
export function readSealedHeader(ciphertext: string): { round: number; chainHash: string } {
  const armored = ARMOR.exec(ciphertext.trim());
  if (!armored?.[1]) throw new TypeError('Not an armored age ciphertext.');
  let header: string;
  try {
    // The header is plain text before the first "---" line; the rest is binary.
    const binary = atob(armored[1].replace(/\s+/g, ''));
    header = binary.slice(0, binary.indexOf('\n---'));
  } catch {
    throw new TypeError('Not an armored age ciphertext.');
  }
  const stanza = TLOCK_STANZA.exec(header);
  if (!header.startsWith('age-encryption.org/v1\n') || !stanza?.[1] || !stanza[2]) {
    throw new TypeError('Not a timelock ciphertext.');
  }
  return { round: Number(stanza[1]), chainHash: stanza[2] };
}
