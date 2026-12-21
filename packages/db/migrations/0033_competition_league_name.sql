-- The league that everyone is in gets a name that says so (#493). This season's started halfway
-- through, so its name says Second Half too.
UPDATE "pools" SET "name" = 'Everyone’s EPL · Second Half' WHERE "kind" = 'competition' AND "name" = 'EPL';
