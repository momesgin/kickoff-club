// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { inviteQrSvg } from './qr.ts';

describe('inviteQrSvg', () => {
  it('draws the link as a plain SVG, with no scripts or outside references', async () => {
    const svg = await inviteQrSvg('https://kickoff.test/join/abc');
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg).toContain('#000000');
    expect(svg).not.toMatch(/<script|href=/iu);
  });

  it('gives a longer link a denser code', async () => {
    const size = (svg: string) => /viewBox="0 0 (\d+)/u.exec(svg)?.[1];
    const short = await inviteQrSvg('https://k.test/join/a');
    const long = await inviteQrSvg(`https://k.test/join/${'a'.repeat(120)}`);
    expect(Number(size(long))).toBeGreaterThan(Number(size(short)));
  });
});
