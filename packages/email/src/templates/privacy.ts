/** The privacy policy's address, on the same site as another link in the email. */
export const privacyUrl = (appLink: string): string => new URL('/privacy', appLink).toString();

/** The last line of every plain-text email. */
export const privacyLine = (appLink: string): string => `Privacy: ${privacyUrl(appLink)}`;
