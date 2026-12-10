import { randomBytes } from 'node:crypto';

/** A code for a pool's invite link: 16 random bytes, URL-safe. */
export const newInviteCode = (): string => randomBytes(16).toString('base64url');
