# Architecture decision records

Each record captures one significant decision: the context, what we chose, what we turned down
and what follows from it. Records are never rewritten after they're accepted. When a decision
changes, a new record supersedes the old one, so the history of our thinking stays readable.

| #                                                               | Decision                                               | Status   |
| --------------------------------------------------------------- | ------------------------------------------------------ | -------- |
| [0001](0001-record-architecture-decisions.md)                   | Record architecture decisions                          | Accepted |
| [0002](0002-use-a-pnpm-turborepo-monorepo.md)                   | Use a pnpm + Turborepo monorepo                        | Accepted |
| [0003](0003-choose-the-application-stack.md)                    | Choose the application stack                           | Accepted |
| [0004](0004-seal-picks-with-timelock-encryption.md)             | Seal picks with timelock encryption                    | Accepted |
| [0005](0005-style-components-with-css-modules.md)               | Style components with CSS Modules                      | Accepted |
| [0006](0006-wrap-outside-services-in-adapters.md)               | Wrap outside services in adapters                      | Accepted |
| [0007](0007-connect-with-node-postgres-and-test-with-pglite.md) | Connect with node-postgres and test with PGlite        | Accepted |
| [0008](0008-use-a-nonce-based-content-security-policy.md)       | Use a nonce-based Content Security Policy              | Accepted |
| [0009](0009-sign-in-with-better-auth.md)                        | Sign in with Better Auth, using email codes and Google | Accepted |
| [0010](0010-deploy-on-vercel-with-neon.md)                      | Deploy on Vercel with Neon                             | Accepted |
| [0011](0011-timelock-threat-model.md)                           | Pin quicknet and bind each sealed pick to its row      | Accepted |
| [0012](0012-read-league-screenshots-with-claude-haiku.md)       | Read old league screenshots with Claude Haiku          | Accepted |
| [0013](0013-keep-team-logos-in-postgres.md)                     | Keep uploaded team logos in Postgres                   | Proposed |
| [0014](0014-find-team-logos-in-one-image-with-claude-haiku.md)  | Find team logos in one image with Claude Haiku         | Proposed |
| [0015](0015-back-up-the-database-to-google-cloud-storage.md)    | Back up the database to Google Cloud Storage           | Proposed |

New record: copy [`template.md`](template.md) to the next number and add it to this table.
