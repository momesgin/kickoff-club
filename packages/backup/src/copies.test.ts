import { describe, expect, it } from 'vitest';

import { ageProblem, copyName, isDeadlineCopyDue, isReason, newestCopy } from './copies.ts';

const at = (time: string) => new Date(`2026-12-28T${time}Z`);

describe('copy names', () => {
  it('say when and why, and sort by time', () => {
    const names = [
      copyName(at('10:23:05.678'), 'nightly'),
      copyName(at('09:00:00'), 'migration'),
      copyName(new Date('2027-01-02T00:00:00Z'), 'deadline'),
    ];
    expect(names[0]).toBe('2026-12-28T10-23-05Z-nightly.dump.age');
    expect(names.toSorted()).toEqual([names[1], names[0], names[2]]);
  });

  it('give the newest copy back, ignoring other files', () => {
    const newest = copyName(at('10:23:05'), 'nightly');
    expect(newestCopy(['zzz.txt', newest, copyName(at('09:00:00'), 'deadline')])).toEqual({
      name: newest,
      takenAt: at('10:23:05'),
    });
    expect(newestCopy(['zzz.txt'])).toBeUndefined();
  });
});

describe('isReason', () => {
  it('knows the reasons', () => {
    expect(isReason('migration')).toBe(true);
    expect(isReason('../other')).toBe(false);
  });
});

describe('ageProblem', () => {
  const copy = { name: 'copy', takenAt: new Date('2026-12-28T00:00:00Z') };

  it('allows 36 hours and no more', () => {
    expect(ageProblem(copy, new Date('2026-12-29T12:00:00Z'))).toBeUndefined();
    expect(ageProblem(copy, new Date('2026-12-29T12:00:01Z'))).toContain('36 hours old');
  });

  it('is a problem when there is no copy', () => {
    expect(ageProblem(undefined, new Date())).toContain('no copy');
  });
});

describe('isDeadlineCopyDue', () => {
  const deadline = at('11:30:00');
  const copyAt = (time: string) => ({ name: 'copy', takenAt: at(time) });

  it('is due when picks closed after the newest copy, or there is none', () => {
    expect(isDeadlineCopyDue(deadline, copyAt('11:29:59'))).toBe(true);
    expect(isDeadlineCopyDue(deadline, undefined)).toBe(true);
  });

  it('is not due once a copy was made after the deadline, for any reason', () => {
    expect(isDeadlineCopyDue(deadline, copyAt('11:30:01'))).toBe(false);
  });

  it('is not due before the first deadline', () => {
    expect(isDeadlineCopyDue(null, undefined)).toBe(false);
  });
});
