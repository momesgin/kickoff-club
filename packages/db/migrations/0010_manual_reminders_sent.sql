CREATE TABLE "manual_reminders_sent" (
	"membership_id" uuid NOT NULL,
	"round_id" uuid NOT NULL,
	"sent_at" timestamp with time zone NOT NULL,
	CONSTRAINT "manual_reminders_sent_membership_id_round_id_pk" PRIMARY KEY("membership_id","round_id")
);
--> statement-breakpoint
ALTER TABLE "manual_reminders_sent" ADD CONSTRAINT "manual_reminders_sent_membership_id_memberships_id_fk" FOREIGN KEY ("membership_id") REFERENCES "public"."memberships"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "manual_reminders_sent" ADD CONSTRAINT "manual_reminders_sent_round_id_rounds_id_fk" FOREIGN KEY ("round_id") REFERENCES "public"."rounds"("id") ON DELETE cascade ON UPDATE no action;