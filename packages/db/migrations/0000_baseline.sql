-- Baseline: an empty starting point so the migration journal exists before the first table.
-- The schema itself starts in the next migration (#7). Never edit a migration that has run;
-- add a new one instead.
SELECT 1;
