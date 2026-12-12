CREATE TABLE "pool_logos" (
	"pool_id" uuid PRIMARY KEY NOT NULL,
	"image" "bytea" NOT NULL,
	"content_type" text NOT NULL,
	"uploaded_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pool_logos_type" CHECK ("pool_logos"."content_type" in ('image/png', 'image/webp')),
	CONSTRAINT "pool_logos_size" CHECK (octet_length("pool_logos"."image") between 1 and 65536)
);
--> statement-breakpoint
ALTER TABLE "pool_logos" ADD CONSTRAINT "pool_logos_pool_id_pools_id_fk" FOREIGN KEY ("pool_id") REFERENCES "public"."pools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pool_logos" ADD CONSTRAINT "pool_logos_uploaded_by_users_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;