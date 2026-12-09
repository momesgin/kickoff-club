import { afterEach, describe, expect, it } from 'vitest';

import { forgetEmail, readLinkFragment, recallEmail, rememberEmail } from './pending-email.ts';

describe('readLinkFragment', () => {
  it('reads the email and code from the sign-in link', () => {
    expect(readLinkFragment('#email=mo%40example.com&code=482913')).toEqual({
      email: 'mo@example.com',
      code: '482913',
    });
  });

  it('ignores a code that is not six digits', () => {
    expect(readLinkFragment('#email=mo%40example.com&code=12ab').code).toBeNull();
  });

  it('ignores an email that does not look like one', () => {
    expect(readLinkFragment('#email=%3Cscript%3E&code=482913').email).toBeNull();
    expect(readLinkFragment(`#email=${'a'.repeat(250)}%40example.com`).email).toBeNull();
  });

  it('copes with no fragment', () => {
    expect(readLinkFragment('')).toEqual({ email: null, code: null });
  });
});

describe('pending email', () => {
  afterEach(() => {
    sessionStorage.clear();
  });

  it('keeps the email for this tab until it is forgotten', () => {
    rememberEmail('mo@example.com');
    expect(recallEmail()).toBe('mo@example.com');
    forgetEmail();
    expect(recallEmail()).toBeNull();
  });
});
