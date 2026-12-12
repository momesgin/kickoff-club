CREATE TYPE "public"."correction_kind" AS ENUM('score', 'postponed', 'void');--> statement-breakpoint
ALTER TYPE "public"."activity_kind" ADD VALUE 'result_corrected';--> statement-breakpoint
ALTER TYPE "public"."activity_kind" ADD VALUE 'result_reverted';--> statement-breakpoint
CREATE TABLE "result_corrections" (
	"pool_id" uuid NOT NULL,
	"match_id" uuid NOT NULL,
	"kind" "correction_kind" NOT NULL,
	"home_score" integer,
	"away_score" integer,
	"reason" text NOT NULL,
	"feed_score" text,
	"corrected_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "result_corrections_pool_id_match_id_pk" PRIMARY KEY("pool_id","match_id"),
	CONSTRAINT "result_corrections_score_fits_kind" CHECK (("result_corrections"."kind" = 'score' and "result_corrections"."home_score" is not null and "result_corrections"."away_score" is not null and "result_corrections"."home_score" >= 0 and "result_corrections"."away_score" >= 0) or ("result_corrections"."kind" <> 'score' and "result_corrections"."home_score" is null and "result_corrections"."away_score" is null)),
	CONSTRAINT "result_corrections_reason_length" CHECK (char_length("result_corrections"."reason") between 1 and 200)
);
--> statement-breakpoint
ALTER TABLE "result_corrections" ADD CONSTRAINT "result_corrections_pool_id_pools_id_fk" FOREIGN KEY ("pool_id") REFERENCES "public"."pools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "result_corrections" ADD CONSTRAINT "result_corrections_match_id_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "result_corrections" ADD CONSTRAINT "result_corrections_corrected_by_users_id_fk" FOREIGN KEY ("corrected_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;