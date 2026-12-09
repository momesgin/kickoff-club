# Security policy

Kickoff Club handles people's accounts and their sealed picks, so we take security reports
seriously.

## Reporting a vulnerability

Please **don't open a public issue**. Report it privately through
[GitHub's private vulnerability reporting](https://github.com/momesgin/kickoff-club/security/advisories/new)
instead.

Include what you found, how to reproduce it and what an attacker could do with it. You'll get a
reply within a week. Once a fix is out, we're happy to credit you in the advisory if you'd like.

## Supported versions

Only the latest release, deployed from `main`, gets security fixes.

## How the project protects itself

- Dependencies are pinned in `pnpm-lock.yaml`, and new versions are only installed once they have
  been public for at least a day.
- Dependabot proposes updates weekly; each one goes through CI before it merges.
- Every pull request runs CodeQL, `pnpm audit` and GitHub's dependency review.
- GitHub Actions are pinned to commit SHAs, and workflows get read-only tokens by default.
- Secrets live in GitHub and Vercel settings, never in the repository.
