-- Dumps the database and describes every table from the same moment. The transaction stays open
-- while pg_dump reads its snapshot, so a pick saved in between is in neither.
begin isolation level repeatable read read only;
set local idle_in_transaction_session_timeout = 0;
set local statement_timeout = 0;

select pg_export_snapshot() as snapshot \gset
\setenv SNAPSHOT :snapshot
\! pg_dump --dbname="$SOURCE_URL" --format=custom --snapshot="$SNAPSHOT" --file=/work/copy.dump
\if :SHELL_ERROR
do $$ begin raise exception 'pg_dump failed'; end $$;
\endif

\o /work/source.txt
\i /sql/tables.sql
\o
commit;
