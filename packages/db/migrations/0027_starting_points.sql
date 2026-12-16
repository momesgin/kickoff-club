ALTER TYPE "public"."activity_kind" ADD VALUE 'starting_points_set';--> statement-breakpoint
ALTER TYPE "public"."activity_kind" ADD VALUE 'placeholder_added';--> statement-breakpoint
ALTER TABLE "memberships" ADD COLUMN "starting_points" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_starting_points_not_negative" CHECK ("memberships"."starting_points" >= 0);--> statement-breakpoint
-- An active player's starting points change: every total and place can move (#443).
CREATE FUNCTION memberships_starting_points_mark_pool() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.starting_points IS DISTINCT FROM NEW.starting_points AND NEW.status = 'active' THEN
    PERFORM mark_whole_pool(NEW.pool_id);
  END IF;
  RETURN NULL;
END
$$;--> statement-breakpoint
CREATE TRIGGER memberships_starting_points_mark_pool AFTER UPDATE OF starting_points ON memberships
FOR EACH ROW EXECUTE FUNCTION memberships_starting_points_mark_pool();
