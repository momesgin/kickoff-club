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
});
