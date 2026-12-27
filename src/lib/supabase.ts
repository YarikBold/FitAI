export const SUPABASE_SQL_SCHEMA = `create table if not exists public.fitai_exports (
  account_id text not null,
  day date not null,
  profile jsonb not null,
  summary jsonb not null,
  primary key (account_id,day)
);
alter table public.fitai_exports enable row level security;
revoke all on public.fitai_exports from anon, authenticated;
grant select,insert,update on public.fitai_exports to service_role;`;
