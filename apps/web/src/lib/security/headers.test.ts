// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { buildContentSecurityPolicy, createNonce, staticSecurityHeaders } from './headers.ts';

const directive = (csp: string, name: string) =>
  csp
    .split('; ')
    .find((d) => d === name || d.startsWith(`${name} `))
    ?.split(' ')
    .slice(1);

describe('buildContentSecurityPolicy', () => {
  const production = buildContentSecurityPolicy({ nonce: 'abc123', isDev: false });

  it('only runs scripts that carry the request’s nonce', () => {
    expect(directive(production, 'script-src')).toEqual([
      "'self'",
      "'nonce-abc123'",
      "'strict-dynamic'",
    ]);
  });

  it('never allows inline scripts, inline style elements or eval in production', () => {
    expect(directive(production, 'script-src')).not.toContain("'unsafe-inline'");
    expect(directive(production, 'style-src')).toEqual(["'self'", "'nonce-abc123'"]);
    expect(production).not.toContain('unsafe-eval');
  });

  it('keeps style attributes from the server, so shirts keep their kit colours (#174)', () => {
    expect(directive(production, 'style-src-attr')).toEqual(["'unsafe-inline'"]);
  });

  it('allows eval and inline styles only for the dev server', () => {
    const dev = buildContentSecurityPolicy({ nonce: 'abc123', isDev: true });
    expect(directive(dev, 'script-src')).toContain("'unsafe-eval'");
    expect(directive(dev, 'style-src')).toContain("'unsafe-inline'");
  });

  it('blocks framing, plugins and form posts to other sites', () => {
    expect(directive(production, 'frame-ancestors')).toEqual(["'none'"]);
    expect(directive(production, 'object-src')).toEqual(["'none'"]);
    expect(directive(production, 'form-action')).toEqual(["'self'"]);
    expect(directive(production, 'upgrade-insecure-requests')).toEqual([]);
  });
});

describe('createNonce', () => {
  it('gives 128 random bits as base64, different every time', () => {
    const nonces = new Set(Array.from({ length: 50 }, createNonce));
    expect(nonces.size).toBe(50);
    for (const nonce of nonces) expect(nonce).toMatch(/^[A-Za-z0-9+/]{22}==$/);
  });
});

describe('staticSecurityHeaders', () => {
  const header = (key: string) => staticSecurityHeaders.find((h) => h.key === key)?.value;

  it('forces HTTPS for two years, subdomains included', () => {
    expect(header('Strict-Transport-Security')).toBe(
      'max-age=63072000; includeSubDomains; preload',
    );
  });

  it('keeps paths out of the Referer header sent to other sites', () => {
    expect(header('Referrer-Policy')).toBe('strict-origin-when-cross-origin');
  });

  it('turns off camera, microphone and location', () => {
    expect(header('Permissions-Policy')).toMatch(/camera=\(\).*microphone=\(\).*geolocation=\(\)/);
  });
});
