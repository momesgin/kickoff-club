-- The league that Kickoff Club runs for each competition's season, like EPL (#450). Numbered 0032
-- because #449 adds 0031 at the same time.
CREATE TYPE "public"."pool_kind" AS ENUM('private', 'competition');--> statement-breakpoint
ALTER TABLE "competitions" ADD COLUMN "short_name" text;--> statement-breakpoint
ALTER TABLE "pools" ADD COLUMN "kind" "pool_kind" DEFAULT 'private' NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "pools_competition_season_unique" ON "pools" USING btree ("season_id") WHERE "pools"."kind" = 'competition';--> statement-breakpoint
ALTER TABLE "competitions" ADD CONSTRAINT "competitions_short_name_unique" UNIQUE("short_name");--> statement-breakpoint
ALTER TABLE "pools" ADD CONSTRAINT "pools_competition_no_creator" CHECK ("pools"."kind" = 'private' or "pools"."created_by" is null);--> statement-breakpoint
UPDATE "competitions" SET "short_name" = 'EPL' WHERE "external_id" = 'PL';
