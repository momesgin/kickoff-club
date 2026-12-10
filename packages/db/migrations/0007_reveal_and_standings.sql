CREATE TABLE "round_standings" (
	"pool_id" uuid NOT NULL,
	"round_id" uuid NOT NULL,
	"membership_id" uuid NOT NULL,
	"round_points" integer NOT NULL,
	"correct" integer NOT NULL,
	"wrong" integer NOT NULL,
	"missed" integer NOT NULL,
	"total_points" integer NOT NULL,
	"rank" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "round_standings_round_id_membership_id_pk" PRIMARY KEY("round_id","membership_id"),
	CONSTRAINT "round_standings_counts_not_negative" CHECK ("round_standings"."correct" >= 0 and "round_standings"."wrong" >= 0 and "round_standings"."missed" >= 0 and "round_standings"."rank" >= 1)
);
--> statement-breakpoint
ALTER TABLE "rounds" ADD COLUMN "locked_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "round_standings" ADD CONSTRAINT "round_standings_pool_id_pools_id_fk" FOREIGN KEY ("pool_id") REFERENCES "public"."pools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "round_standings" ADD CONSTRAINT "round_standings_round_id_rounds_id_fk" FOREIGN KEY ("round_id") REFERENCES "public"."rounds"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "round_standings" ADD CONSTRAINT "round_standings_membership_id_memberships_id_fk" FOREIGN KEY ("membership_id") REFERENCES "public"."memberships"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "round_standings_pool_round_idx" ON "round_standings" USING btree ("pool_id","round_id");--> statement-breakpoint
CREATE INDEX "round_standings_membership_idx" ON "round_standings" USING btree ("membership_id");