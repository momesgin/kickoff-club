CREATE TYPE "public"."reminder_timing" AS ENUM('off', 'day_before', 'two_hours');--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "reminder" "reminder_timing" DEFAULT 'two_hours' NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "reveal_alerts" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "weekly_recap" boolean DEFAULT true NOT NULL;