import { createHash, timingSafeEqual } from 'node:crypto';

const digest = (value: string) => createHash('sha256').update(value).digest();

/**
 * Whether a request to a scheduled-job endpoint carries the shared secret as
 * `Authorization: Bearer <secret>`. Compared in constant time (on hashes, so different lengths
 * take the same time too). With no secret configured, nothing is allowed.
 */
export const hasJobSecret = (request: Request, secret: string | undefined): boolean => {
  if (!secret) return false;
  const header = request.headers.get('authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice('Bearer '.length) : '';
  return token !== '' && timingSafeEqual(digest(token), digest(secret));
};
