// @vitest-environment node
import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';

import { proxy } from './proxy.ts';

describe('proxy', () => {
  it('sends a CSP with a fresh nonce on every page response', () => {
    const first = proxy(new NextRequest('https://kickoff.test/'));
    const second = proxy(new NextRequest('https://kickoff.test/'));

    const nonceOf = (csp: string | null) => /'nonce-([^']+)'/.exec(csp ?? '')?.[1];
    const firstNonce = nonceOf(first.headers.get('Content-Security-Policy'));

    expect(firstNonce).toBeDefined();
    expect(firstNonce).not.toBe(nonceOf(second.headers.get('Content-Security-Policy')));
  });

  it('passes the same policy on to rendering, so Next.js can apply the nonce', () => {
    const response = proxy(new NextRequest('https://kickoff.test/'));
    const csp = response.headers.get('Content-Security-Policy');

    // NextResponse.next() forwards overridden request headers with this prefix.
    expect(response.headers.get('x-middleware-request-content-security-policy')).toBe(csp);
  });

  it('remembers the pool a pool page opens, and only then', () => {
    const id = '0b8a6f0e-6d8e-4c1a-9a51-2f6a3b9d7c10';
    const opened = proxy(new NextRequest(`https://kickoff.test/pools/${id}/table`));
    expect(opened.cookies.get('kc-pool')?.value).toBe(id);
    expect(opened.cookies.get('kc-pool')?.httpOnly).toBe(true);

    expect(proxy(new NextRequest('https://kickoff.test/pools')).cookies.get('kc-pool')).toBe(
      undefined,
    );
    const again = new NextRequest(`https://kickoff.test/pools/${id}/picks`);
    again.cookies.set('kc-pool', id);
    expect(proxy(again).cookies.get('kc-pool')).toBe(undefined);
  });

  it('remembers an invite for an hour so it survives signing in', () => {
    const invited = proxy(new NextRequest('https://kickoff.test/join/abc-123'));
    const cookie = invited.cookies.get('kc-invite');
    expect(cookie?.value).toBe('abc-123');
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.maxAge).toBe(3600);

    expect(proxy(new NextRequest('https://kickoff.test/join')).cookies.get('kc-invite')).toBe(
      undefined,
    );
  });
});
