-- This season's league that everyone is in counts from Matchweek 20 instead of 17: the second half
-- of the season is Matchweeks 20 to 38. Next season's league counts from Matchweek 1 as usual.
-- Changing the rules marks the league's table to be worked out again (pool_rules_mark_pool).
UPDATE "pool_rules" SET "starts_from_round_id" = "rounds"."id"
FROM "pools", "seasons", "competitions", "rounds"
WHERE "pools"."id" = "pool_rules"."pool_id"
  AND "pools"."kind" = 'competition'
  AND "seasons"."id" = "pools"."season_id"
  AND CURRENT_DATE BETWEEN "seasons"."starts_on" AND "seasons"."ends_on"
  AND "competitions"."id" = "seasons"."competition_id"
  AND "competitions"."external_id" = 'PL'
  AND "rounds"."season_id" = "seasons"."id"
  AND "rounds"."number" = 20;--> statement-breakpoint
-- Its table rows for earlier rounds go now, so the table is right before the next scoring run.
DELETE FROM "round_standings"
USING "pools", "pool_rules", "rounds" AS "counted", "rounds" AS "first"
WHERE "pools"."id" = "round_standings"."pool_id"
  AND "pools"."kind" = 'competition'
  AND "pool_rules"."pool_id" = "pools"."id"
  AND "first"."id" = "pool_rules"."starts_from_round_id"
  AND "counted"."id" = "round_standings"."round_id"
  AND "counted"."number" < "first"."number";
