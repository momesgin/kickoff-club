-- Score picks (#467). A pick gets two parts, each saved, sealed and opened alone: the Home or
-- Away tap that only the friends' home/away league reads, and the score that every score league
-- reads (3 for the exact score, 1 for the right result). There are no real users yet, so every
-- pick goes: their sealed payloads (version 2) can't be read as version 3, and players pick again.
DELETE FROM "picks";--> statement-breakpoint
ALTER TABLE "picks" DROP CONSTRAINT "picks_sealed_or_revealed";--> statement-breakpoint
ALTER TABLE "picks" DROP CONSTRAINT "picks_side_has_reveal_time";--> statement-breakpoint
DROP INDEX "picks_sealed_round_idx";--> statement-breakpoint
-- Today's columns become the tap part.
ALTER TABLE "picks" RENAME COLUMN "ciphertext" TO "side_ciphertext";--> statement-breakpoint
ALTER TABLE "picks" RENAME COLUMN "drand_round" TO "side_drand_round";--> statement-breakpoint
ALTER TABLE "picks" RENAME COLUMN "revealed_at" TO "side_revealed_at";--> statement-breakpoint
ALTER TABLE "picks" ADD COLUMN "score_ciphertext" text;--> statement-breakpoint
ALTER TABLE "picks" ADD COLUMN "score_drand_round" bigint;--> statement-breakpoint
ALTER TABLE "picks" ADD COLUMN "home_goals" integer;--> statement-breakpoint
ALTER TABLE "picks" ADD COLUMN "away_goals" integer;--> statement-breakpoint
ALTER TABLE "picks" ADD COLUMN "score_revealed_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "picks_sealed_side_round_idx" ON "picks" USING btree ("side_drand_round","id") WHERE "picks"."side" is null and "picks"."side_ciphertext" is not null;--> statement-breakpoint
CREATE INDEX "picks_sealed_score_round_idx" ON "picks" USING btree ("score_drand_round","id") WHERE "picks"."home_goals" is null and "picks"."score_ciphertext" is not null;--> statement-breakpoint
ALTER TABLE "picks" ADD CONSTRAINT "picks_has_a_part" CHECK ("picks"."side_ciphertext" is not null or "picks"."side" is not null or "picks"."score_ciphertext" is not null or "picks"."home_goals" is not null);--> statement-breakpoint
ALTER TABLE "picks" ADD CONSTRAINT "picks_side_sealed_together" CHECK (("picks"."side_ciphertext" is null) = ("picks"."side_drand_round" is null));--> statement-breakpoint
ALTER TABLE "picks" ADD CONSTRAINT "picks_score_sealed_together" CHECK (("picks"."score_ciphertext" is null) = ("picks"."score_drand_round" is null));--> statement-breakpoint
ALTER TABLE "picks" ADD CONSTRAINT "picks_side_has_reveal_time" CHECK (("picks"."side" is null) = ("picks"."side_revealed_at" is null));--> statement-breakpoint
ALTER TABLE "picks" ADD CONSTRAINT "picks_score_has_reveal_time" CHECK (("picks"."home_goals" is null) = ("picks"."away_goals" is null) and ("picks"."home_goals" is null) = ("picks"."score_revealed_at" is null));--> statement-breakpoint
ALTER TABLE "picks" ADD CONSTRAINT "picks_side_home_or_away" CHECK ("picks"."side" is null or "picks"."side" <> 'draw');--> statement-breakpoint
ALTER TABLE "picks" ADD CONSTRAINT "picks_goals_range" CHECK (("picks"."home_goals" is null or "picks"."home_goals" between 0 and 20) and ("picks"."away_goals" is null or "picks"."away_goals" between 0 and 20));--> statement-breakpoint
-- Leagues: home_draw_away leagues become score leagues. home_away leagues (the friends' league)
-- stay until their season ends. Every new league is a score league.
ALTER TABLE "pool_rules" ALTER COLUMN "pick_style" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "pool_rules" ALTER COLUMN "pick_style" SET DATA TYPE text;--> statement-breakpoint
UPDATE "pool_rules" SET "pick_style" = 'score' WHERE "pick_style" = 'home_draw_away';--> statement-breakpoint
DROP TYPE "public"."pick_style";--> statement-breakpoint
CREATE TYPE "public"."pick_style" AS ENUM('score', 'home_away');--> statement-breakpoint
ALTER TABLE "pool_rules" ALTER COLUMN "pick_style" SET DATA TYPE "public"."pick_style" USING "pick_style"::"public"."pick_style";--> statement-breakpoint
ALTER TABLE "pool_rules" ALTER COLUMN "pick_style" SET DEFAULT 'score'::"public"."pick_style";--> statement-breakpoint
-- Tables: an Exact column. Every table is worked out again.
ALTER TABLE "round_standings" DROP CONSTRAINT "round_standings_counts_not_negative";--> statement-breakpoint
ALTER TABLE "round_standings" ADD COLUMN "exact" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "round_standings" ADD CONSTRAINT "round_standings_counts_not_negative" CHECK ("round_standings"."exact" >= 0 and "round_standings"."correct" >= 0 and "round_standings"."wrong" >= 0 and "round_standings"."missed" >= 0 and "round_standings"."rank" >= 1);--> statement-breakpoint
DELETE FROM "round_standings";--> statement-breakpoint
-- The triggers from 0026 and 0029 mark pools when a pick opens, moves or goes. Now an opened
-- score counts too, so a score opening, changing or going marks the pools as well.
CREATE OR REPLACE FUNCTION picks_inserted_mark_pools() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  UPDATE pools p
  SET rescore_from_round = least(coalesce(p.rescore_from_round, c.from_round), c.from_round),
      rescore_version = p.rescore_version + 1
  FROM (
    SELECT ms.pool_id, min(r.number) AS from_round
    FROM (SELECT user_id, match_id FROM new_picks
      WHERE side IS NOT NULL OR home_goals IS NOT NULL) x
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
      WHERE (o.side, o.home_goals, o.away_goals, o.user_id, o.match_id)
        IS DISTINCT FROM (n.side, n.home_goals, n.away_goals, n.user_id, n.match_id)) x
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
UPDATE "pools" SET "rescore_from_round" = 1, "rescore_version" = "rescore_version" + 1;
