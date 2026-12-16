ALTER TABLE "pools" ADD COLUMN "rescore_from_round" integer;--> statement-breakpoint
ALTER TABLE "pools" ADD COLUMN "rescore_version" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
-- Every pool's table is worked out once more after this release, as it was on every run before.
UPDATE "pools" SET "rescore_from_round" = 1;--> statement-breakpoint
-- The triggers below mark the pools whose table a change can move (#442). They run in the same
-- transaction as the change, whoever makes it: the app, the fixtures sync or a script.
CREATE FUNCTION mark_pools_from_round(changed_round uuid, target_pool uuid) RETURNS void
LANGUAGE sql AS $$
  -- Rounds that aren't locked aren't in any table yet. Locking one marks it itself.
  UPDATE pools p
  SET rescore_from_round = least(coalesce(p.rescore_from_round, r.number), r.number),
      rescore_version = p.rescore_version + 1
  FROM rounds r
  WHERE r.id = changed_round
    AND r.locked_at IS NOT NULL
    AND p.season_id = r.season_id
    AND (target_pool IS NULL OR p.id = target_pool)
$$;--> statement-breakpoint
CREATE FUNCTION mark_whole_pool(target_pool uuid) RETURNS void
LANGUAGE sql AS $$
  UPDATE pools
  SET rescore_from_round = 1, rescore_version = rescore_version + 1
  WHERE id = target_pool
$$;--> statement-breakpoint
-- A round locks (or, by hand, unlocks).
CREATE FUNCTION rounds_mark_pools() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.locked_at IS DISTINCT FROM NEW.locked_at THEN
    UPDATE pools
    SET rescore_from_round = least(coalesce(rescore_from_round, NEW.number), NEW.number),
        rescore_version = rescore_version + 1
    WHERE season_id = NEW.season_id;
  END IF;
  RETURN NULL;
END
$$;--> statement-breakpoint
CREATE TRIGGER rounds_mark_pools AFTER UPDATE OF locked_at ON rounds
FOR EACH ROW EXECUTE FUNCTION rounds_mark_pools();--> statement-breakpoint
-- A match is added, removed or moved to another round, or starts or stops counting: scoring only
-- tells finished and cancelled matches apart from the rest.
CREATE FUNCTION matches_mark_pools() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE'
    AND OLD.round_id = NEW.round_id
    AND (OLD.status = 'finished') = (NEW.status = 'finished')
    AND (OLD.status = 'cancelled') = (NEW.status = 'cancelled') THEN
    RETURN NULL;
  END IF;
  IF TG_OP <> 'INSERT' THEN
    PERFORM mark_pools_from_round(OLD.round_id, NULL);
  END IF;
  IF TG_OP <> 'DELETE' THEN
    PERFORM mark_pools_from_round(NEW.round_id, NULL);
  END IF;
  RETURN NULL;
END
$$;--> statement-breakpoint
CREATE TRIGGER matches_mark_pools AFTER INSERT OR UPDATE OF round_id, status OR DELETE ON matches
FOR EACH ROW EXECUTE FUNCTION matches_mark_pools();--> statement-breakpoint
-- A score changes. It only counts once the match is finished; finishing marks the round itself.
CREATE FUNCTION results_mark_pools() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  changed_match uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN
    changed_match := OLD.match_id;
  ELSE
    changed_match := NEW.match_id;
  END IF;
  IF TG_OP = 'UPDATE'
    AND OLD.home_score = NEW.home_score
    AND OLD.away_score = NEW.away_score THEN
    RETURN NULL;
  END IF;
  PERFORM mark_pools_from_round(m.round_id, NULL)
  FROM matches m
  WHERE m.id = changed_match AND m.status = 'finished';
  RETURN NULL;
END
$$;--> statement-breakpoint
CREATE TRIGGER results_mark_pools AFTER INSERT OR UPDATE OR DELETE ON results
FOR EACH ROW EXECUTE FUNCTION results_mark_pools();--> statement-breakpoint
-- Picks open, are imported, moved or removed. Once per statement, because the reveal job saves
-- thousands of picks in one. Removing a sealed pick counts too: it can be the last one holding a
-- round back.
CREATE FUNCTION picks_inserted_mark_pools() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  UPDATE pools p
  SET rescore_from_round = least(coalesce(p.rescore_from_round, c.from_round), c.from_round),
      rescore_version = p.rescore_version + 1
  FROM (
    SELECT ms.pool_id, min(r.number) AS from_round
    FROM (SELECT membership_id, match_id FROM new_picks WHERE side IS NOT NULL) x
    JOIN memberships ms ON ms.id = x.membership_id
    JOIN matches m ON m.id = x.match_id
    JOIN rounds r ON r.id = m.round_id
    WHERE r.locked_at IS NOT NULL
    GROUP BY ms.pool_id
  ) c
  WHERE p.id = c.pool_id;
  RETURN NULL;
END
$$;--> statement-breakpoint
CREATE TRIGGER picks_inserted_mark_pools AFTER INSERT ON picks
REFERENCING NEW TABLE AS new_picks
FOR EACH STATEMENT EXECUTE FUNCTION picks_inserted_mark_pools();--> statement-breakpoint
CREATE FUNCTION picks_updated_mark_pools() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  UPDATE pools p
  SET rescore_from_round = least(coalesce(p.rescore_from_round, c.from_round), c.from_round),
      rescore_version = p.rescore_version + 1
  FROM (
    SELECT ms.pool_id, min(r.number) AS from_round
    FROM (SELECT side_of.membership_id, side_of.match_id
      FROM old_picks o
      JOIN new_picks n ON n.id = o.id
      CROSS JOIN LATERAL (VALUES (o.membership_id, o.match_id), (n.membership_id, n.match_id))
        AS side_of (membership_id, match_id)
      WHERE (o.side, o.membership_id, o.match_id) IS DISTINCT FROM (n.side, n.membership_id, n.match_id)) x
    JOIN memberships ms ON ms.id = x.membership_id
    JOIN matches m ON m.id = x.match_id
    JOIN rounds r ON r.id = m.round_id
    WHERE r.locked_at IS NOT NULL
    GROUP BY ms.pool_id
  ) c
  WHERE p.id = c.pool_id;
  RETURN NULL;
END
$$;--> statement-breakpoint
CREATE TRIGGER picks_updated_mark_pools AFTER UPDATE ON picks
REFERENCING OLD TABLE AS old_picks NEW TABLE AS new_picks
FOR EACH STATEMENT EXECUTE FUNCTION picks_updated_mark_pools();--> statement-breakpoint
CREATE FUNCTION picks_deleted_mark_pools() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  UPDATE pools p
  SET rescore_from_round = least(coalesce(p.rescore_from_round, c.from_round), c.from_round),
      rescore_version = p.rescore_version + 1
  FROM (
    SELECT ms.pool_id, min(r.number) AS from_round
    FROM (SELECT membership_id, match_id FROM old_picks) x
    JOIN memberships ms ON ms.id = x.membership_id
    JOIN matches m ON m.id = x.match_id
    JOIN rounds r ON r.id = m.round_id
    WHERE r.locked_at IS NOT NULL
    GROUP BY ms.pool_id
  ) c
  WHERE p.id = c.pool_id;
  RETURN NULL;
END
$$;--> statement-breakpoint
CREATE TRIGGER picks_deleted_mark_pools AFTER DELETE ON picks
REFERENCING OLD TABLE AS old_picks
FOR EACH STATEMENT EXECUTE FUNCTION picks_deleted_mark_pools();--> statement-breakpoint
-- A player joins, leaves or is removed: everyone's place in every round can move.
CREATE FUNCTION memberships_mark_pool() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  was_active boolean := false;
  is_active boolean := false;
BEGIN
  IF TG_OP <> 'INSERT' THEN
    was_active := OLD.status = 'active';
  END IF;
  IF TG_OP <> 'DELETE' THEN
    is_active := NEW.status = 'active';
  END IF;
  IF was_active <> is_active THEN
    IF TG_OP = 'DELETE' THEN
      PERFORM mark_whole_pool(OLD.pool_id);
    ELSE
      PERFORM mark_whole_pool(NEW.pool_id);
    END IF;
  END IF;
  RETURN NULL;
END
$$;--> statement-breakpoint
CREATE TRIGGER memberships_mark_pool AFTER INSERT OR UPDATE OF status OR DELETE ON memberships
FOR EACH ROW EXECUTE FUNCTION memberships_mark_pool();--> statement-breakpoint
-- A pool's scoring rules change.
CREATE FUNCTION pool_rules_mark_pool() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  PERFORM mark_whole_pool(NEW.pool_id);
  RETURN NULL;
END
$$;--> statement-breakpoint
CREATE TRIGGER pool_rules_mark_pool AFTER UPDATE ON pool_rules
FOR EACH ROW EXECUTE FUNCTION pool_rules_mark_pool();
