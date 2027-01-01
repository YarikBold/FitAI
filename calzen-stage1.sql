-- Apply once to a test project first. Existing CalZen tables are read-only to this migration.
begin;
-- Do not grant the browser direct access to auth.users. This helper can only
-- return the current session's UUID and never accepts an arbitrary user ID.
create schema fitai_private;
revoke all on schema fitai_private from public, anon, authenticated;
grant usage on schema fitai_private to authenticated;
create function fitai_private.confirmed_user_id() returns uuid
language sql stable security definer set search_path = ''
as $$
  select id from auth.users
  where id = (select auth.uid())
    and email is not null and email_confirmed_at is not null
    and deleted_at is null and (banned_until is null or banned_until <= now())
$$;
revoke all on function fitai_private.confirmed_user_id() from public, anon, authenticated;
grant execute on function fitai_private.confirmed_user_id() to authenticated;

create table public.fitai_diaries (
  user_id uuid primary key references auth.users(id),
  version bigint not null check (version>0),
  payload jsonb not null check (jsonb_typeof(payload)='object')
);
alter table public.fitai_diaries enable row level security;
revoke all on public.fitai_diaries from public, anon, authenticated;
grant select,insert,update on public.fitai_diaries to authenticated;
create policy diary_owner on public.fitai_diaries for all to authenticated
using ((select fitai_private.confirmed_user_id())=user_id)
with check ((select fitai_private.confirmed_user_id())=user_id);
commit;
