CREATE TABLE "team_logos" (
	"team_id" uuid PRIMARY KEY NOT NULL,
	"image" "bytea" NOT NULL,
	"content_type" text NOT NULL,
	"uploaded_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "team_logos_type" CHECK ("team_logos"."content_type" in ('image/png', 'image/webp')),
	CONSTRAINT "team_logos_size" CHECK (octet_length("team_logos"."image") between 1 and 65536)
);
--> statement-breakpoint
ALTER TABLE "team_logos" ADD CONSTRAINT "team_logos_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "team_logos" ADD CONSTRAINT "team_logos_uploaded_by_users_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
-- A competition league's (EPL's) team images now live on the teams themselves (#511), so any it
-- already has move there: the newest one for each team.
INSERT INTO "team_logos" ("team_id", "image", "content_type", "uploaded_by", "created_at", "updated_at")
SELECT DISTINCT ON ("pool_team_logos"."team_id") "pool_team_logos"."team_id", "pool_team_logos"."image", "pool_team_logos"."content_type", "pool_team_logos"."uploaded_by", "pool_team_logos"."created_at", "pool_team_logos"."updated_at"
FROM "pool_team_logos" INNER JOIN "pools" ON "pools"."id" = "pool_team_logos"."pool_id"
WHERE "pools"."kind" = 'competition'
ORDER BY "pool_team_logos"."team_id", "pool_team_logos"."updated_at" DESC;--> statement-breakpoint
DELETE FROM "pool_team_logos" USING "pools" WHERE "pools"."id" = "pool_team_logos"."pool_id" AND "pools"."kind" = 'competition';
