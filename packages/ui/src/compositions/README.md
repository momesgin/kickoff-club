# Compositions

Stories that put several components together the way a real screen uses them, with live state.
For example, `MyPicks.stories.tsx` shows the My picks list built from `Divider`, `MatchRow` and
`SubmitBar`.

They are here to:

- check that components fit together (spacing, widths, how the count follows the picks),
- run whole-flow tests in Storybook (pick every match, then the Submit button appears),
- preview a screen before the page in `apps/web` exists.

Rules:

- **Stories only.** Nothing here is exported from `@kickoff/ui`, and there are no new components.
  If a composition needs something reusable, make it a component in its own folder first.
- **Fake data, no I/O.** Fixtures are written inline. The real pages in `apps/web` load data and
  own the page layout.
- **Shared story styles** go in `compositions.module.css` and follow the same token-only Stylelint
  rules as components.
- Story titles start with `Compositions/`, so they show up in their own section in Storybook.
