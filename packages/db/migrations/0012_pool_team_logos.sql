CREATE TABLE "pool_team_logos" (
	"pool_id" uuid NOT NULL,
	"team_id" uuid NOT NULL,
	"image" "bytea" NOT NULL,
	"content_type" text NOT NULL,
	"uploaded_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pool_team_logos_pool_id_team_id_pk" PRIMARY KEY("pool_id","team_id"),
	CONSTRAINT "pool_team_logos_type" CHECK ("pool_team_logos"."content_type" in ('image/png', 'image/webp')),
	CONSTRAINT "pool_team_logos_size" CHECK (octet_length("pool_team_logos"."image") between 1 and 65536)
);
--> statement-breakpoint
ALTER TABLE "pool_team_logos" ADD CONSTRAINT "pool_team_logos_pool_id_pools_id_fk" FOREIGN KEY ("pool_id") REFERENCES "public"."pools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pool_team_logos" ADD CONSTRAINT "pool_team_logos_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pool_team_logos" ADD CONSTRAINT "pool_team_logos_uploaded_by_users_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;