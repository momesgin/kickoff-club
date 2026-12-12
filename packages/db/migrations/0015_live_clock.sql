ALTER TABLE "matches" ADD COLUMN "live_minute" integer;--> statement-breakpoint
ALTER TABLE "matches" ADD COLUMN "live_added_minutes" integer;--> statement-breakpoint
ALTER TABLE "matches" ADD COLUMN "live_paused" boolean DEFAULT false NOT NULL;