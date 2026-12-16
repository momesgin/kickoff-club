-- One pick per player and match, counted in every pool they are in (#445). There are no real
-- users yet, so:
-- - Sealed picks go. Their sealed payload names the pool membership (version 1), and a pick is
--   only opened if its payload names its own row. Players pick those matches again.
-- - Revealed picks move to their player. Where a player has two for the same match (one per
--   pool), the newest stays.
DELETE FROM "picks" WHERE "side" IS NULL;--> statement-breakpoint
ALTER TABLE "picks" ADD COLUMN "user_id" uuid;--> statement-breakpoint
UPDATE "picks" p SET "user_id" = ms."user_id"
FROM "memberships" ms
WHERE ms."id" = p."membership_id";--> statement-breakpoint
DELETE FROM "picks" WHERE "user_id" IS NULL;--> statement-breakpoint
DELETE FROM "picks" p
USING (
  SELECT "id", row_number() OVER (
    PARTITION BY "user_id", "match_id" ORDER BY "updated_at" DESC, "id" DESC
  ) AS "place"
  FROM "picks"
) ranked
WHERE ranked."id" = p."id" AND ranked."place" > 1;--> statement-breakpoint
ALTER TABLE "picks" DROP CONSTRAINT "picks_membership_match_unique";--> statement-breakpoint
ALTER TABLE "picks" DROP CONSTRAINT "picks_membership_id_memberships_id_fk";--> statement-breakpoint
ALTER TABLE "picks" ALTER COLUMN "user_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "picks" ADD CONSTRAINT "picks_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "picks" DROP COLUMN "membership_id";--> statement-breakpoint
ALTER TABLE "picks" ADD CONSTRAINT "picks_user_match_unique" UNIQUE("user_id","match_id");--> statement-breakpoint
-- The triggers from 0026 found a pick's pool through its membership. A pick now counts in every
-- pool of its season that its player is active in.
CREATE OR REPLACE FUNCTION picks_inserted_mark_pools() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  UPDATE pools p
  SET rescore_from_round = least(coalesce(p.rescore_from_round, c.from_round), c.from_round),
      rescore_version = p.rescore_version + 1
  FROM (
    SELECT ms.pool_id, min(r.number) AS from_round
    FROM (SELECT user_id, match_id FROM new_picks WHERE side IS NOT NULL) x
    JOIN matches m ON m.id = x.match_id
    JOIN rounds r ON r.id = m.round_id
    JOIN memberships ms ON ms.user_id = x.user_id AND ms.status = 'active'
    JOIN pools pp ON pp.id = ms.pool_id AND pp.season_id = r.season_id
    WHERE r.locked_at IS NOT NULL
    GROUP BY ms.pool_id
  ) c
  WHERE p.id = c.pool_id;
  RETURN NULL;
END
$$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION picks_updated_mark_pools() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  UPDATE pools p
  SET rescore_from_round = least(coalesce(p.rescore_from_round, c.from_round), c.from_round),
      rescore_version = p.rescore_version + 1
  FROM (
    SELECT ms.pool_id, min(r.number) AS from_round
    FROM (SELECT side_of.user_id, side_of.match_id
      FROM old_picks o
      JOIN new_picks n ON n.id = o.id
      CROSS JOIN LATERAL (VALUES (o.user_id, o.match_id), (n.user_id, n.match_id))
        AS side_of (user_id, match_id)
      WHERE (o.side, o.user_id, o.match_id) IS DISTINCT FROM (n.side, n.user_id, n.match_id)) x
    JOIN matches m ON m.id = x.match_id
    JOIN rounds r ON r.id = m.round_id
    JOIN memberships ms ON ms.user_id = x.user_id AND ms.status = 'active'
    JOIN pools pp ON pp.id = ms.pool_id AND pp.season_id = r.season_id
    WHERE r.locked_at IS NOT NULL
    GROUP BY ms.pool_id
  ) c
  WHERE p.id = c.pool_id;
  RETURN NULL;
END
$$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION picks_deleted_mark_pools() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  UPDATE pools p
  SET rescore_from_round = least(coalesce(p.rescore_from_round, c.from_round), c.from_round),
      rescore_version = p.rescore_version + 1
  FROM (
    SELECT ms.pool_id, min(r.number) AS from_round
    FROM (SELECT user_id, match_id FROM old_picks) x
    JOIN matches m ON m.id = x.match_id
    JOIN rounds r ON r.id = m.round_id
    JOIN memberships ms ON ms.user_id = x.user_id AND ms.status = 'active'
    JOIN pools pp ON pp.id = ms.pool_id AND pp.season_id = r.season_id
    WHERE r.locked_at IS NOT NULL
    GROUP BY ms.pool_id
  ) c
  WHERE p.id = c.pool_id;
  RETURN NULL;
END
$$;--> statement-breakpoint
-- Every pool now reads its players' picks from all their pools, so every table is worked out again.
UPDATE "pools" SET "rescore_from_round" = 1, "rescore_version" = "rescore_version" + 1;
