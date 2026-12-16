-- One deadline reminder per player and round, for all their pools (#448). Rows already sent move
-- to their player, so nobody gets a second reminder for a round they were already reminded about.
ALTER TABLE "reminders_sent" ADD COLUMN "user_id" uuid;--> statement-breakpoint
UPDATE "reminders_sent" rs SET "user_id" = ms."user_id"
FROM "memberships" ms
WHERE ms."id" = rs."membership_id";--> statement-breakpoint
DELETE FROM "reminders_sent" WHERE "user_id" IS NULL;--> statement-breakpoint
DELETE FROM "reminders_sent" rs
USING (
  SELECT "membership_id", "round_id", row_number() OVER (
    PARTITION BY "user_id", "round_id" ORDER BY "sent_at", "membership_id"
  ) AS "place"
  FROM "reminders_sent"
) ranked
WHERE ranked."membership_id" = rs."membership_id"
  AND ranked."round_id" = rs."round_id"
  AND ranked."place" > 1;--> statement-breakpoint
ALTER TABLE "reminders_sent" DROP CONSTRAINT "reminders_sent_membership_id_memberships_id_fk";--> statement-breakpoint
ALTER TABLE "reminders_sent" DROP CONSTRAINT "reminders_sent_membership_id_round_id_pk";--> statement-breakpoint
ALTER TABLE "reminders_sent" DROP COLUMN "membership_id";--> statement-breakpoint
ALTER TABLE "reminders_sent" ALTER COLUMN "user_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "reminders_sent" ADD CONSTRAINT "reminders_sent_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reminders_sent" ADD CONSTRAINT "reminders_sent_user_id_round_id_pk" PRIMARY KEY("user_id","round_id");
