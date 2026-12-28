-- One line per table: its name, its number of rows and a hash of all its rows in any order. The
-- hash is worked out on the server, so no row leaves it. The settings are fixed because they
-- change how a value turns into text.
set datestyle = 'ISO, YMD';
set intervalstyle = 'postgres';
set timezone = 'UTC';
set bytea_output = 'hex';
set extra_float_digits = 3;

select format(
  $query$
    select %L, count(*), md5(coalesce(string_agg(hash, '' order by hash collate "C"), ''))
    from (select md5(t::text) as hash from %I.%I t) rows
  $query$,
  n.nspname || '.' || c.relname, n.nspname, c.relname
)
from pg_catalog.pg_class c
join pg_catalog.pg_namespace n on n.oid = c.relnamespace
where c.relkind = 'r'
  and n.nspname not in ('pg_catalog', 'information_schema')
  and n.nspname not like 'pg\_%'
order by n.nspname collate "C", c.relname collate "C"
\gexec
