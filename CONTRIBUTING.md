# Contributing

Thanks for helping out. This page covers how work moves from an idea to `main`.

## Setup

See [Getting started](README.md#getting-started) in the README. Before you push, run:

```sh
pnpm check
```

It runs the same format, lint, type and test checks as CI.

## Workflow

1. **Start from an issue.** Every change belongs to an issue in a milestone. If there isn't one,
   open one with a template first.
2. **Branch.** One branch per issue, named `<type>/<issue>-<short-name>`, for example
   `feat/17-pick-toggle`.
3. **Commit in small steps.** Use [Conventional Commits](https://www.conventionalcommits.org):
   `type(scope): summary`, in the imperative and lower case, for example
   `fix(core): count a draw as an away win`.
4. **Open a pull request** using the template. Write `Closes #<issue>` so the issue closes on
   merge, and explain the decisions you made, not only what changed.
5. **CI must pass.** `main` requires CI, CodeQL, dependency review and a valid PR title.
6. **Squash merge.** The PR title becomes the single commit on `main`, so it must be a
   Conventional Commit too.

## What belongs in one pull request

One reason to change: a feature with its tests, stories and docs. Keep refactors, dependency
upgrades and unrelated fixes in their own PRs. Aim for under about 400 changed lines, lockfile
aside.

### Commit types

| Type       | Use it for                                  |
| ---------- | ------------------------------------------- |
| `feat`     | A new feature                               |
| `fix`      | A bug fix                                   |
| `refactor` | A code change that doesn't change behaviour |
| `test`     | Adding or fixing tests only                 |
| `docs`     | Documentation only                          |
| `ci`       | GitHub Actions and other CI config          |
| `chore`    | Tooling, config and dependencies            |
| `perf`     | A change that makes something faster        |

Scopes match folders: `web`, `agent`, `ui`, `tokens`, `core`, `db`, `email`, `mcp`, `config`.

## Releases

Versions follow the milestones: `v0.1.0` closes Foundation, `v0.2.0` Design system in code, and so
on to `v0.5.0`; `v1.0.0` comes after Agent and MCP. [release-please](https://github.com/googleapis/release-please)
does the bookkeeping:

1. Every merge to `main` updates one open **release PR**, `chore(main): release X.Y.Z`. It bumps
   the version in `package.json` and adds the merged PR titles to [`CHANGELOG.md`](CHANGELOG.md):
   `feat` under Features, `fix` under Bug fixes, `docs` under Documentation. `chore`, `ci`,
   `test` and `refactor` stay out of the changelog.
2. While a milestone is in progress, leave that PR open. It keeps collecting changes.
3. When the milestone's last issue is merged, merge the release PR. That tags `vX.Y.Z` and
   publishes a GitHub release with the same notes.

Before 1.0, a `feat` bumps the minor version (0.1.0 → 0.2.0) and a `fix` the patch (0.1.0 →
0.1.1), so each milestone release is the next minor. To cut 1.0.0, add `"release-as": "1.0.0"` to
the package in `release-please-config.json` in the last PR of Agent and MCP, then remove it after.

The workflow uses a fine-grained token in the `RELEASE_PLEASE_TOKEN` secret, because pull
requests opened with GitHub's built-in token don't run CI, and `main` needs CI to pass.

## Code conventions

[`CLAUDE.md`](CLAUDE.md) lists the conventions every change follows, whether a person or an AI
agent writes it.

## Dependencies

Add a dependency only if it's widely used, actively maintained and MIT-compatible. Say in the PR
why you chose it and what else you considered. New versions can't be installed until they've been
public for a day.

## Security

Never commit secrets or `.env` files. Report vulnerabilities privately, as described in
[SECURITY.md](SECURITY.md).
