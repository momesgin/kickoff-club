# 0009. Sign in with Better Auth, using email codes and Google

- Status: Accepted
- Date: 2026-12-09

## Context

Anyone can sign up (access is controlled per pool). The designs offer Google and email. Email
sign-in has to work with a **6-digit code**, not only a link: when the app is added to a phone's
home screen, a link in an email opens in the normal browser, not the app, so the person ends up
signed in in the wrong place. A code can be typed anywhere.

We want sessions in our own Postgres, no per-user fees, and as little personal data as possible.

## Decision

Use **Better Auth** with its Drizzle adapter, the email OTP plugin and Google as a social provider.

- Codes are 6 digits, live 5 minutes, allow 3 wrong tries and are stored hashed.
- The email also has a link that fills in the code. The code travels in the URL fragment (`#`),
  which browsers never send to the server, so it can't end up in logs. The link only fills in
  the form; the person still taps Sign in. Anyone can craft a link with their own email and
  code, and signing in from it automatically would put a victim in the attacker's account
  (login CSRF).
- Sessions are database rows behind an HTTP-only, `SameSite=Lax`, `Secure` cookie. They last 30
  days, and use extends them once a day.
- CSRF: requests that carry the cookie must come from our own origin. We set this explicitly,
  because the library switches it off when `NODE_ENV` is `test`, and our tests check it.
- Rate limits are stored in Postgres, so all server instances share them. Code emails are limited
  to 5 per IP address every 10 minutes.
- Only `src/lib/auth/adapters/` imports Better Auth (ADR 0006). The app uses `getCurrentUser`,
  `requireUser` and the client functions in `lib/auth/client.ts`.
- On the first sign-in the person confirms a display name and time zone. Until they do,
  `onboarded_at` is empty and pages send them to `/welcome`.

## Alternatives considered

- **Auth.js (NextAuth)**: the most used option for Next.js, but its email sign-in only sends
  links, which break in home-screen apps. A code would mean writing our own provider.
- **Supabase Auth**: has email codes, but keeps users in Supabase's own schema and service. We use
  Neon for the database, and it would be a second vendor to depend on.
- **Clerk, Auth0 and other hosted services**: polished, but users and sessions live with the vendor.
  They have per-user pricing past a free tier, and are harder to swap.
- **Writing it ourselves**: sessions, rate limits and CSRF are easy to get subtly wrong. Not worth it.

## Consequences

Better Auth adds four tables (`sessions`, `accounts`, `verifications`, `rate_limits`) whose columns
follow its conventions. Every email code costs an email, which the rate limit caps. In
development, emails print to the terminal instead of being sent, so no email account is needed.
Google sign-in needs an OAuth client in Google Cloud, set up when we deploy (#10).
