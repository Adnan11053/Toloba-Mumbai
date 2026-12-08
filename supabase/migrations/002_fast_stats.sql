-- Speed-up: count member statuses per mohalla inside the database
-- (instead of downloading every member row). Run once in the SQL Editor.
create or replace function mohalla_stats()
returns table (
  mohalla_id bigint, total bigint, open bigint, draft bigint,
  submitted bigint, approved bigint, rejected bigint, paid bigint
)
language sql stable as $$
  select mohalla_id,
         count(*),
         count(*) filter (where status = 'open'),
         count(*) filter (where status = 'draft'),
         count(*) filter (where status = 'submitted'),
         count(*) filter (where status = 'approved'),
         count(*) filter (where status = 'rejected'),
         count(*) filter (where paid)
  from members
  group by mohalla_id
$$;

revoke execute on function mohalla_stats() from public, anon, authenticated;
grant execute on function mohalla_stats() to service_role;
