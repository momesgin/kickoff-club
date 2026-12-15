ALTER TABLE "pools" ADD COLUMN "previous_pool_id" uuid;--> statement-breakpoint
ALTER TABLE "pools" ADD CONSTRAINT "pools_previous_pool_id_pools_id_fk" FOREIGN KEY ("previous_pool_id") REFERENCES "public"."pools"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pools" ADD CONSTRAINT "pools_previous_pool_id_unique" UNIQUE("previous_pool_id");