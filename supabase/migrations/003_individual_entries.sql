-- Entries now go to admin one by one (no "send" step) and admin sees
-- Paid / Not paid / No entry counts. Run once in the Supabase SQL Editor.

-- Anything marked but never sent goes straight to admin.
update members set status = 'submitted', submitted_at = coalesce(submitted_at, marked_at, now())
where status = 'draft';

-- Counts per mohalla, now including "not paid".
drop function if exists mohalla_stats();
create function mohalla_stats()
returns table (
  mohalla_id bigint, total bigint, open bigint, draft bigint,
  submitted bigint, approved bigint, rejected bigint, paid bigint, unpaid bigint
)
language sql stable as $$
  select mohalla_id,
         count(*),
         count(*) filter (where status = 'open'),
         count(*) filter (where status = 'draft'),
         count(*) filter (where status = 'submitted'),
         count(*) filter (where status = 'approved'),
         count(*) filter (where status = 'rejected'),
         count(*) filter (where status <> 'open' and paid = true),
         count(*) filter (where status <> 'open' and paid = false)
  from members
  group by mohalla_id
$$;
revoke execute on function mohalla_stats() from public, anon, authenticated;
grant execute on function mohalla_stats() to service_role;
