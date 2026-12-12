# 0013. Keep uploaded team logos in Postgres

- Status: Proposed
- Date: 2026-12-12

## Context

A pool's admin can upload team logos to show in place of the shirts (#211). The images need to
live somewhere the app can serve them from, only to that pool's players. Most pools have one
league, so about 20 logos each. We have no file storage today, and adding an outside service
means a new adapter, new secrets and new settings on Vercel.

## Decision

Keep each logo in a `bytea` column of `pool_team_logos`. The browser first draws every upload
into a 128 by 128 square and sends it as WebP (PNG where WebP isn't available), so a logo is a
few kilobytes. The database refuses anything over 64 KB or of another type. A route checks that
the viewer plays in the pool and serves the logo with a versioned, private cache header.

## Alternatives considered

- **Vercel Blob or another object store**: built for files, but it adds an outside service, an
  adapter, a secret and new hosting settings for a few kilobytes per team. Its public links would
  also let anyone with the link see a logo the admin agreed to show only to the pool.
- **Store the uploaded file as it came**: SVGs can carry scripts and photos can be megabytes.
  Drawing every image small in the browser turns both into plain, small pixels.
- **Base64 in a text column**: a third bigger, with no gain.

## Consequences

- No new service, secret or setting. Logos are backed up and deleted with the pool.
- Each logo is read through the app, not a CDN. The versioned URL lets browsers keep it, so a
  player downloads each logo once until the admin changes it.
- If logos grow (bigger images, many leagues per pool), moving them to an object store behind an
  adapter is a contained change: the table, the route and the queries.
