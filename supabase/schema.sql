-- Toloba Mumbai - Lawazam tracking
-- Run this whole file once in Supabase: Dashboard -> SQL Editor -> New query -> Run.

create extension if not exists pgcrypto;

-- Mohallas ------------------------------------------------------------------
create table if not exists mohallas (
  id          bigint generated always as identity primary key,
  name        text not null unique,
  created_at  timestamptz not null default now()
);

-- App users (superadmins and incharges). Login is ITS + password. ----------
create table if not exists app_users (
  id                    bigint generated always as identity primary key,
  its                   text not null unique,
  name                  text not null,
  password_hash         text not null,
  role                  text not null default 'incharge' check (role in ('superadmin', 'incharge')),
  active                boolean not null default true,
  must_change_password  boolean not null default false,
  created_at            timestamptz not null default now()
);

-- Which mohallas an incharge looks after ------------------------------------
create table if not exists user_mohallas (
  user_id     bigint not null references app_users(id) on delete cascade,
  mohalla_id  bigint not null references mohallas(id) on delete cascade,
  primary key (user_id, mohalla_id)
);

-- Members of each mohalla and their lawazam status --------------------------
-- status:
--   open       not marked yet
--   draft      marked by incharge, not yet sent to admin
--   submitted  sent to admin, waiting for verification
--   approved   verified by admin
--   rejected   sent back to incharge (see remark)
create table if not exists members (
  id            bigint generated always as identity primary key,
  its           text not null unique,
  name          text not null,
  mobile        text,
  mohalla_id    bigint not null references mohallas(id) on delete restrict,
  paid          boolean,
  proof_path    text,
  status        text not null default 'open' check (status in ('open', 'draft', 'submitted', 'approved', 'rejected')),
  remark        text,
  marked_by     bigint references app_users(id) on delete set null,
  marked_at     timestamptz,
  submitted_at  timestamptz,
  reviewed_by   bigint references app_users(id) on delete set null,
  reviewed_at   timestamptz,
  created_at    timestamptz not null default now()
);
create index if not exists members_mohalla_idx on members (mohalla_id);
create index if not exists members_status_idx on members (status);

-- Lock down: the app talks to the database only from the server with the
-- service role key, so no public (anon) access at all.
alter table mohallas      enable row level security;
alter table app_users     enable row level security;
alter table user_mohallas enable row level security;
alter table members       enable row level security;

-- Newer Supabase projects do not grant table access automatically, so grant it
-- to the server-only service_role (never to anon / authenticated).
grant usage on schema public to service_role;
grant select, insert, update, delete on mohallas, app_users, user_mohallas, members to service_role;
grant usage, select on all sequences in schema public to service_role;
revoke all on mohallas, app_users, user_mohallas, members from anon, authenticated;

-- The permanent superadmin can never be removed, demoted or disabled ---------
create or replace function protect_permanent_admin() returns trigger as $$
begin
  if tg_op = 'DELETE' then
    if old.its = '30330034' then
      raise exception 'The permanent superadmin cannot be deleted';
    end if;
    return old;
  end if;
  if old.its = '30330034' and (new.its <> old.its or new.role <> 'superadmin' or new.active = false) then
    raise exception 'The permanent superadmin cannot be changed';
  end if;
  return new;
end;
$$ language plpgsql;

drop trigger if exists protect_permanent_admin on app_users;
create trigger protect_permanent_admin
  before update or delete on app_users
  for each row execute function protect_permanent_admin();

-- Seed the permanent superadmin (password is stored as a bcrypt hash) --------
insert into app_users (its, name, password_hash, role, active)
values ('30330034', 'Adnan Rampurawala',
        '$2b$10$pGO7fgEH3JMUPBMB2zMDQujCe47l45sny8mUy9v7UnFW9kq6C.uju',
        'superadmin', true)
on conflict (its) do nothing;

-- Private storage bucket for payment screenshots ----------------------------
insert into storage.buckets (id, name, public)
values ('proofs', 'proofs', false)
on conflict (id) do nothing;

-- Fast per-mohalla counts ----------------------------------------------------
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
