# 0008. Use a nonce-based Content Security Policy

- Status: Accepted
- Date: 2026-12-09

## Context

A Content Security Policy (CSP) tells the browser which scripts may run. It is the main defence
against cross-site scripting: if an attacker gets a `<script>` into a page (through a pool name,
say), a strict CSP stops it from running. Sealed picks make this matter more than usual. Script
running in a player's browser sees their pick before it is encrypted.

Next.js puts small inline scripts in every page to hand data to React. A CSP has to allow those
without allowing everyone else's.

## Decision

`src/proxy.ts` creates a random nonce for every request and sends
`script-src 'self' 'nonce-…' 'strict-dynamic'`. Next.js reads the nonce from the policy and adds
it to its own scripts. No `unsafe-inline`, and no `unsafe-eval` outside `next dev`. The policy also
blocks framing (`frame-ancestors 'none'`), plugins, and loading anything from another origin.
Headers that never change (HSTS, Referrer-Policy, Permissions-Policy) are set in `next.config.ts`.

## Alternatives considered

- **`'unsafe-inline'` with static headers**: allows static pages, but then any injected inline script
  runs too, which removes most of the protection.
- **Hash-based CSP with Next.js's experimental SRI**: keeps static rendering, but the feature is
  experimental and may change.

## Consequences

Every page renders per request: no static pages or CDN caching of HTML. That costs little here,
because almost every page shows signed-in, per-pool data anyway. The theme is read from a cookie
on the server for the same reason, so it needs no inline script. A future third-party script,
and WebAssembly for timelock encryption (#27, `'wasm-unsafe-eval'`), must be added to the policy on
purpose.

## Update, 2026-12-11: style attributes

A nonce only covers `<script>` and `<style>` elements, not `style="…"` attributes. With
`style-src 'self' 'nonce-…'` alone, the browser drops every style attribute in the HTML the
server sends, so team shirts, split bars and form bars lost their colours and sizes on a full page
load (#174). React sets the same styles through the DOM after a client-side navigation, which a
CSP does not block, so the bug only showed after a refresh.

The policy now adds `style-src-attr 'unsafe-inline'`. Style attributes can't run script, and
`<style>` elements and scripts still need the nonce, so the protection this record is about stays
the same.
