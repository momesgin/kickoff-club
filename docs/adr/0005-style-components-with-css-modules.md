# 0005. Style components with CSS Modules

- Status: Accepted
- Date: 2026-12-09

## Context

The design system lives in Penpot, with tokens exported to `tokens.json`. Components need light
and dark themes switched at runtime, and the code should stay readable for people and agents.

## Decision

Plain CSS written as CSS Modules (`Button.module.css` next to `Button.tsx`). Every value comes
from a design token exposed as a CSS custom property, so themes switch by changing variables.
Stylelint will reject raw colours and sizes (issue #12).

## Alternatives considered

- **Tailwind CSS**: popular and fast to write, but long class lists make components harder to
  read, and one-off values like `p-[13px]` slip past the design system.
- **Sass**: modern CSS now has nesting, variables and `color-mix()`, and Sass variables are fixed
  at build time, so they can't switch themes at runtime.
- **CSS-in-JS**: adds runtime cost and works awkwardly with React Server Components.

## Consequences

No styling dependency to maintain. Each component has two files instead of one. Tokens stay the
single source of truth, and emails and TypeScript read the same values from `@kickoff/tokens`.
