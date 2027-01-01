-- The friends' league "Armin's EPL" counts from Matchweek 20 instead of 17: its players move to
-- the app then. Only that league changes: private, home/away, called Armin's EPL and starting from
-- Matchweek 17. Where there is none, nothing happens; if two ever match, the migration stops.
DO $$
DECLARE
  league uuid;
  new_start uuid;
BEGIN
  SELECT p.id, new_round.id INTO STRICT league, new_start
  FROM pools p
  JOIN pool_rules pr ON pr.pool_id = p.id
  JOIN rounds old_round ON old_round.id = pr.starts_from_round_id
  JOIN rounds new_round ON new_round.season_id = p.season_id AND new_round.number = 20
  WHERE p.kind = 'private'
    AND pr.pick_style = 'home_away'
    AND old_round.number = 17
    -- Any apostrophe: straight or curly.
    AND p.name ~* '^\s*armin.?s epl\s*$';

  -- Points the app counted before Matchweek 20 become starting points, so no total changes.
  UPDATE memberships m
  SET starting_points = m.starting_points + counted.points, updated_at = now()
  FROM (
    SELECT rs.membership_id, sum(rs.round_points)::integer AS points
    FROM round_standings rs
    JOIN rounds r ON r.id = rs.round_id
    WHERE rs.pool_id = league AND r.number < 20
    GROUP BY rs.membership_id
  ) counted
  WHERE m.id = counted.membership_id AND counted.points <> 0;

  DELETE FROM round_standings rs
  USING rounds r
  WHERE rs.pool_id = league AND r.id = rs.round_id AND r.number < 20;

  -- This also marks the league's table to be worked out again (pool_rules_mark_pool).
  UPDATE pool_rules SET starts_from_round_id = new_start, updated_at = now()
  WHERE pool_id = league;
EXCEPTION
  WHEN no_data_found THEN NULL;
END
$$;
