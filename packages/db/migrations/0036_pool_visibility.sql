CREATE TYPE "public"."pool_visibility" AS ENUM('private', 'public');--> statement-breakpoint
ALTER TABLE "pools" ADD COLUMN "visibility" "pool_visibility" DEFAULT 'private' NOT NULL;--> statement-breakpoint
ALTER TABLE "pools" ADD CONSTRAINT "pools_competition_not_listed" CHECK ("pools"."kind" = 'private' or "pools"."visibility" = 'private');