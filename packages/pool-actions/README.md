# @kickoff/pool-actions

What can be read and done in a pool, defined once. The MCP server, the pool assistant and the app
are thin layers over these functions, so a rule (who may see a pick, who may rename a player)
lives in one place.

Every action takes an `ActionContext`: the database, the signed-in person and the clock. It only
reaches pools that person is in. A problem they can fix, such as a round that doesn't exist,
throws `ActionError` with a message that is safe to show as is. Any other error is a bug.

| Action             | What it returns                                            |
| ------------------ | ---------------------------------------------------------- |
| `myPools`          | The pools the person plays in, with their ids              |
| `fixtures`         | A round's matches, with scores once played                 |
| `myPicks`          | Which matches they have picked, and the side once revealed |
| `everyonesPicks`   | Every player's pick for each match, once revealed          |
| `standings`        | The pool's table after a round                             |
| `poolRules`        | Scoring, deadlines and when the season starts for the pool |
| `poolMembers`      | Everyone in the pool, for its admins                       |
| `requirePoolAdmin` | The person's role when they run the pool, or an error      |

Changes wait for an admin's approval. A `propose…` action works out a change and its before and
after, and writes nothing. `applyChange` makes an approved change: it checks the admin and that
nothing changed in the meantime, and returns the inverse change, which is what Undo applies.

| Action                | What it does                                                  |
| --------------------- | ------------------------------------------------------------- |
| `proposeRenamePlayer` | Works out renaming an imported player, for the pool's admin   |
| `applyChange`         | Makes an approved change, or its undo, and gives the log line |
