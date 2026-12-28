import { describe, expect, it } from 'vitest';

import { signInCodeEmail } from './sign-in-code.ts';

const input = {
  to: 'mo@example.com',
  code: '482913',
  link: 'https://kickoff.test/sign-in/code#code=482913',
  expiresInMinutes: 5,
};

describe('signInCodeEmail', () => {
  it('puts the code in the subject, so it shows in the inbox preview', () => {
    expect(signInCodeEmail(input).subject).toBe('482913 is your Kickoff Club code');
  });

  it('includes the code, the link and the expiry in both parts', () => {
    const { text, html } = signInCodeEmail(input);
    for (const part of [text, html]) {
      expect(part).toContain('482913');
      expect(part).toContain('5 minutes');
    }
    expect(text).toContain(input.link);
    expect(html).toContain(`href="${input.link}"`);
  });

  it('links to the privacy policy, without the code (#643)', () => {
    const { text, html } = signInCodeEmail(input);
    expect(text).toContain('Privacy: https://kickoff.test/privacy');
    expect(html).toContain('href="https://kickoff.test/privacy"');
  });

  it('escapes the link in HTML', () => {
    const { html } = signInCodeEmail({ ...input, link: 'https://x.test/"><script>' });
    expect(html).not.toContain('"><script>');
    expect(html).toContain('&#34;&#62;&#60;script&#62;');
  });
});
