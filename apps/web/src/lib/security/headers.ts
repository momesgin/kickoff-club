/** Options for the Content-Security-Policy of one response. */
export interface CspOptions {
  /** Random value, new for every request, that marks the scripts we put on the page ourselves. */
  readonly nonce: string;
  /** `next dev` needs `eval` for React's debugging tools and inline styles for hot reload. */
  readonly isDev: boolean;
}

/**
 * Builds the Content-Security-Policy header. Scripts only run if they carry this request's nonce
 * (Next.js adds it to its own scripts) or were loaded by one that did (`strict-dynamic`). Style
 * attributes are allowed, style elements need the nonce. Nothing may load from other origins, and
 * no other site may frame the app.
 */
export const buildContentSecurityPolicy = ({ nonce, isDev }: CspOptions): string => {
  const directives: Record<string, string[]> = {
    'default-src': ["'self'"],
    'script-src': [
      "'self'",
      `'nonce-${nonce}'`,
      "'strict-dynamic'",
      ...(isDev ? ["'unsafe-eval'"] : []),
    ],
    'style-src': ["'self'", isDev ? "'unsafe-inline'" : `'nonce-${nonce}'`],
    // Inline style attributes (`style="--kit-colour: #db0007"`) can't carry a nonce, so without
    // this the browser drops every one in the HTML the server sends, and team shirts render black
    // until the page is reached by a client-side navigation (#174). Attributes can't run script,
    // and <style> elements still need the nonce.
    'style-src-attr': ["'unsafe-inline'"],
    'img-src': ["'self'", 'blob:', 'data:'],
    'font-src': ["'self'"],
    'connect-src': ["'self'"],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'frame-ancestors': ["'none'"],
    'upgrade-insecure-requests': [],
  };

  return Object.entries(directives)
    .map(([name, values]) => [name, ...values].join(' '))
    .join('; ');
};

/** A fresh, unguessable nonce: 128 random bits, base64-encoded. */
export const createNonce = (): string => {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes));
};

/**
 * Headers that are the same on every response, set in `next.config.ts`. The CSP is not here
 * because it carries a per-request nonce; `src/proxy.ts` adds it.
 */
export const staticSecurityHeaders: readonly { key: string; value: string }[] = [
  // Browsers only use HTTPS for two years, subdomains included.
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  // Other sites see only our origin, never the path (which can hold pool or invite ids).
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // Turn off device features the app never uses, so injected code can't use them either.
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()',
  },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  // Older browsers ignore CSP frame-ancestors; this covers them.
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
];
