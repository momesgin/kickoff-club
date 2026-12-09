# Recorded football-data.org responses

The tests replay these instead of calling the API. They are trimmed to six teams and six
matches: two finished, one postponed and three still to play.

The first version was written by hand from the
[v4 documentation](https://docs.football-data.org/general/v4/match.html), because the API
couldn't be reached from where this code was written. To replace them with real responses, set
`FOOTBALL_DATA_API_KEY` and run:

```sh
pnpm --filter @kickoff/fixtures record
```

Then check the diff and update the tests if the data changed.
