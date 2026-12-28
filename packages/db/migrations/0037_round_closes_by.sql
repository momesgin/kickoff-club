ALTER TABLE "rounds" ADD COLUMN "closes_by" timestamp with time zone;--> statement-breakpoint
-- Open rounds that already have picks close by the earliest moment one of them can be opened
-- (#641). That is when its drand quicknet round is published: round 1 came out at Unix time
-- 1692803367, and there is a new one every 3 seconds (packages/core/src/sealing/chain.ts).
UPDATE "rounds" SET "closes_by" = to_timestamp(1692803367 + ("sealed"."drand_round" - 1) * 3)
FROM (
  SELECT "matches"."round_id", min(least("picks"."side_drand_round", "picks"."score_drand_round")) AS "drand_round"
  FROM "picks"
  INNER JOIN "matches" ON "matches"."id" = "picks"."match_id"
  GROUP BY "matches"."round_id"
) AS "sealed"
WHERE "sealed"."round_id" = "rounds"."id"
  AND "rounds"."locked_at" IS NULL
  AND "sealed"."drand_round" IS NOT NULL;
