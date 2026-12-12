ALTER TYPE "public"."reminder_timing" ADD VALUE 'custom';--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "reminder_time" text;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_reminder_time_format" CHECK ("users"."reminder_time" is null or "users"."reminder_time" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');