CREATE TABLE "pool_email_invites" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"pool_id" uuid NOT NULL,
	"email" text NOT NULL,
	"invited_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pool_email_invites_email_lowercase" CHECK ("pool_email_invites"."email" = lower("pool_email_invites"."email"))
);
--> statement-breakpoint
ALTER TABLE "pool_email_invites" ADD CONSTRAINT "pool_email_invites_pool_id_pools_id_fk" FOREIGN KEY ("pool_id") REFERENCES "public"."pools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pool_email_invites" ADD CONSTRAINT "pool_email_invites_invited_by_users_id_fk" FOREIGN KEY ("invited_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "pool_email_invites_pool_email_unique" ON "pool_email_invites" USING btree ("pool_id","email");--> statement-breakpoint
CREATE INDEX "pool_email_invites_email_idx" ON "pool_email_invites" USING btree ("email");