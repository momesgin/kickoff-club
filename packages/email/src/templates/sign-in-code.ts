import { privacyLine, privacyUrl } from './privacy.ts';

import type { EmailMessage } from '../sender.ts';

export interface SignInCodeInput {
  readonly to: string;
  /** The 6-digit code. */
  readonly code: string;
  /** Opens the code page with the code filled in. The code travels in the URL fragment. */
  readonly link: string;
  readonly expiresInMinutes: number;
}

const escapeHtml = (value: string): string =>
  value.replace(/[&<>"']/g, (c) => `&#${String(c.charCodeAt(0))};`);

/**
 * The sign-in email. The code comes first, because it works everywhere, including apps added to
 * the home screen, where links open in a different browser. The link is a shortcut.
 */
export const signInCodeEmail = ({
  to,
  code,
  link,
  expiresInMinutes,
}: SignInCodeInput): EmailMessage => {
  const subject = `${code} is your Kickoff Club code`;
  const minutes = `${String(expiresInMinutes)} minutes`;

  const text = [
    `Your Kickoff Club sign-in code is ${code}`,
    '',
    `It works for ${minutes}. Or open this link on the same device:`,
    link,
    '',
    "If you didn't ask for this, you can ignore this email.",
    '',
    privacyLine(link),
  ].join('\n');

  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;font-family:system-ui,sans-serif;color:#17171c">
    <p style="margin:0 0 8px">Your Kickoff Club sign-in code is</p>
    <p style="margin:0 0 16px;font-size:32px;font-weight:700;letter-spacing:6px">${escapeHtml(code)}</p>
    <p style="margin:0 0 16px">It works for ${minutes}. Or <a href="${escapeHtml(link)}">sign in with this link</a> on the same device.</p>
    <p style="margin:0;color:#52525b;font-size:13px">If you didn't ask for this, you can ignore this email.</p>
    <p style="margin:16px 0 0;color:#52525b;font-size:13px"><a href="${escapeHtml(privacyUrl(link))}" style="color:inherit">Privacy</a></p>
  </body>
</html>`;

  return { to, subject, text, html };
};
