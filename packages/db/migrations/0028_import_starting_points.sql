-- The import makes starting points now, not picks (#444). There are no real users yet, so
-- imported picks and the activity lines about them go. The triggers from 0026 mark the pools
-- that had imported picks, so they are scored again.
DELETE FROM "picks" WHERE "source" = 'import';--> statement-breakpoint
-- Compared as text: on Postgres 16 and older a value added by ALTER TYPE (0019) can't be used in
-- the same transaction, and a fresh database runs every migration in one transaction.
DELETE FROM "pool_activity" WHERE "kind"::text IN ('import_saved', 'imported_picks_removed');--> statement-breakpoint
ALTER TABLE "pool_activity" ALTER COLUMN "kind" SET DATA TYPE text;--> statement-breakpoint
DROP TYPE "public"."activity_kind";--> statement-breakpoint
CREATE TYPE "public"."activity_kind" AS ENUM('reminder_sent', 'request_answered', 'member_removed', 'placeholder_deleted', 'co_admin_changed', 'admin_handed_over', 'placeholder_merged', 'placeholder_renamed', 'pool_renamed', 'prize_note_changed', 'pool_logo_changed', 'team_logos_changed', 'import_saved', 'starting_points_set', 'placeholder_added');--> statement-breakpoint
ALTER TABLE "pool_activity" ALTER COLUMN "kind" SET DATA TYPE "public"."activity_kind" USING "kind"::"public"."activity_kind";--> statement-breakpoint
ALTER TABLE "picks" DROP COLUMN "source";--> statement-breakpoint
DROP TYPE "public"."pick_source";
