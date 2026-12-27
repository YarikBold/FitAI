-- Apply once to a test project first. Existing CalZen tables are read-only to this migration.
begin;
create table public.fitai_diaries (
  user_id uuid primary key references auth.users(id),
  version bigint not null check (version>0),
  payload jsonb not null check (jsonb_typeof(payload)='object')
);
alter table public.fitai_diaries enable row level security;
revoke all on public.fitai_diaries from public, anon, authenticated;
grant select,insert,update on public.fitai_diaries to authenticated;
create policy diary_owner on public.fitai_diaries for all to authenticated
using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
commit;
