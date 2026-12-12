CREATE TYPE "public"."activity_kind" AS ENUM('reminder_sent', 'request_answered', 'member_removed', 'placeholder_deleted', 'co_admin_changed', 'admin_handed_over', 'placeholder_merged', 'placeholder_renamed', 'pool_renamed', 'prize_note_changed', 'pool_logo_changed', 'team_logos_changed', 'import_saved');--> statement-breakpoint
CREATE TABLE "pool_activity" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"pool_id" uuid NOT NULL,
	"actor_id" uuid,
	"kind" "activity_kind" NOT NULL,
	"details" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "pool_activity" ADD CONSTRAINT "pool_activity_pool_id_pools_id_fk" FOREIGN KEY ("pool_id") REFERENCES "public"."pools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pool_activity" ADD CONSTRAINT "pool_activity_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "pool_activity_pool_created_idx" ON "pool_activity" USING btree ("pool_id","created_at");